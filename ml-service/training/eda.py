"""Exploratory Data Analysis for the crop price dataset.

Generates charts under ml-service/reports/.
Run:  python -m training.eda
"""

import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

from app.config import settings
from app.utils.seasons import crop_season

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

plt.rcParams.update({"figure.dpi": 120, "font.size": 9})


def run_eda(dataset_path=None):
    path = Path(dataset_path) if dataset_path else settings.clean_dataset_path
    if not path.exists():
        path = settings.dataset_path
    df = pd.read_csv(path)
    df["date"] = pd.to_datetime(df["date"])
    reports = settings.reports_dir
    reports.mkdir(parents=True, exist_ok=True)

    # 1. Price distribution
    fig, ax = plt.subplots()
    df["modalPrice"].hist(bins=50, ax=ax, color="#16a34a", alpha=0.85)
    ax.set_title("Modal Price Distribution")
    ax.set_xlabel("Modal Price")
    fig.tight_layout()
    fig.savefig(reports / "price_distribution.png")
    plt.close(fig)

    # 2. Monthly price trend (average modal price)
    monthly = df.groupby(df["date"].dt.to_period("M"))["modalPrice"].mean()
    fig, ax = plt.subplots(figsize=(10, 4))
    monthly.plot(ax=ax, marker="o", color="#0284c7")
    ax.set_title("Monthly Average Modal Price")
    ax.set_ylabel("Average Modal Price")
    fig.tight_layout()
    fig.savefig(reports / "monthly_trend.png")
    plt.close(fig)

    # 3. Yearly price trend
    yearly = df.groupby(df["date"].dt.year)["modalPrice"].mean()
    fig, ax = plt.subplots()
    yearly.plot(kind="bar", ax=ax, color="#d97706")
    ax.set_title("Yearly Average Modal Price")
    ax.set_ylabel("Average Modal Price")
    fig.tight_layout()
    fig.savefig(reports / "yearly_trend.png")
    plt.close(fig)

    # 4. Crop-wise average price
    crop_avg = df.groupby("crop")["modalPrice"].mean().sort_values()
    fig, ax = plt.subplots(figsize=(9, 5))
    crop_avg.plot(kind="barh", ax=ax, color="#059669")
    ax.set_title("Average Modal Price by Crop")
    ax.set_xlabel("Average Modal Price")
    fig.tight_layout()
    fig.savefig(reports / "crop_wise_average.png")
    plt.close(fig)

    # 5. Market-wise average price
    market_avg = df.groupby("market")["modalPrice"].mean().sort_values()
    fig, ax = plt.subplots(figsize=(9, 5))
    market_avg.plot(kind="barh", ax=ax, color="#6366f1")
    ax.set_title("Average Modal Price by Market")
    ax.set_xlabel("Average Modal Price")
    fig.tight_layout()
    fig.savefig(reports / "market_wise_average.png")
    plt.close(fig)

    # 6. Seasonal trends
    df["season"] = [
        crop_season(crop, month)
        for crop, month in zip(df["crop"], df["date"].dt.month, strict=False)
    ]
    season_avg = df.groupby("season")["modalPrice"].mean().sort_values()
    fig, ax = plt.subplots()
    season_avg.plot(kind="bar", ax=ax, color="#10b981")
    ax.set_title("Average Modal Price by Season")
    ax.set_ylabel("Average Modal Price")
    fig.tight_layout()
    fig.savefig(reports / "seasonal_trend.png")
    plt.close(fig)

    # 7. Min vs Max vs Modal
    sample = df[["date", "minPrice", "maxPrice", "modalPrice"]].groupby("date").mean()
    sample = sample.tail(120)
    fig, ax = plt.subplots(figsize=(10, 4))
    ax.plot(sample.index, sample["minPrice"], label="Min", color="#0284c7")
    ax.plot(sample.index, sample["modalPrice"], label="Modal", color="#16a34a")
    ax.plot(sample.index, sample["maxPrice"], label="Max", color="#d97706")
    ax.legend()
    ax.set_title("Min vs Max vs Modal Price (last 120 days)")
    fig.tight_layout()
    fig.savefig(reports / "min_max_modal.png")
    plt.close(fig)

    # 8. Price volatility (rolling std by crop)
    vol_df = df.sort_values("date").copy()
    vol_df["volatility"] = vol_df.groupby("crop")["modalPrice"].transform(
        lambda s: s.rolling(30).std()
    )
    fig, ax = plt.subplots(figsize=(9, 4))
    for crop, group in vol_df.groupby("crop"):
        ax.plot(group["date"], group["volatility"], label=crop, linewidth=1)
    ax.legend(ncol=3, fontsize=7)
    ax.set_title("30-day Rolling Price Volatility by Crop")
    fig.tight_layout()
    fig.savefig(reports / "volatility.png")
    plt.close(fig)

    print(f"EDA charts written to {reports}")


if __name__ == "__main__":
    run_eda()
