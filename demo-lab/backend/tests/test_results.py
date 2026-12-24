"""A run's results (§4.10, CL-005): on a hand-made run with known verdicts, tokens, costs and
times, every measure and its inputs equal a calculation done by hand in this file.

The run: 2 targets × 4 cases × 3 repeats.

    case     kind        bucket   model A (r1, r2, r3)                model B (r1, r2, r3)
    case-1   RENEWS      short    right, right, right                 right, right, FAILED
    case-2   NO_RENEWAL  short    right, MADE-UP renewal, right       right, right, right
    case-3   RENEWS      long     tfc wrong ×3 (the same each time)   right, right, tfc wrong
    case-4   NO_RENEWAL  long     right, right, CUT OFF (not JSON)    right, right, UNJUDGED

RENEWS scores 9 items (3 at level 1, 5 at level 2, 1 at level 3); NO_RENEWAL scores 10 (3, 6, 1),
3 of them `not_stated`.

Model A's 12 attempts, in order i = 1…12: 1,000 prompt tokens, 100·i completion tokens (40·i
reasoning), first token after i/10 s, done after i s. At $1 / $10 per million, each costs
$0.001 + $0.001·i. Model B's 11 answers: 1,000 prompt, 1,000 completion (900 reasoning),
2 s and 20 s, $0.011 each.
"""

from __future__ import annotations

import dataclasses
import json
import sqlite3
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.families.base import CaseData
from app.families.legal_contracts.judge import judge_answer
from tests.conftest import DB_PATH
from tests.judged_run import (
    MODEL_A,
    MODEL_B,
    NO_RENEWAL,
    RENEWS,
    add_attempt,
    make_run,
    make_suite,
    true_answer,
)


@pytest.fixture
def client(empty_db: None, with_marker: Path) -> Iterator[TestClient]:
    from app.main import app

    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


def _recheck(client: TestClient, run_id: int) -> None:
    task = client.post(f"/api/runs/{run_id}/recheck").json()
    deadline = time.monotonic() + 30
    while client.get(f"/api/tasks/{task['id']}").json()["status"] == "running":
        assert time.monotonic() < deadline
        time.sleep(0.02)


@pytest.fixture
def run(client: TestClient) -> dict[str, Any]:
    suite_id, cases = make_suite(
        [(RENEWS, "short"), (NO_RENEWAL, "short"), (RENEWS, "long"), (NO_RENEWAL, "long")]
    )
    run_id = make_run(suite_id, cases, repeats=3)
    kinds = (RENEWS, NO_RENEWAL, RENEWS, NO_RENEWAL)
    right = [true_answer(kind) for kind in kinds]

    a_answers: list[Any] = [
        right[0], right[0], right[0],
        right[1], true_answer(NO_RENEWAL, renewal_term={"months": 12}), right[1],
        *[true_answer(RENEWS, termination_for_convenience=False)] * 3,
        right[3], right[3], '{"parties": {"value": ["Lifeway',
    ]  # fmt: skip
    i = 0
    for n, case_id in enumerate(cases):
        for repeat in (1, 2, 3):
            i += 1
            add_attempt(
                run_id,
                MODEL_A,
                case_id,
                repeat,
                answer=a_answers[i - 1],
                completion=100 * i,
                reasoning=40 * i,
                ttft=i / 10,
                total=float(i),
                finish="length" if (n, repeat) == (3, 3) else "stop",
            )
    ids_b = {}
    for n, case_id in enumerate(cases):
        for repeat in (1, 2, 3):
            if (n, repeat) == (0, 3):
                add_attempt(run_id, MODEL_B, case_id, repeat, status="failed")
                continue
            answer = right[n]
            if (n, repeat) == (2, 3):
                answer = true_answer(RENEWS, termination_for_convenience=False)
            tries = None
            if (n, repeat) == (1, 1):
                tries = [
                    {"n": 1, "outcome": "cut_off", "possibly_billed": True, "estimate_usd": 0.25},
                    {"n": 2, "outcome": "answer"},
                ]
            ids_b[(n, repeat)] = add_attempt(
                run_id,
                MODEL_B,
                case_id,
                repeat,
                answer=answer,
                completion=1000,
                reasoning=900,
                ttft=2.0,
                total=20.0,
                tries=tries,
            )
    _recheck(client, run_id)
    with sqlite3.connect(DB_PATH) as connection:  # case-4 r3 of model B stays unjudged
        connection.execute("DELETE FROM judgement WHERE attempt_id = ?", (ids_b[(3, 3)],))
    body = client.get(f"/api/runs/{run_id}/results").json()
    return body


