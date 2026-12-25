"""The owner's fixes to CUAD's labels, made before the suite is frozen (CL-003).

CUAD's labels are sometimes wrong (for example `cuad-015` names the party "Franchisee", because
the franchise form leaves the name blank). A draft suite is rebuilt from CUAD by the importer,
so a fix made only in the database would be lost at the next import. A fix is therefore written
into `data/label_overrides.json`, keyed by CUAD's file name and then by field, with the owner's
reason and the date:

    {"<CUAD file name>": {"parties": {"status": "unlabelled",
                                     "reason": "The form leaves the franchisee blank.",
                                     "fixed_on": "2026-12-18"}}}

The importer applies them after the cases are chosen, so the choice and the case ids never move.
Each fixed entry keeps `fix: {reason, fixed_on, was}`, `was` being the entry CUAD gave, and the
screens show the fix as its source. After the suite is frozen, a fix makes a new version (CL-007,
CL-009).

The notice deadline is worked out from the expiration date, the renewal term and the notice
period. A fix to one of those must say what the deadline becomes, or it would be left stale.
"""

from __future__ import annotations

import json
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.families.base import EXPECTED_STATUSES
from app.families.legal_contracts.fields import FIELDS_BY_ID

OVERRIDES_FILE = Path(__file__).parent / "data" / "label_overrides.json"
DEADLINE_INPUTS = ("expiration_date", "renewal_term", "notice_period")
_UNITS = ("day", "week", "month", "year")


class OverrideError(ValueError):
    """The overrides file breaks a rule. The message says which entry and why."""


@dataclass(frozen=True)
class LabelFix:
    item: str
    entry: Mapping[str, Any]  # the new expected entry: status, value, reason, ...
    reason: str
    fixed_on: str


def _is_date(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return len(value) == 10


def _value_ok(kind: str, value: Any) -> bool:
    if kind == "names":
        return (
            isinstance(value, list)
            and len(value) >= 2
            and all(isinstance(name, str) and name.strip() for name in value)
        )
    if kind == "date":
        return _is_date(value)
    if kind == "date_or_perpetual":
        return value == "perpetual" or _is_date(value)
    if kind == "jurisdiction":
        return isinstance(value, str) and bool(value.strip())
    if kind == "months":
        months = value.get("months") if isinstance(value, dict) else None
        return isinstance(months, int) and not isinstance(months, bool) and months > 0
    if kind == "duration":
        if not isinstance(value, dict):
            return False
        amount = value.get("amount")
        return (
            isinstance(amount, int)
            and not isinstance(amount, bool)
            and amount > 0
            and value.get("unit") in _UNITS
        )
    if kind == "bool":
        return isinstance(value, bool)
    return False


def _parse_fix(filename: str, item: str, raw: Any) -> LabelFix:
    where = f"The fix of {item!r} for {filename}"
    field = FIELDS_BY_ID.get(item)
    if field is None:
        raise OverrideError(f"{where}: there is no such field.")
    if not isinstance(raw, dict):
        raise OverrideError(f"{where} must be an object.")
    status = raw.get("status")
    if status not in EXPECTED_STATUSES:
        raise OverrideError(f"{where}: status must be one of {', '.join(EXPECTED_STATUSES)}.")
    reason = raw.get("reason")
    if not isinstance(reason, str) or not reason.strip():
        raise OverrideError(f"{where} needs a reason.")
    fixed_on = raw.get("fixed_on")
    if not _is_date(fixed_on):
        raise OverrideError(f"{where} needs fixed_on, a date like 2026-12-18.")
    unknown = set(raw) - {"status", "value", "reason", "fixed_on", "calculation", "review"}
    if unknown:
        raise OverrideError(f"{where} has unknown keys: {', '.join(sorted(unknown))}.")

    entry: dict[str, Any] = {"status": status}
    if status in ("stated", "derived"):
        if not _value_ok(field.value_kind, raw.get("value")):
            raise OverrideError(f"{where}: the value is not a valid {field.value_kind}.")
        entry["value"] = raw["value"]
        if status == "derived":
            calculation = raw.get("calculation")
            if not (
                isinstance(calculation, list)
                and calculation
                and all(isinstance(step, str) for step in calculation)
            ):
                raise OverrideError(f"{where}: a derived value needs its calculation steps.")
            entry["calculation"] = calculation
            entry["review"] = str(raw.get("review") or reason)
    elif "value" in raw and raw["value"] is not None:
        raise OverrideError(f"{where}: a {status} answer has no value.")
    if status == "not_stated":
        entry["value"] = None
    if status in ("not_stated", "unlabelled"):
        entry["reason"] = reason.strip()
    return LabelFix(item=item, entry=entry, reason=reason.strip(), fixed_on=fixed_on)


def parse_overrides(data: Any) -> dict[str, dict[str, LabelFix]]:
    """The fixes by CUAD file name and field. Raises `OverrideError`."""
    if not isinstance(data, dict):
        raise OverrideError("label_overrides.json must hold an object.")
    found: dict[str, dict[str, LabelFix]] = {}
    for filename, fixes in data.items():
        if filename.startswith("_"):
            continue  # notes about the file itself
        if not isinstance(fixes, dict) or not fixes:
            raise OverrideError(f"The fixes for {filename} must be an object of fields.")
        parsed = {item: _parse_fix(filename, item, raw) for item, raw in fixes.items()}
        inputs = [item for item in DEADLINE_INPUTS if item in parsed]
        if inputs and "notice_deadline" not in parsed:
            raise OverrideError(
                f"The fixes for {filename} change {', '.join(inputs)}, which the notice deadline "
                "is worked out from. Add a notice_deadline fix too, saying what it becomes."
            )
        found[filename] = parsed
    return found


@lru_cache
def load_overrides(path: Path = OVERRIDES_FILE) -> dict[str, dict[str, LabelFix]]:
    """Raises `OverrideError` for a broken file."""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise OverrideError(f"label_overrides.json is not valid JSON: {exc}") from None
    return parse_overrides(data)


def apply_fixes(
    expected: Mapping[str, Mapping[str, Any]], fixes: Mapping[str, LabelFix]
) -> dict[str, dict[str, Any]]:
    """The expected answers with the fixes applied. Each fixed entry keeps what CUAD gave."""
    result = {item: dict(entry) for item, entry in expected.items()}
    for item, fix in fixes.items():
        was = dict(expected.get(item) or {})
        result[item] = {
            **fix.entry,
            "fix": {"reason": fix.reason, "fixed_on": fix.fixed_on, "was": was},
        }
    return result
