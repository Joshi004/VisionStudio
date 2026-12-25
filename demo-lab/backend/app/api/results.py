"""A run's results (§4.10, §4.14, CL-005): `GET /api/runs/{id}/results`, the compare view's
`GET /api/runs/{id}/cases/{case_id}` and `GET /api/runs/{id}/attempts.csv`.

Every number in the results comes with its formula, inputs and a line with the real figures
(`app/engine/results.py`). Nothing here calls a model.
"""

from __future__ import annotations

import csv
import io
from collections.abc import Sequence
from typing import Any

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import defer

from app.api.suites import FILES_PREFIX, CaseFile, ExpectedOut, _expected_out
from app.db.models import Attempt, Judgement, Run, Suite, TestCase
from app.db.session import SessionDep
from app.engine import results, runs
from app.engine.judging import code_judgements, is_stale, last_label_fix
from app.engine.suites import to_case_data, to_suite_data
from app.families.registry import get_family
from app.providers.base import usage_counts

router = APIRouter(tags=["results"])


class MeasureOut(BaseModel):
    value: float | None
    formula: str
    inputs: dict[str, Any]
    shown: str


class PriceOut(BaseModel):
    id: int
    valid_from: str
    rates: dict[str, Any]
    confirmed: bool
    source_url: str | None
    priced_on: str | None  # set by Re-price


class ScaleOut(BaseModel):
    cases: int
    bill: MeasureOut
    human_fixes: MeasureOut


class BucketOut(BaseModel):
    bucket: str
    cases: int
    judged: int
    passed_rate: MeasureOut
    item_accuracy: MeasureOut
    cost_mean: MeasureOut
    completion_mean: MeasureOut
    total_median: MeasureOut


class LevelOut(BaseModel):
    level: int
    items: list[str]
    item_accuracy: MeasureOut


class ItemResultsOut(BaseModel):
    item: str
    label: str
    level: int
    results: dict[str, int]  # right, wrong, made_up, missed, skipped
    format_problems: int
    quotes_not_found: int
    accuracy: MeasureOut


class TargetResultsOut(BaseModel):
    index: int
    provider: str
    model: str
    label: str
    price: PriceOut | None
    counts: dict[str, Any]
    quality: dict[str, MeasureOut]  # passed_rate, item_accuracy, made_up_rate, consistency
    tokens: dict[str, MeasureOut]
    money: dict[str, MeasureOut]
    time: dict[str, MeasureOut]
    at_scale: list[ScaleOut]
    by_bucket: list[BucketOut]
    by_level: list[LevelOut]
    by_item: list[ItemResultsOut]


class PairMeasureOut(BaseModel):
    key: str
    label: str
    a: MeasureOut
    b: MeasureOut
    difference: float | None  # b − a
    ratio: float | None  # b ÷ a


class PairedOut(BaseModel):
    compared: int
    both: int
    only_a: int
    only_b: int
    neither: int
    formula: str
    shown: str


class PairOut(BaseModel):
    a: int
    b: int
    a_label: str
    b_label: str
    difference_is: str
    measures: list[PairMeasureOut]
    paired: PairedOut


class ResultsOut(BaseModel):
    run_id: int
    label: str | None
    status: str
    suite_id: int
    suite_key: str
    suite_version_sent: str
    suite_version_now: str
    judge_version: str
    judging: dict[str, int]  # done, judged, unjudged, stale
    messages: list[str]
    scales: list[int]
    targets: list[TargetResultsOut]
    pair: PairOut | None


async def _run_or_404(session: SessionDep, run_id: int) -> Run:
    try:
        return await runs.get_run(session, run_id)
    except runs.RunNotFound as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from None


@router.get(
    "/runs/{run_id}/results",
    response_model=ResultsOut,
    responses={404: {"description": "No such run."}, 422: {"description": "Bad a or b."}},
)
async def get_results(
    run_id: int,
    session: SessionDep,
    a: int | None = Query(default=None, description="Target index for the side by side"),
    b: int | None = Query(default=None, description="The other target index"),
) -> ResultsOut:
    """Every measure per target, with its calculation; the breakdowns; the side by side of two
    targets (1017 against 1214 by default); the at-scale figures. Worked out when read.
    """
    run = await _run_or_404(session, run_id)
    try:
        body = await results.run_results(session, run, a, b)
    except results.ResultsInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    return ResultsOut.model_validate(body)


# ---------------------------------------------------------------------------------------------
# Compare one case


class CompareAnswer(BaseModel):
    attempt_id: int
    repeat: int
    status: str
    judged: bool
    result: str | None  # right, wrong, made_up, missed, skipped
    answer_shown: str | None
    why: str | None
    quote_found: bool | None