def value(measure: dict[str, Any]) -> float | None:
    return measure["value"]


def test_counts(run: dict[str, Any]) -> None:
    a, b = run["targets"]
    assert run["judging"] == {"done": 23, "judged": 22, "unjudged": 1, "stale": 0}
    assert a["counts"] | {"errors_by_kind": None} == {
        "calls": 12,
        "waiting": 0,
        "running": 0,
        "done": 12,
        "failed": 0,
        "interrupted": 0,
        "judged": 12,
        "unjudged": 0,
        "stale": 0,
        "parse_failures": 1,
        "cut_off": 1,
        "missing_usage": 0,
        "format_problems": 0,
        "errors_by_kind": None,
        "failed_by_kind": {},
    }
    assert (b["counts"]["done"], b["counts"]["failed"], b["counts"]["judged"]) == (11, 1, 10)
    assert b["counts"]["unjudged"] == 1
    assert b["counts"]["failed_by_kind"] == {"server_error": 1}
    assert b["counts"]["errors_by_kind"] == {"server_error": 1, "cut_off": 1}


def test_quality(run: dict[str, Any]) -> None:
    a, b = (target["quality"] for target in run["targets"])
    # Fully right: A 3 + 2 + 0 + 2 = 7 of 12; B 2 + 3 + 2 + 2 = 9 of 10 judged.
    assert a["passed_rate"]["inputs"] | {"range_low": 0, "range_high": 0} == {
        "passed_attempts": 7,
        "judged_attempts": 12,
        "range_low": 0,
        "range_high": 0,
        "z": 1.96,
    }
    assert value(a["passed_rate"]) == pytest.approx(7 / 12)
    assert a["passed_rate"]["inputs"]["range_low"] == pytest.approx(0.319507, abs=1e-6)
    assert a["passed_rate"]["inputs"]["range_high"] == pytest.approx(0.806743, abs=1e-6)
    assert a["passed_rate"]["shown"] == "7 ÷ 12 = 58.3% (95% range 32.0%–80.7%, Wilson)"
    assert value(b["passed_rate"]) == pytest.approx(9 / 10)
    assert b["passed_rate"]["inputs"]["range_low"] == pytest.approx(0.595844, abs=1e-6)
    assert b["passed_rate"]["inputs"]["range_high"] == pytest.approx(0.982124, abs=1e-6)

    # Items right ÷ scored. A: case-1 27/27, case-2 29/30, case-3 24/27, case-4 20/30.
    assert a["item_accuracy"]["inputs"] == {"items_right": 100, "items_scored": 114}
    # B: case-1 18/18, case-2 30/30, case-3 26/27, case-4 20/20.
    assert b["item_accuracy"]["inputs"] == {"items_right": 94, "items_scored": 95}

    # Made up: A invented a renewal once, out of 9 + 9 not-stated items; B never, of 9 + 6.
    assert a["made_up_rate"]["inputs"] == {"made_up": 1, "items_not_stated": 18}
    assert b["made_up_rate"]["inputs"] == {"made_up": 0, "items_not_stated": 15}

    # Consistency. A: case-1 and case-3 (the same wrong answer) yes, case-2 and case-4 no.
    # B: case-1 (2 judged), case-2 and case-4 (2 judged) yes, case-3 no.
    assert a["consistency"]["inputs"] == {"consistent_cases": 2, "cases_compared": 4}
    assert b["consistency"]["inputs"] == {"consistent_cases": 3, "cases_compared": 4}
    assert value(b["consistency"]) == pytest.approx(0.75)


