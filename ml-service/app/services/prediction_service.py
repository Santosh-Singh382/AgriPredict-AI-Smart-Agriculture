"""Prediction service: single-day prediction and multi-day forecasting.

Reliability is reported as a "Prediction Reliability" score (0-1) derived from
validation performance, data coverage and forecast horizon — NOT as a
guaranteed probability.
"""

import math
from datetime import date, datetime, timedelta

import numpy as np
import pandas as pd

from app.config import settings
from app.logging_config import logger
from app.services import model_service
from app.utils.feature_engineering import build_features_for_prediction
from app.utils.units import from_per_quintal, round2, to_per_quintal

RECENT_WINDOW = 7

# Rough per-unit residual scale used when metadata is unavailable.
DEFAULT_RMSE = 100.0


def _to_per_quintal_history(history, unit):
    rows = []
    for item in history:
        per_q = to_per_quintal(item.modalPrice, item.unit or unit)
        if per_q is None:
            raise ValueError(f"Unsupported price unit: {item.unit or unit}")
        rows.append(
            {
                "date": item.date,
                "minPrice": to_per_quintal(item.minPrice, item.unit or unit),
                "maxPrice": to_per_quintal(item.maxPrice, item.unit or unit),
                "modalPrice": per_q,
            }
        )
    return rows


def _recent_average_per_quintal(rows):
    if not rows:
        return None
    window = rows[-RECENT_WINDOW:]
    return float(np.mean([r["modalPrice"] for r in window]))


def _trend(predicted, recent_avg):
    if recent_avg is None or recent_avg <= 0:
        return "STABLE"
    ratio = predicted / recent_avg
    if ratio > 1.02:
        return "UP"
    if ratio < 0.98:
        return "DOWN"
    return "STABLE"


def _reliability(n_history, rmse, recent_avg, horizon_days=1):
    """Heuristic reliability in [0,1] — not a calibrated probability."""
    coverage = min(1.0, n_history / 60.0)
    if rmse and recent_avg:
        accuracy = max(0.0, 1.0 - (rmse / max(recent_avg, 1e-9)))
    else:
        accuracy = 0.6
    horizon_factor = max(0.5, 1.0 - 0.02 * (horizon_days - 1))
    score = accuracy * coverage * horizon_factor
    return round2(max(0.0, min(1.0, score)))


def _model_rmse():
    meta = model_service.get_metadata() or {}
    metrics = (meta.get("metrics") or {}).get("validation") or {}
    return metrics.get("rmse") or DEFAULT_RMSE


def predict_single(crop, market, state, district, target_date, unit, history):
    """Predict modal price for a single date. Returns a dict."""
    rows = _to_per_quintal_history(history, unit)
    if len(rows) < settings.min_history:
        raise ValueError(
            f"Insufficient historical data for {crop} at {market}. "
            f"Only {len(rows)} records available; at least {settings.min_history} are required."
        )

    feature_row = build_features_for_prediction(
        rows, crop, market, state, district, target_date
    )
    if feature_row.empty:
        raise ValueError(
            f"Insufficient historical data to build features for {crop} at {market}."
        )

    pipeline = model_service.get_model()
    predicted_per_q = float(pipeline.predict(feature_row)[0])
    predicted_per_q = max(0.0, predicted_per_q)

    recent_avg_per_q = _recent_average_per_quintal(rows)
    rmse_per_q = _model_rmse()

    reliability = _reliability(len(rows), rmse_per_q, recent_avg_per_q, horizon_days=1)

    # Expected range (~95% band from validation RMSE).
    band = 1.96 * rmse_per_q
    low = max(0.0, predicted_per_q - band)
    high = predicted_per_q + band

    meta = model_service.get_metadata() or {}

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
        "modelName": meta.get("modelNameShort", meta.get("modelName", "Crop Price Model")),
        "modelVersion": meta.get("version", "0.0.0"),
        "historyAvailable": len(rows),
    }
    logger.info(
        "Prediction: %s at %s on %s -> %s (%s)",
        crop,
        market,
        target_date,
        result["predictedPrice"],
        result["trend"],
    )
    return result


def forecast(crop, market, state, district, start_date, days, unit, history):
    """Recursive multi-day forecast. Each predicted day is appended to the
    history before predicting the next, so no future data is used."""
    rows = _to_per_quintal_history(history, unit)
    if len(rows) < settings.min_history:
        raise ValueError(
            f"Insufficient historical data for {crop} at {market}. "
            f"Only {len(rows)} records available; at least {settings.min_history} are required."
        )

    rmse_per_q = _model_rmse()
    predictions = []
    working = [dict(r) for r in rows]

    start = datetime.combine(start_date, datetime.min.time())
    for i in range(days):
        target = start + timedelta(days=i)
        feature_row = build_features_for_prediction(
            working, crop, market, state, district, target
        )
        if feature_row.empty:
            raise ValueError(
                f"Insufficient historical data to build features for {crop} at {market}."
            )
        pipeline = model_service.get_model()
        predicted_per_q = max(0.0, float(pipeline.predict(feature_row)[0]))

        predictions.append(
            {
                "date": target.strftime("%Y-%m-%d"),
                "predictedPrice": round2(from_per_quintal(predicted_per_q, unit)),
                "unit": unit,
            }
        )

        # Append the forecast as pseudo-history for the next recursion step.
        working.append(
            {
                "date": target.strftime("%Y-%m-%d"),
                "minPrice": predicted_per_q,
                "maxPrice": predicted_per_q,
                "modalPrice": predicted_per_q,
            }
        )

    meta = model_service.get_metadata() or {}
    recent_avg_per_q = _recent_average_per_quintal(rows)
    last_price_per_q = predictions[-1]["predictedPrice"]
    last_price_per_q = to_per_quintal(last_price_per_q, unit)

    return {
        "crop": crop,
        "market": market,
        "state": state,
        "district": district,
        "startDate": str(start_date),
        "days": days,
        "unit": unit,
        "forecast": predictions,
        "trend": _trend(last_price_per_q, recent_avg_per_q),
        "reliabilityScore": _reliability(len(rows), rmse_per_q, recent_avg_per_q, horizon_days=days),
        "modelName": meta.get("modelNameShort", meta.get("modelName", "Crop Price Model")),
        "modelVersion": meta.get("version", "0.0.0"),
        "historyAvailable": len(rows),
    }
