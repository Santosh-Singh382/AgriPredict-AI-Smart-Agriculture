"""Tests for feature engineering, especially that no target leakage occurs
and that the single-row inference path produces valid features."""

import numpy as np
import pandas as pd
import pytest

from app.utils.feature_engineering import (
    FEATURE_COLUMNS,
    build_features_for_prediction,
    build_series_features,
)


def make_series(prices, start="2026-01-01"):
    n = len(prices)
    dates = pd.date_range(start, periods=n, freq="D")
    return pd.DataFrame(
        {
            "crop": ["Wheat"] * n,
            "market": ["Amritsar Mandi"] * n,
            "state": ["Punjab"] * n,
            "district": ["Amritsar"] * n,
            "date": dates,
            "minPricePerQuintal": prices,
            "maxPricePerQuintal": [p + 50 for p in prices],
            "modalPricePerQuintal": prices,
        }
    )


def history_rows(prices, unit="Quintal"):
    return [
        {
            "date": (pd.Timestamp("2026-01-01") + pd.Timedelta(days=i)).strftime("%Y-%m-%d"),
            "minPrice": p,
            "maxPrice": p + 50,
            "modalPrice": p,
            "unit": unit,
        }
        for i, p in enumerate(prices)
    ]


def test_rolling_features_do_not_leak_current_target():
    prices = [100] * 59 + [9999, 101]  # spike at index 59, normal value after
    featured = build_series_features(make_series(prices), include_target=False)

    spike_date = pd.Timestamp("2026-01-01") + pd.Timedelta(days=59)
    after_date = spike_date + pd.Timedelta(days=1)

    # Row AT the spike: its own rolling_mean_7 must NOT include the 9999 spike.
    spike_row = featured[featured["date"] == spike_date]
    assert len(spike_row) == 1
    assert np.isclose(spike_row["rolling_mean_7"].iloc[0], 100.0)

    # Row AFTER the spike: the spike IS in the past now and must influence it.
    after_row = featured[featured["date"] == after_date]
    assert len(after_row) == 1
    expected = np.mean(prices[53:60])  # 7 real observations before after-row
    assert np.isclose(after_row["rolling_mean_7"].iloc[0], expected)


def test_lag_features_use_past_values():
    prices = list(range(100, 160))
    featured = build_series_features(make_series(prices), include_target=False)

    # Row at original index 31: lag_1 is the value at index 30, lag_7 the
    # value at index 24.
    row = featured[featured["date"] == pd.Timestamp("2026-01-01") + pd.Timedelta(days=31)]
    assert len(row) == 1
    assert np.isclose(row["lag_1"].iloc[0], prices[30])
    assert np.isclose(row["lag_7"].iloc[0], prices[24])


def test_build_features_for_prediction_returns_single_finite_row():
    prices = [2000 + i * 5 for i in range(60)]
    rows = history_rows(prices)
    target_date = "2026-03-02"

    result = build_features_for_prediction(
        rows, "Wheat", "Amritsar Mandi", "Punjab", "Amritsar", target_date
    )

    assert len(result) == 1
    assert list(result.columns) == FEATURE_COLUMNS
    assert result.notna().all().all()
    numeric = result.select_dtypes(include=[np.number])
    assert np.isfinite(numeric.to_numpy()).all()


def test_build_features_for_prediction_matches_training_series():
    prices = [2000 + i * 5 for i in range(60)]
    rows = history_rows(prices)
    target_date = "2026-03-02"

    result = build_features_for_prediction(
        rows, "Wheat", "Amritsar Mandi", "Punjab", "Amritsar", target_date
    )

    # The lag_1 for the target date must equal the last known price.
    assert np.isclose(result["lag_1"].iloc[0], prices[-1])
    # rolling_mean_7 = mean of the last 7 known prices.
    assert np.isclose(result["rolling_mean_7"].iloc[0], np.mean(prices[-7:]))


def test_build_features_for_prediction_insufficient_history():
    rows = history_rows([2000, 2100, 2200, 2300])
    result = build_features_for_prediction(
        rows, "Wheat", "Amritsar Mandi", "Punjab", "Amritsar", "2026-01-10"
    )
    assert result.empty