def test_tokens_money_and_time(run: dict[str, Any]) -> None:
    a, b = run["targets"]
    # Completion 100…1,200: mean and median 650. Reasoning 40…480: 260. Share 40 ÷ 100.
    assert value(a["tokens"]["completion_mean"]) == 650
    assert a["tokens"]["completion_mean"]["inputs"]["sum"] == 7_800
    assert value(a["tokens"]["completion_median"]) == 650
    assert value(a["tokens"]["reasoning_mean"]) == 260
    assert value(a["tokens"]["prompt_mean"]) == 1_000
    assert a["tokens"]["reasoning_share"]["inputs"] == {
        "reasoning_tokens": 3_120,
        "completion_tokens": 7_800,
        "attempts": 12,
    }
    assert value(a["tokens"]["reasoning_share"]) == pytest.approx(0.4)
    assert value(b["tokens"]["reasoning_share"]) == pytest.approx(0.9)

    # Costs $0.002…$0.013: sum $0.090, mean = median = $0.0075. The 90th percentile sits 9.9
    # of the way along 11 gaps: $0.011 + 0.9 × $0.001.
    money_a = a["money"]
    assert value(money_a["total_spend"]) == pytest.approx(0.090)
    assert value(money_a["cost_mean"]) == pytest.approx(0.0075)
    assert value(money_a["cost_median"]) == pytest.approx(0.0075)
    assert value(money_a["cost_p90"]) == pytest.approx(0.0119)
    assert money_a["cost_mean"]["shown"] == "$0.0900 ÷ 12 = $0.007500"
    # Cost per fully right answer: $0.090 ÷ 7.
    assert value(money_a["cost_per_passed"]) == pytest.approx(0.090 / 7)
    assert money_a["cost_per_passed"]["inputs"] == {
        "total_spend_usd": pytest.approx(0.09),
        "passed_attempts": 7,
        "attempts": 12,
    }
    # B: 11 answers at $0.011 = $0.121, over 9 fully right. The cut-off try is not in it.
    assert value(b["money"]["total_spend"]) == pytest.approx(0.121)
    assert value(b["money"]["cost_per_passed"]) == pytest.approx(0.121 / 9)
    assert value(b["money"]["possibly_billed"]) == pytest.approx(0.25)
    assert b["money"]["possibly_billed"]["shown"] == "1 try, at most $0.2500"

    # Times: first token 0.1…1.2 s, total 1…12 s.
    assert value(a["time"]["ttft_median"]) == pytest.approx(0.65)
    assert value(a["time"]["ttft_p90"]) == pytest.approx(1.09)
    assert value(a["time"]["total_median"]) == pytest.approx(6.5)
    assert value(a["time"]["total_p90"]) == pytest.approx(10.9)


def test_at_scale(run: dict[str, Any]) -> None:
    a = run["targets"][0]
    thousand, lakh = a["at_scale"]
    assert (thousand["cases"], lakh["cases"]) == (1_000, 100_000)
    assert value(thousand["bill"]) == pytest.approx(7.5)  # $0.0075 × 1,000
    assert thousand["bill"]["shown"] == "$0.007500 × 1,000 = $7.50"
    assert value(thousand["human_fixes"]) == pytest.approx(1_000 * 5 / 12)
    assert value(lakh["bill"]) == pytest.approx(750)


def test_breakdowns(run: dict[str, Any]) -> None:
    a = run["targets"][0]
    short, long = a["by_bucket"]
    assert (short["bucket"], short["cases"], short["judged"]) == ("short", 2, 6)
    assert short["passed_rate"]["inputs"]["passed_attempts"] == 5  # 3 + 2
    assert short["passed_rate"]["inputs"]["range_low"] == pytest.approx(0.436491, abs=1e-6)
    assert short["item_accuracy"]["inputs"] == {"items_right": 56, "items_scored": 57}
    assert value(short["cost_mean"]) == pytest.approx(0.0045)  # $0.002…$0.007
    assert long["passed_rate"]["inputs"]["passed_attempts"] == 2
    assert long["item_accuracy"]["inputs"] == {"items_right": 44, "items_scored": 57}
    assert value(long["cost_mean"]) == pytest.approx(0.0105)
    assert value(long["completion_mean"]) == pytest.approx(950)  # 700…1,200

    by_level = {row["level"]: row["item_accuracy"]["inputs"] for row in a["by_level"]}
    assert by_level == {
        1: {"items_right": 33, "items_scored": 36},
        2: {"items_right": 56, "items_scored": 66},
        3: {"items_right": 11, "items_scored": 12},
    }
    by_item = {row["item"]: row for row in a["by_item"]}
    assert by_item["termination_for_convenience"]["results"] == {
        "right": 8,
        "wrong": 4,
        "made_up": 0,
        "missed": 0,
        "skipped": 0,
    }
    assert by_item["renewal_term"]["results"] == {
        "right": 10,
        "wrong": 1,
        "made_up": 1,
        "missed": 0,
        "skipped": 0,
    }
    assert by_item["effective_date"]["results"]["skipped"] == 6
    assert by_item["notice_deadline"]["level"] == 3


