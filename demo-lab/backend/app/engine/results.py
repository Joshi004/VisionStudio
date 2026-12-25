"""A run's results, each number with its calculation (Demo_lab_mvp_implementation_phases.md
§4.10, CL-005).

Worked out on every read from the attempts and their `code` judgements; nothing is cached (1,500
attempts take a few milliseconds). Family-neutral: items, levels and verdicts come from the
family and the judgements, and the length bucket from `case.meta.bucket`.

**Which attempts count:**
- **Quality** (item accuracy, fully right rate, made-up rate, consistency): judged `done`
  attempts. A cut-off answer is `done` and counts (usually as a parse failure). `failed` and
  `interrupted` attempts are counted under Attempts, not in quality: they have no answer.
- **Tokens**: `done` attempts with real `usage` (the count is in the inputs).
- **Money and time**: `done` attempts with a cost or a time. Possibly-billed tries are shown next
  to the spend, never inside it.

**Consistency** = cases where every judged repeat gave the same answers (the verdicts'
`answer_key`, on every scored item), ÷ cases with at least 2 judged repeats.

**The side by side** (`pair`): two targets' headline measures with the difference, and the
outcomes on the same case and repeat (both fully right, only one, neither).
"""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Attempt, Judgement, Price, Run, Suite, TestCase
from app.engine.judging import code_judgements, is_stale, last_label_fix
from app.engine.measures import (
    Measure,
    count,
    money,
    pct,
    plural,
    rate,
    rounded,
    seconds,
    summary,
)
from app.engine.runs import model_label
from app.engine.suites import to_suite_data
from app.families.base import Family
from app.families.registry import get_family
from app.providers.base import usage_counts

BUCKETS = ("short", "medium", "long", "very_long")
SCALES = (1_000, 100_000)
# The side by side shows these two by default when a run has both (§4.11).
DEFAULT_PAIR = (
    "deepseek-ai/DeepSeek-V4.1-Flash-1017",
    "deepseek-ai/DeepSeek-V4.1-Flash-1214",
)
STATUSES = ("waiting", "running", "done", "failed", "interrupted")


class ResultsInputError(ValueError):
    """A bad request, e.g. a target index the run does not have (422)."""


@dataclass
class Row:
    """One attempt, with its `code` judgement."""

    id: int
    provider: str
    model: str
    case_id: int
    repeat: int
    status: str
    ttft_s: float | None
    total_s: float | None
    finish_reason: str | None
    usage: Mapping[str, Any] | None
    usage_missing: bool
    cost: Mapping[str, Any] | None
    tries: list[Mapping[str, Any]]
    judgement: Judgement | None = None
    stale: bool = False

    @property
    def judged(self) -> bool:
        return self.status == "done" and self.judgement is not None

    @property
    def items(self) -> list[Mapping[str, Any]]:
        return list(self.judgement.items) if self.judgement is not None else []


@dataclass
class Context:
    run: Run
    suite: Suite
    family: Family
    levels: dict[str, int]
    labels: dict[str, str]
    buckets: dict[int, str]
    case_keys: dict[int, str]
    prices: dict[int, Price] = field(default_factory=dict)


def _m(measure: Measure) -> dict[str, Any]:
    return measure.as_dict()


# ---------------------------------------------------------------------------------------------
# Loading


