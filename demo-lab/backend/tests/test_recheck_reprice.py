"""Re-check and Re-price (§4.7, §4.8, CL-005): both free, neither changes anything else."""

from __future__ import annotations

import sqlite3
import time
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.families.registry import FAMILIES
from tests.conftest import DB_PATH
from tests.judged_run import (
    MODEL_A,
    MODEL_B,
    NO_RENEWAL,
    RENEWS,
    add_attempt,
    add_price,
    attempt_row,
    judgement_of,
    make_run,
    make_suite,
    true_answer,
)


@pytest.fixture
def client(empty_db: None, with_marker: Path) -> Iterator[TestClient]:
    from app.main import app

    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


def _task_done(client: TestClient, task_id: int) -> dict[str, Any]:
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        task = client.get(f"/api/tasks/{task_id}").json()
        if task["status"] not in ("queued", "running"):
            return task
        time.sleep(0.02)
    raise AssertionError(f"task {task_id} did not finish")


def recheck(client: TestClient, run_id: int) -> dict[str, Any]:
    response = client.post(f"/api/runs/{run_id}/recheck")
    assert response.status_code == 202, response.text
    task = _task_done(client, response.json()["id"])
    assert task["status"] == "done", task
    return task


def _judgement_rows() -> int:
    with sqlite3.connect(DB_PATH) as connection:
        return int(connection.execute("SELECT count(*) FROM judgement").fetchone()[0])


def _setup() -> tuple[int, list[int], list[int]]:
    suite_id, cases = make_suite([(RENEWS, "short"), (NO_RENEWAL, "long")])
    run_id = make_run(suite_id, cases)
    ids = [
        add_attempt(run_id, MODEL_A, cases[0], 1, answer=true_answer(RENEWS)),
        add_attempt(
            run_id,
            MODEL_A,
            cases[1],
            1,
            answer=true_answer(NO_RENEWAL, renewal_term={"months": 12}),
        ),
        add_attempt(run_id, MODEL_B, cases[0], 1, answer="Sorry, I cannot help with that."),
        add_attempt(run_id, MODEL_B, cases[1], 1, status="failed"),
    ]
    return run_id, cases, ids


# --- Re-check -----------------------------------------------------------------------------


def test_recheck_judges_every_answer(client: TestClient) -> None:
    run_id, _, ids = _setup()
    results = client.get(f"/api/runs/{run_id}/results").json()
    assert results["judging"] == {"done": 3, "judged": 0, "unjudged": 3, "stale": 0}
    assert results["messages"] == [
        "3 of 3 answers are not judged with the current judge and labels: press Re-check."
    ]

    task = recheck(client, run_id)
    assert task["kind"] == "recheck" and task["key"] == f"recheck:run/{run_id}"
    assert task["result"] == {
        "message": "Judged 3 of 3 answers again (judge version 1).",
        "run_id": run_id,
        "attempts": 3,
        "judged": 3,
        "passed": 1,
        "judge_version": "1",
    }
    right, made_up, unreadable, failed = (judgement_of(i) for i in ids)
    assert right is not None and right.passed and right.judge_version == "1"
    assert made_up is not None and not made_up.passed
    assert {v["item"]: v["result"] for v in made_up.items}["renewal_term"] == "made_up"
    assert unreadable is not None and unreadable.parse_failed
    assert failed is None  # a failed attempt has no answer to judge

    # Judging again replaces the verdicts: still one row per attempt.
    recheck(client, run_id)
    assert _judgement_rows() == 3
    assert client.get(f"/api/runs/{run_id}/results").json()["messages"] == []


