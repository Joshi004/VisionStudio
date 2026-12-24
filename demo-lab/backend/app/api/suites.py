"""Test sets and their cases: `GET /api/suites`, `GET /api/suites/{id}`,
`POST /api/suites/{id}/freeze`, `POST /api/suites/{id}/selftest`, `GET /api/suites/{id}/cases`,
`GET /api/cases/{id}` and `PUT /api/cases/{id}/expected/{item}`.

The answers come from the case's family (`expected_view`), so these endpoints show any family's
cases without knowing what a contract is.

Freezing (CL-003) is the owner's approval of the test set: from then on its cases and prompt
never change, and runs may use it. It happens once. A label fix after that moves the suite to a
new version (CL-005, `PUT /api/cases/{id}/expected/{item}`).

The self-test (CL-005) proves the family's judge on the suite's own expected answers, with no
model calls. It is worked out when asked for, and not saved.
"""

from __future__ import annotations

import asyncio
from collections import Counter
from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from app.api.families import ItemOut, item_out
from app.core.config import get_config
from app.db.models import Suite, Task, TestCase
from app.db.session import SessionDep
from app.db.types import utcnow
from app.engine import labels
from app.engine.imports import task_key
from app.engine.suites import to_case_data, to_suite_data
from app.engine.tasks import ACTIVE_STATUSES
from app.families.base import EXPECTED_STATUSES, ExpectedEntry
from app.families.registry import get_family

router = APIRouter(tags=["suites"])

# Where the browser finds the data folder: the lab's nginx serves it read-only.
FILES_PREFIX = "/files/"


class SuiteSummary(BaseModel):
    id: int
    key: str
    family_key: str
    title: str
    version: str
    status: str
    case_count: int
    quick_count: int
    created_at: datetime
    updated_at: datetime
    frozen_at: datetime | None


class SuiteDetail(SuiteSummary):
    prompt_version: str
    prompt_text: str
    settings: dict[str, Any]
    seed: int | None
    quick_case_keys: list[str]
    items: list[ItemOut]
    # Cases per bucket (meta.bucket), and per item and status.
    cases_by_bucket: dict[str, int]
    statuses_by_item: dict[str, dict[str, int]]


class CaseRow(BaseModel):
    id: int
    case_key: str
    position: int
    source_ref: str
    quick: bool
    meta: dict[str, Any]
    # How many of its items have each status (stated, not_stated, derived, unlabelled).
    status_counts: dict[str, int]


class SourceOut(BaseModel):
    label: str
    raw: str


class ExpectedOut(BaseModel):
    item: str
    label: str
    level: int
    status: str
    scored: bool
    value: Any
    value_shown: str
    reason: str | None
    sources: list[SourceOut]
    passages: list[str]
    calculation: list[str] | None
    review: str | None
    fixed: str | None  # the owner's reason, when the source's label was fixed


class CaseFile(BaseModel):
    kind: str  # e.g. text, pdf
    path: str  # inside the data folder
    url: str  # for the browser


class CaseDetail(BaseModel):
    id: int
    suite_id: int
    suite_key: str
    case_key: str
    position: int
    quick: bool
    source: str
    source_ref: str
    source_url: str | None
    meta: dict[str, Any]
    files: list[CaseFile]
    expected: list[ExpectedOut]
    label_notes: list[dict[str, Any]]


def _summary_fields(suite: Suite, case_count: int) -> dict[str, Any]:
    return {
        "id": suite.id,
        "key": suite.key,
        "family_key": suite.family_key,
        "title": suite.title,
        "version": suite.version,
        "status": suite.status,
        "case_count": case_count,
        "quick_count": len(suite.quick_case_keys),
        "created_at": suite.created_at,
        "updated_at": suite.updated_at,
        "frozen_at": suite.frozen_at,
    }


def _status_counts(expected: dict[str, Any]) -> dict[str, int]:
    counts = Counter(str(entry.get("status")) for entry in expected.values())
    return {status: counts.get(status, 0) for status in EXPECTED_STATUSES}


def _expected_out(entry: ExpectedEntry) -> ExpectedOut:
    return ExpectedOut(
        item=entry.item,
        label=entry.label,
        level=entry.level,
        status=entry.status,
        scored=entry.scored,
        value=entry.value,
        value_shown=entry.value_shown,
        reason=entry.reason,
        sources=[SourceOut(label=source.label, raw=source.raw) for source in entry.sources],
        passages=list(entry.passages),
        calculation=list(entry.calculation) if entry.calculation is not None else None,
        review=entry.review,
        fixed=entry.fixed,
    )


