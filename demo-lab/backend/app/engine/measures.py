"""Measures that show their working (Demo_lab_mvp_implementation_phases.md §4.10, CL-005).

Every number on the results screen comes with the formula in words, the inputs it used, and a
line with the real figures, e.g.:

    {"value": 0.0123, "formula": "total spend ÷ passed attempts",
     "inputs": {"total_spend_usd": 2.61, "passed_attempts": 212},
     "shown": "$2.61 ÷ 212 = $0.0123 per correct contract"}

Rules used throughout:
- **Median**: `statistics.median`.
- **90th percentile**: `statistics.quantiles(values, n=10, method="inclusive")[8]`, which
  interpolates between the two nearest values; with one value, that value.
- **95% range** of a rate: the Wilson score interval, z = 1.96.
- A measure with nothing to work from has `value: null` and says why in `shown`.
"""

from __future__ import annotations

import math
import statistics
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

Z_95 = 1.96
_DIGITS = 9


@dataclass(frozen=True)
class Measure:
    value: float | None
    formula: str
    inputs: Mapping[str, Any] = field(default_factory=dict)
    shown: str = ""

    def as_dict(self) -> dict[str, Any]:
        return {
            "value": self.value,
            "formula": self.formula,
            "inputs": dict(self.inputs),
            "shown": self.shown,
        }


def rounded(value: float | None) -> float | None:
    return None if value is None else round(value, _DIGITS)


def pct(value: float) -> str:
    return f"{value * 100:.1f}%"


def money(value: float) -> str:
    """$ with enough digits for small amounts: $12.35, $0.0123, $0.000633."""
    size = abs(value)
    if size >= 1 or size == 0:
        return f"${value:,.2f}"
    if size >= 0.01:
        return f"${value:.4f}"
    return f"${value:.6f}"


def count(value: float) -> str:
    return f"{value:,.0f}" if float(value).is_integer() else f"{value:,.1f}"


def plural(n: int, one: str, many: str | None = None) -> str:
    """ "1 answer", "2 answers", "1 try", "3 tries"."""
    return f"{n:,} {one if n == 1 else (many or one + 's')}"


def seconds(value: float) -> str:
    return f"{value:.1f} s"


def median(values: Sequence[float]) -> float | None:
    return float(statistics.median(values)) if values else None


def p90(values: Sequence[float]) -> float | None:
    if not values:
        return None
    if len(values) == 1:
        return float(values[0])
    return float(statistics.quantiles(values, n=10, method="inclusive")[8])


def mean(values: Sequence[float]) -> float | None:
    return float(statistics.fmean(values)) if values else None


def wilson(successes: int, trials: int, z: float = Z_95) -> tuple[float, float] | None:
    """The Wilson score interval of `successes` out of `trials`."""
    if trials <= 0:
        return None
    p = successes / trials
    denominator = 1 + z * z / trials
    centre = (p + z * z / (2 * trials)) / denominator
    half = z * math.sqrt(p * (1 - p) / trials + z * z / (4 * trials * trials)) / denominator
    return max(0.0, centre - half), min(1.0, centre + half)


def rate(
    part: int,
    whole: int,
    *,
    formula: str,
    part_name: str,
    whole_name: str,
    with_range: bool = False,
    empty: str = "Nothing to count yet.",
) -> Measure:
    """part ÷ whole as a share, optionally with its Wilson 95% range."""
    inputs: dict[str, Any] = {part_name: part, whole_name: whole}
    if whole == 0:
        return Measure(None, formula, inputs, empty)
    value = part / whole
    shown = f"{part:,} ÷ {whole:,} = {pct(value)}"
    if with_range:
        low, high = wilson(part, whole) or (0.0, 0.0)
        inputs.update({"range_low": rounded(low), "range_high": rounded(high), "z": Z_95})
        shown += f" (95% range {pct(low)}–{pct(high)}, Wilson)"
    return Measure(rounded(value), formula, inputs, shown)


def summary(
    values: Sequence[float],
    how: str,
    *,
    what: str,
    unit: str,
    fmt: Any,
    empty: str = "No attempts to work from.",
) -> Measure:
    """The mean, median or 90th percentile of some values, with the count and the extremes."""
    formula = {
        "mean": f"sum of {what} ÷ number of attempts",
        "median": f"middle value of {what}",
        "p90": f"90th percentile of {what} (inclusive method)",
    }[how]
    inputs: dict[str, Any] = {"attempts": len(values), "unit": unit}
    if not values:
        return Measure(None, formula, inputs, empty)
    value = {"mean": mean, "median": median, "p90": p90}[how](values)
    assert value is not None
    inputs.update({"min": rounded(min(values)), "max": rounded(max(values))})
    if how == "mean":
        total = float(sum(values))
        inputs["sum"] = rounded(total)
        shown = f"{fmt(total)} ÷ {len(values):,} = {fmt(value)}"
    else:
        label = "median" if how == "median" else "90th percentile"
        shown = f"{label} of {plural(len(values), 'attempt')} = {fmt(value)}"
    return Measure(rounded(value), formula, inputs, shown)
