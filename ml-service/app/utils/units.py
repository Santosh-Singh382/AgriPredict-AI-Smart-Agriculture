"""Unit normalisation helpers.

All training and inference is performed on per-quintal prices so that
Kilogram / Tonne prices become comparable with Quintal prices.
"""

# Factor to convert a price in the given unit to a per-quintal price.
# 1 quintal = 100 kg, 1 tonne = 10 quintal.
TO_QUINTAL_FACTORS = {
    "Quintal": 1.0,
    "Kilogram": 100.0,
    "Tonne": 10.0,
}

SUPPORTED_UNITS = frozenset(TO_QUINTAL_FACTORS.keys())


def to_per_quintal(price, unit):
    factor = TO_QUINTAL_FACTORS.get(unit)
    if factor is None:
        return None
    return float(price) * factor


def from_per_quintal(price, unit):
    factor = TO_QUINTAL_FACTORS.get(unit)
    if factor is None or factor == 0:
        return price
    return float(price) / factor


def round2(value):
    return round(value, 2)
