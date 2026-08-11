"""Weather-aware / price-only comparison model loading.

Loads the weather-comparison artifacts produced by
`training.train_comparison`:

  models/weather_comparison/
      comparison.json
      global/price_only/*
      global/weather_aware/*      <- used by weather-predict
      <State>/price_only/*
      <State>/weather_aware/*

The Phase 4 model (`model_service.py`) is left untouched as required.
Models are loaded once and cached; `reload()` is used after a retrain.
"""

import json
from threading import Lock

import joblib

from app.config import settings
from app.logging_config import logger

_lock = Lock()
_comparison = None
_global_models = {}  # "price_only" | "weather_aware" -> pipeline
_global_preprocessors = {}  # name -> dict
_global_metadata = {}
_state_artifacts = None


def _root():
    return settings.weather_models_dir


def _load_root():
    root = _root()
    if not (root / "comparison.json").exists():
        raise FileNotFoundError(
            "Weather comparison artifacts not found. Run "
            "`python -m training.train_comparison` (after backfilling historical "
            "weather into the backend cache) first."
        )
    return root


def _load_global():
    global _comparison, _global_models, _global_preprocessors, _global_metadata
    root = _load_root()
    _comparison = json.loads((root / "comparison.json").read_text(encoding="utf-8"))

    for name in ("price_only", "weather_aware"):
        folder = root / "global" / name
        _global_models[name] = joblib.load(folder / "model.joblib")
        _global_preprocessors[name] = joblib.load(folder / "preprocessor.joblib")
        if (folder / "metadata.json").exists():
            _global_metadata[name] = json.loads(
                (folder / "metadata.json").read_text(encoding="utf-8")
            )
        else:
            _global_metadata[name] = {"modelName": name, "version": "0.0.0"}
    logger.info(
        "Weather comparison models loaded: price_only + weather_aware "
        "(global) — improvement %.2f%%",
        _comparison.get("overall", {}).get("improvementPercent", 0),
    )


def _ensure():
    if _global_models:
        return
    with _lock:
        if not _global_models:
            _load_global()


def get_comparison():
    _ensure()
    return _comparison


def is_loaded():
    return bool(_global_models)


def get_weather_aware_model():
    _ensure()
    return _global_models["weather_aware"]


def get_weather_aware_preprocessor():
    _ensure()
    return _global_preprocessors["weather_aware"]


def get_weather_aware_metadata():
    _ensure()
    return _global_metadata.get("weather_aware", {})


def get_price_only_model():
    _ensure()
    return _global_models["price_only"]


def get_price_only_preprocessor():
    _ensure()
    return _global_preprocessors["price_only"]


def get_price_only_metadata():
    _ensure()
    return _global_metadata.get("price_only", {})


def get_state_artifacts():
    """Return per-state model metadata for the admin dashboard.

    Returns a dict keyed by state name with {priceOnly, weatherAware,
    status} entries plus the global pair.
    """
    global _state_artifacts
    root = _root()
    _ensure()

    def read_meta(folder):
        meta_path = folder / "metadata.json"
        if meta_path.exists():
            return json.loads(meta_path.read_text(encoding="utf-8"))
        return None

    result = {
        "global": {
            "priceOnly": read_meta(root / "global" / "price_only"),
            "weatherAware": read_meta(root / "global" / "weather_aware"),
        }
    }
    for state_dir in sorted(root.iterdir()):
        if not state_dir.is_dir() or state_dir.name == "global":
            continue
        po = read_meta(state_dir / "price_only")
        wa = read_meta(state_dir / "weather_aware")
        if po is None and wa is None:
            continue
        result[state_dir.name] = {
            "priceOnly": po,
            "weatherAware": wa,
            "modelName": (wa or {}).get("modelName") or (po or {}).get("modelName"),
        }
    _state_artifacts = result
    return result


def reload():
    """Reload comparison artifacts after a retrain."""
    global _comparison, _global_models, _global_preprocessors, _global_metadata, _state_artifacts
    with _lock:
        _comparison = None
        _global_models = {}
        _global_preprocessors = {}
        _global_metadata = {}
        _state_artifacts = None
    get_comparison()
    return _comparison