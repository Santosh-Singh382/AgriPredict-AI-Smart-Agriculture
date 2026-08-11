"""Integration tests for MongoDB import, reports and exports.

These run against the local MongoDB (a dedicated `agripredict_pytest` database
that is dropped on teardown), matching the project's integration-test approach.
If MongoDB is not reachable the module is skipped.
"""

import csv
import json

import pymongo
import pytest

from app.pipeline import exports, reports, storage
from app.pipeline.schema import normalize_record

MANDI = "mandi_prices"
INVALID = "mandi_prices_invalid"
RUNS = "data_import_runs"
TEST_DB = "agripredict_pytest"

_client = None


def _connect():
    global _client
    if _client is None:
        _client = pymongo.MongoClient(
            "mongodb://127.0.0.1:27017", serverSelectionTimeoutMS=3000
        )
    try:
        _client.admin.command("ping")
    except Exception as exc:  # noqa: BLE001
        pytest.skip(f"MongoDB not available: {exc}")
    return _client


@pytest.fixture(autouse=True)
def _fresh_db():
    client = _connect()
    client.drop_database(TEST_DB)
    yield client[TEST_DB]
    client.drop_database(TEST_DB)


def _db():
    return _connect()[TEST_DB]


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


def test_ensure_indexes():
    db = _db()
    storage.ensure_indexes(db, MANDI, INVALID, RUNS)
    names = [i["name"] for i in db[MANDI].list_indexes()]
    assert "state_1" in names
    assert "sourceRecordId_1" in names
    assert "state_1_commodity_1_arrivalDate_1" in names
    assert "state_1_market_1_commodity_1_arrivalDate_1" in names
    assert any(i["name"] == "runId_1" and i["unique"] for i in db[RUNS].list_indexes())


def test_upsert_no_duplicates_on_reimport():
    db = _db()
    records = [_rec(), _rec(market="Pune APMC"), _rec(variety="Red")]
    inserted, updated, skipped = storage.upsert_records(db, records, MANDI)
    assert inserted == 3
    assert db[MANDI].count_documents({}) == 3

    # Same natural identity re-imported -> no new rows.
    inserted2, updated2, skipped2 = storage.upsert_records(db, records, MANDI)
    assert inserted2 == 0
    assert db[MANDI].count_documents({}) == 3
    assert updated2 + skipped2 == 3


def test_upsert_updates_price_correction():
    db = _db()
    storage.upsert_records(db, [_rec()], MANDI)
    corrected = _rec(min_price=2300)
    storage.upsert_records(db, [corrected], MANDI)
    doc = db[MANDI].find_one({"_id": corrected["dedupKey"]})
    assert doc["minPrice"] == 2300.0
    assert db[MANDI].count_documents({}) == 1


def test_invalid_records_stored_separately():
    db = _db()
    invalid = _rec(min_price=-5)
    invalid["invalidReasons"] = ["invalidPrice"]
    storage.insert_invalid_records(db, [invalid], INVALID)
    assert db[MANDI].count_documents({}) == 0
    saved = db[INVALID].find_one({"_id": invalid["dedupKey"]})
    assert saved["invalidReasons"] == ["invalidPrice"]


def test_import_run_tracking():
    db = _db()
    storage.ensure_indexes(db, MANDI, INVALID, RUNS)
    storage.start_import_run(db, "run_1", "full", None, RUNS)
    storage.complete_import_run(
        db, "run_1", RUNS,
        records_fetched=10, records_valid=9, records_invalid=1,
        inserted=8, updated=1, skipped=0,
        states_found=["Maharashtra"], date_from="2026-08-08", date_to="2026-08-09",
    )
    run = db[RUNS].find_one({"runId": "run_1"})
    assert run["status"] == "completed"
    assert run["recordsValid"] == 9
    assert run["recordsInserted"] == 8
    assert run["statesFound"] == ["Maharashtra"]
    assert run["dateFrom"] == "2026-08-08"


def test_state_summary_from_db():
    db = _db()
    records = [
        _rec(state="Maharashtra", market="Moshi APMC", commodity="Onion"),
        _rec(state="Maharashtra", market="Moshi APMC", commodity="Potato"),
        _rec(state="Maharashtra", market="Pune APMC", commodity="Onion", arrival_date="08/08/2026"),
        _rec(state="Karnataka", market="Hubli APMC", commodity="Tomato"),
    ]
    storage.upsert_records(db, records, MANDI)
    summary = reports.build_state_summary(db, MANDI)
    assert set(summary) == {"Karnataka", "Maharashtra"}
    mh = summary["Maharashtra"]
    assert mh["records"] == 3
    assert mh["markets"] == 2
    assert mh["commodities"] == 2
    assert mh["districts"] == 1
    assert mh["dateFrom"] == "2026-08-08"
    assert mh["dateTo"] == "2026-08-09"


def test_export_state_datasets(tmp_path):
    db = _db()
    storage.upsert_records(
        db,
        [_rec(state="Maharashtra", commodity="Onion"), _rec(state="Karnataka", commodity="Tomato")],
        MANDI,
    )
    written = exports.export_state_datasets(db, tmp_path, MANDI)
    assert len(written) == 2

    csv_path = tmp_path / "states" / "Maharashtra" / "mandi_prices.csv"
    with open(csv_path, "r", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    assert len(rows) == 1
    assert rows[0]["commodity"] == "Onion"
    assert rows[0]["sourceRecordId"].startswith("9ef84268")

    meta = json.loads((tmp_path / "states" / "Maharashtra" / "metadata.json").read_text(encoding="utf-8"))
    assert meta["recordCount"] == 1
    assert meta["state"] == "Maharashtra"


def test_export_training_datasets(tmp_path):
    db = _db()
    storage.upsert_records(
        db,
        [_rec(state="Maharashtra", commodity="Onion"), _rec(state="Karnataka", commodity="Tomato")],
        MANDI,
    )
    written = exports.export_training_datasets(db, tmp_path, MANDI)
    assert len(written) == 2

    csv_path = tmp_path / "training" / "Maharashtra" / "dataset.csv"
    with open(csv_path, "r", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        columns = reader.fieldnames
        rows = list(reader)
    assert columns == [
        "date", "state", "district", "market", "commodity",
        "variety", "minPrice", "maxPrice", "modalPrice", "unit",
    ]
    assert len(rows) == 1
    assert rows[0]["date"] == "2026-08-09"


def test_no_folder_for_empty_state(tmp_path):
    db = _db()
    storage.upsert_records(db, [_rec(state="Maharashtra")], MANDI)
    written = exports.export_state_datasets(db, tmp_path, MANDI, states=["Maharashtra", "Bihar"])
    assert len(written) == 1
    assert not (tmp_path / "states" / "Bihar").exists()
