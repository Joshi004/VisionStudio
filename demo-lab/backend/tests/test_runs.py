"""Runs end to end through the API, against a fake Bitdeer: the estimate, the refusals, the
worker (limits, budget, stop, resume, restart), recording and cost, and the key search.
"""

from __future__ import annotations

import asyncio
import logging
import shutil
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.engine import attempts, worker
from app.engine.runs import DEFAULT_COMPLETION_TOKENS
from app.families.base import JudgeResult
from app.families.registry import FAMILIES
from tests.conftest import DATA_DIR, DB_PATH
from tests.fake_bitdeer import ANSWER, USAGE, FakeBitdeer, Reply
from tests.run_helpers import (
    MODELS,
    PROMPT,
    RATES,
    TEXT_CHARS,
    add_pilot,
    add_price,
    attempts_of,
    make_suite,
    run_body,
    run_row,
    wait_for,
)

KEY = "sk-test-FINDME-4242"


async def _no_wait(_: float) -> None:
    await asyncio.sleep(0)


@pytest.fixture
def fake(monkeypatch: pytest.MonkeyPatch, with_marker: Path) -> Iterator[FakeBitdeer]:
    """A fake Bitdeer, a key, the data folder, and retries that do not wait."""
    monkeypatch.setenv("BITDEEP_API_KEY", KEY)
    monkeypatch.setattr(attempts, "sleep", _no_wait)
    server = FakeBitdeer()
    server.start()
    yield server
    for folder in ("suites", "runs"):
        shutil.rmtree(DATA_DIR / folder, ignore_errors=True)


@pytest.fixture
def client(empty_db: None, fake: FakeBitdeer) -> Iterator[TestClient]:
    from app.main import app

    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


@contextmanager
def _client_with(monkeypatch: Any, target_calls: int, max_calls: int) -> Iterator[TestClient]:
    """The app with other limits: they are read when the worker starts."""
    from app.main import app

    monkeypatch.setattr(worker, "limits_source", lambda: worker.Limits(target_calls, max_calls))
    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


@pytest.fixture
def suite() -> tuple[int, list[int]]:
    suite_id, case_ids = make_suite()
    for model in MODELS:
        add_price(model)
    return suite_id, case_ids


def _prompt_tokens() -> int:
    from math import ceil

    from app.families.legal_contracts.prompt import CONTRACT_PLACEHOLDER, USER_TEMPLATE

    return ceil((TEXT_CHARS + len(PROMPT) + len(USER_TEMPLATE) - len(CONTRACT_PLACEHOLDER)) / 4)


