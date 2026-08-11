"""Deterministic deduplication for mandi price records.

The source resource has no native record id, so a deterministic key is derived
from the actual source fields (see schema.natural_key). The same key is used
as the MongoDB _id, so repeated imports update in place instead of inserting
duplicate records.
"""

from __future__ import annotations


def deduplicate(records):
    """Drop within-run duplicates, returning (unique_records, duplicate_count).

    `records` are canonical dicts carrying a `dedupKey`. The first occurrence
    of a key wins.
    """
    seen = set()
    unique = []
    duplicates = 0
    for record in records:
        key = record.get("dedupKey")
        if key in seen:
            duplicates += 1
            continue
        seen.add(key)
        unique.append(record)
    return unique, duplicates
