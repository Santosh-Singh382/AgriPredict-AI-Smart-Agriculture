"""End-to-end Phase 4A pipeline orchestration.

Steps:
    1. Download (full / incremental, state-scoped) -> data/raw/<date>/
    2. Save raw data (each API page untouched)
    3. Validate + normalize into the canonical schema
    4. Deduplicate
    5. Import into MongoDB (bulk upsert by deterministic dedup key)
    6. Generate data_quality.json
    7. Generate state_summary.json
    8. Export state-wise datasets -> dataset/states/<State>/
    9. Export training-ready datasets -> dataset/training/<State>/

Critical errors abort the pipeline with a non-zero exit code; they are never
silently swallowed.
"""

from __future__ import annotations

import logging
from datetime import date, datetime, timezone

from app.config import settings
from app.pipeline import exports, reports, storage, transform
from app.pipeline.source import DataGovClient, download_resource

logger = logging.getLogger("pipeline")


class PipelineError(Exception):
    """A critical pipeline error that must stop the run."""


def _now():
    return datetime.now(timezone.utc)


def make_run_id(mode, state_filter):
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    return f"{stamp}_{mode}_{state_filter or 'all'}"


def download_step(client, raw_dir, mode, state_filter):
    logger.info("Step 1/9 - Downloading from data.gov.in (mode=%s, state=%s)", mode, state_filter or "all")
    fetched, pages, total = download_resource(
        client,
        raw_dir,
        mode=mode,
        state=state_filter,
        page_size=settings.data_gov_page_size,
        rate_delay=settings.data_gov_rate_delay,
    )
    if total <= 0:
        raise PipelineError("API returned total=0; aborting import")
    if fetched == 0:
        raise PipelineError("Downloaded 0 records; aborting import")
    return fetched, pages, total


def run_pipeline(mode="full", state_filter=None, raw_dir=None, dataset_dir=None, skip_download=False):
    """Run the full pipeline. Returns a summary dict."""
    start = _now()
    state_filter = state_filter or None
    run_id = make_run_id(mode, state_filter)

    raw_dir = raw_dir or (settings.raw_data_dir / date.today().isoformat())
    dataset_dir = dataset_dir or settings.dataset_dir
    reports_dir = settings.reports_dir

    client = DataGovClient(
        api_key=settings.data_gov_api_key,
        resource_id=settings.data_gov_resource_id,
        base_url=settings.data_gov_base_url,
        timeout=settings.data_gov_timeout,
        max_retries=settings.data_gov_max_retries,
        rate_delay=settings.data_gov_rate_delay,
    )

    summary = {
        "runId": run_id,
        "mode": mode,
        "stateFilter": state_filter or "all",
        "startedAt": start.isoformat(),
        "status": "running",
    }

    db = None
    try:
        fetched = pages = total = 0
        if not skip_download:
            fetched, pages, total = download_step(client, raw_dir, mode, state_filter)
        else:
            logger.info("Step 1/9 - Skipping download (raw pages already present)")

        logger.info("Step 2-4/9 - Validate, normalize, deduplicate")
        valid, invalid, quality = transform.transform_raw_pages(
            raw_dir, run_id, state_filter=state_filter
        )
        if not valid and not invalid:
            raise PipelineError("No records found in raw pages; nothing to import")

        logger.info("Step 5/9 - Import into MongoDB (%s.%s)", settings.pipeline_mongo_db, settings.mandi_collection)
        db = storage.mongo_client(settings.pipeline_mongo_uri)
        database = db[settings.pipeline_mongo_db]
        storage.ensure_indexes(
            database,
            settings.mandi_collection,
            settings.invalid_collection,
            settings.import_runs_collection,
        )
        storage.start_import_run(
            database, run_id, mode, state_filter, settings.import_runs_collection
        )

        try:
            inserted, updated, skipped = storage.upsert_records(
                database, valid, settings.mandi_collection, batch_size=settings.import_batch_size
            )
            storage.insert_invalid_records(
                database, invalid, settings.invalid_collection, batch_size=settings.import_batch_size
            )
        except Exception as exc:  # noqa: BLE001 - surface as failed run
            storage.fail_import_run(
                database, run_id, settings.import_runs_collection, str(exc)
            )
            raise

        states_found = sorted({r["state"] for r in valid})
        arrival_dates = [r["arrivalDate"] for r in valid if r.get("arrivalDate")]
        date_from = min(arrival_dates) if arrival_dates else None
        date_to = max(arrival_dates) if arrival_dates else None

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
            date_from=date_from,
            date_to=date_to,
        )

        logger.info("Step 6/9 - Data quality report")
        quality_report = reports.write_data_quality_report(quality, reports_dir)

        logger.info("Step 7/9 - State summary report")
        state_summary_path, state_summary = reports.write_state_summary(
            database, reports_dir, settings.mandi_collection
        )

        logger.info("Step 8/9 - Export state-wise datasets")
        state_files = exports.export_state_datasets(
            database, dataset_dir, settings.mandi_collection
        )

        logger.info("Step 9/9 - Export training-ready datasets")
        training_files = exports.export_training_datasets(
            database, dataset_dir, settings.mandi_collection
        )

        summary.update(
            {
                "status": "completed",
                "completedAt": _now().isoformat(),
                "downloadedRecords": fetched,
                "pages": pages,
                "totalFromApi": total,
                "fetched": quality["totalFetched"],
                "valid": quality["totalValid"],
                "invalid": quality["totalInvalid"],
                "duplicates": quality["duplicates"],
                "inserted": inserted,
                "updated": updated,
                "skipped": skipped,
                "statesFound": states_found,
                "dateFrom": date_from,
                "dateTo": date_to,
                "rawDir": str(raw_dir),
                "dataQualityReport": str(quality_report),
                "stateSummaryReport": str(state_summary_path),
                "stateDatasets": state_files,
                "trainingDatasets": training_files,
            }
        )
        logger.info("Pipeline completed in %.1fs", (_now() - start).total_seconds())
        return summary
    finally:
        if client is not None:
            client.close()
        if db is not None:
            db.close()
