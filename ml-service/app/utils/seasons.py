"""Season detection.

Season is derived from the sowing calendar when the crop has no explicit
season configured. The mapping below is a configurable default that follows
the typical Indian agricultural calendar:

  - Kharif  : sown Jun-Oct, harvested around Sep-Dec
  - Rabi    : sown Oct-Mar, harvested around Mar-Jun
  - Zaid    : Apr-May (short summer season)

Months are 1-indexed (datetime.month).
"""

SEASON_BY_MONTH = {
    6: "Kharif",
    7: "Kharif",
    8: "Kharif",
    9: "Kharif",
    10: "Rabi",
    11: "Rabi",
    12: "Rabi",
    1: "Rabi",
    2: "Rabi",
    3: "Rabi",
    4: "Zaid",
    5: "Zaid",
}

# Crop-specific seasons override the calendar default when present.
CROP_SEASON_MAP = {
    "wheat": "Rabi",
    "rice": "Kharif",
    "rice (paddy)": "Kharif",
    "paddy": "Kharif",
    "soybean": "Kharif",
    "maize": "Kharif",
    "cotton": "Kharif",
    "sugarcane": "Year Round",
    "tomato": "Year Round",
    "onion": "Rabi",
    "potato": "Zaid",
}


def season_from_month(month):
    return SEASON_BY_MONTH.get(month, "Rabi")


def crop_season(crop_name, month):
    """Return the season for a crop, preferring a crop-specific mapping."""
    name = (crop_name or "").strip().lower()
    if name in CROP_SEASON_MAP:
        return CROP_SEASON_MAP[name]
    return season_from_month(month)
