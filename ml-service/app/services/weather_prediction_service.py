"""Weather-aware price prediction (Model B wrapper).

Builds the exact same price features as Phase 4 plus genuine weather features
derived ONLY from observed weather strictly before the target date (no future
data leakage). Prediction runs through the separately stored global
weather-aware model; the Phase 4 price-only model is never modified.
"""

import numpy as np
import pandas as pd

from app.config import settings
from app.logging_config import logger
from app.services import weather_model_service
from app.services.prediction_service import (
    _model_rmse,
    _recent_average_per_quintal,
    _reliability,
    _to_per_quintal_history,
    _trend,
)
from app.utils.feature_engineering import build_features_for_prediction
from app.utils.units import from_per_quintal, round2, to_per_quintal
from app.weather.weather_features import (
    WEATHER_FEATURES,
    build_weather_features_for_prediction,
)


def build_weather_feature_row(price_row, weather_vals, feature_columns):
    """Assemble a single inference row ordered exactly as the model was trained."""
    row = price_row.iloc[0].to_dict()
    row.update(weather_vals)
    frame = pd.DataFrame([row])
    for col in feature_columns:
        if col not in frame.columns:
            frame[col] = np.nan
    return frame[feature_columns]


def predict_weather_single(
    crop, market, state, district, target_date, unit, history, weather_history
):
    """Weather-aware price prediction for a single date. Returns a dict."""
    rows = _to_per_quintal_history(history, unit)
    if len(rows) < settings.min_history:
        raise ValueError(
            f"Insufficient historical data for {crop} at {market}. "
            f"Only {len(rows)} records available; at least {settings.min_history} are required."
        )

    price_row = build_features_for_prediction(
        rows, crop, market, state, district, target_date
    )
    if price_row.empty:
        raise ValueError(
            f"Insufficient historical data to build features for {crop} at {market}."
        )

    weather_vals = build_weather_features_for_prediction(weather_history, target_date)
    if weather_vals is None or all(v is None for v in weather_vals.values()):
        raise ValueError(
            "Insufficient historical weather data for this location. "
            "Weather-aware prediction needs observed weather before the prediction date."
        )

    props = weather_model_service.get_weather_aware_preprocessor()
    feature_columns = list(props["feature_columns"])
    weather_cols = [c for c in props.get("weather_features") or WEATHER_FEATURES if c in feature_columns]
    available_features = {k: (v is not None) for k, v in weather_vals.items()}

    inference_row = build_weather_feature_row(price_row, weather_vals, feature_columns)
    pipeline = weather_model_service.get_weather_aware_model()
    predicted_per_q = max(0.0, float(pipeline.predict(inference_row)[0]))

    meta = weather_model_service.get_weather_aware_metadata()
    rmse_per_q = float((meta.get("metrics") or {}).get("test", {}).get("rmse") or _model_rmse())

    recent_avg_per_q = _recent_average_per_quintal(rows)
    reliability = _reliability(len(rows), rmse_per_q, recent_avg_per_q, horizon_days=1)

    band = 1.96 * rmse_per_q
    low = max(0.0, predicted_per_q - band)
    high = predicted_per_q + band

    comparison = weather_model_service.get_comparison()
    improvement = comparison.get("overall", {}).get("improvementPercent")

    result = {
        "crop": crop,
        "market": market,
        "state": state,
        "district": district,
        "date": str(target_date),
        "predictedPrice": round2(from_per_quintal(predicted_per_q, unit)),
        "unit": unit,
        "trend": _trend(predicted_per_q, recent_avg_per_q),
        "reliabilityScore": reliability,
        "recentAverage": round2(from_per_quintal(recent_avg_per_q, unit)) if recent_avg_per_q else None,
        "expectedRange": [
            round2(from_per_quintal(low, unit)),
            round2(from_per_quintal(high, unit)),
        ],
        "modelName": meta.get("modelName", "Weather Aware Crop Price Predictor"),
        "modelVersion": meta.get("modelVersion", settings.weather_model_version),
        "modelType": "weatherAware",
        "historyAvailable": len(rows),
        "weatherHistoryAvailable": int(
            sum(
                1
                for h in weather_history
                if pd.Timestamp(getattr(h, "date", None) or h.get("date")) < pd.Timestamp(target_date)
            )
        ),
        "weatherFeatures": weather_cols,
        "weatherFeatureAvailability": {
            f: available_features.get(f, False) for f in set(weather_cols)
        },
        "weatherAwareImprovementPercent": improvement,
    }
    logger.info(
        "Weather-aware prediction: %s at %s on %s -> %s (features=%d)",
        crop,
        market,
        target_date,
        result["predictedPrice"],
        len(weather_cols),
    )
    return result