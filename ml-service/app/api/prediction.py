from fastapi import APIRouter, HTTPException

from app.logging_config import logger
from app.schemas.prediction import (
    ForecastRequest,
    PredictRequest,
    WeatherPredictRequest,
)
from app.services import prediction_service, weather_prediction_service

router = APIRouter(prefix="/api/predictions", tags=["predictions"])


@router.post("/predict")
def predict(req: PredictRequest):
    try:
        result = prediction_service.predict_single(
            crop=req.crop,
            market=req.market,
            state=req.state,
            district=req.district,
            target_date=req.date,
            unit=req.unit,
            history=req.history,
        )
    except ValueError as exc:
        logger.warning("Prediction rejected: %s", exc)
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        logger.error("Model unavailable: %s", exc)
        raise HTTPException(status_code=503, detail="Model not available. Please train the model.") from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Prediction failed: %s", exc)
        raise HTTPException(status_code=500, detail="Prediction failed.") from exc

    return {"success": True, "prediction": result}


@router.post("/weather-predict")
def weather_predict(req: WeatherPredictRequest):
    """Weather-aware prediction using the separately stored Model B.

    Requires both price history and observed weather history (weather strictly
    before the target date). Returns 503 if the weather-aware model has not
    been trained, and 422 if there is insufficient price/weather history.
    """
    try:
        result = weather_prediction_service.predict_weather_single(
            crop=req.crop,
            market=req.market,
            state=req.state,
            district=req.district,
            target_date=req.date,
            unit=req.unit,
            history=req.history,
            weather_history=req.weatherHistory,
        )
    except ValueError as exc:
        logger.warning("Weather-aware prediction rejected: %s", exc)
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        logger.error("Weather-aware model unavailable: %s", exc)
        raise HTTPException(
            status_code=503,
            detail="Weather-aware model not available. Train it before requesting weather-aware predictions.",
        ) from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Weather-aware prediction failed: %s", exc)
        raise HTTPException(status_code=500, detail="Prediction failed.") from exc

    return {"success": True, "prediction": result}


@router.post("/forecast")
def forecast(req: ForecastRequest):
    try:
        result = prediction_service.forecast(
            crop=req.crop,
            market=req.market,
            state=req.state,
            district=req.district,
            start_date=req.startDate,
            days=req.days,
            unit=req.unit,
            history=req.history,
        )
    except ValueError as exc:
        logger.warning("Forecast rejected: %s", exc)
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        logger.error("Model unavailable: %s", exc)
        raise HTTPException(status_code=503, detail="Model not available. Please train the model.") from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Forecast failed: %s", exc)
        raise HTTPException(status_code=500, detail="Forecast failed.") from exc

    return {"success": True, "forecast": result}
