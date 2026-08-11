"""Dataset cleaning, validation and data-quality reporting.

Every major cleaning step is logged. Invalid rows are NOT silently deleted —
they are collected into a data-quality report so they can be reviewed.
"""

import json
from datetime import datetime

import numpy as np
import pandas as pd

from app.logging_config import logger
from app.utils.units import SUPPORTED_UNITS, to_per_quintal

REQUIRED_COLUMNS = [
    "crop",
    "variety",
    "market",
    "state",
    "district",
    "date",
    "minPrice",
    "maxPrice",
    "modalPrice",
    "unit",
]

MIN_YEAR = 2000


def load_dataset(path):
    df = pd.read_csv(path)
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Dataset missing required columns: {missing}")
    return df


def clean_dataset(df):
    """Clean and validate a crop-price dataframe.

    Returns (clean_df, report) where report is a dict of quality metrics and
    the invalid rows that were excluded (for transparency).
    """
    logger.info("Starting dataset cleaning (rows=%d)", len(df))
    df = df.copy()

    report = {
        "generatedAt": datetime.utcnow().isoformat() + "Z",
        "totalRecords": int(len(df)),
        "validRecords": 0,
        "invalidRecords": 0,
        "missingValues": int(df.isna().sum().sum()),
        "duplicateRecords": 0,
        "outliers": 0,
        "invalidRows": [],
    }

    # --- Column mapping (preserve original schema; build ML columns) ---
    df = df.rename(
        columns={
            "modalPrice": "modalPrice",
        }
    )

    # --- Duplicates (unique on crop/market/date/unit) ---
    before = len(df)
    df = df.drop_duplicates(subset=["crop", "market", "date", "unit"], keep="first")
    report["duplicateRecords"] = int(before - len(df))
    if report["duplicateRecords"]:
        logger.info("Removed %d duplicate records", report["duplicateRecords"])

    # --- Missing / blank identifiers ---
    mask_missing_crop = df["crop"].isna() | (df["crop"].astype(str).str.strip() == "")
    mask_missing_market = df["market"].isna() | (df["market"].astype(str).str.strip() == "")
    invalid = df[mask_missing_crop | mask_missing_market].copy()
    invalid["_reason"] = "missing crop or market"
    df = df[~(mask_missing_crop | mask_missing_market)]

    # --- Dates ---
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    mask_bad_date = df["date"].isna() | (df["date"].dt.year < MIN_YEAR) | (df["date"] > datetime.now())
    bad = df[mask_bad_date].copy()
    bad["_reason"] = "invalid/impossible date"
    invalid = pd.concat([invalid, bad])
    df = df[~mask_bad_date]
    if len(bad):
        logger.info("Excluded %d rows with invalid dates", len(bad))

    # --- Units ---
    df["unit"] = df["unit"].astype(str).str.strip()
    mask_bad_unit = ~df["unit"].isin(SUPPORTED_UNITS)
    bad = df[mask_bad_unit].copy()
    bad["_reason"] = "unsupported unit"
    invalid = pd.concat([invalid, bad])
    df = df[~mask_bad_unit]
    if len(bad):
        logger.info("Excluded %d rows with unsupported unit", len(bad))

    # --- Prices: numeric, non-negative, min <= modal <= max ---
    for col in ["minPrice", "maxPrice", "modalPrice"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    mask_bad_price = (
        df[["minPrice", "maxPrice", "modalPrice"]].isna().any(axis=1)
        | (df["minPrice"] < 0)
        | (df["maxPrice"] < 0)
        | (df["modalPrice"] < 0)
        | (df["modalPrice"] > df["maxPrice"])
        | (df["modalPrice"] < df["minPrice"])
    )
    bad = df[mask_bad_price].copy()
    bad["_reason"] = "invalid price (negative or min/max/modal order violated)"
    invalid = pd.concat([invalid, bad])
    df = df[~mask_bad_price]
    if len(bad):
        logger.info("Excluded %d rows with invalid prices", len(bad))

    # --- Per-quintal normalisation ---
    df["minPricePerQuintal"] = [
        to_per_quintal(v, u) for v, u in zip(df["minPrice"], df["unit"], strict=False)
    ]
    df["maxPricePerQuintal"] = [
        to_per_quintal(v, u) for v, u in zip(df["maxPrice"], df["unit"], strict=False)
    ]
    df["modalPricePerQuintal"] = [
        to_per_quintal(v, u) for v, u in zip(df["modalPrice"], df["unit"], strict=False)
    ]

    # --- Outlier detection (IQR per crop/market) — flagged, not deleted ---
    outlier_mask = pd.Series(False, index=df.index)
    for _, group in df.groupby(["crop", "market"]):
        if len(group) < 5:
            continue
        q1 = group["modalPricePerQuintal"].quantile(0.25)
        q3 = group["modalPricePerQuintal"].quantile(0.75)
        iqr = q3 - q1
        if iqr == 0 or np.isnan(iqr):
            continue
        lower, upper = q1 - 3.0 * iqr, q3 + 3.0 * iqr
        outlier_mask |= (group["modalPricePerQuintal"] < lower) | (
            group["modalPricePerQuintal"] > upper
        )
    report["outliers"] = int(outlier_mask.sum())
    if report["outliers"]:
        logger.info("Flagged %d potential outliers (kept in dataset)", report["outliers"])

    # --- Chronological sort ---
    df = df.sort_values(["crop", "market", "date"]).reset_index(drop=True)

    # --- Final tally ---
    report["invalidRecords"] = int(len(invalid)) if not invalid.empty else 0
    report["validRecords"] = int(len(df))
    report["missingValues"] = int(df.isna().sum().sum())

    invalid_rows = []
    if not invalid.empty:
        for _, row in invalid.head(200).iterrows():
            invalid_rows.append(
                {
                    "crop": str(row.get("crop", "")),
                    "market": str(row.get("market", "")),
                    "date": str(row.get("date", ""))[:10],
                    "unit": str(row.get("unit", "")),
                    "reason": str(row.get("_reason", "")),
                }
            )
    report["invalidRows"] = invalid_rows

    logger.info(
        "Cleaning complete: %d valid, %d invalid, %d duplicates, %d outliers",
        report["validRecords"],
        report["invalidRecords"],
        report["duplicateRecords"],
        report["outliers"],
    )
    return df, report


def save_report(report, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, default=str)
    logger.info("Data-quality report written to %s", path)