async def _load(session: AsyncSession, run: Run) -> tuple[Context, list[Row]]:
    suite = await session.get(Suite, run.suite_id)
    if suite is None:
        raise LookupError("The run's test set is missing.")
    family = get_family(suite.family_key)
    items = family.items(to_suite_data(suite))
    cases = {
        row.id: row
        for row in await session.scalars(select(TestCase).where(TestCase.suite_id == suite.id))
    }
    context = Context(
        run=run,
        suite=suite,
        family=family,
        levels={item.id: item.level for item in items},
        labels={item.id: item.label for item in items},
        buckets={case_id: str(case.meta.get("bucket") or "") for case_id, case in cases.items()},
        case_keys={case_id: case.case_key for case_id, case in cases.items()},
    )
    price_ids = [target.get("price_id") for target in run.targets if target.get("price_id")]
    if price_ids:
        rows = await session.scalars(select(Price).where(Price.id.in_(price_ids)))
        context.prices = {row.id: row for row in rows}

    result = await session.execute(
        select(
            Attempt.id,
            Attempt.provider,
            Attempt.model,
            Attempt.case_id,
            Attempt.repeat,
            Attempt.status,
            Attempt.ttft_s,
            Attempt.total_s,
            Attempt.finish_reason,
            Attempt.usage,
            Attempt.usage_missing,
            Attempt.cost,
            Attempt.tries,
        )
        .where(Attempt.run_id == run.id)
        .order_by(Attempt.id)
    )
    rows = [Row(*values[:12], tries=list(values[12] or [])) for values in result.all()]
    judgements = await code_judgements(session, [row.id for row in rows])
    fixed: dict[int, datetime | None] = {
        case_id: last_label_fix(case) for case_id, case in cases.items()
    }
    for row in rows:
        row.judgement = judgements.get(row.id)
        if row.judgement is not None:
            row.stale = is_stale(row.judgement, family, fixed.get(row.case_id))
    return context, rows


# ---------------------------------------------------------------------------------------------
# One target


def _scored(items: Sequence[Mapping[str, Any]]) -> list[Mapping[str, Any]]:
    return [item for item in items if item.get("result") != "skipped"]


def item_accuracy(
    judged: Sequence[Row], keep: Callable[[Mapping[str, Any]], bool] = lambda _: True
) -> Measure:
    scored = [item for row in judged for item in _scored(row.items) if keep(item)]
    right = sum(1 for item in scored if item.get("result") == "right")
    return rate(
        right,
        len(scored),
        formula="items right ÷ items scored (unlabelled items are not scored)",
        part_name="items_right",
        whole_name="items_scored",
        empty="No judged answers yet.",
    )


def passed_rate(judged: Sequence[Row]) -> Measure:
    passed = sum(1 for row in judged if row.judgement is not None and row.judgement.passed)
    return rate(
        passed,
        len(judged),
        formula="fully right attempts ÷ judged attempts (every scored item right)",
        part_name="passed_attempts",
        whole_name="judged_attempts",
        with_range=True,
        empty="No judged answers yet.",
    )


def made_up_rate(judged: Sequence[Row]) -> Measure:
    not_stated = [
        item for row in judged for item in row.items if item.get("expected_status") == "not_stated"
    ]
    made_up = sum(1 for item in not_stated if item.get("result") == "made_up")
    return rate(
        made_up,
        len(not_stated),
        formula="made-up answers ÷ items the contract does not state",
        part_name="made_up",
        whole_name="items_not_stated",
        empty="No judged item where the contract does not state the answer.",
    )


def consistency(judged: Sequence[Row]) -> Measure:
    by_case: dict[int, list[Row]] = defaultdict(list)
    for row in judged:
        by_case[row.case_id].append(row)
    compared = 0
    same = 0
    for repeats in by_case.values():
        if len(repeats) < 2:
            continue
        compared += 1
        keys = [
            {
                item["item"]: item.get("answer_key")
                for item in row.items
                if item.get("expected_status") != "unlabelled"
            }
            for row in repeats
        ]
        if all(key == keys[0] for key in keys[1:]):
            same += 1
    return rate(
        same,
        compared,
        formula="cases where every judged repeat gave the same answers ÷ cases with 2 or more "
        "judged repeats",
        part_name="consistent_cases",
        whole_name="cases_compared",
        empty="Needs 2 or more judged repeats of a case.",
    )


def _usage_rows(rows: Sequence[Row]) -> list[dict[str, int | None]]:
    return [
        usage_counts(row.usage)
        for row in rows
        if row.status == "done" and row.usage and not row.usage_missing
    ]


