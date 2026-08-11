"""Generate reports/data_quality.json and reports/state_summary.json.

Usage:
    python scripts/generate_reports.py --run-dir data/raw/2026-08-09
    python scripts/generate_reports.py --from-db
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import settings
from app.logging_config import logger
from app.pipeline import reports, storage, transform
from app.pipeline.pipeline import make_run_id


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="Generate data quality + state summary reports")
    parser.add_argument("--run-dir", default=None, help="raw pages directory (for data quality)")
    parser.add_argument(
        "--from-db",
        action="store_true",
        help="only regenerate the state summary from MongoDB",
    )
    parser.add_argument("--state", default="all", help="state scope or 'all'")
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    logging.getLogger("pipeline").setLevel(logging.INFO)

    client = storage.mongo_client(settings.pipeline_mongo_uri)
    try:
        database = client[settings.pipeline_mongo_db]
        _, summary = reports.write_state_summary(
            database, settings.reports_dir, settings.mandi_collection
        )
    finally:
        client.close()

    if args.from_db:
        print(f"state_summary.json written for {len(summary)} states")
        return 0

    run_dir = Path(args.run_dir) if args.run_dir else settings.raw_data_dir / args.state
    state_filter = None if args.state.strip().lower() in ("all", "") else args.state.strip()
    if run_dir.exists():
        _, _, quality = transform.transform_raw_pages(
            run_dir, make_run_id("reports", state_filter), state_filter=state_filter
        )
        reports.write_data_quality_report(quality, settings.reports_dir)
    else:
        logger.warning("Raw dir %s not found; skipping data quality report", run_dir)

    print(f"data_quality.json + state_summary.json written for {len(summary)} states")
    return 0


if __name__ == "__main__":
    sys.exit(main())