async def _suite_or_404(session: SessionDep, suite_id: int) -> Suite:
    suite = await session.get(Suite, suite_id)
    if suite is None:
        raise HTTPException(status_code=404, detail="No such suite.")
    return suite


@router.get("/suites", response_model=list[SuiteSummary])
async def list_suites(session: SessionDep) -> list[SuiteSummary]:
    counts = dict(
        (
            await session.execute(
                select(TestCase.suite_id, func.count()).group_by(TestCase.suite_id)
            )
        ).all()
    )
    suites = await session.scalars(select(Suite).order_by(Suite.id))
    return [SuiteSummary(**_summary_fields(suite, counts.get(suite.id, 0))) for suite in suites]


@router.get("/suites/{suite_id}", response_model=SuiteDetail)
async def get_suite(suite_id: int, session: SessionDep) -> SuiteDetail:
    suite = await _suite_or_404(session, suite_id)
    return await _suite_detail(session, suite)


@router.post(
    "/suites/{suite_id}/freeze",
    response_model=SuiteDetail,
    responses={
        404: {"description": "No such suite."},
        409: {"description": "Already frozen, or an import of this suite is running."},
    },
)
async def freeze_suite(suite_id: int, session: SessionDep) -> SuiteDetail:
    """Approves the test set: it becomes `frozen` and never changes again."""
    suite = await _suite_or_404(session, suite_id)
    if suite.status == "frozen":
        raise HTTPException(
            status_code=409,
            detail="This test set is already frozen. A change to it needs a new version.",
        )
    family = get_family(suite.family_key)
    keys = [
        task_key(family.key, importer.key)
        for importer in family.importers().values()
        if importer.suite_key == suite.key
    ]
    if keys:
        busy = await session.scalar(
            select(Task.id).where(Task.key.in_(keys), Task.status.in_(ACTIVE_STATUSES)).limit(1)
        )
        if busy is not None:
            raise HTTPException(
                status_code=409,
                detail="An import of this test set is running. Wait for it to finish, then "
                "freeze it.",
            )
    now = utcnow()
    suite.status = "frozen"
    suite.frozen_at = now
    suite.updated_at = now
    await session.commit()
    return await _suite_detail(session, suite)


class SelfTestCheck(BaseModel):
    key: str
    label: str
    cases: int  # how many cases it applied to
    caught: int
    passed: bool
    failures: list[dict[str, Any]]  # the first ones: case_key, item, problem


class SelfTestOut(BaseModel):
    suite_id: int
    suite_version: str
    judge_version: str
    passed: bool
    checks: list[SelfTestCheck]


@router.post(
    "/suites/{suite_id}/selftest",
    response_model=SelfTestOut,
    responses={
        404: {"description": "No such suite."},
        501: {"description": "The suite's family has no judge yet."},
    },
)
async def selftest_suite(suite_id: int, session: SessionDep) -> SelfTestOut:
    """Proves the judge: the true answers of every case must score 100%, and each kind of broken
    answer must be caught. No model calls; nothing is saved.
    """
    suite = await _suite_or_404(session, suite_id)
    rows = await session.scalars(
        select(TestCase).where(TestCase.suite_id == suite.id).order_by(TestCase.position)
    )
    cases = [to_case_data(row) for row in rows]
    family = get_family(suite.family_key)
    try:
        result = await asyncio.to_thread(
            family.selftest, to_suite_data(suite), cases, get_config().data_dir
        )
    except NotImplementedError as exc:
        raise HTTPException(status_code=501, detail=f"{exc}.") from None
    return SelfTestOut(
        suite_id=suite.id,
        suite_version=suite.version,
        judge_version=family.judge_version,
        passed=result.passed,
        checks=[SelfTestCheck(**check) for check in result.checks],
    )