def tokens(rows: Sequence[Row]) -> dict[str, dict[str, Any]]:
    counts = _usage_rows(rows)
    out: dict[str, dict[str, Any]] = {}
    for name in ("prompt", "completion", "reasoning"):
        values = [float(c.get(f"{name}_tokens") or 0) for c in counts]
        for how in ("mean", "median"):
            out[f"{name}_{how}"] = _m(
                summary(values, how, what=f"{name} tokens per attempt", unit="tokens", fmt=count)
            )
    completion = sum(int(c.get("completion_tokens") or 0) for c in counts)
    reasoning = sum(int(c.get("reasoning_tokens") or 0) for c in counts)
    share = Measure(
        rounded(reasoning / completion) if completion else None,
        "reasoning tokens ÷ completion tokens (reasoning is part of the completion)",
        {"reasoning_tokens": reasoning, "completion_tokens": completion, "attempts": len(counts)},
        f"{reasoning:,} ÷ {completion:,} = {pct(reasoning / completion)}"
        if completion
        else "No attempts with usage yet.",
    )
    out["reasoning_share"] = _m(share)
    return out


def _costs(rows: Sequence[Row]) -> list[float]:
    return [float(row.cost["total_usd"]) for row in rows if row.cost and row.status == "done"]


def possibly_billed(rows: Sequence[Row]) -> Measure:
    tries = [entry for row in rows for entry in row.tries if entry.get("possibly_billed")]
    total = sum(float(entry.get("estimate_usd") or 0.0) for entry in tries)
    return Measure(
        rounded(total),
        "sum of the estimates of tries that may have been billed with no record (cut off or "
        "interrupted); not in the spend",
        {"tries": len(tries), "estimate_usd": rounded(total)},
        f"{plural(len(tries), 'try', 'tries')}, at most {money(total)}" if tries else "None.",
    )


def money_measures(rows: Sequence[Row], judged: Sequence[Row]) -> dict[str, dict[str, Any]]:
    costs = _costs(rows)
    out = {
        f"cost_{how}": _m(summary(costs, how, what="the cost per attempt", unit="usd", fmt=money))
        for how in ("mean", "median", "p90")
    }
    spend = float(sum(costs))
    estimated = sum(1 for row in rows if row.cost and row.cost.get("estimated"))
    out["total_spend"] = _m(
        Measure(
            rounded(spend),
            "sum of the cost of every answer",
            {"attempts": len(costs), "estimated_costs": estimated},
            f"{plural(len(costs), 'answer')} = {money(spend)}"
            + (f" ({estimated} estimated from characters)" if estimated else ""),
        )
    )
    passed = sum(1 for row in judged if row.judgement is not None and row.judgement.passed)
    inputs = {"total_spend_usd": rounded(spend), "passed_attempts": passed, "attempts": len(costs)}
    out["cost_per_passed"] = _m(
        Measure(
            rounded(spend / passed),
            "total spend ÷ passed attempts",
            inputs,
            f"{money(spend)} ÷ {passed:,} = {money(spend / passed)} per fully right answer",
        )
        if passed
        else Measure(
            None,
            "total spend ÷ passed attempts",
            inputs,
            "No attempt was fully right, so there is no cost per correct answer.",
        )
    )
    out["possibly_billed"] = _m(possibly_billed(rows))
    return out


def time_measures(rows: Sequence[Row]) -> dict[str, dict[str, Any]]:
    done = [row for row in rows if row.status == "done"]
    first = [float(row.ttft_s) for row in done if row.ttft_s is not None]
    total = [float(row.total_s) for row in done if row.total_s is not None]
    out: dict[str, dict[str, Any]] = {}
    for how in ("median", "p90"):
        out[f"ttft_{how}"] = _m(
            summary(first, how, what="the time to the first token", unit="s", fmt=seconds)
        )
        out[f"total_{how}"] = _m(
            summary(total, how, what="the total time of a call", unit="s", fmt=seconds)
        )
    return out


