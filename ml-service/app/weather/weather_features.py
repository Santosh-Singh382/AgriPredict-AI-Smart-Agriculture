"""Weather-derived features for crop price prediction.

DATA SCIENCE RULES (same leakage-safe policy as price features):
  - Weather features for a price row dated D are computed ONLY from weather
    observed strictly BEFORE D (shift-by-one on the *weather* calendar), so
    the weather on the day being predicted never leaks into its features.
  - Features are computed per location (state/district/market) on a complete
    daily weather series, then merged onto price rows by date. Price rows that
    fall on dates with no prior weather simply get NaN (imputed at training).
  - The same functions are reused by training, dataset export and the FastAPI
    inference path so the encoding stays consistent.
"""

import numpy as np
import pandas as pd

WEATHER_TEMP_COL = "weather_temp_lag1"
WEATHER_HUMIDITY_COL = "weather_humidity_lag1"
WEATHER_WIND_COL = "weather_wind_lag1"
WEATHER_RAIN_LAG1_COL = "weather_rain_lag1"
WEATHER_RAIN_LAG7_COL = "weather_rain_lag7_sum"
WEATHER_RAIN_LAG30_COL = "weather_rain_lag30_sum"

WEATHER_FEATURES = [
    WEATHER_TEMP_COL,
    WEATHER_RAIN_LAG1_COL,
    WEATHER_HUMIDITY_COL,
    WEATHER_WIND_COL,
    WEATHER_RAIN_LAG7_COL,
    WEATHER_RAIN_LAG30_COL,
]

_LOCATION_COLS = ["state", "district", "market"]
_DATE_COL = "date"


def _day_temperature(row):
    """Preferred temperature: observed max, falling back to observed mean."""
    if pd.notna(row.get("maxTemperature")):
        return row["maxTemperature"]
    return row.get("temperature")


def load_historical_weather(mongo_client, db_name, collection=None):
    """Load historical weather records from the backend's weather cache.

    Only records with kind == 'historical' are used (real observations fetched
    from the weather provider, backfilled into the Mongo cache).

    Returns a DataFrame with columns:
        state, district, market, date, temperature, humidity, rainfall,
        windSpeed, condition, latitude, longitude
    """
    from app.config import settings

    collection = collection or settings.weather_collection
    db = mongo_client[db_name]
    rows = []
    cursor = db[collection].find({"kind": "historical"})
    for doc in cursor:
        rows.append(
            {
                "state": doc.get("state"),
                "district": doc.get("district"),
                "market": doc.get("market"),
                "date": doc.get("forecastDate"),
                "temperature": _day_temperature(doc),
                "humidity": doc.get("humidity"),
                "rainfall": doc.get("rainfall"),
                "windSpeed": doc.get("windSpeed"),
                "condition": doc.get("condition") or "",
                "latitude": doc.get("latitude"),
                "longitude": doc.get("longitude"),
            }
        )
    if not rows:
        return pd.DataFrame(
            columns=_LOCATION_COLS + ["date", "temperature", "humidity", "rainfall", "windSpeed", "condition"]
        )
    df = pd.DataFrame(rows)
    df[_DATE_COL] = pd.to_datetime(df[_DATE_COL], errors="coerce")
    df = df.dropna(subset=[_DATE_COL])
    return df


def build_location_weather_features(weather_df):
    """Compute weather lag/sum features per location on the weather calendar.

    Returns a DataFrame with columns:
        state, district, market, date, <WEATHER_FEATURES...>
    Each feature for a given calendar day D uses only weather from days < D.
    """
    if weather_df.empty:
        cols = _LOCATION_COLS + [_DATE_COL] + WEATHER_FEATURES
        return pd.DataFrame(columns=cols)

    weather_df = weather_df.copy()
    weather_df[_DATE_COL] = pd.to_datetime(weather_df[_DATE_COL])

    groups = []
    for (state, district, market), group in weather_df.groupby(
        _LOCATION_COLS, sort=False
    ):
        g = group.sort_values(_DATE_COL).copy()
        g = g.drop_duplicates(subset=[_DATE_COL], keep="last")

        temp = g.get("temperature").astype(float).shift(1)
        hum = g.get("humidity").astype(float).shift(1)
        wind = g.get("windSpeed").astype(float).shift(1)
        rain = g.get("rainfall").astype(float)
        rain_lag1 = rain.shift(1)
        rain_lag7 = rain.rolling(7, min_periods=7).sum().shift(1)
        rain_lag30 = rain.rolling(30, min_periods=30).sum().shift(1)

        g[WEATHER_TEMP_COL] = temp
        g[WEATHER_RAIN_LAG1_COL] = rain_lag1
        g[WEATHER_HUMIDITY_COL] = hum
        g[WEATHER_WIND_COL] = wind
        g[WEATHER_RAIN_LAG7_COL] = rain_lag7
        g[WEATHER_RAIN_LAG30_COL] = rain_lag30

        keep = _LOCATION_COLS + [_DATE_COL] + WEATHER_FEATURES
        groups.append(g[keep])

    result = pd.concat(groups, ignore_index=True)
    result = result.replace([np.inf, -np.inf], np.nan)
    return result.sort_values(_LOCATION_COLS + [_DATE_COL]).reset_index(drop=True)


