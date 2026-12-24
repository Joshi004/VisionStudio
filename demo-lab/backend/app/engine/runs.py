"""Runs: the estimate, creating a run with its refusals, stop, resume and progress
(Demo_lab_mvp_implementation_phases.md §4.8, §4.9, CL-004), and re-pricing (CL-005).

A run is targets × cases × repeats. Creating it saves the estimate (with its calculation), each
target's exact request settings and the price it is costed with, and all its attempts as
`waiting`. The worker (`engine/worker.py`) then starts them within the limits and the budget cap.

**The estimate of one call** = estimated prompt tokens × the input price + estimated completion
tokens × the output price. Prompt tokens are the family's estimate (characters ÷ 4 for contracts).
Completion tokens are 6,000 until a pilot exists: then the mean of at least 5 finished attempts
with real `usage`, for the same model on the same suite. A worst case at `max_tokens` is shown
next to it.
"""

from __future__ import annotations

import math
from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date
from typing import Any, Literal

from sqlalchemy import select, text, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Attempt, Price, Run, Suite, TestCase
from app.db.types import utcnow
from app.engine.models import MVP_MODELS, OPTIONAL_MODELS
from app.engine.pricing import attempt_cost, call_usd, price_for, usd
from app.engine.suites import to_case_data, to_suite_data
from app.families.registry import get_family
from app.providers.base import RETRYABLE_KINDS, usage_counts
from app.providers.registry import PROVIDERS

DEFAULT_COMPLETION_TOKENS = 6_000
PILOT_MIN_ATTEMPTS = 5
MAX_CALLS = 20_000
DEFAULT_CAP_USD = 50.0

STOP_MESSAGES = {
    "owner": "Stopped by the owner. Press Resume to carry on.",
    "cap": "Stopped at the budget cap: the next call would have gone over it. Raise the cap and "
    "press Resume to carry on.",
    "restart": "The lab restarted during this run. Calls that were in flight are marked "
    "interrupted; press Resume to send them again.",
    "auth": "Bitdeer refused the key, or BITDEEP_API_KEY is not set. Fix it in .env, run "
    "`docker compose up -d demo-backend`, then press Resume.",
    "data_folder": "The data folder is not available. Fix it (see the banner), then press Resume.",
    "error": "Unexpected error; see the backend log.",
}
_MODEL_LABELS = {
    (model.provider, model.model): model.label for model in (*MVP_MODELS, *OPTIONAL_MODELS)
}


class RunNotFound(LookupError):
    pass


class RunInputError(ValueError):
    """The request itself is wrong (422)."""


class RunStateError(Exception):
    """The run is not in a state that allows this (409)."""


class RunRefused(Exception):
    """A run that may not start: its refusals say why (409)."""

    def __init__(self, refusals: list[dict[str, str]]) -> None:
        super().__init__(" ".join(refusal["message"] for refusal in refusals))
        self.refusals = refusals