def test_the_side_by_side(run: dict[str, Any], client: TestClient) -> None:
    pair = run["pair"]
    assert (pair["a"], pair["b"], pair["a_label"], pair["b_label"]) == (0, 1, "model-a", "model-b")
    # Same case and repeat, judged for both: 10 (case-1 r3 failed for B, case-4 r3 unjudged).
    assert {key: pair["paired"][key] for key in ("compared", "both", "only_a", "only_b")} == {
        "compared": 10,
        "both": 6,
        "only_a": 0,
        "only_b": 3,
    }
    assert pair["paired"]["neither"] == 1
    passed = next(m for m in pair["measures"] if m["key"] == "passed_rate")
    assert passed["difference"] == pytest.approx(0.9 - 7 / 12)
    assert passed["ratio"] == pytest.approx(0.9 / (7 / 12))

    run_id = run["run_id"]
    swapped = client.get(f"/api/runs/{run_id}/results", params={"a": 1, "b": 0}).json()["pair"]
    assert (swapped["paired"]["only_a"], swapped["paired"]["only_b"]) == (3, 0)
    for params in ({"a": 0}, {"a": 0, "b": 0}, {"a": 0, "b": 5}):
        assert client.get(f"/api/runs/{run_id}/results", params=params).status_code == 422
    assert client.get("/api/runs/999/results").status_code == 404


def test_every_shown_line_and_formula_is_filled(run: dict[str, Any]) -> None:
    def walk(node: Any) -> Iterator[dict[str, Any]]:
        if isinstance(node, dict):
            if {"value", "formula", "inputs", "shown"} <= set(node):
                yield node
            for child in node.values():
                yield from walk(child)
        elif isinstance(node, list):
            for child in node:
                yield from walk(child)

    measures = list(walk(run["targets"]))
    assert len(measures) == 96  # 48 per target
    for measure in measures:
        assert measure["formula"] and measure["shown"], measure


def test_results_of_1500_attempts_are_quick(client: TestClient) -> None:
    """5 targets × 100 cases × 3 repeats, judged: the results take well under a second."""
    kinds = [(RENEWS if n % 2 else NO_RENEWAL, ("short", "long")[n % 2]) for n in range(100)]
    suite_id, cases = make_suite(kinds)
    models = tuple(f"test/model-{n}" for n in range(5))
    run_id = make_run(suite_id, cases, models, repeats=3)
    verdicts = {}
    for kind in (RENEWS, NO_RENEWAL):
        case = CaseData(1, "k", 1, "s", "r", None, {}, {}, kind, {})
        result = judge_answer(case, json.dumps(true_answer(kind)), lambda: None)
        verdicts[id(kind)] = json.dumps([dataclasses.asdict(item) for item in result.items])
    usage = json.dumps({"prompt_tokens": 1000, "completion_tokens": 500})
    cost = json.dumps({"total_usd": 0.006, "estimated": False})
    with sqlite3.connect(DB_PATH) as connection:
        n = 0
        for model in models:
            for index, case_id in enumerate(cases):
                for repeat in (1, 2, 3):
                    n += 1
                    cursor = connection.execute(
                        "INSERT INTO attempt (run_id, provider, model, case_id, repeat, status, "
                        "ttft_s, total_s, transport_retries, usage, usage_missing, cost, tries, "
                        "output_files) VALUES (?, 'bitdeer', ?, ?, ?, 'done', 1.0, ?, 0, ?, 0, ?, "
                        "'[]', '[]')",
                        (run_id, model, case_id, repeat, float(n % 50), usage, cost),
                    )
                    connection.execute(
                        "INSERT INTO judgement (attempt_id, judge, judge_version, items, passed, "
                        "parse_failed, created_at) VALUES (?, 'code', '1', ?, 1, 0, "
                        "'2026-12-19 00:00:00')",
                        (cursor.lastrowid, verdicts[id(kinds[index][0])]),
                    )
    started = time.monotonic()
    response = client.get(f"/api/runs/{run_id}/results")
    elapsed = time.monotonic() - started
    assert response.status_code == 200
    body = response.json()
    assert [t["counts"]["judged"] for t in body["targets"]] == [300] * 5
    assert body["targets"][0]["quality"]["passed_rate"]["value"] == 1.0
    assert elapsed < 1.0, elapsed
