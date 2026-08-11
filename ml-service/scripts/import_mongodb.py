"""Validate, normalize, deduplicate and import raw pages into MongoDB.

Reads every page_*.json under a run directory, transforms records into the
canonical schema, validates them, drops within-run duplicates, then bulk
upserts valid records into `agripredict.mandi_prices`. Invalid records are
stored separately in `mandi_prices_invalid`. Import-run progress is tracked in
`data_import_runs`.

Usage:
    python scripts/import_mongodb.py --run-dir data/raw/2026-08-09 --state all
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import settings
from app.logging_config import logger
from app.pipeline import storage, transform
from app.pipeline.pipeline import make_run_id


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="Import raw pages into MongoDB")
    parser.add_argument("--run-dir", default=None, help="raw pages directory")
    parser.add_argument(
        "--state",
        default="all",
        help="state scope (Maharashtra, Karnataka) or 'all'",
    )
    parser.add_argument("--mode", default="full", choices=["full", "incremental"])
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    logging.getLogger("pipeline").setLevel(logging.INFO)

    state_filter = None if args.state.strip().lower() in ("all", "") else args.state.strip()
    run_dir = Path(args.run_dir) if args.run_dir else settings.raw_data_dir / args.state
    run_id = make_run_id(args.mode, state_filter)

    if not run_dir.exists():
        logger.error("Raw directory not found: %s", run_dir)
        return 1

    valid, invalid, quality = transform.transform_raw_pages(
        run_dir, run_id, state_filter=state_filter
    )
    if not valid and not invalid:
        logger.error("No records found in %s", run_dir)
        return 1

    client = storage.mongo_client(settings.pipeline_mongo_uri)
    try:
        database = client[settings.pipeline_mongo_db]
        storage.ensure_indexes(
            database,
            settings.mandi_collection,
            settings.invalid_collection,
            settings.import_runs_collection,
        )
        storage.start_import_run(
            database, run_id, args.mode, state_filter, settings.import_runs_collection
        )
        try:
            inserted, updated, skipped = storage.upsert_records(
                database, valid, settings.mandi_collection, batch_size=settings.import_batch_size
            )
            storage.insert_invalid_records(
                database, invalid, settings.invalid_collection, batch_size=settings.import_batch_size
            )
        except Exception as exc:  # noqa: BLE001
            storage.fail_import_run(database, run_id, settings.import_runs_collection, str(exc))
            logger.error("Import failed: %s", exc)
            return 1

        states_found = sorted({r["state"] for r in valid})
        dates = [r["arrivalDate"] for r in valid if r.get("arrivalDate")]
        storage.complete_import_run(
            database,
            run_id,
            settings.import_runs_collection,
            records_fetched=quality["totalFetched"],
            records_valid=quality["totalValid"],
            records_invalid=quality["totalInvalid"],
            inserted=inserted,
            updated=updated,
            skipped=skipped,
            states_found=states_found,
            date_from=min(dates) if dates else None,
            date_to=max(dates) if dates else None,
        )
    finally:
        client.close()

    print(
        f"fetched={quality['totalFetched']} valid={quality['totalValid']} "
        f"invalid={quality['totalInvalid']} duplicates={quality['duplicates']} "
        f"inserted={inserted} updated={updated} skipped={skipped} "
        f"states={states_found}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
