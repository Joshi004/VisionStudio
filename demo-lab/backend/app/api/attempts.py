"""One attempt, with everything the proof view shows (§4.11, §4.14, CL-005):
`GET /api/attempts/{id}`.

- **The question:** the suite's prompt version and text, its as-of date, the items asked.
- **The contract:** the case's files, and for each item where its expected clause and the
  model's quote are in the PDF (pages and boxes) or in the text (spans).
- **The answer:** each item's expected answer with its sources, and the verdict with its why.
- **Cost, time and raw:** the saved cost calculation, timings, finish reason, tries, the answer
  as sent, the reasoning file's address and the request settings.
- **Links:** the same case's other repeats for this target.
"""

from __future__ import annotations

import asyncio
from datetime import datetime
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import select

from app.api.cases import LocateOut, locate_out
from app.api.results import CompareCase, PriceOut
from app.api.suites import FILES_PREFIX, CaseFile, ExpectedOut, _expected_out
from app.core.config import get_config
from app.core.data_folder import require_data_folder
from app.db.models import Attempt, Price, Run, Suite, TestCase
from app.db.session import SessionDep
from app.engine.judging import code_judgements, is_stale, last_label_fix
from app.engine.runs import model_label
from app.engine.suites import to_case_data, to_suite_data
from app.families.registry import get_family
from app.providers.base import usage_counts

router = APIRouter(tags=["attempts"])


class VerdictOut(BaseModel):
    result: str
    answer: Any
    answer_shown: str
    expected_shown: str
    why: str
    quote: str | None
    quote_found: bool | None
    format_problem: bool


class ItemProof(BaseModel):
    item: str
    label: str
    level: int
    question: str
    expected: ExpectedOut
    verdict: VerdictOut | None  # None until the attempt is judged
    expected_locations: list[LocateOut]  # one per expected passage, in order
    quote_location: LocateOut | None  # where the model's quote is; None without a quote


class JudgementOut(BaseModel):
    judge_version: str
    created_at: datetime
    passed: bool
    parse_failed: bool
    stale: bool
    right: int
    scored: int


class RunRef(BaseModel):
    id: int
    label: str | None
    status: str
    repeats: int
    suite_version: str


class SuiteRef(BaseModel):
    id: int
    key: str
    version: str
    prompt_version: str
    prompt_text: str
    as_of_date: str | None


class RepeatRef(BaseModel):
    attempt_id: int
    repeat: int
    status: str
    passed: bool | None


class AttemptDetail(BaseModel):
    id: int
    provider: str
    model: str
    label: str
    repeat: int
    status: str
    started_at: datetime | None
    ttft_s: float | None
    total_s: float | None
    http_status: int | None
    finish_reason: str | None
    error: str | None
    transport_retries: int
    usage: dict[str, Any] | None
    usage_missing: bool
    tokens: dict[str, int | None]
    cost: dict[str, Any] | None  # the saved calculation (§4.8)
    response_id: str | None
    tries: list[dict[str, Any]]
    output_text: str | None
    reasoning_url: str | None
    settings: dict[str, Any]  # the request body sent, minus model and messages
    price: PriceOut | None
    run: RunRef
    suite: SuiteRef
    case: CompareCase
    judgement: JudgementOut | None
    items: list[ItemProof]
    repeats: list[RepeatRef]  # this target's attempts on the same case, this one included


