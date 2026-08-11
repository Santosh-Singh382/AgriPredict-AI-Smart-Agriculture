from fastapi import APIRouter, HTTPException

from app.services import model_service

router = APIRouter(tags=["model"])


@router.get("/api/model/info")
def model_info():
    try:
        meta = model_service.get_metadata()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"success": True, "data": meta}
