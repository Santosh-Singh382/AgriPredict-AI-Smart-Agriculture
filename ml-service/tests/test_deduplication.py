"""Unit tests for deduplication logic."""

from app.pipeline.deduplication import deduplicate
from app.pipeline.schema import normalize_record


def _rec(**overrides):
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
    return normalize_record(base, "run_1")


def test_exact_duplicates_removed():
    a = _rec()
    b = _rec()
    unique, count = deduplicate([a, b])
    assert len(unique) == 1
    assert count == 1


def test_case_and_whitespace_duplicates_removed():
    a = _rec()
    b = _rec(state="MAHARASHTRA", market="moshi apmc")
    unique, count = deduplicate([a, b])
    assert len(unique) == 1
    assert count == 1


def test_variety_keeps_records_distinct():
    a = _rec(variety="Other")
    b = _rec(variety="Red")
    unique, count = deduplicate([a, b])
    assert len(unique) == 2
    assert count == 0


def test_grade_keeps_records_distinct():
    a = _rec(grade="FAQ")
    b = _rec(grade="Large")
    unique, count = deduplicate([a, b])
    assert len(unique) == 2
    assert count == 0


def test_date_keeps_records_distinct():
    a = _rec(arrival_date="09/08/2026")
    b = _rec(arrival_date="08/08/2026")
    unique, count = deduplicate([a, b])
    assert len(unique) == 2
    assert count == 0


def test_market_keeps_records_distinct():
    a = _rec(market="Moshi APMC")
    b = _rec(market="Pune APMC")
    unique, count = deduplicate([a, b])
    assert len(unique) == 2
    assert count == 0
