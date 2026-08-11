from fastapi import APIRouter, Depends, Header, HTTPException

from app.config import settings
from app.logging_config import logger
from app.services import model_service

router = APIRouter(prefix="/api/training", tags=["training"])


def require_api_key(x_api_key: str = Header(default="")):
    if not settings.api_key or x_api_key != settings.api_key:
        raise HTTPException(status_code=401, detail="Invalid or missing API key.")


@router.post("/retrain", dependencies=[Depends(require_api_key)])
def retrain():
    """Retrain the model: validate, preprocess, train, evaluate, select best,
    save artifacts and refresh the in-memory model."""
    try:
        from training.train import run_training

        logger.info("Retrain requested by admin")
        metadata = run_training(re_export=True)
        model_service.reload_model()
        logger.info("Retrain complete: %s v%s", metadata.get("modelName"), metadata.get("version"))
        return {"success": True, "data": metadata}
    except FileNotFoundError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Retrain failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Retrain failed: {exc}") from exc
