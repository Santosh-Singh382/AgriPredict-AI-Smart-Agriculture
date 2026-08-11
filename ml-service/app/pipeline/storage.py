"""MongoDB import: indexes, bulk upsert, import-run tracking, invalid records.

Database: `agripredict` (per Phase 4A spec). Collections:
    mandi_prices          - valid canonical records (dedupKey is the _id)
    mandi_prices_invalid  - invalid records stored separately, with reasons
    data_import_runs      - one document per pipeline run (full lineage)
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from pymongo import ASCENDING, MongoClient, ReplaceOne, UpdateOne

logger = logging.getLogger("pipeline.storage")


def mongo_client(uri, server_selection_timeout_ms=5000):
    return MongoClient(uri, serverSelectionTimeoutMS=server_selection_timeout_ms)


def ensure_indexes(db, mandi_collection, invalid_collection, runs_collection):
    mandi = db[mandi_collection]
    # Single-field indexes (query patterns: filters + state summary)
    mandi.create_index("state")
    mandi.create_index("district")
    mandi.create_index("market")
    mandi.create_index("commodity")
    mandi.create_index("arrivalDate")
    # Compound indexes for the primary query patterns
    mandi.create_index(
        [("state", ASCENDING), ("commodity", ASCENDING), ("arrivalDate", ASCENDING)]
    )
    mandi.create_index(
        [
            ("state", ASCENDING),
            ("market", ASCENDING),
            ("commodity", ASCENDING),
            ("arrivalDate", ASCENDING),
        ]
    )
    # Lineage / uniqueness
    mandi.create_index("sourceRecordId", unique=True)
    mandi.create_index("importRunId")

    invalid = db[invalid_collection]
    invalid.create_index("importRunId")
    invalid.create_index("dedupKey")

    runs = db[runs_collection]
    runs.create_index("runId", unique=True)
    runs.create_index("startedAt")


def start_import_run(db, run_id, mode, state_filter, runs_collection):
    doc = {
        "runId": run_id,
        "source": "data.gov.in",
        "datasetName": "Current Daily Price of Various Commodities from Various Markets (Mandi)",
        "mode": mode,
        "stateFilter": state_filter or "all",
        "startedAt": datetime.now(timezone.utc),
        "completedAt": None,
        "status": "running",
        "recordsFetched": 0,
        "recordsValid": 0,
        "recordsInvalid": 0,
        "recordsInserted": 0,
        "recordsUpdated": 0,
        "recordsSkipped": 0,
        "statesFound": [],
        "dateFrom": None,
        "dateTo": None,
        "errorMessage": "",
    }
    db[runs_collection].update_one({"runId": run_id}, {"$set": doc}, upsert=True)
    return doc


def upsert_records(db, records, mandi_collection, batch_size=500, now=None):
    """Upsert canonical records by dedupKey.

    Returns (inserted, updated, skipped) where `skipped` counts records that
    were already present and identical (matched but not modified).
    """
    now = now or datetime.now(timezone.utc)
    coll = db[mandi_collection]
    inserted = updated = skipped = 0

    for start in range(0, len(records), batch_size):
        batch = records[start:start + batch_size]
        ops = []
        for record in batch:
            doc = {
                k: v
                for k, v in record.items()
                if k not in ("dedupKey", "createdAt") and not k.startswith("_")
            }
            doc["updatedAt"] = now
            ops.append(
                UpdateOne(
                    {"_id": record["dedupKey"]},
                    {"$set": doc, "$setOnInsert": {"createdAt": record["createdAt"]}},
                    upsert=True,
                )
            )
        if not ops:
            continue
        result = coll.bulk_write(ops, ordered=False)
        inserted += result.upserted_count
        updated += result.modified_count
        skipped += result.matched_count - result.modified_count

    logger.info("Upsert: inserted=%d updated=%d skipped=%d", inserted, updated, skipped)
    return inserted, updated, skipped


def insert_invalid_records(db, invalid_records, invalid_collection, batch_size=500):
    coll = db[invalid_collection]
    ops = []
    for record in invalid_records:
        doc = {k: v for k, v in record.items() if not k.startswith("_")}
        ops.append(ReplaceOne({"_id": record["dedupKey"]}, doc, upsert=True))
        if len(ops) >= batch_size:
            coll.bulk_write(ops, ordered=False)
            ops = []
    if ops:
        coll.bulk_write(ops, ordered=False)


def complete_import_run(
    db,
    run_id,
    runs_collection,
    *,
    records_fetched,
    records_valid,
    records_invalid,
    inserted,
    updated,
    skipped,
    states_found,
    date_from,
    date_to,
):
    db[runs_collection].update_one(
        {"runId": run_id},
        {
            "$set": {
                "status": "completed",
                "completedAt": datetime.now(timezone.utc),
                "recordsFetched": records_fetched,
                "recordsValid": records_valid,
                "recordsInvalid": records_invalid,
                "recordsInserted": inserted,
                "recordsUpdated": updated,
                "recordsSkipped": skipped,
                "statesFound": states_found,
                "dateFrom": date_from,
                "dateTo": date_to,
                "errorMessage": "",
            }
        },
    )


def fail_import_run(db, run_id, runs_collection, message):
    db[runs_collection].update_one(
        {"runId": run_id},
        {
            "$set": {
                "status": "failed",
                "completedAt": datetime.now(timezone.utc),
                "errorMessage": message,
            }
        },
    )
