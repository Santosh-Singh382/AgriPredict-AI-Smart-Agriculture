"""Unit tests for canonical schema mapping and normalization."""

from datetime import datetime, timezone

from app.pipeline.schema import (
    SOURCE,
    SOURCE_DATASET,
    SOURCE_RESOURCE_ID,
    normalize_record,
    normalize_state,
    parse_date,
    parse_price,
)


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


def test_maps_all_fields():
    now = datetime(2026, 8, 9, tzinfo=timezone.utc)
    c = normalize_record(_raw(), "run_1", now=now)
    assert c["state"] == "Maharashtra"
    assert c["district"] == "Pune"
    assert c["market"] == "Moshi APMC"
    assert c["commodity"] == "Onion"
    assert c["variety"] == "Other"
    assert c["grade"] == "FAQ"
    assert c["arrivalDate"] == "2026-08-09"
    assert c["minPrice"] == 2200.0
    assert c["maxPrice"] == 2600.0
    assert c["modalPrice"] == 2400.0
    assert c["unit"] is None
    assert c["source"] == SOURCE
    assert c["sourceDataset"] == SOURCE_DATASET
    assert c["sourceResourceId"] == SOURCE_RESOURCE_ID
    assert c["importRunId"] == "run_1"


def test_originals_preserved():
    c = normalize_record(
        _raw(state="  MAHARASHTRA ", market="MOSHI APMC", commodity="ONION"),
        "run_1",
    )
    assert c["originalState"] == "MAHARASHTRA"
    assert c["originalMarket"] == "MOSHI APMC"
    assert c["originalCommodity"] == "ONION"
    assert c["state"] == "Maharashtra"
    assert c["market"] == "Moshi Apmc"
    assert c["commodity"] == "Onion"


def test_state_normalization():
    assert normalize_state("Maharashtra") == "Maharashtra"
    assert normalize_state(" MAHARASHTRA ") == "Maharashtra"
    assert normalize_state("maharashtra") == "Maharashtra"
    assert normalize_state("tamil nadu") == "Tamil Nadu"
    assert normalize_state("") == ""
    assert normalize_state(None) == ""


def test_keralam_alias():
    assert normalize_state("Keralam") == "Kerala"
    assert normalize_state("KERALAM") == "Kerala"
    c = normalize_record(_raw(state="Keralam"), "run_1")
    assert c["state"] == "Kerala"
    assert c["originalState"] == "Keralam"


def test_market_acronym_preserved():
    # Proper-cased names (incl. acronyms like APMC) must not be mangled.
    c = normalize_record(_raw(market="Chattrapati Sambhajinagar APMC"), "run_1")
    assert c["market"] == "Chattrapati Sambhajinagar APMC"


def test_parse_date():
    assert parse_date("09/08/2026") == "2026-08-09"
    assert parse_date("2026-08-09") == "2026-08-09"
    assert parse_date("09-08-2026") == "2026-08-09"
    assert parse_date("2026/08/09") == "2026-08-09"
    assert parse_date("not-a-date") is None
    assert parse_date(None) is None


def test_parse_price():
    assert parse_price("2200") == 2200.0
    assert parse_price(2200) == 2200.0
    assert parse_price(2200.5) == 2200.5
    assert parse_price("abc") is None
    assert parse_price(None) is None


def test_ids_deterministic():
    c1 = normalize_record(_raw(), "run_1")
    c2 = normalize_record(_raw(), "run_2")
    # Natural identity must not depend on the import run.
    assert c1["dedupKey"] == c2["dedupKey"]
    assert c1["sourceRecordId"] == c2["sourceRecordId"]
    assert c1["sourceRecordId"].startswith(SOURCE_RESOURCE_ID + ":")


def test_ids_differ_on_identity_fields():
    c1 = normalize_record(_raw(variety="Other"), "run_1")
    c2 = normalize_record(_raw(variety="Red"), "run_1")
    c3 = normalize_record(_raw(grade="FAQ"), "run_1")
    c4 = normalize_record(_raw(grade="Large"), "run_1")
    assert c1["dedupKey"] != c2["dedupKey"]
    assert c3["dedupKey"] != c4["dedupKey"]
    assert c1["dedupKey"] != c4["dedupKey"]


def test_ids_case_insensitive():
    c1 = normalize_record(_raw(), "run_1")
    c2 = normalize_record(_raw(state="Maharashtra ", market="moshi apmc"), "run_1")
    assert c1["dedupKey"] == c2["dedupKey"]


def test_missing_fields_not_invented():
    c = normalize_record(_raw(grade=None, variety=None), "run_1")
    assert c["grade"] == ""
    assert c["variety"] == ""
