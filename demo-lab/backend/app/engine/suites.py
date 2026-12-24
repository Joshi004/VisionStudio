"""Saving the suites importers build, and handing rows to families as plain data
(Demo_lab_mvp_implementation_phases.md §4.2, CL-002).

`save_suite` makes the database and the suite's folder match a `SuiteDraft`, and changes nothing
when they already do, so an import can be run again safely:

- **no suite yet:** created;
- **a draft:** cases are updated in place by case key (ids stay), added or removed; files are
  written only when missing or different, and case folders no longer used are removed;
- **frozen:** nothing may change. An identical draft is `unchanged`; any difference fails,
  because a change to a frozen suite is a new version (CL-007). The suite's `version` is not
  compared: after the freeze, label fixes move it on (`1` → `1.1`, CL-005), and the importer
  always builds `1`. With the same fixes in the family's overrides file, the import is still
  `unchanged`.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import os
import re
import shutil
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Suite, TestCase
from app.db.types import utcnow
from app.engine.tasks import TaskFailed
from app.families.base import CaseData, CaseDraft, FileCopy, SuiteData, SuiteDraft

Outcome = Literal["created", "updated", "unchanged"]

_SUITE_FIELDS = (
    "family_key",
    "version",
    "title",
    "prompt_version",
    "prompt_text",
    "settings",
    "seed",
    "quick_case_keys",
)
_CASE_FIELDS = (
    "position",
    "source",
    "source_ref",
    "source_url",
    "inputs",
    "meta",
    "expected",
    "labels_raw",
)
_SAFE_FOLDER_NAME = re.compile(r"[\w.-]+")


@dataclass(frozen=True)
class SaveOutcome:
    suite_id: int
    outcome: Outcome
    files_written: int
    folders_removed: int


def to_suite_data(row: Suite) -> SuiteData:
    return SuiteData(
        id=row.id,
        key=row.key,
        family_key=row.family_key,
        version=row.version,
        title=row.title,
        prompt_version=row.prompt_version,
        prompt_text=row.prompt_text,
        settings=row.settings,
        seed=row.seed,
        quick_case_keys=tuple(row.quick_case_keys),
        status=row.status,
    )


def to_case_data(row: TestCase) -> CaseData:
    return CaseData(
        id=row.id,
        case_key=row.case_key,
        position=row.position,
        source=row.source,
        source_ref=row.source_ref,
        source_url=row.source_url,
        inputs=row.inputs,
        meta=row.meta,
        expected=row.expected,
        labels_raw=row.labels_raw,
        label_notes=tuple(row.label_notes or ()),
    )


def _plain(value: Any) -> Any:
    """As the JSON columns give it back: tuples become lists, keys become strings."""
    return json.loads(json.dumps(value))


def _suite_values(source: Suite | SuiteDraft) -> dict[str, Any]:
    return {name: _plain(getattr(source, name)) for name in _SUITE_FIELDS}


def _case_values(source: TestCase | CaseDraft) -> dict[str, Any]:
    return {name: _plain(getattr(source, name)) for name in _CASE_FIELDS}


def _same(a: Any, b: Any) -> bool:
    return json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True)


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def files_to_write(copies: tuple[FileCopy, ...], data_dir: Path) -> list[FileCopy]:
    """The copies whose file is missing or different. Blocking."""
    pending = []
    for copy in copies:
        dest = data_dir / copy.dest
        data = copy.read()
        if dest.is_file() and dest.stat().st_size == len(data):
            if _sha256(dest.read_bytes()) == _sha256(data):
                continue
        pending.append(copy)
    return pending


def write_files(copies: list[FileCopy], data_dir: Path) -> int:
    """Writes each file through a temporary file and a rename. Blocking."""
    for copy in copies:
        dest = data_dir / copy.dest
        dest.parent.mkdir(parents=True, exist_ok=True)
        temporary = dest.with_name(f".{dest.name}.{uuid.uuid4().hex}.tmp")
        temporary.write_bytes(copy.read())
        os.replace(temporary, dest)
    return len(copies)


def stale_case_folders(draft: SuiteDraft, data_dir: Path) -> list[Path]:
    """Case folders under the suite's folder that the draft no longer uses. Blocking."""
    cases_dir = data_dir / "suites" / draft.key / "cases"
    if not cases_dir.is_dir():
        return []
    keep = {case.case_key for case in draft.cases}
    return sorted(
        path
        for path in cases_dir.iterdir()
        if path.is_dir()
        and not path.is_symlink()
        and _SAFE_FOLDER_NAME.fullmatch(path.name)
        and path.name not in keep
    )


def remove_folders(folders: list[Path]) -> int:
    for folder in folders:
        shutil.rmtree(folder)
    return len(folders)


async def save_suite(session: AsyncSession, draft: SuiteDraft, data_dir: Path) -> SaveOutcome:
    """Makes the saved suite and its folder match `draft`. See the module's notes."""
    suite = await session.scalar(select(Suite).where(Suite.key == draft.key))
    rows: dict[str, TestCase] = {}
    if suite is not None:
        found = await session.scalars(select(TestCase).where(TestCase.suite_id == suite.id))
        rows = {row.case_key: row for row in found}

    new_suite = _suite_values(draft)
    new_cases = {case.case_key: (case, _case_values(case)) for case in draft.cases}
    same_suite = suite is not None and _same(_suite_values(suite), new_suite)
    same_but_version = suite is not None and _same(
        {**_suite_values(suite), "version": None}, {**new_suite, "version": None}
    )
    same_cases = set(rows) == set(new_cases) and all(
        _same(_case_values(rows[key]), values) for key, (_, values) in new_cases.items()
    )

    pending = await asyncio.to_thread(files_to_write, draft.files, data_dir)
    stale = await asyncio.to_thread(stale_case_folders, draft, data_dir)

    if suite is not None and suite.status == "frozen":
        if not (same_but_version and same_cases) or pending:
            raise TaskFailed(
                f"The suite {draft.key} is frozen, and this import would change it. A change to "
                "a frozen suite needs a new version (CL-007)."
            )
        return SaveOutcome(suite.id, "unchanged", 0, 0)

    written = await asyncio.to_thread(write_files, pending, data_dir)
    removed = await asyncio.to_thread(remove_folders, stale)

    if suite is None:
        suite = Suite(key=draft.key, status="draft", **new_suite)
        session.add(suite)
        await session.flush()
        for case, values in new_cases.values():
            session.add(TestCase(suite_id=suite.id, case_key=case.case_key, **values))
        await session.commit()
        return SaveOutcome(suite.id, "created", written, removed)

    if same_suite and same_cases:
        await session.commit()
        outcome: Outcome = "updated" if written or removed else "unchanged"
        return SaveOutcome(suite.id, outcome, written, removed)

    for name, value in new_suite.items():
        setattr(suite, name, value)
    suite.updated_at = utcnow()
    for key, row in rows.items():
        if key not in new_cases:
            await session.delete(row)
    await session.flush()
    for key, (case, values) in new_cases.items():
        row = rows.get(key)
        if row is None:
            session.add(TestCase(suite_id=suite.id, case_key=case.case_key, **values))
        else:
            for name, value in values.items():
                setattr(row, name, value)
    await session.commit()
    return SaveOutcome(suite.id, "updated", written, removed)
