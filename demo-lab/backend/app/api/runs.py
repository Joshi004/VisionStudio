"""Runs (§4.9, §4.14): `POST /api/runs/estimate`, `POST /api/runs`, `GET /api/runs`,
`GET /api/runs/{id}`, `POST /api/runs/{id}/stop`, `POST /api/runs/{id}/resume`,
`POST /api/runs/{id}/recheck`, `POST /api/runs/{id}/reprice` and `GET /api/runs/{id}/attempts`.

A run is created and started in one step, after the same checks the estimate shows: the suite is
frozen, every target has a confirmed price (unless `allow_unconfirmed_prices`, for tests and the
one-call check) and the estimate is under the cap. The worker does the rest.

Re-check and re-price (CL-005) cost nothing: Re-check judges every answer again (a background
task), and re-price works the costs out again with another date's prices. The results, one
attempt, compare and the CSV are in `api/results.py` and `api/attempts.py`.
"""

from __future__ import annotations

import asyncio
from datetime import date, datetime
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import defer

from app.api.families import BusyOut
from app.api.tasks import TaskOut, task_out
from app.core.data_folder import require_data_folder
from app.db.models import Attempt, Run, Suite, TestCase
from app.db.session import SessionDep
from app.engine import judging, runs, tasks, worker
from app.families.base import ItemResult
from app.families.registry import get_family
from app.providers.base import usage_counts

router = APIRouter(tags=["runs"])


class TargetIn(BaseModel):
    provider: str = "bitdeer"
    model: str = Field(min_length=1, max_length=200)
    # e.g. {"json_object": false} for a model that refuses response_format.
    settings: dict[str, Any] = Field(default_factory=dict)


class RunIn(BaseModel):
    suite_id: int
    targets: list[TargetIn] = Field(min_length=1, max_length=20)
    # "quick", "all", or a list of case ids.
    cases: Literal["quick", "all"] | list[int] = "quick"
    repeats: int = Field(default=3, ge=1, le=5)
    cap_usd: float = Field(default=runs.DEFAULT_CAP_USD, gt=0, le=10_000)
    label: str | None = Field(default=None, max_length=200)
    allow_unconfirmed_prices: bool = False


class Refusal(BaseModel):
    code: str
    message: str


class EstimateOut(BaseModel):
    suite_id: int
    suite_key: str
    suite_version: str
    suite_status: str
    priced_on: str
    cases: int
    case_ids: list[int]
    repeats: int
    calls: int
    prompt_tokens_by_case: dict[str, int]
    targets: list[dict[str, Any]]
    total_usd: float
    worst_case_usd: float
    cap_usd: float
    under_cap: bool
    formula: str
    refusals: list[Refusal]
    can_start: bool


class RunSummary(BaseModel):
    id: int
    suite_id: int
    suite_version: str
    label: str | None
    targets: list[dict[str, Any]]
    case_count: int
    repeats: int
    cap_usd: float
    spend_usd: float
    status: str
    stop_reason: str | None
    created_at: datetime
    finished_at: datetime | None
    attempts: int
    finished: int


class TargetProgress(BaseModel):
    provider: str
    model: str
    label: str
    counts: dict[str, int]


class RunProgress(BaseModel):
    attempts: int
    finished: int
    counts: dict[str, int]
    targets: list[TargetProgress]
    spend_usd: float
    cap_usd: float
    estimate_usd: float | None
    possibly_billed_usd: float
    in_flight: int
    errors_by_kind: dict[str, int]
    failed_by_kind: dict[str, int]
    stop_message: str | None


class RunDetail(RunSummary):
    case_ids: list[int]
    estimate: dict[str, Any] | None
    progress: RunProgress


class ResumeIn(BaseModel):
    cap_usd: float | None = Field(default=None, gt=0, le=10_000)
    retry_failed: bool = False


class RepriceIn(BaseModel):
    prices_on: date  # the prices valid on this date are used
    allow_unconfirmed_prices: bool = False


class AttemptRow(BaseModel):
    id: int
    provider: str
    model: str
    case_id: int
    repeat: int
    status: str
    started_at: datetime | None
    ttft_s: float | None
    total_s: float | None
    http_status: int | None
    finish_reason: str | None
    error: str | None
    transport_retries: int
    usage_missing: bool
    tokens: dict[str, int | None]
    cost_usd: float | None
    cost_estimated: bool | None
    response_id: str | None
    tries: list[dict[str, Any]]
    # The verdict (CL-005): null until judged.
    case_key: str
    judged: bool
    stale: bool
    passed: bool | None
    parse_failed: bool | None
    right: int | None
    scored: int | None
    format_problems: int | None
    results: dict[str, str]  # item → right, wrong, made_up, missed or skipped


def _plan(body: RunIn) -> runs.RunPlan:
    return runs.RunPlan(
        suite_id=body.suite_id,
        targets=[runs.TargetIn(t.provider, t.model.strip(), t.settings) for t in body.targets],
        cases=body.cases,
        repeats=body.repeats,
        cap_usd=body.cap_usd,
        label=body.label,
        allow_unconfirmed_prices=body.allow_unconfirmed_prices,
    )


