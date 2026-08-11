"""API smoke tests against the FastAPI app using TestClient."""

import os

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.main import app

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATASET = os.path.join(PROJECT_ROOT, "datasets", "crop_prices.csv")


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def wheat_history():
    df = pd.read_csv(DATASET)
    df["date"] = pd.to_datetime(df["date"])
    sub = df[(df["crop"] == "Wheat") & (df["market"] == "Amritsar Mandi")]
    sub = sub.sort_values("date").tail(60)
    return [
        {
            "date": row.date.strftime("%Y-%m-%d"),
            "minPrice": row.minPrice,
            "maxPrice": row.maxPrice,
            "modalPrice": row.modalPrice,
            "unit": row.unit,
        }
        for row in sub.itertuples()
    ]


def make_payload(history):
    return {
        "crop": "Wheat",
        "market": "Amritsar Mandi",
        "state": "Punjab",
        "district": "Amritsar",
        "date": "2026-08-15",
        "unit": "Quintal",
        "history": history,
    }


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_root(client):
    r = client.get("/")
    assert r.status_code == 200


def test_model_info(client):
    r = client.get("/api/model/info")
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["modelName"]
    assert data["version"]
    assert data["status"] == "active"


def test_predict(client, wheat_history):
    r = client.post("/api/predictions/predict", json=make_payload(wheat_history))
    assert r.status_code == 200
    body = r.json()
    assert body["success"] is True
    pred = body["prediction"]
    assert pred["predictedPrice"] > 0
    assert pred["trend"] in {"UP", "DOWN", "STABLE"}
    assert 0 <= pred["reliabilityScore"] <= 1
    assert pred["date"] == "2026-08-15"


def test_predict_insufficient_history(client, wheat_history):
    r = client.post(
        "/api/predictions/predict",
        json=make_payload(wheat_history[:10]),
    )
    assert r.status_code == 422


def test_predict_unknown_crop_no_history(client):
    payload = make_payload([])
    payload["crop"] = "Dragon Fruit"
    payload["market"] = "Unknown Mandi"
    r = client.post("/api/predictions/predict", json=payload)
    assert r.status_code == 422


def test_forecast(client, wheat_history):
    payload = make_payload(wheat_history)
    payload["startDate"] = "2026-08-15"
    payload["days"] = 7
    r = client.post("/api/predictions/forecast", json=payload)
    assert r.status_code == 200
    forecast = r.json()["forecast"]["forecast"]
    assert len(forecast) == 7
    assert all(p["predictedPrice"] > 0 for p in forecast)
    assert forecast[0]["date"] == "2026-08-15"


def test_retrain_requires_api_key(client):
    r = client.post("/api/training/retrain")
    assert r.status_code == 401
