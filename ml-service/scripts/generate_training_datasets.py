"""Generate training-ready datasets from MongoDB to dataset/training/<State>/.

Base historical fields only - lag / rolling features are Phase 4B.

Usage:
    python scripts/generate_training_datasets.py --state all
    python scripts/generate_training_datasets.py --state Maharashtra
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import settings
from app.logging_config import logger
from app.pipeline import exports, storage


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="Generate training-ready datasets")
    parser.add_argument("--state", default="all", help="state or 'all'")
    parser.add_argument("--dataset-dir", default=None, help="output root (default DATASET_DIR)")
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    logging.getLogger("pipeline").setLevel(logging.INFO)

    state_filter = None if args.state.strip().lower() in ("all", "") else args.state.strip()
    dataset_dir = args.dataset_dir or settings.dataset_dir

    client = storage.mongo_client(settings.pipeline_mongo_uri)
    try:
        database = client[settings.pipeline_mongo_db]
        states = [state_filter] if state_filter else None
        written = exports.export_training_datasets(
            database, dataset_dir, settings.mandi_collection, states=states
        )
    finally:
        client.close()

    for path in written:
        print(path)
    print(f"exported {len(written)} training dataset(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
