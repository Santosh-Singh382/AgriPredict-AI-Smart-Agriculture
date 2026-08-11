"""Download data.gov.in AGMARKNET mandi price pages to data/raw/<date>/.

Usage:
    python scripts/download_data.py --full --state all
    python scripts/download_data.py --incremental --state Maharashtra
    python scripts/download_data.py --full --state all --run-dir data/raw/2026-08-09

Raw pages are saved untouched (page_<offset>.json + manifest.json).
"""

from __future__ import annotations

import argparse
import logging
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import settings
from app.logging_config import logger
from app.pipeline.source import DataGovClient, DataGovAPIError, DataGovAuthError, download_resource


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="data.gov.in AGMARKNET downloader")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--full", action="store_true", help="download all records")
    mode.add_argument(
        "--incremental",
        action="store_true",
        help="download only pages not already saved for this run date",
    )
    parser.add_argument(
        "--state",
        default="all",
        help="state to download (e.g. Maharashtra, Karnataka) or 'all'",
    )
    parser.add_argument("--run-dir", default=None, help="raw output directory override")
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    logging.getLogger("pipeline").setLevel(logging.INFO)

    state_filter = None if args.state.strip().lower() in ("all", "") else args.state.strip()
    mode = "incremental" if args.incremental else "full"
    run_dir = Path(args.run_dir) if args.run_dir else settings.raw_data_dir / date.today().isoformat()

    client = DataGovClient(
        api_key=settings.data_gov_api_key,
        resource_id=settings.data_gov_resource_id,
        base_url=settings.data_gov_base_url,
        timeout=settings.data_gov_timeout,
        max_retries=settings.data_gov_max_retries,
        rate_delay=settings.data_gov_rate_delay,
    )
    try:
        fetched, pages, total = download_resource(
            client,
            run_dir,
            mode=mode,
            state=state_filter,
            page_size=settings.data_gov_page_size,
            rate_delay=settings.data_gov_rate_delay,
        )
    except (DataGovAuthError, DataGovAPIError) as exc:
        logger.error("Download failed: %s", exc)
        return 2
    finally:
        client.close()

    logger.info("Result: fetched=%d pages=%d total=%d -> %s", fetched, pages, total, run_dir)
    print(f"fetched={fetched} pages={pages} total={total} dir={run_dir}")
    return 0 if fetched > 0 else 1


if __name__ == "__main__":
    sys.exit(main())
