"""Export the CropPrice dataset from MongoDB into a flat CSV for training.

The ML service reads historical mandi data directly from MongoDB (pymongo)
so that it stays independent of the Node.js backend's HTTP API.
"""

import pandas as pd
from pymongo import MongoClient

from app.config import settings
from app.logging_config import logger


def export_dataset(output_path=None):
    client = MongoClient(settings.mongo_uri, serverSelectionTimeoutMS=5000)
    db = client[settings.mongo_db]
    out_path = output_path or settings.dataset_path
    out_path.parent.mkdir(parents=True, exist_ok=True)

    crops = {c["_id"]: c for c in db["crops"].find({})}
    markets = {m["_id"]: m for m in db["markets"].find({})}

    rows = []
    cursor = db["cropprices"].find({}).sort("date", 1)
    for doc in cursor:
        crop = crops.get(doc.get("crop"))
        market = markets.get(doc.get("market"))
        if not crop or not market:
            continue
        rows.append(
            {
                "crop": crop.get("name", ""),
                "variety": crop.get("variety", ""),
                "market": market.get("name", ""),
                "state": market.get("state", ""),
                "district": market.get("district", ""),
                "date": doc.get("date").strftime("%Y-%m-%d") if doc.get("date") else "",
                "minPrice": doc.get("minPrice"),
                "maxPrice": doc.get("maxPrice"),
                "modalPrice": doc.get("modalPrice"),
                "unit": doc.get("unit", "Quintal"),
            }
        )

    df = pd.DataFrame(rows)
    df.to_csv(out_path, index=False)
    client.close()
    logger.info("Exported %d rows to %s", len(df), out_path)
    return df


if __name__ == "__main__":
    export_dataset()