def at_scale(cost_mean: float | None, passed: Measure) -> list[dict[str, Any]]:
    out = []
    for cases in SCALES:
        if cost_mean is None:
            bill = Measure(None, "cost per attempt × cases", {"cases": cases}, "No costs yet.")
        else:
            bill = Measure(
                rounded(cost_mean * cases),
                "cost per attempt × cases",
                {"cost_per_attempt_usd": rounded(cost_mean), "cases": cases},
                f"{money(cost_mean)} × {cases:,} = {money(cost_mean * cases)}",
            )
        if passed.value is None:
            fixes = Measure(
                None, "(1 − fully right rate) × cases", {"cases": cases}, "No judged answers yet."
            )
        else:
            value = (1 - passed.value) * cases
            fixes = Measure(
                rounded(value),
                "(1 − fully right rate) × cases",
                {"passed_rate": passed.value, "cases": cases},
                f"(1 − {pct(passed.value)}) × {cases:,} = {value:,.0f} contracts need a person "
                "to fix them",
            )
        out.append({"cases": cases, "bill": _m(bill), "human_fixes": _m(fixes)})
    return out


def counts(rows: Sequence[Row]) -> dict[str, Any]:
    by_status = Counter(row.status for row in rows)
    done = [row for row in rows if row.status == "done"]
    judged = [row for row in done if row.judgement is not None]
    errors: Counter[str] = Counter()
    failed_by_kind: Counter[str] = Counter()
    for row in rows:
        for entry in row.tries:
            if entry.get("outcome") != "answer":
                errors[str(entry.get("outcome"))] += 1
        if row.status == "failed" and row.tries:
            failed_by_kind[str(row.tries[-1].get("outcome"))] += 1
    return {
        "calls": len(rows),
        **{status: by_status.get(status, 0) for status in STATUSES},
        "judged": len(judged),
        "unjudged": len(done) - len(judged),
        "stale": sum(1 for row in judged if row.stale),
        "parse_failures": sum(1 for row in judged if row.judgement and row.judgement.parse_failed),
        "cut_off": sum(1 for row in done if row.finish_reason == "length"),
        "missing_usage": sum(1 for row in done if row.usage_missing),
        "format_problems": sum(
            1 for row in judged for item in row.items if item.get("format_problem")
        ),
        "errors_by_kind": dict(errors),
        "failed_by_kind": dict(failed_by_kind),
    }


def by_bucket(context: Context, rows: Sequence[Row]) -> list[dict[str, Any]]:
    present = {context.buckets.get(row.case_id, "") for row in rows}
    order = [bucket for bucket in BUCKETS if bucket in present]
    order += sorted(bucket for bucket in present if bucket not in BUCKETS)
    out = []
    for bucket in order:
        part = [row for row in rows if context.buckets.get(row.case_id, "") == bucket]
        judged = [row for row in part if row.judged]
        costs = _costs(part)
        completion = [float(c.get("completion_tokens") or 0) for c in _usage_rows(part)]
        total = [float(row.total_s) for row in part if row.status == "done" and row.total_s]
        out.append(
            {
                "bucket": bucket or "none",
                "cases": len({row.case_id for row in part}),
                "judged": len(judged),
                "passed_rate": _m(passed_rate(judged)),
                "item_accuracy": _m(item_accuracy(judged)),
                "cost_mean": _m(
                    summary(costs, "mean", what="the cost per attempt", unit="usd", fmt=money)
                ),
                "completion_mean": _m(
                    summary(
                        completion,
                        "mean",
                        what="completion tokens per attempt",
                        unit="tokens",
                        fmt=count,
                    )
                ),
                "total_median": _m(
                    summary(total, "median", what="the total time of a call", unit="s", fmt=seconds)
                ),
            }
        )
    return out


