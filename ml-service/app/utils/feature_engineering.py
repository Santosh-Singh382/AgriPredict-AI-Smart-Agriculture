"""Feature engineering for crop price prediction.

IMPORTANT DATA SCIENCE RULES:
  - Lags and rolling statistics are computed ONLY from past observations
    (shift-based), so no future information leaks into the features.
  - Calendar features (year/month/day/dow/weekOfYear/quarter) for a row are
    derived from that row's date, which is always known at inference time.
  - The same function `build_series_features` is used by both the training
    pipeline and the FastAPI inference path so encoding stays consistent.
"""

import numpy as np
import pandas as pd

from app.utils.seasons import crop_season

LAG_DAYS = [1, 3, 7, 14, 30]
ROLLING_MEAN_WINDOWS = [7, 14, 30]
ROLLING_STD_WINDOWS = [7, 30]

CALENDAR_FEATURES = ["year", "month", "day", "dayOfWeek", "weekOfYear", "quarter"]

PRICE_FEATURES = [
    "min_max_spread",
    "modal_min_difference",
    "modal_max_difference",
    "price_change_1d",
    "price_change_7d",
]

CATEGORICAL_FEATURES = ["crop", "market", "state", "district", "season"]

NUMERIC_FEATURES = (
    CALENDAR_FEATURES
    + [f"lag_{d}" for d in LAG_DAYS]
    + [f"rolling_mean_{w}" for w in ROLLING_MEAN_WINDOWS]
    + [f"rolling_std_{w}" for w in ROLLING_STD_WINDOWS]
    + PRICE_FEATURES
)

FEATURE_COLUMNS = NUMERIC_FEATURES + CATEGORICAL_FEATURES

TARGET_COLUMN = "modalPricePerQuintal"


def add_calendar_features(df, date_col="date"):
    """Add calendar features derived only from each row's own date."""
    dates = pd.to_datetime(df[date_col])
    df = df.copy()
    df["year"] = dates.dt.year
    df["month"] = dates.dt.month
    df["day"] = dates.dt.day
    df["dayOfWeek"] = dates.dt.dayofweek
    df["weekOfYear"] = dates.dt.isocalendar().week.astype(int)
    df["quarter"] = dates.dt.quarter
    return df


def add_season_column(df, crop_col="crop", date_col="date"):
    """Derive season from the crop mapping or the calendar month."""
    df = df.copy()
    months = pd.to_datetime(df[date_col]).dt.month
    df["season"] = [
        crop_season(crop, month)
        for crop, month in zip(df[crop_col], months, strict=False)
    ]
    return df


def build_series_features(df, include_target=True):
    """Build lag/rolling/price features per (crop, market) series.

    Args:
        df: DataFrame with columns [crop, market, state, district, date,
            modalPricePerQuintal, (minPricePerQuintal, maxPricePerQuintal)]
            sorted chronologically.
        include_target: if True, keeps the TARGET_COLUMN in the output.

    Returns:
        A copy of the input with all engineered features. Rows with
        insufficient history (leading NaNs) are dropped.
    """
    if df.empty:
        return df

    df = df.copy().sort_values(["crop", "market", "date"])
    df = add_calendar_features(df)
    df = add_season_column(df)

    series_groups = []
    for (crop, market), group in df.groupby(["crop", "market"], sort=False):
        g = group.sort_values("date").copy()

        for d in LAG_DAYS:
            g[f"lag_{d}"] = g["modalPricePerQuintal"].shift(d)

        # Rolling stats over PAST values only (shifted by one) so the current
        # row's target never leaks into its own features.
        for w in ROLLING_MEAN_WINDOWS:
            g[f"rolling_mean_{w}"] = g["modalPricePerQuintal"].rolling(w, min_periods=w).mean().shift(1)

        for w in ROLLING_STD_WINDOWS:
            g[f"rolling_std_{w}"] = g["modalPricePerQuintal"].rolling(w, min_periods=w).std().shift(1)

        g["min_max_spread"] = (g["maxPricePerQuintal"] - g["minPricePerQuintal"]).shift(1)
        g["modal_min_difference"] = (g["modalPricePerQuintal"] - g["minPricePerQuintal"]).shift(1)
        g["modal_max_difference"] = (g["maxPricePerQuintal"] - g["modalPricePerQuintal"]).shift(1)
        g["price_change_1d"] = g["modalPricePerQuintal"].diff(1).shift(1)
        g["price_change_7d"] = g["modalPricePerQuintal"].diff(7).shift(1)

        series_groups.append(g)

    result = pd.concat(series_groups, ignore_index=True)

    feature_cols = ["date"] + FEATURE_COLUMNS + ([TARGET_COLUMN] if include_target else [])
    result = result[feature_cols]
    result = result.replace([np.inf, -np.inf], np.nan)
    result = result.dropna()
    return result.reset_index(drop=True)


def build_features_for_prediction(history_rows, crop, market, state, district, target_date):
    """Build the exact feature row the model expects for a single prediction.

    Args:
        history_rows: list of dicts with keys date, minPrice, maxPrice,
            modalPrice, unit — all expressed in per-quintal values.
        crop, market, state, district: string identifiers.
        target_date: datetime/date of the day being predicted.

    Returns:
        A DataFrame with one row containing exactly FEATURE_COLUMNS.
    """
    if not history_rows:
        return pd.DataFrame(columns=FEATURE_COLUMNS)

    history = pd.DataFrame(history_rows)
    history["date"] = pd.to_datetime(history["date"])

    # Append a placeholder row for the target date; its price is unknown and
    # kept as NaN so lags/rolling statistics come only from real history.
    placeholder = pd.DataFrame(
        [{
            "date": pd.to_datetime(target_date),
            "minPricePerQuintal": np.nan,
            "maxPricePerQuintal": np.nan,
            "modalPricePerQuintal": np.nan,
            "crop": crop,
            "market": market,
            "state": state,
            "district": district,
        }]
    )

    history["crop"] = crop
    history["market"] = market
    history["state"] = state
    history["district"] = district
    history = history.rename(
        columns={
            "minPrice": "minPricePerQuintal",
            "maxPrice": "maxPricePerQuintal",
            "modalPrice": "modalPricePerQuintal",
        }
    )

    combined = pd.concat([history, placeholder], ignore_index=True)
    engineered = build_series_features(combined, include_target=False)

    if engineered.empty:
        return pd.DataFrame(columns=FEATURE_COLUMNS)

    # Select exactly the target-date row (the placeholder). Its price is
    # unknown, but all lag/rolling/price features were computed from history.
    target = engineered[engineered["date"] == pd.to_datetime(target_date)]
    target = target.drop(columns=["date"])
    if target.empty:
        return pd.DataFrame(columns=FEATURE_COLUMNS)
    return target.reset_index(drop=True)
