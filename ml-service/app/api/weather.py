"""Weather-model admin endpoints.

- GET  /api/weather/models  -> price-only vs weather-aware comparison + per-state artifacts
- POST /api/weather/train   -> (re)train price-only vs weather-aware comparison (X-API-Key)
"""

from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException

from app.config import settings
from app.logging_config import logger
from app.services import weather_model_service

router = APIRouter(prefix="/api/weather", tags=["weather-model"])


def require_api_key(x_api_key: str = Header(default="")):
    if not settings.api_key or x_api_key != settings.api_key:
        raise HTTPException(status_code=401, detail="Invalid or missing API key.")


@router.get("/models")
def get_models():
    """Return the stored Model A vs Model B comparison and artifact listing."""
    try:
        comparison = weather_model_service.get_comparison()
        state_artifacts = weather_model_service.get_state_artifacts()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Failed to read weather comparison: %s", exc)
        raise HTTPException(status_code=500, detail="Could not load weather model information.") from exc

    return {
        "success": True,
        "data": {
            "comparison": comparison,
            "models": state_artifacts,
        },
    }


@router.post("/train", dependencies=[Depends(require_api_key)])
def train(state: Optional[str] = None, re_export: bool = True):
    """Train price-only vs weather-aware models and refresh caches.

    `state` is accepted for API compatibility but the comparison is always
    trained globally AND per-state (states with sufficient real data).
    """
    try:
        from training.train_comparison import run_comparison_training

        logger.info("Weather comparison retrain requested (state=%s)", state or "all")
        payload = run_comparison_training(re_export=re_export)
        weather_model_service.reload()
        return {"success": True, "data": payload}
    except FileNotFoundError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Weather comparison retrain failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Weather model retrain failed: {exc}") from exc