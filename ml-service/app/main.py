"""FastAPI application entry point.

Run:  uvicorn app.main:app --reload --port 8000
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import health, model, prediction, training, weather
from app.config import settings
from app.logging_config import logger
from app.services import model_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        model_service.ensure_loaded()
    except FileNotFoundError:
        logger.warning(
            "No trained model found. Prediction endpoints will return 503 "
            "until `python -m training.train --export` is run."
        )
    yield


app = FastAPI(
    title="AgriPredict AI - ML Price Prediction Service",
    description="Machine learning service for crop market price prediction.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(model.router)
app.include_router(prediction.router)
app.include_router(training.router)
app.include_router(weather.router)


@app.get("/")
def root():
    return {"service": settings.service_name, "status": "running"}
