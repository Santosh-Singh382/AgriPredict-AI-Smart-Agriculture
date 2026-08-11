"""Weather-aware prediction API tests.

The success path is made deterministic by stubbing the weather-model artifact
loader (the weather-aware model may not have been trained yet in a fresh
checkout); the 422 data-validation paths exercise the real service logic.
"""

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.main import app

TARGET = "2026-08-15"


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def price_history(days=60):
    start = pd.Timestamp("2026-01-01")
    return [
        {
            "date": (start + pd.Timedelta(days=i)).strftime("%Y-%m-%d"),
            "minPrice": 2000.0,
            "maxPrice": 2200.0,
            "modalPrice": 2100.0 + i,
            "unit": "Quintal",
        }
        for i in range(days)
    ]


def weather_history(days=30):
    start = pd.Timestamp("2026-06-01")
    return [
        {
            "date": (start + pd.Timedelta(days=i)).strftime("%Y-%m-%d"),
            "temperature": 28.0 + i,
            "humidity": 70.0,
            "rainfall": 2.0,
            "windSpeed": 12.0,
        }
        for i in range(days)
    ]


def make_payload(price_rows, weather_rows):
    return {
        "crop": "Wheat",
        "market": "Amritsar Mandi",
        "state": "Punjab",
        "district": "Amritsar",
        "date": TARGET,
        "unit": "Quintal",
        "history": price_rows,
        "weatherHistory": weather_rows,
    }


def test_weather_predict_insufficient_price_history(client):
    r = client.post("/api/predictions/weather-predict", json=make_payload(price_history(10), weather_history()))
    assert r.status_code == 422
    assert "Insufficient historical data" in r.json()["detail"]


def test_weather_predict_insufficient_weather_history(client):
    r = client.post("/api/predictions/weather-predict", json=make_payload(price_history(), []))
    assert r.status_code == 422
    assert "Insufficient historical weather" in r.json()["detail"]


def test_weather_predict_weather_only_after_target(client):
    rows = [
        {"date": "2026-08-20", "temperature": 30.0},
        {"date": "2026-08-25", "temperature": 31.0},
    ]
    r = client.post("/api/predictions/weather-predict", json=make_payload(price_history(), rows))
    assert r.status_code == 422
    assert "Insufficient historical weather" in r.json()["detail"]


def test_weather_predict_unknown_crop_no_history(client):
    payload = make_payload([], weather_history())
    payload["crop"] = "Dragon Fruit"
    payload["market"] = "Unknown Mandi"
    r = client.post("/api/predictions/weather-predict", json=payload)
    assert r.status_code == 422


class _FakePipeline:
    def predict(self, frame):
        return np.array([2500.0])


def test_weather_predict_success_with_stubbed_model(client, monkeypatch):
    props = {
        "feature_columns": [WEATHER_TEMP_COL],
        "weather_features": [WEATHER_TEMP_COL],
    }
    meta = {
        "modelName": "XGBoost Price Predictor (Weather Aware)",
        "modelVersion": "9.9.9",
        "metrics": {"test": {"rmse": 100.0}},
    }

    monkeypatch.setattr(
        "app.services.weather_prediction_service.weather_model_service.get_weather_aware_preprocessor",
        lambda: props,
    )
    monkeypatch.setattr(
        "app.services.weather_prediction_service.weather_model_service.get_weather_aware_model",
        lambda: _FakePipeline(),
    )
    monkeypatch.setattr(
        "app.services.weather_prediction_service.weather_model_service.get_weather_aware_metadata",
        lambda: meta,
    )
    monkeypatch.setattr(
        "app.services.weather_prediction_service.weather_model_service.get_comparison",
        lambda: {"overall": {"improvementPercent": 5.0}},
    )

    r = client.post(
        "/api/predictions/weather-predict",
        json=make_payload(price_history(), weather_history()),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["success"] is True
    pred = body["prediction"]
    assert pred["predictedPrice"] == 2500.0
    assert pred["modelType"] == "weatherAware"
    assert pred["modelVersion"] == "9.9.9"
    assert pred["trend"] in {"UP", "DOWN", "STABLE"}
    assert pred["weatherHistoryAvailable"] == len(weather_history())
    assert WEATHER_TEMP_COL in pred["weatherFeatures"]


from app.weather.weather_features import WEATHER_TEMP_COL  # noqa: E402