async def _suite_detail(session: SessionDep, suite: Suite) -> SuiteDetail:
    cases = list(await session.scalars(select(TestCase).where(TestCase.suite_id == suite.id)))
    by_bucket = Counter(str(case.meta.get("bucket")) for case in cases if case.meta.get("bucket"))
    by_item: dict[str, Counter[str]] = {}
    for case in cases:
        for item, entry in case.expected.items():
            by_item.setdefault(item, Counter())[str(entry.get("status"))] += 1
    family = get_family(suite.family_key)
    return SuiteDetail(
        **_summary_fields(suite, len(cases)),
        prompt_version=suite.prompt_version,
        prompt_text=suite.prompt_text,
        settings=suite.settings,
        seed=suite.seed,
        quick_case_keys=list(suite.quick_case_keys),
        items=[item_out(item) for item in family.items(to_suite_data(suite))],
        cases_by_bucket=dict(by_bucket),
        statuses_by_item={
            item: {status: counts.get(status, 0) for status in EXPECTED_STATUSES}
            for item, counts in by_item.items()
        },
    )


@router.get("/suites/{suite_id}/cases", response_model=list[CaseRow])
async def list_cases(
    suite_id: int,
    session: SessionDep,
    bucket: str | None = None,
    quick: bool | None = None,
    item: str | None = None,
    status: str | None = Query(default=None, description="An expected status, e.g. derived."),
) -> list[CaseRow]:
    """The suite's cases in order. `item` and `status` together: cases whose item has that
    status. `status` alone: cases with at least one item of that status.
    """
    suite = await _suite_or_404(session, suite_id)
    quick_keys = set(suite.quick_case_keys)
    rows = await session.scalars(
        select(TestCase).where(TestCase.suite_id == suite.id).order_by(TestCase.position)
    )
    result = []
    for row in rows:
        is_quick = row.case_key in quick_keys
        if bucket is not None and row.meta.get("bucket") != bucket:
            continue
        if quick is not None and is_quick != quick:
            continue
        if item is not None and status is not None:
            if (row.expected.get(item) or {}).get("status") != status:
                continue
        elif item is not None and item not in row.expected:
            continue
        elif status is not None and not any(
            entry.get("status") == status for entry in row.expected.values()
        ):
            continue
        result.append(
            CaseRow(
                id=row.id,
                case_key=row.case_key,
                position=row.position,
                source_ref=row.source_ref,
                quick=is_quick,
                meta=row.meta,
                status_counts=_status_counts(row.expected),
            )
        )
    return result


@router.get("/cases/{case_id}", response_model=CaseDetail)
async def get_case(case_id: int, session: SessionDep) -> CaseDetail:
    row = await session.get(TestCase, case_id)
    if row is None:
        raise HTTPException(status_code=404, detail="No such case.")
    suite = await _suite_or_404(session, row.suite_id)
    family = get_family(suite.family_key)
    entries = family.expected_view(to_suite_data(suite), to_case_data(row))
    return CaseDetail(
        id=row.id,
        suite_id=suite.id,
        suite_key=suite.key,
        case_key=row.case_key,
        position=row.position,
        quick=row.case_key in set(suite.quick_case_keys),
        source=row.source,
        source_ref=row.source_ref,
        source_url=row.source_url,
        meta=row.meta,
        files=[
            CaseFile(kind=kind, path=str(path), url=FILES_PREFIX + str(path))
            for kind, path in row.inputs.items()
        ],
        expected=[_expected_out(entry) for entry in entries],
        label_notes=list(row.label_notes or []),
    )


class LabelFixIn(BaseModel):
    # The MVP marks a wrong label unlabelled; editing a value comes with CL-009.
    status: Literal["unlabelled"] = "unlabelled"
    reason: str = Field(min_length=5, max_length=500)


@router.put(
    "/cases/{case_id}/expected/{item}",
    response_model=CaseDetail,
    responses={
        404: {"description": "No such case or item."},
        409: {"description": "The test set is a draft, or the item is already unlabelled."},
    },
)
async def fix_label(case_id: int, item: str, body: LabelFixIn, session: SessionDep) -> CaseDetail:
    """The owner's fix to a wrong label of a frozen test set (CL-005): the item becomes
    unlabelled, with the reason; what it was is kept. The first fix after a run used the
    current version moves the test set to the next version (1 → 1.1). Then press Re-check.
    """
    row = await session.get(TestCase, case_id)
    if row is None:
        raise HTTPException(status_code=404, detail="No such case.")
    try:
        await labels.fix_label(session, row, item, body.status, body.reason)
    except labels.UnknownItem as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from None
    except labels.LabelFixRefused as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from None
    return await get_case(case_id, session)