def merge_weather_features(price_df, weather_feature_df):
    """Left-join weather features onto a featured price frame.

    price_df must contain [state, district, market, date]. The join is on
    (state, district, market, date) so every price row receives the weather
    features of its own location and calendar day (or NaN if unavailable).
    """
    if price_df.empty or weather_feature_df.empty:
        price_df = price_df.copy()
        for c in WEATHER_FEATURES:
            price_df[c] = np.nan
        return price_df

    left = price_df.copy()
    left[_DATE_COL] = pd.to_datetime(left[_DATE_COL])
    joined = pd.merge(
        left,
        weather_feature_df,
        on=_LOCATION_COLS + [_DATE_COL],
        how="left",
        suffixes=("", ""),
    )
    for c in WEATHER_FEATURES:
        if c not in joined.columns:
            joined[c] = np.nan
    return joined


def build_weather_features_for_prediction(weather_history_rows, target_date):
    """Build the exact weather feature row a weather-aware model expects.

    Args:
        weather_history_rows: list of dicts with keys date, temperature,
            humidity, rainfall, windSpeed (observed daily weather observations
            for the location, in chronological order — all strictly before the
            target date).
        target_date: the day being predicted (must be after all rows).

    Returns:
        A dict of WEATHER_FEATURES -> float|None computed only from
        observations strictly before target_date, or None if no weather
        history is available at all.
    """
    if not weather_history_rows:
        return None

    rows = []
    for item in weather_history_rows:
        try:
            rows.append(
                {
                    "date": pd.to_datetime(_get(item, "date")),
                    "temperature": _safe_float(_get(item, "temperature"))
                    if _get(item, "temperature") is not None
                    else _get(item, "maxTemperature"),
                    "humidity": _safe_float(_get(item, "humidity")),
                    "rainfall": _safe_float(_get(item, "rainfall")),
                    "windSpeed": _safe_float(_get(item, "windSpeed")),
                }
            )
        except (ValueError, TypeError):
            continue
    if not rows:
        return None

    target = pd.Timestamp(target_date)
    wf = pd.DataFrame(rows).dropna(subset=["date"])
    wf = wf[wf["date"] < target]
    if wf.empty:
        return None
    wf = wf.sort_values("date").drop_duplicates(subset=["date"], keep="last")

    temp = wf["temperature"].astype(float) if "temperature" in wf else None
    hum = wf["humidity"].astype(float) if "humidity" in wf else None
    wind = wf["windSpeed"].astype(float) if "windSpeed" in wf else None
    rain = wf["rainfall"].astype(float) if "rainfall" in wf else None

    def take_last(vals):
        if vals is None or vals.empty or vals.iloc[-1] is None:
            return None
        v = vals.iloc[-1]
        return None if pd.isna(v) else float(v)

    def roll_sum(vals, window):
        if vals is None or len(vals) < window:
            return None
        total = vals.iloc[-window:].sum()
        return None if pd.isna(total) else float(total)

    return {
        WEATHER_TEMP_COL: take_last(temp),
        WEATHER_RAIN_LAG1_COL: take_last(rain),
        WEATHER_HUMIDITY_COL: take_last(hum),
        WEATHER_WIND_COL: take_last(wind),
        WEATHER_RAIN_LAG7_COL: roll_sum(rain, 7),
        WEATHER_RAIN_LAG30_COL: roll_sum(rain, 30),
    }


def _safe_float(value):
    try:
        return float(value)
    except (ValueError, TypeError):
        return None


def _get(item, key):
    """Read a key from a dict or an attribute from a pydantic model."""
    if isinstance(item, dict):
        return item.get(key)
    return getattr(item, key, None)