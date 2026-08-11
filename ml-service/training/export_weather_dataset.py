"""Export a weather-joined training dataset for the price-vs-weather comparison.

Reads the clean price CSV and the historical weather cache from MongoDB,
attaches every weather feature to each price row (same location + calendar
day) and writes `datasets/price_weather.csv`.

The CSV keeps the original price columns plus the WEATHER_FEATURES columns so
reviewers can confirm that weather values are genuine aligned observations
rather than synthetic numbers.

Run:  python -m training.export_weather_dataset
"""

import argparse
import sys
from pathlib import Path

import pandas as pd

from app.config import settings
from app.logging_config import logger
from app.utils.preprocessing import clean_dataset, load_dataset
from app.weather.weather_features import (
    WEATHER_FEATURES,
    build_location_weather_features,
    load_historical_weather,
    merge_weather_features,
)

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))


def build_price_weather_dataset(clean_df, weather_feature_df):
    """Combine a clean price frame with pre-computed location weather features."""
    return merge_weather_features(clean_df, weather_feature_df)


def export_weather_dataset(output_path=None):
    from pymongo import MongoClient

    client = MongoClient(settings.mongo_uri, serverSelectionTimeoutMS=5000)
    try:
        weather_df = load_historical_weather(client, settings.mongo_db)
    finally:
        client.close()
    logger.info("Historical weather records loaded: %d", len(weather_df))

    weather_feature_df = build_location_weather_features(weather_df)
    logger.info("Weather feature days built: %d", len(weather_feature_df))

    raw = load_dataset(settings.dataset_path)
    clean, _ = clean_dataset(raw)
    combined = build_price_weather_dataset(clean, weather_feature_df)

    out_path = output_path or settings.weather_dataset_path
    out_path.parent.mkdir(parents=True, exist_ok=True)
    combined.to_csv(out_path, index=False)

    n_with_weather = int(combined[WEATHER_FEATURES[0]].notna().sum())
    logger.info(
        "Weather dataset written to %s (%d rows, %d with weather features)",
        out_path,
        len(combined),
        n_with_weather,
    )
    return combined


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export price+weather dataset.")
    parser.add_argument("--output", type=str, default=None, help="Output CSV path")
    args = parser.parse_args()
    export_weather_dataset(args.output)