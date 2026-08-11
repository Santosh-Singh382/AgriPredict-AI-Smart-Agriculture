"""Unit tests for the raw-pages -> canonical transform step."""

import json

from app.pipeline.transform import transform_raw_pages


def _page(pages_dir, offset, records):
    path = pages_dir / f"page_{offset:06d}.json"
    with open(path, "w", encoding="utf-8") as fh:
        json.dump({"total": len(records), "offset": offset, "records": records}, fh)


def _raw(**overrides):
    base = {
        "state": "Maharashtra",
        "district": "Pune",
        "market": "Moshi APMC",
        "commodity": "Onion",
        "variety": "Other",
        "grade": "FAQ",
        "arrival_date": "09/08/2026",
        "min_price": 2200,
        "max_price": 2600,
        "modal_price": 2400,
    }
    base.update(overrides)
    return base


def test_transform_counts(tmp_path):
    _page(tmp_path, 0, [
        _raw(),
        _raw(min_price=-5),                      # invalidPrice
        _raw(arrival_date="not-a-date"),         # invalidDate
        _raw(max_price=None),                    # missingMaxPrice
        _raw(commodity=""),                      # missingCommodity
    ])
    _page(tmp_path, 5, [
        _raw(),                                   # exact duplicate of page-0 first
        _raw(market="Pune APMC"),                 # valid, distinct
    ])

    valid, invalid, quality = transform_raw_pages(tmp_path, "run_1")
    assert quality["totalFetched"] == 7
    assert quality["totalValid"] == 2            # 3 valid minus 1 within-run duplicate
    assert quality["totalInvalid"] == 4
    assert quality["duplicates"] == 1
    assert quality["invalidPrices"] == 1
    assert quality["invalidDates"] == 1
    assert quality["missingMaxPrice"] == 1
    assert quality["missingCommodity"] == 1
    assert len(valid) == 2
    assert len(invalid) == 4
    assert all(r["invalidReasons"] for r in invalid)


def test_transform_state_filter(tmp_path):
    _page(tmp_path, 0, [
        _raw(state="Maharashtra"),
        _raw(state="Karnataka"),
    ])
    valid, invalid, quality = transform_raw_pages(tmp_path, "run_1", state_filter="Maharashtra")
    assert quality["totalFetched"] == 2
    assert quality["totalValid"] == 1
    assert valid[0]["state"] == "Maharashtra"


def test_transform_empty_dir(tmp_path):
    valid, invalid, quality = transform_raw_pages(tmp_path, "run_1")
    assert valid == []
    assert invalid == []
    assert quality["totalFetched"] == 0