@dataclass(frozen=True)
class TargetIn:
    provider: str
    model: str
    options: Mapping[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class RunPlan:
    suite_id: int
    targets: Sequence[TargetIn]
    cases: Literal["quick", "all"] | Sequence[int] = "quick"
    repeats: int = 3
    cap_usd: float = DEFAULT_CAP_USD
    label: str | None = None
    allow_unconfirmed_prices: bool = False


def model_label(provider: str, model: str) -> str:
    return _MODEL_LABELS.get((provider, model), model)


def _money(value: float) -> str:
    return f"${value:,.4f}"


async def _cases_for(session: AsyncSession, suite: Suite, cases: Any) -> list[TestCase]:
    rows = list(
        await session.scalars(
            select(TestCase).where(TestCase.suite_id == suite.id).order_by(TestCase.position)
        )
    )
    if cases == "all":
        return rows
    if cases == "quick":
        quick = set(suite.quick_case_keys)
        return [row for row in rows if row.case_key in quick]
    wanted = list(cases)
    if not wanted:
        raise RunInputError("Choose at least one case.")
    if len(set(wanted)) != len(wanted):
        raise RunInputError("A case is listed twice.")
    by_id = {row.id: row for row in rows}
    missing = [case_id for case_id in wanted if case_id not in by_id]
    if missing:
        raise RunInputError(f"These cases are not in the suite: {missing}.")
    chosen = set(wanted)
    return [row for row in rows if row.id in chosen]


async def _pilot_completion(
    session: AsyncSession, suite_id: int, provider: str, model: str
) -> tuple[int, int] | None:
    """(mean completion tokens, attempts) from finished attempts with real usage, or None."""
    rows = await session.scalars(
        select(Attempt.usage)
        .join(Run, Run.id == Attempt.run_id)
        .where(
            Run.suite_id == suite_id,
            Attempt.provider == provider,
            Attempt.model == model,
            Attempt.status == "done",
            Attempt.usage_missing.is_(False),
            Attempt.usage.is_not(None),
        )
    )
    tokens = [
        count for usage in rows if (count := usage_counts(usage)["completion_tokens"]) is not None
    ]
    if len(tokens) < PILOT_MIN_ATTEMPTS:
        return None
    return math.ceil(sum(tokens) / len(tokens)), len(tokens)


async def estimate(session: AsyncSession, plan: RunPlan) -> dict[str, Any]:
    """The estimate of a planned run, with its calculation and the reasons it may not start.
    Raises `RunNotFound` (no suite) or `RunInputError`.
    """
    suite = await session.get(Suite, plan.suite_id)
    if suite is None:
        raise RunNotFound("No such suite.")
    if not plan.targets:
        raise RunInputError("Choose at least one target.")
    keys = [(target.provider, target.model) for target in plan.targets]
    if len(set(keys)) != len(keys):
        raise RunInputError("A target is listed twice.")
    if not 1 <= plan.repeats <= 5:
        raise RunInputError("Repeats must be between 1 and 5.")
    if not plan.cap_usd > 0:
        raise RunInputError("The budget cap must be more than $0.")

    cases = await _cases_for(session, suite, plan.cases)
    if not cases:
        raise RunInputError("The suite has no cases to run.")
    calls = len(cases) * len(plan.targets) * plan.repeats
    if calls > MAX_CALLS:
        raise RunInputError(f"{calls:,} calls is more than the {MAX_CALLS:,} a run may make.")

    family = get_family(suite.family_key)
    suite_data = to_suite_data(suite)
    prompt_by_case = {
        row.id: int(family.estimate_units(suite_data, to_case_data(row))["prompt_tokens"])
        for row in cases
    }
    prompt_total = sum(prompt_by_case.values())
    priced_on = utcnow().date()
    refusals: list[dict[str, str]] = []
    if suite.status != "frozen":
        refusals.append(
            {
                "code": "suite_not_frozen",
                "message": f"The test set {suite.key} is not frozen yet. Approve and freeze it "
                "first.",
            }
        )

    targets_out: list[dict[str, Any]] = []
    for target in plan.targets:
        provider = PROVIDERS.get(target.provider)
        if provider is None:
            raise RunInputError(f"No provider is called {target.provider!r}.")
        try:
            settings = provider.request_settings(target.options)
        except ValueError as exc:
            raise RunInputError(str(exc)) from None
        label = model_label(target.provider, target.model)
        price = await price_for(session, target.provider, target.model, priced_on)
        row: dict[str, Any] = {
            "provider": target.provider,
            "model": target.model,
            "label": label,
            "options": dict(target.options),
            "settings": settings,
            "calls": len(cases) * plan.repeats,
            "prompt_tokens_total": prompt_total * plan.repeats,
            "prompt_tokens_per_call": round(prompt_total / len(cases)),
            "price_id": None,
            "price_confirmed": False,
            "rates": None,
            "price_valid_from": None,
            "usd": None,
            "worst_case_usd": None,
        }
        if price is None:
            refusals.append(
                {
                    "code": "price_missing",
                    "message": f"{label} has no price valid on {priced_on}. Add one on the "
                    "Prices screen.",
                }
            )
            targets_out.append(row)
            continue
        if price.confirmed_at is None and not plan.allow_unconfirmed_prices:
            refusals.append(
                {
                    "code": "price_unconfirmed",
                    "message": f"The price of {label} is not confirmed yet. Confirm it on the "
                    "Prices screen.",
                }
            )
        pilot = await _pilot_completion(session, suite.id, target.provider, target.model)
        if pilot is None:
            completion = DEFAULT_COMPLETION_TOKENS
            source = {
                "kind": "default",
                "attempts": 0,
                "shown": f"{DEFAULT_COMPLETION_TOKENS:,} completion tokens per call (a starting "
                "guess until a pilot exists)",
            }
        else:
            completion, count = pilot
            source = {
                "kind": "pilot",
                "attempts": count,
                "shown": f"{completion:,} completion tokens per call (the mean of {count} "
                "finished attempts on this suite)",
            }
        max_tokens = int(settings.get("max_tokens", DEFAULT_COMPLETION_TOKENS))
        rates = price.rates
        per_case = [call_usd(rates, prompt_by_case[row_.id], completion) for row_ in cases]
        worst = [call_usd(rates, prompt_by_case[row_.id], max_tokens) for row_ in cases]
        input_usd = prompt_total * plan.repeats * float(rates["input_per_m"]) / 1_000_000
        output_tokens = completion * len(cases) * plan.repeats
        output_usd = output_tokens * float(rates["output_per_m"]) / 1_000_000
        total = usd(sum(per_case) * plan.repeats)
        row.update(
            {
                "price_id": price.id,
                "price_confirmed": price.confirmed_at is not None,
                "rates": rates,
                "price_valid_from": price.valid_from.isoformat(),
                "completion_tokens_per_call": completion,
                "completion_source": source,
                "completion_tokens_total": output_tokens,
                "input_usd": usd(input_usd),
                "output_usd": usd(output_usd),
                "usd": total,
                "usd_per_call": usd(total / row["calls"]),
                "worst_case_usd": usd(sum(worst) * plan.repeats),
                "shown": (
                    f"{prompt_total * plan.repeats:,} prompt tokens × "
                    f"${float(rates['input_per_m']):g} per 1M = {_money(input_usd)}; "
                    f"{output_tokens:,} completion tokens × ${float(rates['output_per_m']):g} "
                    f"per 1M = {_money(output_usd)}; total {_money(total)} for "
                    f"{row['calls']:,} calls"
                ),
            }
        )
        targets_out.append(row)

    priced = [row for row in targets_out if row["usd"] is not None]
    total_usd = usd(sum(row["usd"] for row in priced))
    worst_usd = usd(sum(row["worst_case_usd"] for row in priced))
    under_cap = total_usd <= plan.cap_usd
    if not under_cap:
        refusals.append(
            {
                "code": "over_cap",
                "message": f"The estimate, {_money(total_usd)}, is over the budget cap of "
                f"{_money(plan.cap_usd)}. Raise the cap or run fewer calls.",
            }
        )
    return {
        "suite_id": suite.id,
        "suite_key": suite.key,
        "suite_version": suite.version,
        "suite_status": suite.status,
        "priced_on": priced_on.isoformat(),
        "cases": len(cases),
        "case_ids": [row.id for row in cases],
        "repeats": plan.repeats,
        "calls": calls,
        "prompt_tokens_by_case": {str(case_id): n for case_id, n in prompt_by_case.items()},
        "targets": targets_out,
        "total_usd": total_usd,
        "worst_case_usd": worst_usd,
        "cap_usd": plan.cap_usd,
        "under_cap": under_cap,
        "formula": "For each call: estimated prompt tokens × input price + estimated completion "
        "tokens × output price (prices per 1M tokens); summed over cases, repeats and targets.",
        "refusals": refusals,
        "can_start": not refusals,
    }


async def create_run(session: AsyncSession, plan: RunPlan) -> Run:
    """Creates the run as `running`, with all its attempts `waiting`, ordered for each repeat,
    then each case, then each target, so a stopped run is balanced (§4.9). Raises `RunRefused`
    when it may not start. The caller pokes the worker.
    """
    result = await estimate(session, plan)
    if result["refusals"]:
        raise RunRefused(result["refusals"])
    suite = await session.get(Suite, plan.suite_id)
    assert suite is not None
    targets = [
        {
            "provider": row["provider"],
            "model": row["model"],
            "label": row["label"],
            "settings": row["settings"],
            "price_id": row["price_id"],
            "priced_on": result["priced_on"],
        }
        for row in result["targets"]
    ]
    run = Run(
        suite_id=suite.id,
        suite_version=suite.version,
        label=(plan.label or "").strip() or None,
        targets=targets,
        case_ids=result["case_ids"],
        repeats=plan.repeats,
        cap_usd=float(plan.cap_usd),
        estimate=result,
        status="running",
        stop_reason=None,
        spend_usd=0.0,
    )
    session.add(run)
    await session.flush()
    session.add_all(
        Attempt(
            run_id=run.id,
            provider=target["provider"],
            model=target["model"],
            case_id=case_id,
            repeat=repeat,
            status="waiting",
            tries=[],
        )
        for repeat in range(1, plan.repeats + 1)
        for case_id in result["case_ids"]
        for target in targets
    )
    await session.commit()
    return run


def target_of(run: Run, provider: str, model: str) -> dict[str, Any]:
    for target in run.targets:
        if target["provider"] == provider and target["model"] == model:
            return target
    raise LookupError(f"Run {run.id} has no target {provider}/{model}.")


def attempt_estimate_usd(run: Run, case_id: int, provider: str, model: str) -> float:
    """The estimate of one call of this run, for the budget check of calls in flight."""
    estimate_ = run.estimate or {}
    prompt = int((estimate_.get("prompt_tokens_by_case") or {}).get(str(case_id), 0))
    for row in estimate_.get("targets", []):
        if row.get("provider") == provider and row.get("model") == model and row.get("rates"):
            completion = int(row.get("completion_tokens_per_call") or DEFAULT_COMPLETION_TOKENS)
            return call_usd(row["rates"], prompt, completion)
    return 0.0


async def possibly_billed_usd(session: AsyncSession, run_id: int) -> float:
    """The estimates of the run's tries that may have been billed with no record: interrupted
    calls and streams cut off after the model had started (§4.6, CL-004).
    """
    value = await session.scalar(
        text(
            "SELECT COALESCE(SUM(json_extract(t.value, '$.estimate_usd')), 0) "
            "FROM attempt, json_each(attempt.tries) AS t "
            "WHERE attempt.run_id = :run_id AND json_extract(t.value, '$.possibly_billed') = 1"
        ),
        {"run_id": run_id},
    )
    return usd(float(value or 0.0))


async def get_run(session: AsyncSession, run_id: int) -> Run:
    run = await session.get(Run, run_id)
    if run is None:
        raise RunNotFound("No such run.")
    return run


async def stop_run(session: AsyncSession, run: Run) -> Run:
    """No new calls; calls in flight finish. The worker makes it `stopped` once none are left."""
    if run.status == "stopping":
        return run
    if run.status != "running":
        raise RunStateError(f"This run is {run.status}, not running.")
    run.status = "stopping"
    run.stop_reason = "owner"
    await session.commit()
    return run


async def resume_run(
    session: AsyncSession, run: Run, *, cap_usd: float | None = None, retry_failed: bool = False
) -> Run:
    """Carries on with the waiting attempts, sends interrupted ones again and, with
    `retry_failed`, failed ones whose last try was a transport failure. A new cap must not be
    lower than the old one.
    """
    if run.status not in ("stopped", "done") or (run.status == "done" and not retry_failed):
        raise RunStateError(f"This run is {run.status}; only a stopped run can be resumed.")
    if cap_usd is not None:
        if cap_usd < run.cap_usd:
            raise RunInputError(
                f"The new cap must not be lower than the current {_money(run.cap_usd)}."
            )
        run.cap_usd = float(cap_usd)
    await session.execute(
        update(Attempt)
        .where(Attempt.run_id == run.id, Attempt.status == "interrupted")
        .values(status="waiting")
    )
    if retry_failed:
        failed = await session.scalars(
            select(Attempt).where(Attempt.run_id == run.id, Attempt.status == "failed")
        )
        for attempt in failed:
            last = (attempt.tries or [{}])[-1]
            if last.get("outcome") in RETRYABLE_KINDS:
                attempt.status = "waiting"
    run.status = "running"
    run.stop_reason = None
    run.finished_at = None
    await session.commit()
    return run


async def reprice_run(
    session: AsyncSession, run: Run, prices_on: date, *, allow_unconfirmed_prices: bool = False
) -> Run:
    """Re-costs every attempt with the prices valid on `prices_on` (§4.8, CL-005).

    Each target gets the price with the latest `valid_from` on or before that date. Each
    attempt's cost is worked out again from the token counts saved in its cost (estimated ones
    stay estimated), and the run's spend becomes their sum. Nothing else changes: not the token
    counts, the verdicts, nor the possibly-billed estimates in `tries` (those are what the
    budget counted at the time). Refused while the run is sending calls.
    """
    if run.status in ("running", "stopping"):
        raise RunStateError(
            f"This run is {run.status}. Stop it, or wait for it to finish, then re-price it."
        )
    refusals: list[dict[str, str]] = []
    new_prices: list[Price] = []
    for target in run.targets:
        label = str(target.get("label") or model_label(target["provider"], target["model"]))
        price = await price_for(session, target["provider"], target["model"], prices_on)
        if price is None:
            refusals.append(
                {
                    "code": "price_missing",
                    "message": f"{label} has no price valid on {prices_on}.",
                }
            )
            continue
        if price.confirmed_at is None and not allow_unconfirmed_prices:
            refusals.append(
                {
                    "code": "price_unconfirmed",
                    "message": f"The price of {label} valid on {prices_on} is not confirmed yet. "
                    "Confirm it on the Prices screen.",
                }
            )
        new_prices.append(price)
    if refusals:
        raise RunRefused(refusals)

    by_target = {
        (target["provider"], target["model"]): price
        for target, price in zip(run.targets, new_prices, strict=True)
    }
    spend = 0.0
    attempts = await session.scalars(select(Attempt).where(Attempt.run_id == run.id))
    for attempt in attempts:
        if not attempt.cost:
            continue
        price = by_target[(attempt.provider, attempt.model)]
        cost = attempt_cost(price, attempt.cost, estimated=bool(attempt.cost.get("estimated")))
        attempt.cost = cost
        spend += float(cost["total_usd"])
    run.targets = [
        {
            **target,
            "price_id": by_target[(target["provider"], target["model"])].id,
            "priced_on": prices_on.isoformat(),
        }
        for target in run.targets
    ]
    run.spend_usd = usd(spend)
    await session.commit()
    return run


async def progress(session: AsyncSession, run: Run, in_flight: int) -> dict[str, Any]:
    """Where a run is: counts by status overall and per target, spend against the cap, the tries
    that may have been billed, and the errors by kind.
    """
    rows = (
        await session.execute(
            select(Attempt.provider, Attempt.model, Attempt.status, Attempt.tries).where(
                Attempt.run_id == run.id
            )
        )
    ).all()
    overall: Counter[str] = Counter()
    by_target: dict[tuple[str, str], Counter[str]] = {}
    errors: Counter[str] = Counter()
    failed_by_kind: Counter[str] = Counter()
    for provider, model, status, tries in rows:
        overall[status] += 1
        by_target.setdefault((provider, model), Counter())[status] += 1
        for entry in tries or []:
            if entry.get("outcome") != "answer":
                errors[str(entry.get("outcome"))] += 1
        if status == "failed" and tries:
            failed_by_kind[str(tries[-1].get("outcome"))] += 1
    statuses = ("waiting", "running", "done", "failed", "interrupted")
    total = len(rows)
    finished = overall["done"] + overall["failed"]
    return {
        "attempts": total,
        "finished": finished,
        "counts": {status: overall.get(status, 0) for status in statuses},
        "targets": [
            {
                "provider": target["provider"],
                "model": target["model"],
                "label": target.get("label") or model_label(target["provider"], target["model"]),
                "counts": {
                    status: by_target.get((target["provider"], target["model"]), Counter()).get(
                        status, 0
                    )
                    for status in statuses
                },
            }
            for target in run.targets
        ],
        "spend_usd": usd(run.spend_usd),
        "cap_usd": run.cap_usd,
        "estimate_usd": (run.estimate or {}).get("total_usd"),
        "possibly_billed_usd": await possibly_billed_usd(session, run.id),
        "in_flight": in_flight,
        "errors_by_kind": dict(errors),
        "failed_by_kind": dict(failed_by_kind),
        "stop_message": STOP_MESSAGES.get(run.stop_reason or "") if run.stop_reason else None,
    }