def by_level(context: Context, judged: Sequence[Row]) -> list[dict[str, Any]]:
    levels = sorted(set(context.levels.values()))
    return [
        {
            "level": level,
            "items": [item for item, of in context.levels.items() if of == level],
            "item_accuracy": _m(
                item_accuracy(judged, lambda item, lv=level: context.levels.get(item["item"]) == lv)
            ),
        }
        for level in levels
    ]


def by_item(context: Context, judged: Sequence[Row]) -> list[dict[str, Any]]:
    out = []
    for item_id, level in context.levels.items():
        found = [item for row in judged for item in row.items if item.get("item") == item_id]
        results = Counter(str(item.get("result")) for item in found)
        out.append(
            {
                "item": item_id,
                "label": context.labels.get(item_id, item_id),
                "level": level,
                "results": {
                    name: results.get(name, 0)
                    for name in ("right", "wrong", "made_up", "missed", "skipped")
                },
                "format_problems": sum(1 for item in found if item.get("format_problem")),
                "quotes_not_found": sum(1 for item in found if item.get("quote_found") is False),
                "accuracy": _m(
                    item_accuracy(judged, lambda item, wanted=item_id: item["item"] == wanted)
                ),
            }
        )
    return out


def _price_out(context: Context, target: Mapping[str, Any]) -> dict[str, Any] | None:
    price = context.prices.get(int(target.get("price_id") or 0))
    if price is None:
        return None
    return {
        "id": price.id,
        "valid_from": price.valid_from.isoformat(),
        "rates": dict(price.rates),
        "confirmed": price.confirmed_at is not None,
        "source_url": price.source_url,
        # Set by Re-price; a run not re-priced used the prices valid on its estimate's day.
        "priced_on": target.get("priced_on") or (context.run.estimate or {}).get("priced_on"),
    }


def target_results(
    context: Context, index: int, target: Mapping[str, Any], rows: Sequence[Row]
) -> dict[str, Any]:
    judged = [row for row in rows if row.judged]
    passed = passed_rate(judged)
    money_out = money_measures(rows, judged)
    return {
        "index": index,
        "provider": target["provider"],
        "model": target["model"],
        "label": target.get("label") or model_label(target["provider"], target["model"]),
        "price": _price_out(context, target),
        "counts": counts(rows),
        "quality": {
            "passed_rate": _m(passed),
            "item_accuracy": _m(item_accuracy(judged)),
            "made_up_rate": _m(made_up_rate(judged)),
            "consistency": _m(consistency(judged)),
        },
        "tokens": tokens(rows),
        "money": money_out,
        "time": time_measures(rows),
        "at_scale": at_scale(money_out["cost_mean"]["value"], passed),
        "by_bucket": by_bucket(context, rows),
        "by_level": by_level(context, judged),
        "by_item": by_item(context, judged),
    }


# ---------------------------------------------------------------------------------------------
# Two targets side by side

# (group, measure, label, how a difference is read)
PAIR_MEASURES = (
    ("quality", "passed_rate", "Fully right"),
    ("quality", "item_accuracy", "Fields right"),
    ("quality", "made_up_rate", "Made-up answers"),
    ("money", "cost_mean", "Cost per attempt"),
    ("money", "cost_per_passed", "Cost per fully right answer"),
    ("tokens", "completion_mean", "Completion tokens per attempt"),
    ("tokens", "reasoning_mean", "Reasoning tokens per attempt"),
    ("tokens", "reasoning_share", "Reasoning share"),
    ("time", "total_median", "Median time"),
)


def _choose_pair(
    targets: Sequence[Mapping[str, Any]], a: int | None, b: int | None
) -> tuple[int, int] | None:
    if a is not None or b is not None:
        if a is None or b is None:
            raise ResultsInputError("Give both a and b, or neither.")
        for index in (a, b):
            if not 0 <= index < len(targets):
                raise ResultsInputError(f"This run has no target {index}.")
        if a == b:
            raise ResultsInputError("Pick two different targets.")
        return a, b
    if len(targets) < 2:
        return None
    models = [target["model"] for target in targets]
    if all(model in models for model in DEFAULT_PAIR):
        return models.index(DEFAULT_PAIR[0]), models.index(DEFAULT_PAIR[1])
    return 0, 1