def test_a_new_judge_version_makes_judgements_stale(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    run_id, _, ids = _setup()
    recheck(client, run_id)
    monkeypatch.setattr(FAMILIES["legal_contracts"], "judge_version", "2")
    results = client.get(f"/api/runs/{run_id}/results").json()
    assert results["judging"]["stale"] == 3
    rows = client.get(f"/api/runs/{run_id}/attempts").json()
    assert [row["stale"] for row in rows] == [True, True, True, False]

    recheck(client, run_id)
    assert client.get(f"/api/runs/{run_id}/results").json()["judging"]["stale"] == 0
    first = judgement_of(ids[0])
    assert first is not None and first.judge_version == "2"


def test_recheck_needs_the_run_and_the_data_folder(client: TestClient) -> None:
    assert client.post("/api/runs/999/recheck").status_code == 404
    run_id, _, _ = _setup()
    (Path(str(DB_PATH)).parent / "data" / ".demo-lab-files").unlink()
    assert client.post(f"/api/runs/{run_id}/recheck").status_code == 503


# --- Re-price -----------------------------------------------------------------------------

DOUBLE = {"input_per_m": 2.0, "cached_input_per_m": 1.0, "output_per_m": 20.0}


def _snapshot(ids: list[int]) -> list[tuple[Any, ...]]:
    """Everything about the attempts except the cost."""
    rows = [attempt_row(i) for i in ids]
    judged = [judgement_of(i) for i in ids]
    return [
        (r.status, r.usage, r.tries, r.output_text, r.ttft_s, r.total_s, j.items if j else None)
        for r, j in zip(rows, judged, strict=True)
    ]


def test_reprice_changes_the_costs_and_nothing_else(client: TestClient) -> None:
    first = add_price(MODEL_A)
    later = add_price(MODEL_A, valid_from=date(2026, 6, 1), rates=DOUBLE)
    first_b = add_price(MODEL_B)
    later_b = add_price(MODEL_B, valid_from=date(2026, 6, 1), rates=DOUBLE)
    suite_id, cases = make_suite([(RENEWS, "short")])
    run_id = make_run(suite_id, cases, price_ids={MODEL_A: first, MODEL_B: first_b})
    tries = [
        {"n": 1, "outcome": "interrupted", "possibly_billed": True, "estimate_usd": 0.5},
        {"n": 2, "outcome": "answer"},
    ]
    ids = [
        add_attempt(
            run_id,
            MODEL_A,
            cases[0],
            1,
            answer=true_answer(RENEWS),
            cached=400,
            tries=tries,
            price_id=first,
        ),
        add_attempt(
            run_id,
            MODEL_B,
            cases[0],
            1,
            answer=true_answer(RENEWS),
            usage_missing=True,
            price_id=first_b,
        ),
        add_attempt(run_id, MODEL_B, cases[0], 2, status="failed"),
    ]
    recheck(client, run_id)
    before = _snapshot(ids)
    old_costs = [attempt_row(i).cost for i in ids]
    # 600 × $1 + 400 × $0.5 + 500 × $10, per million = $0.0058
    assert old_costs[0]["total_usd"] == pytest.approx(0.0058)

    response = client.post(f"/api/runs/{run_id}/reprice", json={"prices_on": "2026-07-01"})
    assert response.status_code == 200, response.text
    run = response.json()
    assert [t["price_id"] for t in run["targets"]] == [later, later_b]
    assert [t["priced_on"] for t in run["targets"]] == ["2026-07-01", "2026-07-01"]

    new_costs = [attempt_row(i).cost for i in ids]
    assert new_costs[0]["total_usd"] == pytest.approx(0.0116)  # every rate doubled
    assert new_costs[0]["price_id"] == later
    assert new_costs[0]["cached_tokens"] == 400
    assert new_costs[1]["estimated"] is True  # an estimated cost stays estimated
    assert new_costs[1]["total_usd"] == pytest.approx(2 * old_costs[1]["total_usd"])
    assert new_costs[2] is None
    assert run["spend_usd"] == pytest.approx(new_costs[0]["total_usd"] + new_costs[1]["total_usd"])
    assert _snapshot(ids) == before  # tokens, tries, verdicts, times: unchanged
    assert run["progress"]["possibly_billed_usd"] == pytest.approx(0.5)

    # Back to the first prices: the first costs again.
    client.post(f"/api/runs/{run_id}/reprice", json={"prices_on": "2026-02-01"})
    assert [attempt_row(i).cost for i in ids] == old_costs


def test_reprice_refusals(client: TestClient) -> None:
    add_price(MODEL_A)
    add_price(MODEL_A, valid_from=date(2026, 6, 1), confirmed=False)
    suite_id, cases = make_suite([(RENEWS, "short")])
    run_id = make_run(suite_id, cases, (MODEL_A,))
    add_attempt(run_id, MODEL_A, cases[0], 1, answer=true_answer(RENEWS))

    missing = client.post(f"/api/runs/{run_id}/reprice", json={"prices_on": "2025-01-01"})
    assert missing.status_code == 409
    assert missing.json()["detail"] == "model-a has no price valid on 2025-01-01."
    unconfirmed = client.post(f"/api/runs/{run_id}/reprice", json={"prices_on": "2026-07-01"})
    assert unconfirmed.status_code == 409
    assert "is not confirmed yet" in unconfirmed.json()["detail"]
    allowed = client.post(
        f"/api/runs/{run_id}/reprice",
        json={"prices_on": "2026-07-01", "allow_unconfirmed_prices": True},
    )
    assert allowed.status_code == 200
    assert client.post("/api/runs/999/reprice", json={"prices_on": "2026-07-01"}).status_code == 404
    bad = client.post(f"/api/runs/{run_id}/reprice", json={"prices_on": "soon"})
    assert bad.status_code == 422

    running = make_run(suite_id, cases, (MODEL_A,), status="running")
    busy = client.post(f"/api/runs/{running}/reprice", json={"prices_on": "2026-02-01"})
    assert busy.status_code == 409
    assert busy.json()["detail"].startswith("This run is running.")
