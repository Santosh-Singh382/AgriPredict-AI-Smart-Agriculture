"""State-wise dataset exports and training-ready dataset generation.

Both exports are generated directly from the imported MongoDB collection
(mandi_prices) so every row is a real, validated government record with full
lineage (source, sourceDataset, sourceRecordId, importRunId).

    dataset/states/<State>/mandi_prices.csv + metadata.json
    dataset/training/<State>/dataset.csv + metadata.json

Only states with real data produce folders.
"""

from __future__ import annotations

import csv
import json
import logging
import re
from datetime import datetime, timezone
from pathlib import Path

logger = logging.getLogger("pipeline.exports")

STATE_CSV_COLUMNS = [
    "state",
    "district",
    "market",
    "commodity",
    "variety",
    "grade",
    "arrivalDate",
    "minPrice",
    "maxPrice",
    "modalPrice",
    "unit",
    "source",
    "sourceDataset",
    "sourceRecordId",
    "importRunId",
]

TRAINING_CSV_COLUMNS = [
    "date",
    "state",
    "district",
    "market",
    "commodity",
    "variety",
    "minPrice",
    "maxPrice",
    "modalPrice",
    "unit",
]

_INVALID_FILENAME = re.compile(r'[\\/:*?"<>|]')


def safe_dirname(name):
    """Sanitize a state name for use as a directory name."""
    cleaned = _INVALID_FILENAME.sub("-", name).strip().rstrip(".")
    return cleaned or "Unknown"


def _state_records(db, mandi_collection, state):
    coll = db[mandi_collection]
    return list(coll.find({"state": state}).sort("arrivalDate", 1))


def _metadata(state, rows, kind):
    arrival_dates = [r.get("arrivalDate") for r in rows if r.get("arrivalDate")]
    commodities = sorted({r.get("commodity") for r in rows})
    markets = sorted({r.get("market") for r in rows})
    districts = sorted({r.get("district") for r in rows})
    return {
        "state": state,
        "kind": kind,
        "recordCount": len(rows),
        "markets": len(markets),
        "commodities": len(commodities),
        "districts": len(districts),
        "marketNames": markets,
        "commodityNames": commodities,
        "dateFrom": min(arrival_dates) if arrival_dates else None,
        "dateTo": max(arrival_dates) if arrival_dates else None,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": "data.gov.in",
        "sourceDataset": "Current Daily Price of Various Commodities from Various Markets (Mandi)",
        "sourceResourceId": "9ef84268-d588-465a-a308-a864a43d0070",
        "lineage": [
            "data.gov.in API response -> import run -> MongoDB mandi_prices -> state dataset",
            "importRunId is preserved on every record",
        ],
        "unitNote": "The source resource does not expose a unit field; the unit column is null.",
    }


def _write_csv(path, rows, columns):
    with open(path, "w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(columns)
        for row in rows:
            writer.writerow([row.get(col, "") for col in columns])


def _training_row(record):
    """Map a canonical Mongo record onto the training-ready CSV columns."""
    return {
        "date": record.get("arrivalDate", ""),
        "state": record.get("state", ""),
        "district": record.get("district", ""),
        "market": record.get("market", ""),
        "commodity": record.get("commodity", ""),
        "variety": record.get("variety", ""),
        "minPrice": record.get("minPrice", ""),
        "maxPrice": record.get("maxPrice", ""),
        "modalPrice": record.get("modalPrice", ""),
        "unit": record.get("unit", ""),
    }


def export_state_datasets(db, dataset_dir, mandi_collection, states=None):
    """Write dataset/states/<State>/mandi_prices.csv for every state."""
    dataset_dir = Path(dataset_dir)
    states = states if states is not None else sorted(db[mandi_collection].distinct("state"))
    written = []
    for state in states:
        rows = _state_records(db, mandi_collection, state)
        if not rows:
            logger.info("State %s has no records; skipping", state)
            continue
        out_dir = dataset_dir / "states" / safe_dirname(state)
        out_dir.mkdir(parents=True, exist_ok=True)
        csv_path = out_dir / "mandi_prices.csv"
        _write_csv(csv_path, rows, STATE_CSV_COLUMNS)
        meta = _metadata(state, rows, "state-mandi-prices")
        with open(out_dir / "metadata.json", "w", encoding="utf-8") as fh:
            json.dump(meta, fh, ensure_ascii=False, indent=2)
        written.append(str(csv_path))
        logger.info("Exported state dataset: %s (%d rows)", csv_path, len(rows))
    return written


def export_training_datasets(db, dataset_dir, mandi_collection, states=None):
    """Write dataset/training/<State>/dataset.csv (training-ready, base fields).

    Only base historical fields are written here. Lag / rolling features are
    intentionally deferred to Phase 4B so data quality can be verified first.
    """
    dataset_dir = Path(dataset_dir)
    states = states if states is not None else sorted(db[mandi_collection].distinct("state"))
    written = []
    for state in states:
        rows = _state_records(db, mandi_collection, state)
        if not rows:
            logger.info("State %s has no records; skipping", state)
            continue
        out_dir = dataset_dir / "training" / safe_dirname(state)
        out_dir.mkdir(parents=True, exist_ok=True)
        csv_path = out_dir / "dataset.csv"
        _write_csv(csv_path, [_training_row(r) for r in rows], TRAINING_CSV_COLUMNS)
        meta = _metadata(state, rows, "training-ready")
        meta["featureNote"] = (
            "Base fields only. Lag / rolling / calendar features are created in "
            "Phase 4B ML training after data-quality verification."
        )
        with open(out_dir / "metadata.json", "w", encoding="utf-8") as fh:
            json.dump(meta, fh, ensure_ascii=False, indent=2)
        written.append(str(csv_path))
        logger.info("Exported training dataset: %s (%d rows)", csv_path, len(rows))
    return written
