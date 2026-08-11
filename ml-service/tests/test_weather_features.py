"""Weather feature tests.

The critical guarantee tested here: weather features for a price row dated D
are built ONLY from weather observed strictly before D (no future-data
leakage), and features are computed per location (never joined across markets).
"""

import numpy as np
import pandas as pd

from app.weather.weather_features import (
    WEATHER_RAIN_LAG1_COL,
    WEATHER_RAIN_LAG30_COL,
    WEATHER_RAIN_LAG7_COL,
    WEATHER_TEMP_COL,
    build_location_weather_features,
    build_weather_features_for_prediction,
    merge_weather_features,
)


def make_weather_df(n=40, start="2026-01-01", location=("Punjab", "Amritsar", "Amritsar Mandi")):
    dates = pd.date_range(start, periods=n, freq="D")
    state, district, market = location
    return pd.DataFrame(
        {
            "state": [state] * n,
            "district": [district] * n,
            "market": [market] * n,
            "date": dates,
            "temperature": np.arange(n, dtype=float),
            "humidity": np.arange(n, dtype=float) + 50,
            "rainfall": np.array([1.0] * (n - 1) + [50.0]),  # a big rain spike on the last day
            "windSpeed": np.arange(n, dtype=float) + 5,
            "condition": ["Clear sky"] * n,
        }
    )


def test_weather_lag1_uses_only_the_previous_day():
    wf = build_location_weather_features(make_weather_df())
    row = wf.iloc[5]
    # Feature at day 5 = temperature observed on day 4 (index 4), NOT day 5.
    assert row[WEATHER_TEMP_COL] == 4.0
    # First day has no previous weather observation.
    assert pd.isna(wf.iloc[0][WEATHER_TEMP_COL])


def test_weather_rain_features_do_not_leak_the_spike():
    wf = build_location_weather_features(make_weather_df())
    last = wf.iloc[len(wf) - 1]
    # The 50mm spike falls ON the last day, so it must NOT appear in any
    # feature of that day.
    assert last[WEATHER_RAIN_LAG1_COL] == 1.0
    assert last[WEATHER_RAIN_LAG7_COL] == 7.0
    assert last[WEATHER_RAIN_LAG30_COL] == 30.0


def test_weather_rain_lag1_carries_the_spike_to_the_next_day():
    wf = build_location_weather_features(make_weather_df())
    assert pd.isna(wf.iloc[0][WEATHER_RAIN_LAG1_COL])
    # Day 1's lag1 = day 0's rainfall.
    assert wf.iloc[1][WEATHER_RAIN_LAG1_COL] == 1.0


def test_features_are_computed_per_location():
    a = make_weather_df(n=10, location=("Punjab", "Amritsar", "Amritsar Mandi"))
    b = make_weather_df(n=10, location=("Maharashtra", "Pune", "Pune Market Yard"))
    b["rainfall"] = 999.0
    wf = build_location_weather_features(pd.concat([a, b], ignore_index=True))

    pune = wf[wf["market"] == "Pune Market Yard"]
    amritsar = wf[wf["market"] == "Amritsar Mandi"]
    # Pune rows carry Pune weather, never Amritsar values.
    assert (pune[WEATHER_RAIN_LAG1_COL].iloc[1:] == 999.0).all()
    assert (amritsar[WEATHER_RAIN_LAG1_COL].iloc[1:] == 1.0).all()


def test_merge_weather_features_joins_on_location_and_date():
    price_df = pd.DataFrame(
        {
            "state": ["Punjab"] * 3,
            "district": ["Amritsar"] * 3,
            "market": ["Amritsar Mandi"] * 3,
            "date": pd.date_range("2026-01-03", periods=3, freq="D"),
            "modalPrice": [100, 101, 102],
        }
    )
    weather_df = build_location_weather_features(make_weather_df())
    merged = merge_weather_features(price_df, weather_df)
    assert len(merged) == 3
    # The date 2026-01-03 exists in the weather series, so its feature is real.
    assert merged.loc[0, WEATHER_TEMP_COL] == weather_df.iloc[2][WEATHER_TEMP_COL]
    # Joining with an empty weather frame leaves NaN, never invented values.
    empty_merged = merge_weather_features(price_df, pd.DataFrame())
    assert empty_merged[WEATHER_TEMP_COL].isna().all()


def test_prediction_features_ignore_future_weather():
    rows = [
        {"date": f"2026-01-{i:02d}", "temperature": float(i), "rainfall": 1.0}
        for i in range(1, 31)
    ]
    target = "2026-01-31"
    vals = build_weather_features_for_prediction(rows, target)
    assert vals is not None
    assert vals[WEATHER_TEMP_COL] == 30.0  # the last observation before target
    assert vals[WEATHER_RAIN_LAG1_COL] == 1.0


def test_prediction_features_exclude_target_day_and_later():
    rows = [
        {"date": "2026-01-10", "temperature": 10.0},
        {"date": "2026-01-20", "temperature": 20.0},
        # On-target and future rows must be ignored even if "observed".
        {"date": "2026-01-31", "temperature": 999.0},
        {"date": "2026-02-01", "temperature": 1000.0},
    ]
    vals = build_weather_features_for_prediction(rows, "2026-01-31")
    assert vals[WEATHER_TEMP_COL] == 20.0


def test_prediction_features_return_none_without_prior_weather():
    assert build_weather_features_for_prediction([], "2026-01-31") is None
    # Only future observations => nothing known before the target.
    rows = [{"date": "2026-02-01", "temperature": 25.0}]
    assert build_weather_features_for_prediction(rows, "2026-01-31") is None
