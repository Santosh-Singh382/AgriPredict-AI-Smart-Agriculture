"""AgriPredict AI - Phase 4A master data pipeline.

Ingests REAL government mandi price data from the data.gov.in AGMARKNET
resource into MongoDB and produces state-wise + training-ready datasets.

Usage:
    python pipeline.py --full --state all
    python pipeline.py --incremental --state all
    python pipeline.py --full --state Maharashtra
    python pipeline.py --full --state Karnataka
    python pipeline.py --incremental --state all --skip-download

Pipeline:
    1. Download             -> data/raw/<date>/page_*.json
    2. Save raw data        (original API responses, untouched)
    3. Validate             (dates, prices, required fields)
    4. Normalize            (canonical schema, conservative state/place casing)
    5. Deduplicate          (deterministic key from source fields)
    6. Import MongoDB       -> agripredict.mandi_prices (bulk upsert)
    7. Quality report       -> reports/data_quality.json
    8. State summary        -> reports/state_summary.json
    9. State datasets       -> dataset/states/<State>/
   10. Training datasets    -> dataset/training/<State>/

Critical errors stop the pipeline and return a non-zero exit code.
"""

from __future__ import annotations

import argparse
import logging
import sys

from app.config import settings
from app.logging_config import logger
from app.pipeline.pipeline import PipelineError, run_pipeline
from app.pipeline.source import DataGovAuthError


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="Phase 4A data.gov.in mandi price pipeline")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--full", action="store_true", help="full download + import (default)")
    mode.add_argument("--incremental", action="store_true", help="incremental (resume + no dupes)")
    parser.add_argument(
        "--state",
        default="all",
        help="state to process (e.g. Maharashtra, Karnataka) or 'all'",
    )
    parser.add_argument("--run-dir", default=None, help="raw pages directory override")
    parser.add_argument(
        "--skip-download",
        action="store_true",
        help="reuse already-downloaded raw pages (import/export only)",
    )
    parser.add_argument("--dataset-dir", default=None, help="dataset output root override")
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    logging.getLogger("pipeline").setLevel(logging.INFO)

    state_filter = None if args.state.strip().lower() in ("all", "") else args.state.strip()
    mode = "incremental" if args.incremental else "full"

    try:
        summary = run_pipeline(
            mode=mode,
            state_filter=state_filter,
            raw_dir=args.run_dir,
            dataset_dir=args.dataset_dir,
            skip_download=args.skip_download,
        )
    except (DataGovAuthError, PipelineError, Exception) as exc:  # noqa: BLE001
        logger.error("Pipeline failed: %s", exc)
        print(f"PIPELINE FAILED: {exc}")
        return 1

    print("\n=== PIPELINE SUMMARY ===")
    for key in (
        "runId", "mode", "stateFilter", "status", "downloadedRecords",
        "fetched", "valid", "invalid", "duplicates", "inserted", "updated",
        "skipped", "statesFound", "dateFrom", "dateTo", "rawDir",
        "dataQualityReport", "stateSummaryReport",
    ):
        if key in summary:
            print(f"  {key}: {summary[key]}")
    print(f"  stateDatasets: {len(summary.get('stateDatasets', []))}")
    print(f"  trainingDatasets: {len(summary.get('trainingDatasets', []))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
