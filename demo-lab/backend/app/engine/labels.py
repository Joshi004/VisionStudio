"""The owner's label fixes after freezing (Demo_lab_mvp_implementation_phases.md §4.4, CL-005).

A wrong source label found after the suite is frozen (in the pilot's spot-checks, CL-007) is
fixed here, in the database: the suite is never imported again once frozen. In the MVP an item can
only be marked `unlabelled`, with a reason; editing a value comes with CL-009's screen.

- The family applies the fix (`family.fix_label`), including items that depend on it (a derived
  notice deadline). Each fixed entry keeps `fix: {reason, fixed_on, was}`, as the importer's
  overrides do, so the screens show "Owner fix".
- Every changed item gets a `label_notes` entry: item, new status, reason, `fixed_on`,
  `fixed_at` (the exact time, which makes older judgements stale), what it `was`, and the suite
  version it belongs to.
- **Versions:** the first fix after a run has used the current version moves the suite to the
  next one ("1" → "1.1"); fixes made before the next run share it. Runs keep the
  `suite_version` they were sent with, and Re-check judges them against the current labels.

A draft is fixed in `label_overrides.json` and imported again (CL-003), so it is refused here.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Run, Suite, TestCase
from app.db.types import utcnow
from app.engine.suites import to_case_data, to_suite_data
from app.families.base import ExpectedStatus
from app.families.registry import get_family


class UnknownItem(LookupError):
    pass


class LabelFixRefused(Exception):
    """The fix is not allowed (409); the message says why."""


def next_version(version: str) -> str:
    """ "1" → "1.1", "1.1" → "1.2"."""
    major, _, minor = version.partition(".")
    return f"{major}.{int(minor) + 1 if minor.isdigit() else 1}"


async def fix_label(
    session: AsyncSession, case: TestCase, item: str, status: ExpectedStatus, reason: str
) -> Suite:
    """Fixes one item of a frozen suite's case and commits. Returns the suite."""
    suite = await session.get(Suite, case.suite_id)
    if suite is None:
        raise LookupError("No such suite.")
    family = get_family(suite.family_key)
    if item not in {known.id for known in family.items(to_suite_data(suite))}:
        raise UnknownItem(f"{family.title} has no item called {item!r}.")
    if suite.status != "frozen":
        raise LabelFixRefused(
            "This test set is still a draft: fix its labels in label_overrides.json and import "
            "it again."
        )
    if (case.expected.get(item) or {}).get("status") == status:
        raise LabelFixRefused(f"{item} of {case.case_key} is already {status}.")

    used = await session.scalar(
        select(Run.id).where(Run.suite_id == suite.id, Run.suite_version == suite.version).limit(1)
    )
    now = utcnow()
    if used is not None:
        suite.version = next_version(suite.version)
    fixed_on = now.date().isoformat()
    expected = family.fix_label(to_case_data(case), item, status, reason.strip(), fixed_on)
    notes: list[dict[str, Any]] = list(case.label_notes or [])
    for key, entry in expected.items():
        if entry == case.expected.get(key):
            continue
        notes.append(
            {
                "item": key,
                "status": entry.get("status"),
                "reason": entry.get("reason"),
                "fixed_on": fixed_on,
                "fixed_at": now.isoformat(),
                "was": dict(case.expected.get(key) or {}),
                "suite_version": suite.version,
            }
        )
    case.expected = expected
    case.label_notes = notes
    suite.updated_at = now
    await session.commit()
    return suite
