"""Model A (price-only) vs Model B (price + weather) comparison training.

Trains two XGBoost pipelines on the SAME chronologically-split rows that have
both price history and weather history, evaluates them on the SAME test set,
and reports whether weather features actually improve predictions.

Artifacts are stored under:
  models/weather_comparison/
      comparison.json
      global/price_only/*        (used by the FastAPI weather-predict endpoint)
      global/weather_aware/*     (used by the FastAPI weather-predict endpoint)
      <State>/price_only/*
      <State>/weather_aware/*

Run:  python -m training.train_comparison
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from app.config import settings
from app.logging_config import logger
from app.utils.feature_engineering import (
    CATEGORICAL_FEATURES,
    FEATURE_COLUMNS,
    NUMERIC_FEATURES,
    build_series_features,
)
from app.utils.preprocessing import clean_dataset, load_dataset
from app.weather.weather_features import (
    WEATHER_FEATURES,
    build_location_weather_features,
    load_historical_weather,
    merge_weather_features,
)
from training.evaluate import evaluate_predictions
from training.train import chronological_split

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

TARGET_COL = "modalPricePerQuintal"


def _build_preprocessor(feature_cols, numeric_with_weather):
    """Pipeline preprocessor: impute+scale numerics, one-hot categories.

    `feature_cols` is the ordered list used to locate numeric vs categorical
    columns. `numeric_with_weather` is the exact numeric list (including any
    weather columns) that the ColumnTransformer scales.
    """
    categorical = [c for c in feature_cols if c in CATEGORICAL_FEATURES]
    transformer = ColumnTransformer(
        transformers=[
            (
                "num",
                Pipeline(
                    [
                        ("imputer", SimpleImputer(strategy="median")),
                        ("scaler", StandardScaler()),
                    ]
                ),
                numeric_with_weather,
            ),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical),
        ]
    )
    return transformer


def _xgb_pipeline(preprocessor):
    from xgboost import XGBRegressor

    return Pipeline(
        [
            ("pre", preprocessor),
            (
                "model",
                XGBRegressor(
                    n_estimators=300,
                    max_depth=6,
                    learning_rate=0.05,
                    subsample=0.8,
                    colsample_bytree=0.8,
                    random_state=settings.random_state,
                    n_jobs=-1,
                ),
            ),
        ]
    )


def _fit_and_evaluate(X_train, y_train, X_valid, y_valid, X_test, y_test, feature_cols, numeric_with_weather):
    pipeline = _xgb_pipeline(_build_preprocessor(feature_cols, numeric_with_weather))
    pipeline.fit(X_train, y_train)
    metrics = {
        "train": evaluate_predictions(y_train, pipeline.predict(X_train)),
        "validation": evaluate_predictions(y_valid, pipeline.predict(X_valid)),
        "test": evaluate_predictions(y_test, pipeline.predict(X_test)),
    }
    return pipeline, metrics


def _run_comparison(df, feature_price_cols, numeric_price_cols):
    """Train price-only vs weather-aware on `df` (already feature-merged).

    Returns (price_only_artifacts, weather_aware_artifacts, comparison_dict).
    """
    weather_cols = [c for c in WEATHER_FEATURES if c in df.columns]
    numeric_with_weather = numeric_price_cols + weather_cols

    overlap = df.dropna(subset=[d for d in weather_cols if d.startswith("weather_temp")] + ["weather_rain_lag1"])
    # Only rows that genuinely have prior-price features AND prior weather.
    overlap = overlap[overlap["lag_1"].notna()]

    feature_cols = feature_price_cols
    feature_cols_a = [c for c in feature_cols]
    feature_cols_b = feature_cols_a + weather_cols

    train_df, valid_df, test_df = chronological_split(
        overlap, settings.train_ratio, settings.validation_ratio
    )

    X_tr_a, y_tr = train_df[feature_cols_a], train_df[TARGET_COL]
    X_va_a, _ = valid_df[feature_cols_a], valid_df[TARGET_COL]
    X_te_a, y_te = test_df[feature_cols_a], test_df[TARGET_COL]

    X_tr_b = train_df[feature_cols_b]
    X_va_b = valid_df[feature_cols_b]
    X_te_b = test_df[feature_cols_b]

    price_pipeline, price_metrics = _fit_and_evaluate(
        X_tr_a, y_tr, X_va_a, valid_df[TARGET_COL], X_te_a, y_te,
        feature_cols_a, numeric_price_cols,
    )
    weather_pipeline, weather_metrics = _fit_and_evaluate(
        X_tr_b, y_tr, X_va_b, valid_df[TARGET_COL], X_te_b, y_te,
        feature_cols_b, numeric_with_weather,
    )

    rmse_a = price_metrics["test"]["rmse"]
    rmse_b = weather_metrics["test"]["rmse"]
    improvement = round((rmse_a - rmse_b) / rmse_a * 100.0, 2) if rmse_a else 0.0

    comparison = {
        "rows": int(len(overlap)),
        "split": {
            "train": int(len(train_df)),
            "validation": int(len(valid_df)),
            "test": int(len(test_df)),
        },
        "priceOnly": price_metrics,
        "weatherAware": weather_metrics,
        "improvementPercent": improvement,
        "weatherFeatures": weather_cols,
    }
    return price_pipeline, weather_pipeline, comparison


def _save_artifacts(scope, scope_name, model_type, pipeline, comparison, feature_cols, numeric, weather_cols, extra_meta):
    models_dir = settings.weather_models_dir
    folder = models_dir / "global" if scope == "global" else models_dir / scope_name
    folder = folder / ("price_only" if model_type == "price_only" else "weather_aware")
    folder.mkdir(parents=True, exist_ok=True)

    metrics = comparison["priceOnly"] if model_type == "price_only" else comparison["weatherAware"]
    dataset_version = extra_meta.get("datasetVersion", "")
    metadata = {
        "modelName": "XGBoost Price Predictor (Price Only)" if model_type == "price_only"
        else "XGBoost Price Predictor (Weather Aware)",
        "modelNameShort": "Price Only" if model_type == "price_only" else "Weather Aware",
        "modelVersion": settings.weather_model_version,
        "scope": scope,
        "state": scope_name if scope == "state" else None,
        "modelType": model_type,
        "target": "modalPrice (per quintal)",
        "trainingDate": datetime.now(timezone.utc).isoformat(),
        "trainingRecords": int(comparison["rows"]),
        "features": feature_cols,
        "weatherFeatures": weather_cols,
        "datasetVersion": dataset_version,
        "status": "active",
        "metrics": metrics,
    }

    joblib.dump(pipeline, folder / "model.joblib")
    joblib.dump(
        {
            "preprocessor": pipeline.named_steps["pre"],
            "feature_columns": feature_cols,
            "numeric_features": numeric,
            "categorical_features": [c for c in feature_cols if c in CATEGORICAL_FEATURES],
            "weather_features": weather_cols,
        },
        folder / "preprocessor.joblib",
    )
    (folder / "metadata.json").write_text(
        json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    logger.info("Saved %s (%s) -> %s", model_type, scope_name, folder)
    return metadata


def run_comparison_training(dataset_path=None, re_export=False):
    logger.info("=== Weather-aware comparison training started ===")

    if re_export:
        from training.export_weather_dataset import export_weather_dataset

        export_weather_dataset(settings.weather_dataset_path)

    raw_path = Path(dataset_path) if dataset_path else settings.dataset_path
    if not raw_path.exists():
        raise FileNotFoundError(
            f"Price dataset not found at {raw_path}. Run `python -m training.export_dataset` first."
        )

    from pymongo import MongoClient

    client = MongoClient(settings.mongo_uri, serverSelectionTimeoutMS=5000)
    try:
        weather_df = load_historical_weather(client, settings.mongo_db)
    finally:
        client.close()
    logger.info("Historical weather records loaded: %d", len(weather_df))
    weather_feature_df = build_location_weather_features(weather_df)

    raw = load_dataset(raw_path)
    clean, report = clean_dataset(raw)
    featured_price = build_series_features(clean, include_target=True)
    featured = merge_weather_features(featured_price, weather_feature_df)

    dataset_version = report.get("generatedAt", "").replace(":", "").replace("-", "")[:14]
    weather_cols = [c for c in WEATHER_FEATURES if c in featured.columns]
    logger.info(
        "Featured rows: %d, with weather (temp/rain): %d",
        len(featured),
        int(featured[["weather_temp_lag1", "weather_rain_lag1"]].notna().all(axis=1).sum()),
    )
    if featured.empty:
        raise FileNotFoundError(
            "No overlapping rows available. Backfill historical weather for the "
            "price markets first (backend admin backfill), then retry."
        )

    price_cols = [c for c in FEATURE_COLUMNS if c in featured.columns]
    numeric_price_cols = [c for c in NUMERIC_FEATURES if c in price_cols]

    # --- Global comparison + artifacts (FastAPI weather-predict uses the global models) ---
    global_price_pipe, global_weather_pipe, global_comparison = _run_comparison(
        featured, price_cols, numeric_price_cols
    )
    _save_artifacts(
        "global", None, "price_only", global_price_pipe, global_comparison,
        price_cols, numeric_price_cols, weather_cols, {"datasetVersion": dataset_version},
    )
    global_meta = _save_artifacts(
        "global", None, "weather_aware", global_weather_pipe, global_comparison,
        price_cols + weather_cols, numeric_price_cols + weather_cols, weather_cols,
        {"datasetVersion": dataset_version},
    )

    # --- Per-state comparison + artifacts ---
    per_state = {}
    for state, group in featured.groupby("state", sort=False):
        if len(group) < settings.weather_min_rows:
            logger.info("State %s skipped (only %d rows, min %d)", state, len(group), settings.weather_min_rows)
            per_state[state] = {"rows": int(len(group)), "skipped": "insufficient rows"}
            continue
        try:
            price_pipe, weather_pipe, comparison = _run_comparison(
                group, price_cols, numeric_price_cols
            )
            comparison["status"] = "trained"
            _save_artifacts(
                "state", state, "price_only", price_pipe, comparison,
                price_cols, numeric_price_cols, weather_cols, {"datasetVersion": dataset_version},
            )
            _save_artifacts(
                "state", state, "weather_aware", weather_pipe, comparison,
                price_cols + weather_cols, numeric_price_cols + weather_cols, weather_cols,
                {"datasetVersion": dataset_version},
            )
        except Exception as exc:  # noqa: BLE001
            logger.exception("State %s comparison failed: %s", state, exc)
            comparison = {"rows": int(len(group)), "error": str(exc)}
        per_state[state] = comparison

    comparison_payload = {
        "modelName": "Weather-Aware Price Prediction Comparison",
        "modelVersion": settings.weather_model_version,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "trainingDate": datetime.now(timezone.utc).isoformat(),
        "datasetVersion": dataset_version,
        "weatherRecords": int(len(weather_df)),
        "featuredRows": int(len(featured)),
        "weatherFeatures": weather_cols,
        "global": global_comparison,
        "perState": per_state,
        "overall": {
            "priceOnlyRMSE": global_comparison["priceOnly"]["test"]["rmse"],
            "weatherAwareRMSE": global_comparison["weatherAware"]["test"]["rmse"],
            "improvementPercent": global_comparison["improvementPercent"],
            "weatherAwareModelPath": str(settings.weather_models_dir / "global/weather_aware/model.joblib"),
            "summary": (
                "Weather-aware model outperforms price-only"
                if global_comparison["improvementPercent"] > 0
                else "Weather features did not improve predictions in this evaluation"
            ),
        },
    }
    settings.weather_models_dir.mkdir(parents=True, exist_ok=True)
    (settings.weather_models_dir / "comparison.json").write_text(
        json.dumps(comparison_payload, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    logger.info(
        "Comparison saved. Global RMSE price-only=%.2f weather-aware=%.2f improvement=%.2f%%",
        global_comparison["priceOnly"]["test"]["rmse"],
        global_comparison["weatherAware"]["test"]["rmse"],
        global_comparison["improvementPercent"],
    )
    logger.info("=== Weather-aware comparison training finished ===")
    return comparison_payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train price-only vs weather-aware models.")
    parser.add_argument("--dataset", type=str, default=None, help="Path to a price dataset CSV")
    parser.add_argument("--export", action="store_true", help="Export the weather dataset first")
    args = parser.parse_args()
    try:
        payload = run_comparison_training(dataset_path=args.dataset, re_export=args.export)
        print(json.dumps(payload, indent=2, default=str))
    except Exception as exc:  # noqa: BLE001
        logger.exception("Comparison training failed: %s", exc)
        sys.exit(1)