"""Unit tests for validation rules."""

from datetime import date

from app.pipeline.validation import validate_canonical


def _canonical(**overrides):
    base = {
        "state": "Maharashtra",
        "district": "Pune",
        "market": "Moshi APMC",
        "commodity": "Onion",
        "variety": "Other",
        "grade": "FAQ",
        "arrivalDate": "2026-08-09",
        "minPrice": 2200.0,
        "maxPrice": 2600.0,
        "modalPrice": 2400.0,
        "unit": None,
    }
    base.update(overrides)
    return base


TODAY = date(2026, 8, 9)


def test_valid_record():
    ok, issues = validate_canonical(_canonical(), today=TODAY)
    assert ok is True
    assert issues == []


def test_missing_required_fields():
    for field in ("state", "district", "market", "commodity"):
        rec = _canonical()
        rec[field] = ""
        ok, issues = validate_canonical(rec, today=TODAY)
        assert ok is False
        assert f"missing{field[0].upper()}{field[1:]}" in issues


def test_missing_prices():
    for field in ("minPrice", "maxPrice", "modalPrice"):
        rec = _canonical()
        rec[field] = None
        ok, issues = validate_canonical(rec, today=TODAY)
        assert ok is False
        assert f"missing{field[0].upper()}{field[1:]}" in issues


def test_negative_price_invalid():
    rec = _canonical(minPrice=-5)
    ok, issues = validate_canonical(rec, today=TODAY)
    assert ok is False
    assert "invalidPrice" in issues


def test_min_greater_than_max_invalid():
    rec = _canonical(minPrice=3000, maxPrice=2000)
    ok, issues = validate_canonical(rec, today=TODAY)
    assert ok is False
    assert "invalidPrice" in issues


def test_modal_outside_range_invalid():
    rec = _canonical(modalPrice=1000)
    ok, issues = validate_canonical(rec, today=TODAY)
    assert ok is False
    assert "invalidPrice" in issues


def test_modal_on_boundary_valid():
    rec = _canonical(modalPrice=2200)
    ok, issues = validate_canonical(rec, today=TODAY)
    assert ok is True
    rec = _canonical(modalPrice=2600)
    ok, _ = validate_canonical(rec, today=TODAY)
    assert ok is True


def test_future_date_invalid():
    rec = _canonical(arrivalDate="2026-08-10")
    ok, issues = validate_canonical(rec, today=TODAY)
    assert ok is False
    assert "invalidDate" in issues


def test_very_old_date_invalid():
    rec = _canonical(arrivalDate="1999-12-31")
    ok, issues = validate_canonical(rec, today=TODAY)
    assert ok is False
    assert "invalidDate" in issues


def test_missing_date():
    rec = _canonical(arrivalDate=None)
    ok, issues = validate_canonical(rec, today=TODAY)
    assert ok is False
    assert "missingDate" in issues
    assert "invalidDate" not in issues


def test_malformed_date_invalid():
    rec = _canonical(arrivalDate="garbage")
    ok, issues = validate_canonical(rec, today=TODAY)
    assert ok is False
    assert "invalidDate" in issues