@router.get(
    "/attempts/{attempt_id}",
    response_model=AttemptDetail,
    responses={
        404: {"description": "No such attempt."},
        503: {"description": "The data folder is not available."},
    },
)
async def get_attempt(attempt_id: int, session: SessionDep) -> AttemptDetail:
    """Everything the proof view shows for one attempt."""
    attempt = await session.get(Attempt, attempt_id)
    if attempt is None:
        raise HTTPException(status_code=404, detail="No such attempt.")
    run = await session.get(Run, attempt.run_id)
    case = await session.get(TestCase, attempt.case_id)
    suite = await session.get(Suite, run.suite_id) if run is not None else None
    if run is None or case is None or suite is None:
        raise HTTPException(status_code=404, detail="No such attempt.")
    await asyncio.to_thread(require_data_folder)

    family = get_family(suite.family_key)
    suite_data = to_suite_data(suite)
    case_data = to_case_data(case)
    wanted = (attempt.provider, attempt.model)
    target = next(
        (t for t in run.targets if (t["provider"], t["model"]) == wanted),
        {"provider": attempt.provider, "model": attempt.model, "settings": {}},
    )
    price_row = await session.get(Price, target["price_id"]) if target.get("price_id") else None

    siblings = list(
        await session.scalars(
            select(Attempt.id)
            .where(
                Attempt.run_id == run.id,
                Attempt.case_id == case.id,
                Attempt.provider == attempt.provider,
                Attempt.model == attempt.model,
            )
            .order_by(Attempt.repeat)
        )
    )
    judgements = await code_judgements(session, siblings)
    sibling_rows = (
        await session.execute(
            select(Attempt.id, Attempt.repeat, Attempt.status)
            .where(Attempt.id.in_(siblings))
            .order_by(Attempt.repeat)
        )
    ).all()
    judgement = judgements.get(attempt.id)
    verdicts = {v.get("item"): v for v in judgement.items} if judgement is not None else {}
    expected = {entry.item: entry for entry in family.expected_view(suite_data, case_data)}
    items = family.items(suite_data)
    data_dir = get_config().data_dir

    def found() -> dict[str, tuple[list[LocateOut], LocateOut | None]]:
        out = {}
        for item in items:
            passages = expected[item.id].passages
            quote = (verdicts.get(item.id) or {}).get("quote")
            out[item.id] = (
                [locate_out(family.locate(case_data, text, data_dir)) for text in passages],
                locate_out(family.locate(case_data, quote, data_dir)) if quote else None,
            )
        return out

    locations = await asyncio.to_thread(found)

    proofs = []
    for item in items:
        verdict = verdicts.get(item.id)
        proofs.append(
            ItemProof(
                item=item.id,
                label=item.label,
                level=item.level,
                question=item.question,
                expected=_expected_out(expected[item.id]),
                verdict=VerdictOut(
                    result=verdict["result"],
                    answer=verdict.get("answer"),
                    answer_shown=verdict.get("answer_shown", ""),
                    expected_shown=verdict.get("expected_shown", ""),
                    why=verdict.get("why", ""),
                    quote=verdict.get("quote"),
                    quote_found=verdict.get("quote_found"),
                    format_problem=bool(verdict.get("format_problem")),
                )
                if verdict
                else None,
                expected_locations=locations[item.id][0],
                quote_location=locations[item.id][1],
            )
        )

    judgement_out = None
    if judgement is not None:
        scored = [v for v in judgement.items if v.get("result") != "skipped"]
        judgement_out = JudgementOut(
            judge_version=judgement.judge_version,
            created_at=judgement.created_at,
            passed=judgement.passed,
            parse_failed=judgement.parse_failed,
            stale=is_stale(judgement, family, last_label_fix(case)),
            right=sum(1 for v in scored if v.get("result") == "right"),
            scored=len(scored),
        )

    cost = attempt.cost or None
    tokens = (
        {
            key: cost.get(key)
            for key in ("prompt_tokens", "completion_tokens", "reasoning_tokens", "cached_tokens")
        }
        if attempt.usage_missing and cost
        else usage_counts(attempt.usage)
    )
    return AttemptDetail(
        id=attempt.id,
        provider=attempt.provider,
        model=attempt.model,
        label=target.get("label") or model_label(attempt.provider, attempt.model),
        repeat=attempt.repeat,
        status=attempt.status,
        started_at=attempt.started_at,
        ttft_s=attempt.ttft_s,
        total_s=attempt.total_s,
        http_status=attempt.http_status,
        finish_reason=attempt.finish_reason,
        error=attempt.error,
        transport_retries=attempt.transport_retries,
        usage=attempt.usage,
        usage_missing=attempt.usage_missing,
        tokens=tokens,
        cost=cost,
        response_id=attempt.response_id,
        tries=list(attempt.tries or []),
        output_text=attempt.output_text,
        reasoning_url=FILES_PREFIX + attempt.reasoning_path if attempt.reasoning_path else None,
        settings=dict(target.get("settings") or {}),
        price=PriceOut(
            id=price_row.id,
            valid_from=price_row.valid_from.isoformat(),
            rates=dict(price_row.rates),
            confirmed=price_row.confirmed_at is not None,
            source_url=price_row.source_url,
            priced_on=target.get("priced_on"),
        )
        if price_row is not None
        else None,
        run=RunRef(
            id=run.id,
            label=run.label,
            status=run.status,
            repeats=run.repeats,
            suite_version=run.suite_version,
        ),
        suite=SuiteRef(
            id=suite.id,
            key=suite.key,
            version=suite.version,
            prompt_version=suite.prompt_version,
            prompt_text=suite.prompt_text,
            as_of_date=suite.settings.get("as_of_date"),
        ),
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
        judgement=judgement_out,
        items=proofs,
        repeats=[
            RepeatRef(
                attempt_id=sibling_id,
                repeat=repeat,
                status=status,
                passed=judgements[sibling_id].passed if sibling_id in judgements else None,
            )
            for sibling_id, repeat, status in sibling_rows
        ],
    )
