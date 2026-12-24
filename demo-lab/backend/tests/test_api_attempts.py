"""The proof view's attempt, the compare view, the CSV and the attempts list's verdicts and
filters (§4.11, §4.14, CL-005).
"""

from __future__ import annotations

import csv
import io
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import DATA_DIR
from tests.judged_run import (
    LAW_QUOTE,
    MODEL_A,
    MODEL_B,
    NO_RENEWAL,
    RENEWS,
    add_attempt,
    add_price,
    attempt_row,
    make_run,
    make_suite,
    true_answer,
)


@pytest.fixture
def client(empty_db: None, with_marker: Path) -> Iterator[TestClient]:
    from app.main import app

    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


@pytest.fixture
def run(client: TestClient) -> dict[str, Any]:
    price = add_price(MODEL_A)
    suite_id, cases = make_suite([(RENEWS, "short"), (NO_RENEWAL, "long")])
    run_id = make_run(suite_id, cases, repeats=2, price_ids={MODEL_A: price})
    ids = {
        "right": add_attempt(
            run_id, MODEL_A, cases[0], 1, answer=true_answer(RENEWS), price_id=price
        ),
        "tfc_wrong": add_attempt(
            run_id,
            MODEL_A,
            cases[0],
            2,
            answer=true_answer(RENEWS, termination_for_convenience=False),
            price_id=price,
        ),
        "made_up": add_attempt(
            run_id,
            MODEL_A,
            cases[1],
            1,
            answer=true_answer(NO_RENEWAL, renewal_term={"months": 12}),
            price_id=price,
        ),
        "failed": add_attempt(run_id, MODEL_B, cases[0], 1, status="failed"),
    }
    task = client.post(f"/api/runs/{run_id}/recheck").json()
    deadline = time.monotonic() + 15
    while client.get(f"/api/tasks/{task['id']}").json()["status"] == "running":
        assert time.monotonic() < deadline
        time.sleep(0.02)
    return {"run_id": run_id, "cases": cases, "ids": ids, "price": price}


def test_one_attempt_has_everything_the_proof_view_shows(
    client: TestClient, run: dict[str, Any]
) -> None:
    attempt_id = run["ids"]["right"]
    response = client.get(f"/api/attempts/{attempt_id}")
    assert response.status_code == 200, response.text
    body = response.json()
    assert (body["label"], body["repeat"], body["status"]) == ("model-a", 1, "done")
    assert body["cost"] == attempt_row(attempt_id).cost  # the saved calculation, as it is
    assert body["price"]["id"] == run["price"]
    assert body["settings"] == {"max_tokens": 16000}
    assert body["tokens"]["completion_tokens"] == 500
    assert body["suite"]["prompt_version"] == "p1"
    assert body["suite"]["as_of_date"] == "2026-12-16"
    files = {file["kind"]: file["url"] for file in body["case"]["files"]}
    assert files["pdf"] == "/files/suites/judged_contracts/cases/case-1/contract.pdf"
    assert body["judgement"] | {"created_at": None} == {
        "judge_version": "1",
        "created_at": None,
        "passed": True,
        "parse_failed": False,
        "stale": False,
        "right": 9,
        "scored": 9,
    }
    assert [(r["repeat"], r["passed"]) for r in body["repeats"]] == [(1, True), (2, False)]

    items = {item["item"]: item for item in body["items"]}
    assert list(items)[0] == "parties" and len(items) == 10
    law = items["governing_law"]
    assert law["verdict"]["result"] == "right"
    assert (law["verdict"]["quote"], law["verdict"]["quote_found"]) == (LAW_QUOTE, True)
    # The green box (the expected clause) and the blue one (the model's quote), both in the PDF.
    [clause] = law["expected_locations"]
    assert clause["found"] == "pdf" and clause["exact"]
    assert clause["locations"][0]["page"] == 1
    assert len(clause["locations"][0]["boxes"]) == 2  # two lines
    assert law["quote_location"]["found"] == "pdf"
    deadline = items["notice_deadline"]
    assert deadline["expected"]["calculation"][-1] == "→ Answer: 2027-10-02"
    assert (deadline["expected_locations"], deadline["quote_location"]) == ([], None)


def test_an_unjudged_or_failed_attempt(client: TestClient, run: dict[str, Any]) -> None:
    body = client.get(f"/api/attempts/{run['ids']['failed']}").json()
    assert body["status"] == "failed"
    assert body["judgement"] is None
    assert {item["verdict"] is None for item in body["items"]} == {True}
    assert body["cost"] is None
    assert client.get("/api/attempts/999").status_code == 404


