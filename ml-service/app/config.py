import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")


def _as_int(value, default):
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _as_float(value, default):
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


class Settings:
    def __init__(self):
        self.service_name = os.getenv("ML_SERVICE_NAME", "ml-service")
        self.host = os.getenv("ML_HOST", "0.0.0.0")
        self.port = _as_int(os.getenv("ML_PORT", "8000"), 8000)
        self.log_level = os.getenv("ML_LOG_LEVEL", "INFO").upper()

        self.mongo_uri = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017/agri_predict_ai")
        self.mongo_db = os.getenv("MONGODB_DB", "agri_predict_ai")

        self.model_path = BASE_DIR / os.getenv("ML_MODEL_PATH", "models/crop_price_model.joblib")
        self.preprocessor_path = BASE_DIR / os.getenv(
            "ML_PREPROCESSOR_PATH", "models/preprocessor.joblib"
        )
        self.metadata_path = BASE_DIR / os.getenv("ML_METADATA_PATH", "metadata/model_metadata.json")

        self.weather_models_dir = BASE_DIR / os.getenv(
            "ML_WEATHER_MODELS_DIR", "models/weather_comparison"
        )
        self.weather_collection = os.getenv(
            "ML_WEATHER_COLLECTION", "weatherrecords"
        )
        self.weather_dataset_path = BASE_DIR / os.getenv(
            "ML_WEATHER_DATASET_PATH", "datasets/price_weather.csv"
        )
        self.weather_min_rows = _as_int(os.getenv("ML_WEATHER_MIN_ROWS", "200"), 200)
        self.weather_model_version = os.getenv("ML_WEATHER_MODEL_VERSION", "1.0.0")

        self.dataset_path = BASE_DIR / os.getenv("ML_DATASET_PATH", "datasets/crop_prices.csv")
        self.clean_dataset_path = BASE_DIR / os.getenv(
            "ML_CLEAN_DATASET_PATH", "datasets/crop_prices_clean.csv"
        )
        self.reports_dir = BASE_DIR / os.getenv("ML_REPORTS_DIR", "reports")

        self.min_history = _as_int(os.getenv("ML_MIN_HISTORY", "30"), 30)
        self.train_ratio = _as_float(os.getenv("ML_TRAIN_RATIO", "0.70"), 0.70)
        self.validation_ratio = _as_float(os.getenv("ML_VALIDATION_RATIO", "0.15"), 0.15)
        self.random_state = _as_int(os.getenv("ML_RANDOM_STATE", "42"), 42)
        self.model_version = os.getenv("ML_MODEL_VERSION", "1.0.0")

        self.api_key = os.getenv("ML_SERVICE_API_KEY", "")

        # Phase 4A - data.gov.in ingestion pipeline
        self.data_gov_api_key = os.getenv("DATA_GOV_API_KEY", "")
        self.data_gov_base_url = os.getenv(
            "DATA_GOV_BASE_URL", "https://api.data.gov.in/resource"
        )
        self.data_gov_resource_id = os.getenv(
            "DATA_GOV_RESOURCE_ID", "9ef84268-d588-465a-a308-a864a43d0070"
        )
        self.data_gov_page_size = _as_int(os.getenv("DATA_GOV_PAGE_SIZE", "500"), 500)
        self.data_gov_max_retries = _as_int(os.getenv("DATA_GOV_MAX_RETRIES", "5"), 5)
        self.data_gov_timeout = _as_float(os.getenv("DATA_GOV_TIMEOUT", "30"), 30.0)
        self.data_gov_rate_delay = _as_float(os.getenv("DATA_GOV_RATE_DELAY", "0.4"), 0.4)

        self.pipeline_mongo_uri = os.getenv("MONGO_URI", "mongodb://127.0.0.1:27017")
        self.pipeline_mongo_db = os.getenv("MONGO_DATABASE", "agripredict")
        self.mandi_collection = os.getenv("MONGO_MANDI_COLLECTION", "mandi_prices")
        self.import_runs_collection = os.getenv(
            "MONGO_IMPORT_RUNS_COLLECTION", "data_import_runs"
        )
        self.invalid_collection = os.getenv(
            "MONGO_INVALID_COLLECTION", "mandi_prices_invalid"
        )
        self.import_batch_size = _as_int(os.getenv("IMPORT_BATCH_SIZE", "500"), 500)

        self.raw_data_dir = BASE_DIR / os.getenv("RAW_DATA_DIR", "data/raw")
        self.dataset_dir = BASE_DIR / os.getenv("DATASET_DIR", "dataset")


settings = Settings()