def pair(
    targets: Sequence[Mapping[str, Any]],
    results: Sequence[Mapping[str, Any]],
    rows_by_target: Sequence[Sequence[Row]],
    a: int,
    b: int,
) -> dict[str, Any]:
    ra, rb = results[a], results[b]
    measures = []
    for group, key, label in PAIR_MEASURES:
        va, vb = ra[group][key]["value"], rb[group][key]["value"]
        both = va is not None and vb is not None
        measures.append(
            {
                "key": key,
                "label": label,
                "a": ra[group][key],
                "b": rb[group][key],
                "difference": rounded(vb - va) if both else None,
                "ratio": rounded(vb / va) if both and va else None,
            }
        )
    passed_a = {
        (row.case_id, row.repeat): bool(row.judgement and row.judgement.passed)
        for row in rows_by_target[a]
        if row.judged
    }
    passed_b = {
        (row.case_id, row.repeat): bool(row.judgement and row.judgement.passed)
        for row in rows_by_target[b]
        if row.judged
    }
    shared = sorted(set(passed_a) & set(passed_b))
    outcomes = Counter(
        "both"
        if passed_a[k] and passed_b[k]
        else "only_a"
        if passed_a[k]
        else "only_b"
        if passed_b[k]
        else "neither"
        for k in shared
    )
    paired = {
        "compared": len(shared),
        **{name: outcomes.get(name, 0) for name in ("both", "only_a", "only_b", "neither")},
        "formula": "the same case and repeat, judged for both targets",
    }
    paired["shown"] = (
        f"Of {plural(len(shared), 'answer')} to the same case and repeat: both fully right "
        f"{paired['both']}, only {ra['label']} {paired['only_a']}, only {rb['label']} "
        f"{paired['only_b']}, neither {paired['neither']}."
    )
    return {
        "a": a,
        "b": b,
        "a_label": ra["label"],
        "b_label": rb["label"],
        "difference_is": "b − a",
        "measures": measures,
        "paired": paired,
    }


# ---------------------------------------------------------------------------------------------
# The whole run


async def run_results(
    session: AsyncSession, run: Run, a: int | None = None, b: int | None = None
) -> dict[str, Any]:
    chosen = _choose_pair(run.targets, a, b)
    context, rows = await _load(session, run)
    rows_by_target = [
        [row for row in rows if (row.provider, row.model) == (t["provider"], t["model"])]
        for t in run.targets
    ]
    results = [
        target_results(context, index, target, rows_by_target[index])
        for index, target in enumerate(run.targets)
    ]
    done = [row for row in rows if row.status == "done"]
    judged = [row for row in done if row.judgement is not None]
    stale = sum(1 for row in judged if row.stale)
    behind = len(done) - len(judged) + stale
    messages = []
    if behind:
        messages.append(
            f"{behind} of {plural(len(done), 'answer')} {'is' if behind == 1 else 'are'} not "
            "judged with the current judge and labels: press Re-check."
        )
    if run.suite_version != context.suite.version:
        messages.append(
            f"This run was sent with version {run.suite_version} of the test set; the labels are "
            f"now version {context.suite.version}"
            + (", and every answer is judged against them." if not behind else ".")
        )
    return {
        "run_id": run.id,
        "label": run.label,
        "status": run.status,
        "suite_id": context.suite.id,
        "suite_key": context.suite.key,
        "suite_version_sent": run.suite_version,
        "suite_version_now": context.suite.version,
        "judge_version": context.family.judge_version,
        "judging": {
            "done": len(done),
            "judged": len(judged),
            "unjudged": len(done) - len(judged),
            "stale": stale,
        },
        "messages": messages,
        "scales": list(SCALES),
        "targets": results,
        "pair": pair(run.targets, results, rows_by_target, *chosen) if chosen else None,
    }
