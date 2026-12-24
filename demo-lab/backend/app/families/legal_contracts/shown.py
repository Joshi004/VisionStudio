"""Values in plain words, for the screens and the judge's whys: "2 October 2027", "12 months",
"90 days", "Yes" (Demo_lab_mvp_implementation_phases.md §4.4, §4.7).
"""

from __future__ import annotations

from collections.abc import Mapping
from datetime import date
from typing import Any

from app.families.legal_contracts.deadline import notice_shown
from app.families.legal_contracts.fields import Field


def date_shown(value: str) -> str:
    day = date.fromisoformat(value)
    return f"{day.day} {day:%B %Y}"


def months_shown(months: int) -> str:
    return f"{months} month{'' if months == 1 else 's'}"


def plain_value_shown(kind: str, value: Any) -> str:
    """A well-formed value of a field kind in plain words. `value` is never None here."""
    if kind == "names":
        return "; ".join(value)
    if kind == "date":
        return date_shown(value)
    if kind == "date_or_perpetual":
        return "Perpetual" if value == "perpetual" else date_shown(value)
    if kind == "months":
        return months_shown(int(value["months"]))
    if kind == "duration":
        return notice_shown(value)
    if kind == "bool":
        return "Yes" if value else "No"
    return str(value)


def value_shown(field: Field, entry: Mapping[str, Any]) -> str:
    """An expected value in plain words, e.g. "2 October 2027" or "12 months"."""
    status = entry.get("status")
    if status == "unlabelled":
        return "Unlabelled"
    value = entry.get("value")
    if value is None:
        return "Not stated"
    shown = plain_value_shown(field.value_kind, value)
    if field.value_kind == "months" and entry.get("limit") is not None:
        shown += f" (at most {entry['limit']} renewals)"
    return shown