def test_the_attempt_needs_the_data_folder(client: TestClient, run: dict[str, Any]) -> None:
    (DATA_DIR / ".demo-lab-files").unlink()
    assert client.get(f"/api/attempts/{run['ids']['right']}").status_code == 503


def test_compare_one_case(client: TestClient, run: dict[str, Any]) -> None:
    run_id, cases = run["run_id"], run["cases"]
    body = client.get(f"/api/runs/{run_id}/cases/{cases[0]}").json()
    assert body["case"]["case_key"] == "case-1"
    a, b = body["targets"]
    assert [(x["repeat"], x["passed"], x["right"], x["scored"]) for x in a["attempts"]] == [
        (1, True, 9, 9),
        (2, False, 8, 9),
    ]
    assert [(x["status"], x["judged"]) for x in b["attempts"]] == [("failed", False)]
    rows = {row["item"]: row for row in body["items"]}
    tfc = rows["termination_for_convenience"]
    assert tfc["expected"]["value_shown"] == "Yes"
    assert [cell["result"] for cell in tfc["answers"][0]] == ["right", "wrong"]
    assert tfc["answers"][0][1]["answer_shown"] == "No"
    assert tfc["answers"][1][0]["result"] is None
    assert rows["effective_date"]["answers"][0][0]["result"] == "skipped"

    other = make_suite([(RENEWS, "short")], key="other")[1][0]
    assert client.get(f"/api/runs/{run_id}/cases/{other}").status_code == 404
    assert client.get(f"/api/runs/999/cases/{cases[0]}").status_code == 404


def test_the_csv(client: TestClient, run: dict[str, Any]) -> None:
    response = client.get(f"/api/runs/{run['run_id']}/attempts.csv")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert response.headers["content-disposition"] == (
        f'attachment; filename="run-{run["run_id"]}-attempts.csv"'
    )
    rows = list(csv.DictReader(io.StringIO(response.text)))
    assert len(rows) == 4
    assert len(rows[0]) == 31 + 10 * 3
    right, wrong, made_up, failed = rows
    assert (right["passed"], right["items_right"], right["items_scored"]) == ("True", "9", "9")
    assert right["case_key"] == "case-1" and right["bucket"] == "short"
    assert right["cost_usd"] == str(attempt_row(run["ids"]["right"]).cost["total_usd"])
    assert wrong["termination_for_convenience_result"] == "wrong"
    assert wrong["termination_for_convenience_answer"] == "No"
    assert wrong["termination_for_convenience_expected"] == "Yes"
    assert made_up["renewal_term_result"] == "made_up"
    assert (failed["status"], failed["error_kind"], failed["judged"]) == (
        "failed",
        "server_error",
        "False",
    )
    assert failed["passed"] == "" and failed["cost_usd"] == ""
    assert client.get("/api/runs/999/attempts.csv").status_code == 404


def test_the_attempts_list_has_the_verdicts_and_filters(
    client: TestClient, run: dict[str, Any]
) -> None:
    run_id, ids = run["run_id"], run["ids"]

    def listed(**params: Any) -> list[int]:
        response = client.get(f"/api/runs/{run_id}/attempts", params=params)
        assert response.status_code == 200, response.text
        return [row["id"] for row in response.json()]

    rows = client.get(f"/api/runs/{run_id}/attempts").json()
    first = rows[0]
    assert (first["case_key"], first["judged"], first["passed"], first["right"]) == (
        "case-1",
        True,
        True,
        9,
    )
    assert first["results"]["effective_date"] == "skipped"
    assert (rows[3]["judged"], rows[3]["passed"], rows[3]["results"]) == (False, None, {})

    assert listed(passed=True) == [ids["right"]]
    assert listed(passed=False) == [ids["tfc_wrong"], ids["made_up"]]
    assert listed(result="made_up") == [ids["made_up"]]
    assert listed(result="wrong", item="termination_for_convenience") == [ids["tfc_wrong"]]
    assert listed(result="wrong", item="parties") == []
    assert listed(case_id=run["cases"][1]) == [ids["made_up"]]
    assert listed(model=MODEL_B) == [ids["failed"]]
    bad = client.get(f"/api/runs/{run_id}/attempts", params={"result": "nonsense"})
    assert bad.status_code == 422
