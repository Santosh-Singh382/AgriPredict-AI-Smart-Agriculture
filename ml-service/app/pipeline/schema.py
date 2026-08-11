"""Canonical schema mapping and conservative normalization for AGMARKNET data.

Verified against the live data.gov.in resource
`9ef84268-d588-465a-a308-a864a43d0070` (swagger at
data.gov.in/backend/dataapi/v1/swagger/9ef84268-d588-465a-a308-a864a43d0070):

    Source record fields:
        state, district, market, commodity, variety, grade,
        arrival_date ("DD/MM/YYYY"), min_price, max_price, modal_price

The resource does **not** expose:
    - a native unique record id,
    - a unit field (prices are wholesale, conventionally INR per quintal),
    - a date filter (only filters[state.keyword] / district / market /
      commodity / variety / grade are supported).

No values are invented. Fields absent from the source are left null / empty
and the original values are always preserved alongside the normalized ones.
"""

from __future__ import annotations

import hashlib
import re
from datetime import datetime, timezone

SOURCE = "data.gov.in"
SOURCE_DATASET = "Current Daily Price of Various Commodities from Various Markets (Mandi)"
SOURCE_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070"

# Well-documented alternate spellings used by AGMARKNET for the same state.
# "Keralam" is the official value in the feed; it denotes Kerala. The original
# value is always preserved in the `originalState` field.
STATE_ALIASES = {
    "keralam": "Kerala",
}

_WS_RE = re.compile(r"\s+")


def _collapse(value):
    """Trim and collapse any inner whitespace; return "" for None/blank."""
    if value is None:
        return ""
    return _WS_RE.sub(" ", str(value)).strip()


def normalize_state(value):
    """Whitespace/case normalization for state names.

    State names never contain acronyms, so title-casing is safe here. A small,
    explicit alias map resolves documented AGMARKNET spellings (Keralam).
    """
    v = _collapse(value)
    if not v:
        return ""
    aliased = STATE_ALIASES.get(v.casefold(), v)
    if aliased.isupper() or aliased.islower():
        return aliased.title()
    return aliased


def normalize_place_name(value):
    """Conservative normalization for district/market/commodity/variety.

    Collapses whitespace and title-cases only when the source value is entirely
    uppercase (an obvious data-entry formatting issue). Proper-cased names -
    including acronyms such as "APMC" - are left untouched. Markets/commodities
    are never merged.
    """
    v = _collapse(value)
    if not v:
        return ""
    if v.isupper():
        return v.title()
    return v


def normalize_grade(value):
    """Grade is collapsed only; case is preserved ("FAQ", "Large", ...)."""
    return _collapse(value)


def parse_date(value):
    """Parse an arrival date and return YYYY-MM-DD, or None if unparseable.

    The source sends DD/MM/YYYY; ISO and DD-MM-YYYY variants are tolerated.
    """
    if value is None:
        return None
    v = _collapse(value)
    if not v:
        return None
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(v, fmt).date().strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def parse_price(value):
    """Return a float price or None when the value is missing/not numeric."""
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def natural_key(canonical):
    """Deterministic natural key from the actual source fields.

    Components: state, district, market, commodity, variety, grade,
    arrivalDate, unit. casefold() makes "MAHARASHTRA" / "Maharashtra" collide;
    the original values are preserved separately for lineage.
    """
    parts = [
        canonical["state"],
        canonical["district"],
        canonical["market"],
        canonical["commodity"],
        canonical["variety"],
        canonical["grade"],
        canonical["arrivalDate"] or "",
        canonical["unit"] or "",
    ]
    return "|".join(p.casefold() for p in parts)


def build_ids(key):
    """Return (dedup_key, source_record_id) derived deterministically."""
    digest = hashlib.sha256(key.encode("utf-8")).hexdigest()
    return digest, f"{SOURCE_RESOURCE_ID}:{digest[:32]}"


def normalize_record(raw, import_run_id, now=None):
    """Map one raw data.gov.in record into the canonical structure.

    Normalization only - validity is decided by validation.validate_canonical.
    """
    now = now or datetime.now(timezone.utc)

    original_state = _collapse(raw.get("state"))
    original_district = _collapse(raw.get("district"))
    original_market = _collapse(raw.get("market"))
    original_commodity = _collapse(raw.get("commodity"))
    original_variety = _collapse(raw.get("variety"))

    canonical = {
        "state": normalize_state(original_state),
        "district": normalize_place_name(original_district),
        "market": normalize_place_name(original_market),
        "commodity": normalize_place_name(original_commodity),
        "variety": normalize_place_name(original_variety),
        "grade": normalize_grade(raw.get("grade")),
        "arrivalDate": parse_date(raw.get("arrival_date")),
        # Internal marker: distinguishes an unparseable date (invalidDates)
        # from an absent one (missingDate). Never persisted to MongoDB.
        "_rawArrivalDate": _collapse(raw.get("arrival_date")),
        "minPrice": parse_price(raw.get("min_price")),
        "maxPrice": parse_price(raw.get("max_price")),
        "modalPrice": parse_price(raw.get("modal_price")),
        # The source resource does not expose a unit field; we do not invent one.
        "unit": None,
        # Original source values (exact, unmodified).
        "originalState": original_state,
        "originalDistrict": original_district,
        "originalMarket": original_market,
        "originalCommodity": original_commodity,
        "originalVariety": original_variety,
        # Lineage.
        "source": SOURCE,
        "sourceDataset": SOURCE_DATASET,
        "sourceResourceId": SOURCE_RESOURCE_ID,
        "importRunId": import_run_id,
    }

    key = natural_key(canonical)
    dedup_key, source_record_id = build_ids(key)
    canonical["dedupKey"] = dedup_key
    canonical["sourceRecordId"] = source_record_id
    canonical["createdAt"] = now
    canonical["updatedAt"] = now
    return canonical
