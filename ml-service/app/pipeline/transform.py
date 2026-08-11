"""Transform raw downloaded pages into validated canonical records.

Reads every page_*.json under a run directory, maps each raw record through
normalize_record -> validate_canonical, accumulates data-quality counters and
drops within-run duplicates.

Returns:
    valid_records  - deduplicated, validated canonical records (ready to import)
    invalid_records - invalid records annotated with `invalidReasons`
    quality         - data-quality counter dict (see data_quality.json schema)
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path

from .deduplication import deduplicate
from .schema import normalize_record
from .validation import validate_canonical

logger = logging.getLogger("pipeline.transform")

QUALITY_KEYS = (
    "totalFetched",
    "totalValid",
    "totalInvalid",
    "duplicates",
    "missingState",
    "missingDistrict",
    "missingMarket",
    "missingCommodity",
    "missingDate",
    "missingMinPrice",
    "missingMaxPrice",
    "missingModalPrice",
    "invalidDates",
    "invalidPrices",
)

# validation.issues keys -> data_quality.json counter keys
ISSUE_TO_QUALITY = {
    "invalidDate": "invalidDates",
    "invalidPrice": "invalidPrices",
}


def empty_quality():
    return {key: 0 for key in QUALITY_KEYS}


def update_quality(quality, issues):
    for issue in issues:
        key = ISSUE_TO_QUALITY.get(issue, issue)
        if key in quality:
            quality[key] += 1


def iter_raw_pages(run_dir):
    """Yield parsed JSON of every page_*.json in the run directory."""
    run_dir = Path(run_dir)
    if not run_dir.exists():
        return
    for page_path in sorted(run_dir.glob("page_*.json")):
        with open(page_path, "r", encoding="utf-8") as fh:
            yield page_path, json.load(fh)


def transform_raw_pages(run_dir, import_run_id, state_filter=None, now=None):
    """Process raw pages into (valid_records, invalid_records, quality)."""
    now = now or datetime.now(timezone.utc)
    quality = empty_quality()
    valid = []
    invalid = []

    for page_path, data in iter_raw_pages(run_dir):
        records = data.get("records") or []
        for raw in records:
            quality["totalFetched"] += 1
            canonical = normalize_record(raw, import_run_id, now=now)

            if state_filter and canonical["state"].casefold() != state_filter.casefold():
                continue

            ok, issues = validate_canonical(canonical)
            update_quality(quality, issues)
            if ok:
                valid.append(canonical)
            else:
                quality["totalInvalid"] += 1
                canonical["invalidReasons"] = issues
                invalid.append(canonical)

    deduped, duplicate_count = deduplicate(valid)
    quality["duplicates"] += duplicate_count
    quality["totalValid"] = len(deduped)

    logger.info(
        "Transform: fetched=%d valid=%d invalid=%d duplicates=%d",
        quality["totalFetched"], quality["totalValid"],
        quality["totalInvalid"], quality["duplicates"],
    )
    return deduped, invalid, quality
