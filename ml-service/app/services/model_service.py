"""Model loading / management.

The model is loaded once at startup and cached. It is NOT reloaded for every
prediction request (performance requirement).
"""

import json
from threading import Lock

import joblib

from app.config import settings
from app.logging_config import logger

_lock = Lock()
_model = None
_preprocessor = None
_metadata = None


def _load():
    global _model, _preprocessor, _metadata
    if not settings.model_path.exists():
        raise FileNotFoundError(
            f"Model artifact not found at {settings.model_path}. "
            "Run `python -m training.train --export` first."
        )
    logger.info("Loading model from %s", settings.model_path)
    _model = joblib.load(settings.model_path)
    _preprocessor = joblib.load(settings.preprocessor_path)
    if settings.metadata_path.exists():
        _metadata = json.loads(settings.metadata_path.read_text(encoding="utf-8"))
    else:
        _metadata = {"modelName": "Unknown", "version": "0.0.0", "status": "unknown"}
    logger.info(
        "Model loaded: %s v%s", _metadata.get("modelName"), _metadata.get("version")
    )


def ensure_loaded():
    if _model is None:
        with _lock:
            if _model is None:
                _load()
    return _model


def get_model():
    return ensure_loaded()


def get_preprocessor():
    ensure_loaded()
    return _preprocessor


def get_metadata():
    ensure_loaded()
    return _metadata


def is_loaded():
    return _model is not None


def reload_model():
    """Reload artifacts after a retrain so the running service serves the new model."""
    global _model, _preprocessor, _metadata
    with _lock:
        _model = None
        _preprocessor = None
        _metadata = None
        _load()
    return _metadata
