"""Phase 4A - real government (data.gov.in / AGMARKNET) mandi price pipeline.

Package layout:
    source.py       data.gov.in API client + resumable page downloader
    schema.py       canonical schema mapping + conservative normalization
    validation.py   date / price / field validation rules
    deduplication.py deterministic dedup keys + within-run dedup
    transform.py    raw pages -> validated canonical records + quality counts
    storage.py      MongoDB import, indexes, import-run tracking
    reports.py      data_quality.json + state_summary.json
    exports.py      state-wise datasets + training-ready datasets
    pipeline.py     end-to-end orchestration (used by ./pipeline.py CLI)
"""

from .schema import (
    SOURCE,
    SOURCE_DATASET,
    SOURCE_RESOURCE_ID,
    STATE_ALIASES,
    build_ids,
    natural_key,
    normalize_record,
    parse_date,
    parse_price,
)

__all__ = [
    "SOURCE",
    "SOURCE_DATASET",
    "SOURCE_RESOURCE_ID",
    "STATE_ALIASES",
    "build_ids",
    "natural_key",
    "normalize_record",
    "parse_date",
    "parse_price",
]