def _http_error(exc: Exception) -> HTTPException:
    if isinstance(exc, runs.RunNotFound):
        return HTTPException(status_code=404, detail=str(exc))
    if isinstance(exc, runs.RunInputError):
        return HTTPException(status_code=422, detail=str(exc))
    return HTTPException(status_code=409, detail=str(exc))


async def _counts(session: SessionDep, run_id: int) -> tuple[int, int]:
    rows = (
        await session.execute(
            select(Attempt.status, func.count())
            .where(Attempt.run_id == run_id)
            .group_by(Attempt.status)
        )
    ).all()
    by_status = dict(rows)
    return sum(by_status.values()), by_status.get("done", 0) + by_status.get("failed", 0)


def _summary_fields(run: Run, attempts: int, finished: int) -> dict[str, Any]:
    return {
        "id": run.id,
        "suite_id": run.suite_id,
        "suite_version": run.suite_version,
        "label": run.label,
        "targets": run.targets,
        "case_count": len(run.case_ids),
        "repeats": run.repeats,
        "cap_usd": run.cap_usd,
        "spend_usd": round(run.spend_usd, 9),
        "status": run.status,
        "stop_reason": run.stop_reason,
        "created_at": run.created_at,
        "finished_at": run.finished_at,
        "attempts": attempts,
        "finished": finished,
    }


async def _detail(session: SessionDep, run: Run) -> RunDetail:
    progress = await runs.progress(session, run, worker.in_flight(run.id))
    return RunDetail(
        **_summary_fields(run, progress["attempts"], progress["finished"]),
        case_ids=run.case_ids,
        estimate=run.estimate,
        progress=RunProgress(**progress),
    )


@router.post("/runs/estimate", response_model=EstimateOut)
async def estimate_run(body: RunIn, session: SessionDep) -> EstimateOut:
    """The number of calls and the estimated cost, with its calculation, and why the run could
    not start (`refusals`), without creating anything.
    """
    try:
        return EstimateOut(**await runs.estimate(session, _plan(body)))
    except (runs.RunNotFound, runs.RunInputError) as exc:
        raise _http_error(exc) from None


@router.post(
    "/runs",
    response_model=RunDetail,
    status_code=201,
    responses={
        409: {"description": "The run may not start; the message says why."},
        503: {"description": "The data folder is not available."},
    },
)
async def create_run(body: RunIn, session: SessionDep) -> RunDetail:
    """Creates the run and starts it."""
    await asyncio.to_thread(require_data_folder)
    try:
        run = await runs.create_run(session, _plan(body))
    except (runs.RunNotFound, runs.RunInputError, runs.RunRefused) as exc:
        raise _http_error(exc) from None
    worker.poke()
    return await _detail(session, run)


@router.get("/runs", response_model=list[RunSummary])
async def list_runs(session: SessionDep) -> list[RunSummary]:
    """Every run, newest first."""
    result = []
    for run in await session.scalars(select(Run).order_by(Run.id.desc())):
        attempts, finished = await _counts(session, run.id)
        result.append(RunSummary(**_summary_fields(run, attempts, finished)))
    return result


@router.get("/runs/{run_id}", response_model=RunDetail)
async def get_run(run_id: int, session: SessionDep) -> RunDetail:
    """A run with its progress."""
    try:
        run = await runs.get_run(session, run_id)
    except runs.RunNotFound as exc:
        raise _http_error(exc) from None
    return await _detail(session, run)


@router.post("/runs/{run_id}/stop", response_model=RunDetail)
async def stop_run(run_id: int, session: SessionDep) -> RunDetail:
    """No new calls; the calls in flight finish, then the run is `stopped`."""
    try:
        run = await runs.stop_run(session, await runs.get_run(session, run_id))
    except (runs.RunNotFound, runs.RunStateError) as exc:
        raise _http_error(exc) from None
    worker.poke()
    return await _detail(session, run)


@router.post("/runs/{run_id}/resume", response_model=RunDetail)
async def resume_run(run_id: int, session: SessionDep, body: ResumeIn | None = None) -> RunDetail:
    """Carries on with the waiting attempts and sends interrupted ones again. Optionally raises
    the cap, and re-sends attempts that failed on a transport error (`retry_failed`).
    """
    body = body or ResumeIn()
    try:
        run = await runs.resume_run(
            session,
            await runs.get_run(session, run_id),
            cap_usd=body.cap_usd,
            retry_failed=body.retry_failed,
        )
    except (runs.RunNotFound, runs.RunStateError, runs.RunInputError) as exc:
        raise _http_error(exc) from None
    worker.poke()
    return await _detail(session, run)


@router.post(
    "/runs/{run_id}/recheck",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=TaskOut,
    responses={
        404: {"description": "No such run."},
        409: {"model": BusyOut, "description": "A Re-check of this run is already running."},
        503: {"description": "The data folder is not available."},
    },
)
async def recheck_run(run_id: int, session: SessionDep) -> TaskOut | JSONResponse:
    """Judges every finished answer of the run again, free: after a judge fix or a label fix.
    Poll `GET /api/tasks/{id}` for its progress. Allowed while the run is sending calls.
    """
    try:
        await runs.get_run(session, run_id)
    except runs.RunNotFound as exc:
        raise _http_error(exc) from None
    try:
        row = await judging.start_recheck(run_id)
    except tasks.TaskBusy as exc:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content=BusyOut(
                detail="A Re-check of this run is already running.", task_id=exc.task_id
            ).model_dump(),
        )
    return task_out(row)