class CompareRow(BaseModel):
    item: str
    label: str
    level: int
    question: str
    expected: ExpectedOut
    answers: list[list[CompareAnswer]]  # one list per target, one answer per repeat


class CompareAttempt(BaseModel):
    attempt_id: int
    repeat: int
    status: str
    judged: bool
    stale: bool
    passed: bool | None
    right: int | None
    scored: int | None


class CompareTarget(BaseModel):
    index: int
    provider: str
    model: str
    label: str
    attempts: list[CompareAttempt]


class CompareCase(BaseModel):
    id: int
    case_key: str
    position: int
    meta: dict[str, Any]
    source_url: str | None
    files: list[CaseFile]


class CompareOut(BaseModel):
    run_id: int
    case: CompareCase
    targets: list[CompareTarget]
    items: list[CompareRow]


def _right_scored(judgement: Judgement | None) -> tuple[int | None, int | None]:
    if judgement is None:
        return None, None
    scored = [item for item in judgement.items if item.get("result") != "skipped"]
    return sum(1 for item in scored if item.get("result") == "right"), len(scored)


@router.get(
    "/runs/{run_id}/cases/{case_id}",
    response_model=CompareOut,
    responses={404: {"description": "No such run, or the case is not in it."}},
)
async def compare_case(run_id: int, case_id: int, session: SessionDep) -> CompareOut:
    """One case, every target's answers side by side, item by item, repeat by repeat."""
    run = await _run_or_404(session, run_id)
    if case_id not in run.case_ids:
        raise HTTPException(status_code=404, detail="This case is not in the run.")
    case = await session.get(TestCase, case_id)
    suite = await session.get(Suite, run.suite_id)
    if case is None or suite is None:
        raise HTTPException(status_code=404, detail="No such case.")
    family = get_family(suite.family_key)
    suite_data = to_suite_data(suite)
    attempts = list(
        await session.scalars(
            select(Attempt)
            .options(defer(Attempt.output_text))
            .where(Attempt.run_id == run_id, Attempt.case_id == case_id)
            .order_by(Attempt.repeat, Attempt.id)
        )
    )
    judgements = await code_judgements(session, [attempt.id for attempt in attempts])
    fixed_at = last_label_fix(case)
    by_target = [
        [a for a in attempts if (a.provider, a.model) == (t["provider"], t["model"])]
        for t in run.targets
    ]

    targets = []
    for index, target in enumerate(run.targets):
        rows = []
        for attempt in by_target[index]:
            judgement = judgements.get(attempt.id)
            right, scored = _right_scored(judgement)
            rows.append(
                CompareAttempt(
                    attempt_id=attempt.id,
                    repeat=attempt.repeat,
                    status=attempt.status,
                    judged=judgement is not None,
                    stale=judgement is not None and is_stale(judgement, family, fixed_at),
                    passed=judgement.passed if judgement is not None else None,
                    right=right,
                    scored=scored,
                )
            )
        targets.append(
            CompareTarget(
                index=index,
                provider=target["provider"],
                model=target["model"],
                label=target.get("label") or runs.model_label(target["provider"], target["model"]),
                attempts=rows,
            )
        )

    expected = {entry.item: entry for entry in family.expected_view(suite_data, to_case_data(case))}
    items = []
    for item in family.items(suite_data):
        answers = []
        for index in range(len(run.targets)):
            cells = []
            for attempt in by_target[index]:
                judgement = judgements.get(attempt.id)
                verdict = (
                    next((v for v in judgement.items if v.get("item") == item.id), None)
                    if judgement is not None
                    else None
                )
                cells.append(
                    CompareAnswer(
                        attempt_id=attempt.id,
                        repeat=attempt.repeat,
                        status=attempt.status,
                        judged=verdict is not None,
                        result=verdict.get("result") if verdict else None,
                        answer_shown=verdict.get("answer_shown") if verdict else None,
                        why=verdict.get("why") if verdict else None,
                        quote_found=verdict.get("quote_found") if verdict else None,
                    )
                )
            answers.append(cells)
        items.append(
            CompareRow(
                item=item.id,
                label=item.label,
                level=item.level,
                question=item.question,
                expected=_expected_out(expected[item.id]),
                answers=answers,
            )
        )
    return CompareOut(
        run_id=run.id,
        case=CompareCase(
            id=case.id,
            case_key=case.case_key,
            position=case.position,
            meta=case.meta,
            source_url=case.source_url,
            files=[
                CaseFile(kind=kind, path=str(path), url=FILES_PREFIX + str(path))
                for kind, path in case.inputs.items()
            ],
        ),
        targets=targets,
        items=items,
    )