def _create(client: TestClient, body: dict[str, Any]) -> dict[str, Any]:
    response = client.post("/api/runs", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def _finished(body: dict[str, Any]) -> bool:
    return body["status"] in ("done", "stopped", "failed")


# --- The estimate and the refusals ---------------------------------------------------------


def test_estimate_with_the_default_output(client: TestClient, suite: tuple[int, list[int]]) -> None:
    suite_id, case_ids = suite
    body = client.post("/api/runs/estimate", json=run_body(suite_id, repeats=2)).json()
    prompt = _prompt_tokens()
    assert body["calls"] == 3 * 2 * 2
    assert body["case_ids"] == case_ids
    assert body["prompt_tokens_by_case"] == {str(case_id): prompt for case_id in case_ids}
    target = body["targets"][0]
    assert target["completion_tokens_per_call"] == DEFAULT_COMPLETION_TOKENS
    assert target["completion_source"]["kind"] == "default"
    per_call = (prompt * RATES["input_per_m"] + 6000 * RATES["output_per_m"]) / 1e6
    assert target["usd"] == pytest.approx(per_call * 6)
    assert target["input_usd"] + target["output_usd"] == pytest.approx(target["usd"])
    worst = (prompt * RATES["input_per_m"] + 16_000 * RATES["output_per_m"]) / 1e6
    assert target["worst_case_usd"] == pytest.approx(worst * 6)
    assert body["total_usd"] == pytest.approx(per_call * 12)
    assert target["settings"]["response_format"] == {"type": "json_object"}
    assert body["refusals"] == [] and body["can_start"] is True


def test_estimate_uses_the_pilot_once_it_exists(
    client: TestClient, suite: tuple[int, list[int]]
) -> None:
    suite_id, case_ids = suite
    add_pilot(suite_id, case_ids[0], MODELS[0], [2000, 2000, 2000, 2000])
    first = client.post("/api/runs/estimate", json=run_body(suite_id)).json()["targets"][0]
    assert first["completion_source"]["kind"] == "default"  # 4 are not enough
    add_pilot(suite_id, case_ids[0], MODELS[0], [3000])
    target = client.post("/api/runs/estimate", json=run_body(suite_id)).json()["targets"][0]
    assert target["completion_source"] == {
        "kind": "pilot",
        "attempts": 5,
        "shown": "2,200 completion tokens per call (the mean of 5 finished attempts on this suite)",
    }
    assert target["completion_tokens_per_call"] == 2200


def test_refusals(client: TestClient, with_marker: Path) -> None:
    suite_id, _ = make_suite(frozen=False)
    add_price(MODELS[0])
    add_price(MODELS[1], confirmed=False)
    body = run_body(suite_id, MODELS, cap_usd=0.0001)
    estimate = client.post("/api/runs/estimate", json=body).json()
    codes = [refusal["code"] for refusal in estimate["refusals"]]
    assert codes == ["suite_not_frozen", "price_unconfirmed", "price_missing", "over_cap"]
    assert estimate["can_start"] is False
    refused = client.post("/api/runs", json=body)
    assert refused.status_code == 409
    assert "not frozen" in refused.json()["detail"]
    allowed = client.post(
        "/api/runs/estimate", json={**body, "allow_unconfirmed_prices": True}
    ).json()
    assert "price_unconfirmed" not in [refusal["code"] for refusal in allowed["refusals"]]
    assert client.get("/api/runs").json() == []


@pytest.mark.parametrize(
    ("change", "status"),
    [
        ({"repeats": 0}, 422),
        ({"repeats": 6}, 422),
        ({"cap_usd": 0}, 422),
        ({"targets": []}, 422),
        ({"targets": [{"model": MODELS[0]}, {"model": MODELS[0]}]}, 422),
        ({"targets": [{"provider": "nowhere", "model": MODELS[0]}]}, 422),
        ({"targets": [{"model": MODELS[0], "settings": {"temperature": 0}}]}, 422),
        ({"cases": [99999]}, 422),
        ({"suite_id": 99999}, 404),
    ],
)
def test_bad_requests(
    client: TestClient, suite: tuple[int, list[int]], change: dict[str, Any], status: int
) -> None:
    body = {**run_body(suite[0]), **change}
    assert client.post("/api/runs/estimate", json=body).status_code == status
    assert client.post("/api/runs", json=body).status_code == status


def test_no_data_folder_refuses_a_run(
    client: TestClient, suite: tuple[int, list[int]], without_marker: Path
) -> None:
    assert client.post("/api/runs", json=run_body(suite[0])).status_code == 503


# --- A run, recorded ------------------------------------------------------------------------


def test_a_run_records_everything(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    suite_id, case_ids = suite
    run = _create(client, run_body(suite_id, repeats=2, label="  first  "))
    assert run["label"] == "first"
    done = wait_for(client, run["id"], _finished)
    assert done["status"] == "done"
    assert done["finished_at"] is not None
    assert done["progress"]["counts"]["done"] == 12

    rows = attempts_of(run["id"])
    # For each repeat, then each case, then each target.
    order = [(row.repeat, row.case_id, row.model) for row in rows]
    assert order == [
        (repeat, case_id, model)
        for repeat in (1, 2)
        for case_id in case_ids
        for model in MODELS[:2]
    ]
    assert len(fake.requests) == 12

    first = rows[0]
    assert first.status == "done"
    assert first.output_text == ANSWER
    assert first.usage == USAGE
    assert first.usage_missing is False
    assert first.finish_reason == "stop"
    assert first.http_status == 200
    assert first.response_id == "chatcmpl-fake"
    assert first.ttft_s is not None and first.total_s is not None
    assert first.transport_retries == 0
    assert [entry["outcome"] for entry in first.tries] == ["answer"]
    assert first.reasoning_path == f"runs/{run['id']}/reasoning/{first.id}.txt"
    assert (DATA_DIR / first.reasoning_path).read_text() == "Let me read the contract."
    cost = first.cost
    assert cost is not None
    assert cost["prompt_tokens"] == 1000 and cost["completion_tokens"] == 300
    assert cost["reasoning_tokens"] == 200
    assert cost["total_usd"] == pytest.approx((1000 * 1.0 + 300 * 10.0) / 1e6)
    assert cost["estimated"] is False
    assert run_row(run["id"]).spend_usd == pytest.approx(cost["total_usd"] * 12)

    # The request: the suite's own prompt, the contract, the fixed settings (CD-11).
    sent = next(
        request
        for request in fake.requests
        if request["model"] == MODELS[0] and "Contract 1." in request["messages"][1]["content"]
    )
    assert sent["messages"][0] == {"role": "system", "content": PROMPT}
    assert sent["messages"][1]["content"].startswith("Contract:\n<<<\nContract 1.")
    assert sent["max_tokens"] == 16_000
    assert sent["response_format"] == {"type": "json_object"}
    assert sent["stream_options"] == {"include_usage": True}
    assert "temperature" not in sent and "reasoning_effort" not in sent

    listed = client.get(f"/api/runs/{run['id']}/attempts", params={"model": MODELS[1]}).json()
    assert len(listed) == 6
    assert listed[0]["tokens"]["completion_tokens"] == 300
    assert listed[0]["cost_usd"] == pytest.approx(cost["total_usd"])
    summary = client.get("/api/runs").json()[0]
    assert summary["attempts"] == 12 and summary["finished"] == 12


def test_json_object_can_be_turned_off(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    body = run_body(suite[0], cases=[suite[1][0]])
    body["targets"] = [{"model": MODELS[0], "settings": {"json_object": False}}]
    run = _create(client, body)
    wait_for(client, run["id"], _finished)
    assert "response_format" not in fake.requests[0]
    assert "response_format" not in run["targets"][0]["settings"]


def test_answer_without_usage_is_estimated(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    fake.default = Reply(usage=None)
    run = _create(client, run_body(suite[0], (MODELS[0],), cases=[suite[1][0]]))
    wait_for(client, run["id"], _finished)
    row = attempts_of(run["id"])[0]
    assert row.status == "done"
    assert row.usage is None and row.usage_missing is True
    assert row.cost is not None and row.cost["estimated"] is True
    assert row.cost["prompt_tokens"] == _prompt_tokens()


def test_cut_off_at_max_tokens_still_costs(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    fake.default = Reply(content='{"parties": {"val', finish_reason="length")
    run = _create(client, run_body(suite[0], (MODELS[0],), cases=[suite[1][0]]))
    wait_for(client, run["id"], _finished)
    row = attempts_of(run["id"])[0]
    assert row.status == "done" and row.finish_reason == "length"
    assert row.cost is not None and row.cost["total_usd"] > 0


# --- Retries and errors ---------------------------------------------------------------------


def _one_call_run(client: TestClient, suite: tuple[int, list[int]]) -> dict[str, Any]:
    run = _create(client, run_body(suite[0], (MODELS[0],), cases=[suite[1][0]]))
    return wait_for(client, run["id"], _finished)


def test_429_then_success(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    fake.replies = [Reply(status=429, headers={"retry-after": "1"}), Reply()]
    run = _one_call_run(client, suite)
    row = attempts_of(run["id"])[0]
    assert row.status == "done"
    assert row.transport_retries == 1
    assert [entry["outcome"] for entry in row.tries] == ["rate_limited", "answer"]
    assert row.tries[0]["possibly_billed"] is False
    assert run["progress"]["errors_by_kind"] == {"rate_limited": 1}


def test_server_errors_fail_after_three_retries(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    fake.default = Reply(status=503)
    run = _one_call_run(client, suite)
    assert run["status"] == "done"  # the run finishes; the attempt failed
    row = attempts_of(run["id"])[0]
    assert row.status == "failed"
    assert row.transport_retries == 3
    assert len(fake.requests) == 4
    assert [entry["outcome"] for entry in row.tries] == ["server_error"] * 4
    assert row.http_status == 503 and "503" in (row.error or "")
    assert row.cost is None
    assert run["progress"]["failed_by_kind"] == {"server_error": 1}


def test_a_refused_request_is_not_retried(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    fake.default = Reply(status=400, error_body={"error": {"message": "json_object unsupported"}})
    run = _one_call_run(client, suite)
    row = attempts_of(run["id"])[0]
    assert row.status == "failed" and len(fake.requests) == 1
    assert "json_object unsupported" in (row.error or "")


def test_a_cut_off_stream_is_retried_and_counted_as_possibly_billed(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    fake.replies = [Reply(cut_off=True), Reply()]
    run = _one_call_run(client, suite)
    row = attempts_of(run["id"])[0]
    assert row.status == "done"
    assert [entry["outcome"] for entry in row.tries] == ["cut_off", "answer"]
    assert row.tries[0]["possibly_billed"] is True
    assert row.tries[0]["estimate_usd"] > 0
    assert run["progress"]["possibly_billed_usd"] == pytest.approx(row.tries[0]["estimate_usd"])


def test_a_refused_key_stops_the_run(
    empty_db: None, fake: FakeBitdeer, suite: tuple[int, list[int]], monkeypatch: Any
) -> None:
    fake.default = Reply(status=401)
    with _client_with(monkeypatch, 1, 1) as client:
        run = _create(client, run_body(suite[0], (MODELS[0],)))
        body = wait_for(client, run["id"], _finished)
    assert body["status"] == "stopped" and body["stop_reason"] == "auth"
    assert "BITDEEP_API_KEY" in body["progress"]["stop_message"]
    assert len(fake.requests) == 1  # not one failure per attempt
    rows = attempts_of(run["id"])
    assert [row.status for row in rows] == ["waiting"] * 3
    assert rows[0].tries[0]["outcome"] == "auth"


def test_a_missing_key_stops_the_run_before_any_call(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]], monkeypatch: Any
) -> None:
    monkeypatch.delenv("BITDEEP_API_KEY")
    run = _create(client, run_body(suite[0]))
    body = wait_for(client, run["id"], _finished)
    assert body["stop_reason"] == "auth"
    assert fake.requests == []
    monkeypatch.setenv("BITDEEP_API_KEY", KEY)
    client.post(f"/api/runs/{run['id']}/resume")
    assert wait_for(client, run["id"], _finished)["status"] == "done"


# --- Limits, budget, stop and resume, restart ----------------------------------------------


def test_limits_per_target_and_overall(
    empty_db: None, fake: FakeBitdeer, suite: tuple[int, list[int]], monkeypatch: Any
) -> None:
    with _client_with(monkeypatch, 2, 3) as limited:
        hold = asyncio.Event()
        fake.default = Reply(hold=hold)
        # Order: case 1 a, case 1 b, case 2 a, ...: a reaches its limit of 2, then the
        # overall limit of 3 stops b.
        run = _create(limited, run_body(suite[0], MODELS[:2], repeats=3))
        wait_for(limited, run["id"], lambda body: body["progress"]["in_flight"] == 3)
        assert fake.in_flight == 3
        assert fake.in_flight_by_model == {MODELS[0]: 2, MODELS[1]: 1}
        assert limited.portal is not None
        limited.portal.call(hold.set)
        body = wait_for(limited, run["id"], _finished)
        assert body["status"] == "done" and body["progress"]["counts"]["done"] == 18
    assert fake.max_in_flight == 3
    assert max(fake.max_in_flight_by_model.values()) == 2


def test_a_tiny_cap_stops_the_run(
    empty_db: None, fake: FakeBitdeer, suite: tuple[int, list[int]], monkeypatch: Any
) -> None:
    # Each call costs about twice its estimate. The cap is checked with estimates before each
    # start, so the spend can pass it by at most the calls in flight (here one).
    fake.default = Reply(usage={"prompt_tokens": 1000, "completion_tokens": 12_000})
    with _client_with(monkeypatch, 1, 1) as one_at_a_time:
        body = run_body(suite[0], (MODELS[0],), repeats=1)
        estimate = one_at_a_time.post("/api/runs/estimate", json=body).json()["total_usd"]
        refused = one_at_a_time.post("/api/runs", json={**body, "cap_usd": estimate * 0.9})
        assert refused.status_code == 409 and "budget cap" in refused.json()["detail"]
        run = _create(one_at_a_time, {**body, "cap_usd": estimate * 1.01})
        done = wait_for(one_at_a_time, run["id"], _finished)
    assert done["status"] == "stopped" and done["stop_reason"] == "cap"
    assert "budget cap" in done["progress"]["stop_message"]
    per_call = (1000 * 1.0 + 12_000 * 10.0) / 1e6
    # Call 1: 0 + estimate fits. Call 2: spend + estimate still fits. Call 3 would not.
    assert done["spend_usd"] == pytest.approx(2 * per_call)
    assert done["spend_usd"] <= done["cap_usd"] + per_call
    assert done["progress"]["counts"] == {
        "waiting": 1,
        "running": 0,
        "done": 2,
        "failed": 0,
        "interrupted": 0,
    }


def test_stop_halfway_and_resume_without_gaps_or_duplicates(
    empty_db: None, fake: FakeBitdeer, suite: tuple[int, list[int]], monkeypatch: Any
) -> None:
    with _client_with(monkeypatch, 1, 2) as slow:
        hold = asyncio.Event()
        fake.default = Reply(hold=hold)
        run = _create(slow, run_body(suite[0], repeats=2))
        wait_for(slow, run["id"], lambda body: body["progress"]["in_flight"] == 2)
        stopped = slow.post(f"/api/runs/{run['id']}/stop").json()
        assert stopped["status"] == "stopping"
        assert slow.portal is not None
        slow.portal.call(hold.set)
        body = wait_for(slow, run["id"], _finished)
        assert body["status"] == "stopped" and body["stop_reason"] == "owner"
        assert body["progress"]["counts"]["done"] == 2
        assert body["progress"]["counts"]["waiting"] == 10
        assert slow.post(f"/api/runs/{run['id']}/stop").status_code == 409

        fake.default = Reply()
        resumed = slow.post(f"/api/runs/{run['id']}/resume", json={"cap_usd": 60}).json()
        assert resumed["status"] == "running" and resumed["cap_usd"] == 60
        body = wait_for(slow, run["id"], _finished)
    assert body["status"] == "done"
    rows = attempts_of(run["id"])
    assert len(rows) == 12 and all(row.status == "done" for row in rows)
    assert len(fake.requests) == 12  # every attempt sent exactly once
    keys = {(row.model, row.case_id, row.repeat) for row in rows}
    assert len(keys) == 12


def test_resume_refusals(client: TestClient, suite: tuple[int, list[int]]) -> None:
    run = _create(client, run_body(suite[0], (MODELS[0],), cases=[suite[1][0]]))
    wait_for(client, run["id"], _finished)
    assert client.post(f"/api/runs/{run['id']}/resume").status_code == 409  # done
    assert client.post("/api/runs/99999/resume").status_code == 404


def test_retry_failed_resends_transport_failures_only(
    client: TestClient, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    fake.by_model[MODELS[0]] = Reply(status=500)
    fake.by_model[MODELS[1]] = Reply(status=400)
    run = _create(client, run_body(suite[0], cases=[suite[1][0]]))
    wait_for(client, run["id"], _finished)
    fake.by_model.clear()
    resumed = client.post(f"/api/runs/{run['id']}/resume", json={"retry_failed": True})
    assert resumed.status_code == 200, resumed.text
    wait_for(client, run["id"], _finished)
    statuses = {row.model: row.status for row in attempts_of(run["id"])}
    assert statuses == {MODELS[0]: "done", MODELS[1]: "failed"}


def test_a_restart_interrupts_calls_and_waits_for_resume(
    empty_db: None, fake: FakeBitdeer, suite: tuple[int, list[int]], monkeypatch: Any
) -> None:
    hold = asyncio.Event()
    fake.default = Reply(hold=hold)
    with _client_with(monkeypatch, 1, 2) as before:
        run = _create(before, run_body(suite[0]))
        wait_for(before, run["id"], lambda body: body["progress"]["in_flight"] == 2)
    # The lab stopped with two calls in flight.
    rows = attempts_of(run["id"])
    assert [row.status for row in rows[:2]] == ["interrupted", "interrupted"]
    assert rows[0].tries[-1]["outcome"] == "interrupted"
    assert rows[0].tries[-1]["possibly_billed"] is True

    fake.default = Reply()
    fake.start()  # the stopped lab closed its client
    with _client_with(monkeypatch, 1, 2) as after:
        body = after.get(f"/api/runs/{run['id']}").json()
        assert body["status"] == "stopped" and body["stop_reason"] == "restart"
        assert body["progress"]["possibly_billed_usd"] > 0
        assert body["progress"]["counts"]["interrupted"] == 2
        after.post(f"/api/runs/{run['id']}/resume")
        body = wait_for(after, run["id"], _finished)
    assert body["status"] == "done"
    rows = attempts_of(run["id"])
    assert all(row.status == "done" for row in rows)
    assert [entry["outcome"] for entry in rows[0].tries] == ["interrupted", "answer"]
    assert len(fake.requests) == 6 + 2  # the two interrupted calls were sent again


def test_attempts_left_running_by_a_crash_are_interrupted(
    empty_db: None, fake: FakeBitdeer, suite: tuple[int, list[int]]
) -> None:
    """A process that died without its shutdown: the next start finds `running` rows."""
    import sqlite3

    from app.main import app

    with TestClient(app, base_url="http://localhost") as before:
        run = _create(before, run_body(suite[0], (MODELS[0],), cases=[suite[1][0]]))
        wait_for(before, run["id"], _finished)
    with sqlite3.connect(DB_PATH) as connection:
        connection.execute("UPDATE attempt SET status = 'running', tries = '[]'")
        connection.execute("UPDATE run SET status = 'running', finished_at = NULL")
    fake.start()
    with TestClient(app, base_url="http://localhost") as after:
        body = after.get(f"/api/runs/{run['id']}").json()
    assert body["status"] == "stopped" and body["stop_reason"] == "restart"
    row = attempts_of(run["id"])[0]
    assert row.status == "interrupted"
    assert row.tries == [
        {
            "n": 1,
            "at": row.tries[0]["at"],
            "outcome": "interrupted",
            "possibly_billed": True,
            "estimate_usd": pytest.approx(row.tries[0]["estimate_usd"]),
        }
    ]
    assert row.tries[0]["estimate_usd"] > 0


# --- Judging and the key ----------------------------------------------------------------------


def test_the_judge_hook(client: TestClient, suite: tuple[int, list[int]], monkeypatch: Any) -> None:
    """A finished attempt is judged straight away (CL-005). A family without a judge leaves it
    for Re-check, and a judge that fails never changes the attempt.
    """
    import sqlite3

    run = _create(client, run_body(suite[0], (MODELS[0],), cases=[suite[1][0]]))
    wait_for(client, run["id"], _finished)
    with sqlite3.connect(DB_PATH) as connection:
        rows = connection.execute("SELECT judge, judge_version FROM judgement").fetchall()
    assert rows == [("code", "1")]

    family = FAMILIES["legal_contracts"]

    def not_built(*args: Any) -> JudgeResult:
        raise NotImplementedError("no judge")

    monkeypatch.setattr(family, "judge", not_built)
    run = _create(client, run_body(suite[0], (MODELS[0],), cases=[suite[1][1]]))
    wait_for(client, run["id"], _finished)

    def broken(*args: Any) -> JudgeResult:
        raise RuntimeError("judge bug")

    monkeypatch.setattr(family, "judge", broken)
    run = _create(client, run_body(suite[0], (MODELS[0],), cases=[suite[1][2]]))
    done = wait_for(client, run["id"], _finished)
    assert done["status"] == "done"
    with sqlite3.connect(DB_PATH) as connection:
        assert connection.execute("SELECT count(*) FROM judgement").fetchone() == (1,)


def test_the_key_is_never_written(
    client: TestClient,
    fake: FakeBitdeer,
    suite: tuple[int, list[int]],
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.DEBUG)
    fake.replies = [
        Reply(status=500, error_body={"error": {"message": f"upstream saw key {KEY}"}}),
        Reply(status=400, error_body={"error": {"message": f"bad request for {KEY}"}}),
    ]
    run = _create(client, run_body(suite[0], cases=[suite[1][0]]))
    wait_for(client, run["id"], _finished)
    assert fake.headers[0]["authorization"] == f"Bearer {KEY}"  # it was really used

    needle = KEY.encode()
    for path in Path(str(DB_PATH)).parent.glob(f"{Path(str(DB_PATH)).name}*"):
        assert needle not in path.read_bytes(), path
    for path in DATA_DIR.rglob("*"):
        if path.is_file():
            assert needle not in path.read_bytes(), path
    assert KEY not in caplog.text
    assert "[key]" in " ".join(row.error or "" for row in attempts_of(run["id"]))
