"""End-to-end training pipeline.

Steps:
  1. Export dataset from MongoDB (or load a CSV snapshot).
  2. Clean and validate the dataset; write the data-quality report.
  3. Run feature engineering.
  4. Chronologically split into train / validation / test (70/15/15).
  5. Train: Naive baseline, Linear Regression, Random Forest, XGBoost.
  6. Evaluate on the validation set; select the best model by RMSE
     (with an overfitting guard against training RMSE).
  7. Save the selected model, preprocessing pipeline, metadata and metrics.

Run:  python -m training.train [--export] [--dataset path] [--version X.Y.Z]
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
from sklearn.linear_model import LinearRegression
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
from app.utils.preprocessing import clean_dataset, load_dataset, save_report
from training.evaluate import evaluate_predictions

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))


class NaiveBaseline:
    """Baseline: predict the most recent observed price (lag_1).

    This is the standard benchmark for time-series forecasting. Any model
    that cannot beat it on validation RMSE is not worth deploying.
    """

    name = "Naive Baseline"

    def fit(self, X, y):
        return self

    def predict(self, X):
        return X["lag_1"].astype(float).to_numpy()


def chronological_split(df, train_ratio=0.7, validation_ratio=0.15):
    """Split by date so future data never leaks into training."""
    df = df.sort_values("date").reset_index(drop=True)
    n = len(df)
    train_end = int(n * train_ratio)
    valid_end = int(n * (train_ratio + validation_ratio))
    return (
        df.iloc[:train_end].copy(),
        df.iloc[train_end:valid_end].copy(),
        df.iloc[valid_end:].copy(),
    )


def build_preprocessor():
    numeric = StandardScaler()
    categorical = OneHotEncoder(handle_unknown="ignore", sparse_output=False)
    transformer = ColumnTransformer(
        transformers=[
            ("num", numeric, NUMERIC_FEATURES),
            ("cat", categorical, CATEGORICAL_FEATURES),
        ]
    )
    return transformer


def train_model(model_name, model, X_train, y_train, X_valid, y_valid):
    model.fit(X_train, y_train)
    train_pred = model.predict(X_train)
    valid_pred = model.predict(X_valid)
    train_metrics = evaluate_predictions(y_train, train_pred)
    valid_metrics = evaluate_predictions(y_valid, valid_pred)
    return {
        "model": model,
        "model_name": model_name,
        "train": train_metrics,
        "validation": valid_metrics,
        "validation_rmse": valid_metrics["rmse"],
    }


def run_training(dataset_path=None, model_version=None, re_export=False):
    logger.info("=== Training pipeline started ===")

    # 1. Dataset acquisition
    if re_export:
        from training.export_dataset import export_dataset

        export_dataset(dataset_path or settings.dataset_path)

    raw_path = Path(dataset_path) if dataset_path else settings.dataset_path
    if not raw_path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {raw_path}. Run `python -m training.export_dataset` first "
            "or pass --export."
        )

    # 2. Clean + validate + quality report
    raw = load_dataset(raw_path)
    clean, report = clean_dataset(raw)
    save_report(report, settings.reports_dir / "data_quality_report.json")
    clean.to_csv(settings.clean_dataset_path, index=False)

    # 3. Feature engineering
    featured = build_series_features(clean, include_target=True)
    logger.info("Featured rows: %d", len(featured))

    # 4. Chronological split
    train_df, valid_df, test_df = chronological_split(
        featured, settings.train_ratio, settings.validation_ratio
    )
    logger.info(
        "Split: train=%d valid=%d test=%d",
        len(train_df),
        len(valid_df),
        len(test_df),
    )

    feature_cols = [c for c in FEATURE_COLUMNS if c in featured.columns]
    target_col = "modalPricePerQuintal"

    X_train, y_train = train_df[feature_cols], train_df[target_col]
    X_valid, y_valid = valid_df[feature_cols], valid_df[target_col]
    X_test, y_test = test_df[feature_cols], test_df[target_col]

    # 5. Train candidate models
    candidates = [
        train_model("Naive Baseline", NaiveBaseline(), X_train, y_train, X_valid, y_valid),
        train_model(
            "Linear Regression",
            Pipeline(
                [
                    ("pre", build_preprocessor()),
                    ("model", LinearRegression()),
                ]
            ),
            X_train,
            y_train,
            X_valid,
            y_valid,
        ),
        train_model(
            "Random Forest",
            Pipeline(
                [
                    ("pre", build_preprocessor()),
                    ("model", __import__("sklearn.ensemble", fromlist=["RandomForestRegressor"]).RandomForestRegressor(
                        n_estimators=200, max_depth=12, random_state=settings.random_state, n_jobs=-1
                    )),
                ]
            ),
            X_train,
            y_train,
            X_valid,
            y_valid,
        ),
        train_model(
            "XGBoost",
            Pipeline(
                [
                    ("pre", build_preprocessor()),
                    ("model", __import__("xgboost", fromlist=["XGBRegressor"]).XGBRegressor(
                        n_estimators=300,
                        max_depth=6,
                        learning_rate=0.05,
                        subsample=0.8,
                        colsample_bytree=0.8,
                        random_state=settings.random_state,
                        n_jobs=-1,
                    )),
                ]
            ),
            X_train,
            y_train,
            X_valid,
            y_valid,
        ),
    ]

    for c in candidates:
        v = c["validation"]
        logger.info(
            "%-18s val_mae=%-9s val_rmse=%-9s val_r2=%s  (train_rmse=%s)",
            c["model_name"],
            v["mae"],
            v["rmse"],
            v["r2"],
            c["train"]["rmse"],
        )

    # 6. Model selection: lowest validation RMSE with overfitting guard
    candidates.sort(key=lambda c: c["validation_rmse"])
    best = candidates[0]
    train_rmse = best["train"]["rmse"]
    valid_rmse = best["validation"]["rmse"]
    if train_rmse and valid_rmse > train_rmse * 1.6:
        logger.warning(
            "Best model shows signs of overfitting (train_rmse=%.2f valid_rmse=%.2f)",
            train_rmse,
            valid_rmse,
        )

    # Refit best model on train+validation for final artifact, then test.
    combined_df = pd.concat([train_df, valid_df], ignore_index=True)
    X_combined, y_combined = combined_df[feature_cols], combined_df[target_col]
    best["model"].fit(X_combined, y_combined)
    test_metrics = evaluate_predictions(y_test, best["model"].predict(X_test))

    logger.info("Selected model: %s", best["model_name"])
    logger.info("Test metrics: %s", test_metrics)

    # 7. Persist artifacts
    settings.model_path.parent.mkdir(parents=True, exist_ok=True)
    settings.metadata_path.parent.mkdir(parents=True, exist_ok=True)

    preprocessor = build_preprocessor()
    preprocessor.fit(pd.concat([X_train, X_valid], ignore_index=True))

    joblib.dump(best["model"], settings.model_path)
    joblib.dump(
        {
            "preprocessor": preprocessor,
            "feature_columns": feature_cols,
            "numeric_features": NUMERIC_FEATURES,
            "categorical_features": CATEGORICAL_FEATURES,
        },
        settings.preprocessor_path,
    )

    dataset_version = report.get("generatedAt", "").replace(":", "").replace("-", "")[:14]
    version = model_version or settings.model_version

    metadata = {
        "modelName": best["model_name"] + " Crop Price Predictor",
        "modelNameShort": best["model_name"],
        "version": version,
        "target": "modalPrice (per quintal)",
        "trainingDate": datetime.now(timezone.utc).isoformat(),
        "trainingRecords": int(report["validRecords"]),
        "featuredRows": int(len(featured)),
        "features": feature_cols,
        "datasetVersion": dataset_version,
        "status": "active",
        "split": {
            "train": int(len(train_df)),
            "validation": int(len(valid_df)),
            "test": int(len(test_df)),
        },
        "metrics": {
            "validation": best["validation"],
            "test": test_metrics,
        },
        "dataQuality": {
            "total": report["totalRecords"],
            "valid": report["validRecords"],
            "invalid": report["invalidRecords"],
            "duplicates": report["duplicateRecords"],
            "outliers": report["outliers"],
        },
    }
    settings.metadata_path.write_text(
        json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    logger.info("Artifacts saved: %s, %s, %s", settings.model_path, settings.preprocessor_path, settings.metadata_path)
    logger.info("=== Training pipeline finished ===")
    return metadata


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train crop price prediction models.")
    parser.add_argument("--export", action="store_true", help="Re-export dataset from MongoDB first")
    parser.add_argument("--dataset", type=str, default=None, help="Path to a dataset CSV")
    parser.add_argument("--version", type=str, default=None, help="Model version override")
    args = parser.parse_args()

    try:
        meta = run_training(
            dataset_path=args.dataset,
            model_version=args.version,
            re_export=args.export,
        )
        print(json.dumps(meta, indent=2, default=str))
    except Exception as exc:  # noqa: BLE001
        logger.exception("Training failed: %s", exc)
        sys.exit(1)
