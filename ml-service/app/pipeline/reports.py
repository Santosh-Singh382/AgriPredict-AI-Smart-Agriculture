"""Report generation: data_quality.json and state_summary.json.

All numbers are computed from real data - either from the transform counters
(data quality) or from the imported MongoDB collection (state summary). No
values are fabricated.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path

logger = logging.getLogger("pipeline.reports")


def _write_json(path, payload):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    return path


def write_data_quality_report(quality, reports_dir):
    report = dict(quality)
    report["generatedAt"] = datetime.now(timezone.utc).isoformat()
    path = _write_json(Path(reports_dir) / "data_quality.json", report)
    logger.info("Wrote data quality report -> %s", path)
    return path


def build_state_summary(db, mandi_collection):
    """Aggregate per-state counts straight from mandi_prices."""
    coll = db[mandi_collection]
    pipeline = [
        {
            "$group": {
                "_id": "$state",
                "records": {"$sum": 1},
                "markets": {"$addToSet": "$market"},
                "commodities": {"$addToSet": "$commodity"},
                "districts": {"$addToSet": "$district"},
                "dateFrom": {"$min": "$arrivalDate"},
                "dateTo": {"$max": "$arrivalDate"},
            }
        },
        {"$sort": {"_id": 1}},
    ]
    summary = {}
    for doc in coll.aggregate(pipeline):
        summary[doc["_id"]] = {
            "records": doc["records"],
            "markets": len(doc["markets"]),
            "commodities": len(doc["commodities"]),
            "districts": len(doc["districts"]),
            "dateFrom": doc.get("dateFrom"),
            "dateTo": doc.get("dateTo"),
        }
    return summary


def write_state_summary(db, reports_dir, mandi_collection):
    summary = build_state_summary(db, mandi_collection)
    payload = {"generatedAt": datetime.now(timezone.utc).isoformat(), "states": summary}
    path = _write_json(Path(reports_dir) / "state_summary.json", payload)
    logger.info("Wrote state summary (%d states) -> %s", len(summary), path)
    return path, summary
