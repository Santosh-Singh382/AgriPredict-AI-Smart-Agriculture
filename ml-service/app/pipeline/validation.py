"""Validation rules for canonical mandi price records.

Rules (from the Phase 4A spec):
    - essential fields must be present (state, district, market, commodity,
      arrivalDate, prices)
    - dates must parse and fall within a sane window (>= 2000-01-01, not in
      the future)
    - prices must be numeric and non-negative
    - minPrice <= maxPrice
    - modalPrice must lie between minPrice and maxPrice (inclusive)

Invalid records are reported and stored separately - source prices are never
silently modified.
"""

from __future__ import annotations

from datetime import date, datetime

MIN_DATE = date(2000, 1, 1)


def validate_canonical(canonical, today=None):
    """Return (is_valid, issues) for a canonical record.

    `issues` is a list of machine-readable keys, e.g. ["missingState"] or
    ["invalidPrice", "missingDate"].
    """
    issues = []
    today = today or date.today()

    if not canonical.get("state"):
        issues.append("missingState")
    if not canonical.get("district"):
        issues.append("missingDistrict")
    if not canonical.get("market"):
        issues.append("missingMarket")
    if not canonical.get("commodity"):
        issues.append("missingCommodity")

    arrival = canonical.get("arrivalDate")
    if not arrival:
        if canonical.get("_rawArrivalDate"):
            issues.append("invalidDate")
        else:
            issues.append("missingDate")
    else:
        try:
            d = datetime.strptime(arrival, "%Y-%m-%d").date()
            if d < MIN_DATE or d > today:
                issues.append("invalidDate")
        except ValueError:
            issues.append("invalidDate")

    for field in ("minPrice", "maxPrice", "modalPrice"):
        value = canonical.get(field)
        if value is None:
            issues.append(f"missing{field[0].upper()}{field[1:]}")
        elif value < 0:
            issues.append("invalidPrice")

    min_price = canonical.get("minPrice")
    max_price = canonical.get("maxPrice")
    modal_price = canonical.get("modalPrice")

    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):
        issues.append("invalidPrice")
    if (
        modal_price is not None
        and min_price is not None
        and max_price is not None
        and not (min_price <= modal_price <= max_price)
    ):
        issues.append("invalidPrice")

    return len(issues) == 0, issues