@router.post(
    "/runs/{run_id}/reprice",
    response_model=RunDetail,
    responses={
        404: {"description": "No such run."},
        409: {"description": "The run is sending calls, or a price is missing or unconfirmed."},
    },
)
async def reprice_run(run_id: int, body: RepriceIn, session: SessionDep) -> RunDetail:
    """Works every attempt's cost out again with the prices valid on `prices_on`. Only the
    costs and the spend change.
    """
    try:
        run = await runs.reprice_run(
            session,
            await runs.get_run(session, run_id),
            body.prices_on,
            allow_unconfirmed_prices=body.allow_unconfirmed_prices,
        )
    except (runs.RunNotFound, runs.RunStateError, runs.RunRefused) as exc:
        raise _http_error(exc) from None
    return await _detail(session, run)


@router.get("/runs/{run_id}/attempts", response_model=list[AttemptRow])
async def list_attempts(
    run_id: int,
    session: SessionDep,
    status: str | None = Query(default=None, description="e.g. failed"),
    model: str | None = None,
    case_id: int | None = None,
    passed: bool | None = None,
    result: ItemResult | None = None,
    item: str | None = None,
) -> list[AttemptRow]:
    """The run's attempts in order, with their verdicts but without their answers (those are in
    `GET /api/attempts/{id}`). Filters: `passed` (judged attempts that passed, or not),
    `result` (attempts with an item of this result, e.g. `made_up`) and `item` (with `result`,
    only that item).
    """
    try:
        run = await runs.get_run(session, run_id)
    except runs.RunNotFound as exc:
        raise _http_error(exc) from None
    query = (
        select(Attempt)
        .options(defer(Attempt.output_text))
        .where(Attempt.run_id == run_id)
        .order_by(Attempt.id)
    )
    if status is not None:
        query = query.where(Attempt.status == status)
    if model is not None:
        query = query.where(Attempt.model == model)
    if case_id is not None:
        query = query.where(Attempt.case_id == case_id)
    attempts = list(await session.scalars(query))
    judgements = await judging.code_judgements(session, [attempt.id for attempt in attempts])
    suite = await session.get(Suite, run.suite_id)
    family = get_family(suite.family_key) if suite is not None else None
    cases = {
        case.id: case
        for case in await session.scalars(select(TestCase).where(TestCase.id.in_(run.case_ids)))
    }
    fixed = {case_id: judging.last_label_fix(case) for case_id, case in cases.items()}

    rows = []
    for attempt in attempts:
        judgement = judgements.get(attempt.id)
        verdicts = list(judgement.items) if judgement is not None else []
        if passed is not None and (judgement is None or judgement.passed is not passed):
            continue
        if result is not None and not any(
            v.get("result") == result and (item is None or v.get("item") == item) for v in verdicts
        ):
            continue
        cost = attempt.cost or {}
        if attempt.usage_missing and cost:
            tokens: dict[str, int | None] = {
                "prompt_tokens": cost.get("prompt_tokens"),
                "completion_tokens": cost.get("completion_tokens"),
                "reasoning_tokens": cost.get("reasoning_tokens"),
                "cached_tokens": cost.get("cached_tokens"),
            }
        else:
            tokens = usage_counts(attempt.usage)
        scored = [v for v in verdicts if v.get("result") != "skipped"]
        case = cases.get(attempt.case_id)
        rows.append(
            AttemptRow(
                id=attempt.id,
                provider=attempt.provider,
                model=attempt.model,
                case_id=attempt.case_id,
                repeat=attempt.repeat,
                status=attempt.status,
                started_at=attempt.started_at,
                ttft_s=attempt.ttft_s,
                total_s=attempt.total_s,
                http_status=attempt.http_status,
                finish_reason=attempt.finish_reason,
                error=attempt.error,
                transport_retries=attempt.transport_retries,
                usage_missing=attempt.usage_missing,
                tokens=tokens,
                cost_usd=cost.get("total_usd") if cost else None,
                cost_estimated=cost.get("estimated") if cost else None,
                response_id=attempt.response_id,
                tries=list(attempt.tries or []),
                case_key=case.case_key if case is not None else "",
                judged=judgement is not None,
                stale=judgement is not None
                and family is not None
                and judging.is_stale(judgement, family, fixed.get(attempt.case_id)),
                passed=judgement.passed if judgement is not None else None,
                parse_failed=judgement.parse_failed if judgement is not None else None,
                right=sum(1 for v in scored if v.get("result") == "right")
                if judgement is not None
                else None,
                scored=len(scored) if judgement is not None else None,
                format_problems=sum(1 for v in verdicts if v.get("format_problem"))
                if judgement is not None
                else None,
                results={str(v.get("item")): str(v.get("result")) for v in verdicts},
            )
        )
    return rows