# ---------------------------------------------------------------------------------------------
# CSV

CSV_COLUMNS = (
    "attempt_id",
    "run_id",
    "provider",
    "model",
    "label",
    "case_id",
    "case_key",
    "bucket",
    "repeat",
    "status",
    "finish_reason",
    "error_kind",
    "transport_retries",
    "prompt_tokens",
    "cached_tokens",
    "completion_tokens",
    "reasoning_tokens",
    "usage_missing",
    "cost_usd",
    "cost_estimated",
    "price_id",
    "ttft_s",
    "total_s",
    "judged",
    "judge_version",
    "stale",
    "passed",
    "parse_failed",
    "items_right",
    "items_scored",
    "format_problems",
)


def _csv_header(item_ids: Sequence[str]) -> list[str]:
    return [
        *CSV_COLUMNS,
        *(f"{item}_{part}" for item in item_ids for part in ("result", "answer", "expected")),
    ]


@router.get(
    "/runs/{run_id}/attempts.csv",
    response_class=Response,
    responses={
        200: {"content": {"text/csv": {}}, "description": "One row per attempt."},
        404: {"description": "No such run."},
    },
)
async def attempts_csv(run_id: int, session: SessionDep) -> Response:
    """One row per attempt: its status, tokens, cost, time, and each item's verdict."""
    run = await _run_or_404(session, run_id)
    suite = await session.get(Suite, run.suite_id)
    if suite is None:
        raise HTTPException(status_code=404, detail="The run's test set is missing.")
    family = get_family(suite.family_key)
    item_ids = [item.id for item in family.items(to_suite_data(suite))]
    cases = {
        case.id: case
        for case in await session.scalars(select(TestCase).where(TestCase.suite_id == suite.id))
    }
    fixed = {case_id: last_label_fix(case) for case_id, case in cases.items()}
    attempts = list(
        await session.scalars(
            select(Attempt)
            .options(defer(Attempt.output_text))
            .where(Attempt.run_id == run_id)
            .order_by(Attempt.id)
        )
    )
    judgements = await code_judgements(session, [attempt.id for attempt in attempts])
    labels = {
        (t["provider"], t["model"]): t.get("label") or runs.model_label(t["provider"], t["model"])
        for t in run.targets
    }

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(_csv_header(item_ids))
    for attempt in attempts:
        case = cases.get(attempt.case_id)
        cost = attempt.cost or {}
        tokens = (
            {key: cost.get(key) for key in ("prompt_tokens", "cached_tokens", "completion_tokens")}
            | {"reasoning_tokens": cost.get("reasoning_tokens")}
            if attempt.usage_missing and cost
            else usage_counts(attempt.usage)
        )
        judgement = judgements.get(attempt.id)
        right, scored = _right_scored(judgement)
        verdicts = {v.get("item"): v for v in judgement.items} if judgement else {}
        last = (attempt.tries or [{}])[-1]
        row: list[Any] = [
            attempt.id,
            run.id,
            attempt.provider,
            attempt.model,
            labels.get((attempt.provider, attempt.model), attempt.model),
            attempt.case_id,
            case.case_key if case else "",
            (case.meta.get("bucket") if case else "") or "",
            attempt.repeat,
            attempt.status,
            attempt.finish_reason or "",
            last.get("outcome", "") if attempt.status == "failed" else "",
            attempt.transport_retries,
            tokens.get("prompt_tokens"),
            tokens.get("cached_tokens"),
            tokens.get("completion_tokens"),
            tokens.get("reasoning_tokens"),
            attempt.usage_missing,
            cost.get("total_usd"),
            cost.get("estimated"),
            cost.get("price_id"),
            attempt.ttft_s,
            attempt.total_s,
            judgement is not None,
            judgement.judge_version if judgement else "",
            judgement is not None and is_stale(judgement, family, fixed.get(attempt.case_id)),
            judgement.passed if judgement else "",
            judgement.parse_failed if judgement else "",
            right if right is not None else "",
            scored if scored is not None else "",
            sum(1 for v in verdicts.values() if v.get("format_problem")) if judgement else "",
        ]
        for item in item_ids:
            verdict = verdicts.get(item) or {}
            row += [
                verdict.get("result", ""),
                verdict.get("answer_shown", ""),
                verdict.get("expected_shown", ""),
            ]
        writer.writerow(["" if value is None else value for value in row])
    filename = f"run-{run.id}-attempts.csv"
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
