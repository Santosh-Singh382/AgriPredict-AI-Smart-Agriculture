# AgriPredict AI — ML Price Prediction Service

FastAPI-based machine learning service that trains crop market price prediction
models and serves them to the AgriPredict AI Node.js backend.

The service stays **independent** from the Node.js backend:

- It reads historical mandi data directly from MongoDB (`cropprices`) during training/export.
- The Express backend is the only component that talks to it — the React frontend never calls it directly.
- The model is loaded **once at startup** and cached, not reloaded per request.
- Since Phase 5 it also trains a **price-only vs weather-aware** model comparison
  and serves weather-aware predictions without ever leaking future weather.

---

## Table of Contents

- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Python Setup](#python-setup)
- [Environment Variables](#environment-variables)
- [Dataset Preparation](#dataset-preparation)
- [Training](#training)
- [Evaluation](#evaluation)
- [EDA Reports](#eda-reports)
- [Running the Service](#running-the-service)
- [API Examples](#api-examples)
- [Weather-Aware Prediction (Phase 5)](#weather-aware-prediction-phase-5)
- [Model Structure & Versioning](#model-structure--versioning)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)

---

## Architecture

```
React (client)
   |
   v
Node.js / Express (server)  --HTTP/JSON-->  FastAPI ML service (this repo)
                                                |
                                                v
                                       Trained model artifacts (joblib)
                                                |
                                                v
                                  Historical dataset (MongoDB cropprices)
```

## Project Structure

```
ml-service/
├── app/
│   ├── main.py                    # FastAPI app entry point
│   ├── config.py                  # Environment-driven settings
│   ├── logging_config.py          # Structured logging setup
│   ├── api/
│   │   ├── health.py              # GET /health
│   │   ├── model.py               # GET /api/model/info
│   │   ├── prediction.py          # POST /api/predictions/predict | /forecast
│   │   ├── training.py            # POST /api/training/retrain (API key protected)
│   │   └── weather.py             # GET /api/weather/models | POST /api/weather/train (API key protected)
│   ├── schemas/
│   │   └── prediction.py          # Pydantic request/response models (incl. WeatherPredictRequest)
│   ├── services/
│   │   ├── model_service.py       # Model loading/caching + reload after retrain
│   │   ├── prediction_service.py  # Single prediction + recursive multi-day forecast
│   │   ├── weather_prediction_service.py  # Leakage-safe weather-aware prediction
│   │   └── weather_model_service.py       # Weather comparison training/caching
│   ├── weather/
│   │   └── weather_features.py    # Weather lag/rolling feature builder (shift-by-one)
│   └── utils/
│       ├── preprocessing.py       # Cleaning, validation, data-quality report
│       ├── feature_engineering.py # Calendar/lag/rolling/price features
│       ├── seasons.py             # Kharif / Rabi / Zaid season detection
│       └── units.py               # Per-quintal normalisation helpers
├── training/
│   ├── train.py                   # End-to-end training pipeline
│   ├── evaluate.py                # MAE / RMSE / R² / MAPE metrics
│   ├── eda.py                     # Exploratory analysis + charts
│   ├── export_dataset.py          # Mongo -> CSV export
│   ├── export_weather_dataset.py  # Mongo prices + weather -> CSV (leakage-safe)
│   └── train_comparison.py        # Train price-only vs weather-aware models
├── models/
│   ├── crop_price_model.joblib    # Deployed model (pipeline)
│   ├── preprocessor.joblib        # Preprocessing pipeline + feature config
│   └── weather_comparison/        # Phase 5 comparison artifacts (separate dir)
├── metadata/
│   └── model_metadata.json        # Versioning + metrics + data-quality info
├── datasets/                      # CSV snapshots used for training
├── reports/                       # Data-quality report + EDA charts
├── tests/                         # pytest suite
├── .env.example
└── requirements.txt
```

## Python Setup

Requires **Python 3.11+**. The code is developed and tested on 3.11–3.13.

```bash
cd ml-service

# Create and activate a virtual environment
python -m venv .venv
source .venv/bin/activate        # Linux / macOS
.venv\Scripts\activate           # Windows (PowerShell)

# Install dependencies
pip install -r requirements.txt
```

## Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable                    | Default                                     | Description                                        |
|-----------------------------|---------------------------------------------|----------------------------------------------------|
| `ML_SERVICE_NAME`           | `ml-service`                                | Service name reported by `/health`                 |
| `ML_HOST` / `ML_PORT`       | `0.0.0.0` / `8000`                          | Bind address and port                              |
| `ML_LOG_LEVEL`              | `INFO`                                      | Logging level                                      |
| `MONGODB_URI`               | `mongodb://127.0.0.1:27017/agri_predict_ai` | Mongo used for dataset export                      |
| `MONGODB_DB`                | `agri_predict_ai`                           | Database name                                      |
| `ML_MODEL_PATH`             | `models/crop_price_model.joblib`            | Deployed model artifact                            |
| `ML_PREPROCESSOR_PATH`      | `models/preprocessor.joblib`                | Preprocessing pipeline artifact                    |
| `ML_METADATA_PATH`          | `metadata/model_metadata.json`              | Model metadata / versioning file                   |
| `ML_DATASET_PATH`           | `datasets/crop_prices.csv`                  | Raw dataset CSV                                    |
| `ML_CLEAN_DATASET_PATH`     | `datasets/crop_prices_clean.csv`            | Cleaned dataset CSV                                |
| `ML_REPORTS_DIR`            | `reports`                                   | Data-quality report + charts output                |
| `ML_MIN_HISTORY`            | `30`                                        | Min records required for a prediction (per crop/market) |
| `ML_TRAIN_RATIO`            | `0.70`                                      | Chronological training split                       |
| `ML_VALIDATION_RATIO`       | `0.15`                                      | Chronological validation split                     |
| `ML_RANDOM_STATE`           | `42`                                        | Random seed                                        |
| `ML_MODEL_VERSION`          | `1.0.0`                                     | Version stamped into metadata                      |
| `ML_SERVICE_API_KEY`        | *(empty)*                                   | API key required for `POST /api/training/retrain` and the weather train/model endpoints |
| `ML_WEATHER_MODELS_DIR`     | `models/weather_comparison`                 | Directory for price-only vs weather-aware artifacts |
| `ML_WEATHER_COLLECTION`     | `weatherrecords`                            | Mongo collection with cached weather records       |
| `ML_WEATHER_DATASET_PATH`   | `datasets/price_weather.csv`                | Weather-augmented training CSV                     |
| `ML_WEATHER_MIN_ROWS`       | `200`                                       | Min rows required before weather models can train  |
| `ML_WEATHER_MODEL_VERSION`  | `1.0.0`                                     | Version stamped into weather comparison metadata   |

> **Security:** never commit a real `.env`. The API key must match
> `ML_SERVICE_API_KEY` in `server/.env` so the Node.js backend can trigger retraining.

## Dataset Preparation

The `cropprices` collection (created in Phase 3) is exported to a flat CSV.

```bash
# Export the latest data from MongoDB
python -m training.export_dataset
```

The export maps Phase 3 field names onto the training schema:

| Phase 3 (Mongo) | Training CSV column |
|-----------------|---------------------|
| `crop.name`     | `crop`              |
| `crop.variety`  | `variety`           |
| `market.name`   | `market`            |
| `market.state`  | `state`             |
| `market.district` | `district`        |
| `date`          | `date`              |
| `minPrice`      | `minPrice`          |
| `maxPrice`      | `maxPrice`          |
| `modalPrice`    | `modalPrice`        |
| `unit`          | `unit`              |

### Data cleaning

Every cleaning step is logged and reported — nothing is silently deleted. The
pipeline:

1. Removes duplicates (`crop`, `market`, `date`, `unit`).
2. Rejects rows with missing crop/market identifiers.
3. Rejects invalid/impossible dates (before year 2000 or in the future).
4. Rejects unsupported units.
5. Rejects negative prices or rows violating `min <= modal <= max`.
6. Normalises all prices to per-quintal values.
7. Flags (but keeps) IQR-based outliers per crop/market.
8. Sorts chronologically.

The report is written to `reports/data_quality_report.json`:

```json
{
  "totalRecords": 13140,
  "validRecords": 13140,
  "invalidRecords": 0,
  "missingValues": 0,
  "duplicateRecords": 0,
  "outliers": 0,
  "invalidRows": []
}
```

## Training

```bash
# Export the latest Mongo data first, then train
python -m training.train --export

# Or train against an existing CSV snapshot
python -m training.train --dataset datasets/crop_prices.csv

# Override the model version
python -m training.train --export --version 1.1.0
```

The pipeline:

1. Exports / loads the dataset.
2. Cleans + validates + writes the data-quality report.
3. Engineers features (see below).
4. **Chronologically** splits 70% train / 15% validation / 15% test — no random split, no future leakage.
5. Trains **Naive Baseline**, **Linear Regression**, **Random Forest**, **XGBoost**.
6. Selects the best model by **lowest validation RMSE** with an overfitting guard
   (warns if `validation RMSE > 1.6 × training RMSE`).
7. Refits on train+validation, evaluates on the held-out test set.
8. Saves `models/crop_price_model.joblib`, `models/preprocessor.joblib` and
   `metadata/model_metadata.json`.

### Feature engineering (no leakage)

- **Calendar:** `year, month, day, dayOfWeek, weekOfYear, quarter`
- **Lags:** `lag_1, lag_3, lag_7, lag_14, lag_30`
- **Rolling (past values only):** `rolling_mean_7/14/30`, `rolling_std_7/30`
- **Price:** `min_max_spread, modal_min_difference, modal_max_difference, price_change_1d, price_change_7d`
- **Categorical:** `crop, market, state, district, season`

Lags/rolling statistics use `shift()` so a row's target never appears in its own
features. The **same** feature builder is used for training and inference.

### Season detection

`app/utils/seasons.py` maps crops to seasons using a configurable mapping
(e.g. `wheat → Rabi`, `rice → Kharif`) and falls back to the Indian calendar
(Jun–Oct Kharif, Oct–Mar Rabi, Apr–May Zaid).

## Evaluation

Metrics (MAE, RMSE, R², MAPE) are computed per split and logged during
training, then stored in `metadata/model_metadata.json`.

```json
{
  "modelName": "XGBoost Crop Price Predictor",
  "modelNameShort": "XGBoost",
  "version": "1.0.0",
  "metrics": {
    "validation": { "mae": 12.5, "rmse": 18.4, "r2": 0.91, "mape": 3.5 },
    "test": { "mae": 13.2, "rmse": 19.1, "r2": 0.90, "mape": 3.7 }
  }
}
```

## EDA Reports

```bash
python -m training.eda
```

Writes charts to `reports/`:

- `price_distribution.png` — distribution of modal prices
- `monthly_trend.png`, `yearly_trend.png` — price trends over time
- `crop_wise_average.png`, `market_wise_average.png` — average prices
- `seasonal_trend.png` — seasonality
- `min_max_modal.png` — min vs max vs modal spread
- `volatility.png` — price volatility

## Running the Service

```bash
uvicorn app.main:app --reload --port 8000
```

The model is loaded once at startup. If no model is found, the service starts
but prediction endpoints return `503 Model not available` until you run
`python -m training.train`.

## API Examples

### Health

```bash
curl http://localhost:8000/health
```

```json
{ "status": "ok", "service": "ml-service" }
```

### Model information

```bash
curl http://localhost:8000/api/model/info
```

### Single-day prediction

```bash
curl -X POST http://localhost:8000/api/predictions/predict \
  -H "Content-Type: application/json" \
  -d '{
    "crop": "Wheat",
    "market": "Amritsar Mandi",
    "state": "Punjab",
    "district": "Amritsar",
    "date": "2026-08-15",
    "unit": "Quintal",
    "history": [ { "date": "2026-08-14", "minPrice": 2300, "maxPrice": 2500, "modalPrice": 2400, "unit": "Quintal" } ]
  }'
```

```json
{
  "success": true,
  "prediction": {
    "crop": "Wheat",
    "market": "Amritsar Mandi",
    "state": "Punjab",
    "district": "Amritsar",
    "date": "2026-08-15",
    "predictedPrice": 2450.0,
    "unit": "Quintal",
    "trend": "UP",
    "reliabilityScore": 0.86,
    "recentAverage": 2400.0,
    "expectedRange": [2280.0, 2620.0],
    "modelName": "XGBoost",
    "modelVersion": "1.0.0",
    "historyAvailable": 70
  }
}
```

> The `history` array is supplied by the Node.js backend from the Mongo
> `cropprices` collection. `reliabilityScore` is a **Prediction Reliability**
> heuristic (validation error, coverage, horizon), **not** a calibrated
> probability.

### Multi-day forecast (7 / 15 / 30 days)

```bash
curl -X POST http://localhost:8000/api/predictions/forecast \
  -H "Content-Type: application/json" \
  -d '{ "crop": "Wheat", "market": "Amritsar Mandi", "state": "Punjab",
        "district": "Amritsar", "startDate": "2026-08-15", "days": 7, "unit": "Quintal", "history": [...] }'
```

```json
{
  "success": true,
  "forecast": {
    "crop": "Wheat",
    "market": "Amritsar Mandi",
    "startDate": "2026-08-15",
    "days": 7,
    "unit": "Quintal",
    "forecast": [
      { "date": "2026-08-15", "predictedPrice": 2450.0, "unit": "Quintal" },
      { "date": "2026-08-16", "predictedPrice": 2455.0, "unit": "Quintal" }
    ],
    "trend": "UP",
    "reliabilityScore": 0.82
  }
}
```

### Retraining (admin, API key protected)

```bash
curl -X POST http://localhost:8000/api/training/retrain \
  -H "X-API-Key: <ML_SERVICE_API_KEY>"
```

## Weather-Aware Prediction (Phase 5)

The weather system in the Node.js backend caches real weather records
(`current`, `forecast`, `historical` kinds) into the Mongo `weatherrecords`
collection. This service consumes that collection to answer two questions:

1. **Does weather improve the price model?** — it trains a price-only model
   (Model A) and a price+weather model (Model B) on the same chronological
   splits and reports the honest improvement (or lack of it).
2. **What is the weather-aware prediction?** — a leakage-safe prediction that
   uses only weather recorded **before** the target date.

### No data leakage

Weather features are built with a **shift-by-one rule** on the weather calendar:

| Feature | Definition |
|---------|------------|
| `weather_temp_lag1`   | temperature 1 day before the price date |
| `weather_humidity_lag1` | humidity 1 day before the price date |
| `weather_wind_lag1`   | wind speed 1 day before the price date |
| `weather_rain_lag1`   | rainfall 1 day before the price date |
| `weather_rain_lag7_sum` | total rainfall days 7→1 before the price date |
| `weather_rain_lag30_sum` | total rainfall days 30→1 before the price date |

A prediction for date **D** never uses weather from **D** or later — so a rain
spike on D can influence the prediction for D+1 but never for D itself.

### Train the comparison

```bash
# 1. Backfill historical weather in the Node backend first
#    (POST /api/admin/weather/backfill) so weatherrecords has data.

# 2. Export prices joined with leakage-safe weather features
python -m training.export_weather_dataset

# 3. Train + evaluate both models
python -m training.train_comparison
```

Training reports per-model `mae` / `rmse` / `r2` / `mape` on train, validation
and test splits, plus the global and per-state improvement of Model B over
Model A. Artifacts are written under `models/weather_comparison/` — the Phase 4
model at `models/crop_price_model.joblib` is never touched.

### Endpoints

| Method | Endpoint               | Auth | Description |
|--------|------------------------|------|-------------|
| GET    | `/api/weather/models`  | X-API-Key | Comparison metadata (`comparison` + `models`) or a clear "not trained yet" response |
| POST   | `/api/weather/train`   | X-API-Key | Re-export weather dataset and retrain both models |
| POST   | `/api/predictions/weather-predict` | — | Weather-aware prediction (`crop`, `market`, `date`, `priceHistory`, `weatherHistory`) |

`POST /api/predictions/weather-predict` returns `422` when there is not enough
price or weather history for the crop/market/date (fewer than `ML_MIN_HISTORY`
price rows, fewer than 30 weather days, or all weather after the target date).
The Node backend maps this to `weatherAwarePrediction.available: false` rather
than failing the whole request.

## Model Structure & Versioning

- `models/crop_price_model.joblib` — the deployed model (a scikit-learn/XGBoost `Pipeline`).
- `models/preprocessor.joblib` — a dict with the fitted preprocessor and the
  exact feature column lists, guaranteeing training/inference parity.
- `metadata/model_metadata.json` — versioning and audit trail:
  `modelName`, `version`, `target`, `trainingDate`, `trainingRecords`,
  `features`, `metrics`, `datasetVersion`, `split`, `dataQuality`, `status`.

The service reads metadata at startup and refreshes it after a retrain via
`model_service.reload_model()` — no restart required.

## Testing

```bash
cd ml-service
pytest -q
```

The suite covers the FastAPI health/prediction/forecast endpoints, insufficient
history, unknown crop, API-key protection, feature-engineering correctness, and
the weather-aware flow: leakage-safe lag features, per-location isolation,
prediction guards (`422` for insufficient price/weather history, weather only
after the target, unknown crop) and a successful weather-aware prediction.

## Troubleshooting

| Symptom | Likely cause / fix |
|---------|--------------------|
| `Model artifact not found` at startup | Run `python -m training.train` first. |
| `Dataset not found` | Run `python -m training.export_dataset` or pass `--dataset`. |
| `Unsupported price unit` | Prices must use `Quintal`, `Kilogram` or `Tonne`. |
| Predictions return `422` | Fewer than `ML_MIN_HISTORY` records for that crop/market. |
| Retrain returns `401` | `X-API-Key` header missing or wrong key. |
| Forecast is `422` | `days` out of range (must be 1–30). |
| `weather-predict` returns `422` | Not enough price history, < 30 weather days, or weather exists only after the target date. Backfill more historical weather and retry. |
| Weather models say "not trained yet" | Run `python -m training.export_weather_dataset` then `python -m training.train_comparison` (needs weatherrecords populated). |
| MongoDB connection errors during export | Check `MONGODB_URI` / `MONGODB_DB` and that Mongo is running. |
| Port 8000 already in use | Change `ML_PORT` or stop the other process. |
| Node backend gets `503`/`504` | Service down (`503`) or slow/timed out (`504` — raise `ML_SERVICE_TIMEOUT` in `server/.env`). |
