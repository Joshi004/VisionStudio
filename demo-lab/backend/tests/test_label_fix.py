"""The owner's label fixes after freezing (§4.4, CL-005): `PUT /api/cases/{id}/expected/{item}`."""

from __future__ import annotations

import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.judged_run import (
    MODEL_A,
    NO_RENEWAL,
    RENEWS,
    add_attempt,
    make_run,
    make_suite,
    true_answer,
)

REASON = "The governing law is blacked out in the filed contract."


@pytest.fixture
def client(empty_db: None, with_marker: Path) -> Iterator[TestClient]:
    from app.main import app

    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


def fix(client: TestClient, case_id: int, item: str, reason: str = REASON) -> Any:
    return client.put(
        f"/api/cases/{case_id}/expected/{item}", json={"status": "unlabelled", "reason": reason}
    )


def entry(case: dict[str, Any], item: str) -> dict[str, Any]:
    return next(e for e in case["expected"] if e["item"] == item)


def suite_version(client: TestClient, suite_id: int) -> str:
    return str(client.get(f"/api/suites/{suite_id}").json()["version"])


def test_a_fix_marks_the_item_unlabelled_and_keeps_what_it_was(client: TestClient) -> None:
    suite_id, cases = make_suite([(RENEWS, "short"), (NO_RENEWAL, "long")])
    response = fix(client, cases[0], "governing_law")
    assert response.status_code == 200, response.text
    case = response.json()
    law = entry(case, "governing_law")
    assert (law["status"], law["scored"], law["reason"], law["fixed"]) == (
        "unlabelled",
        False,
        REASON,
        REASON,
    )
    assert law["sources"][-1]["label"] == "Owner fix"
    [note] = case["label_notes"]
    assert note["item"] == "governing_law"
    assert note["was"] == {"status": "stated", "value": "New York"}
    assert note["suite_version"] == "1"
    assert note["fixed_at"].startswith(note["fixed_on"])
    # No run used version 1 yet, so the version stays.
    assert suite_version(client, suite_id) == "1"
    # The other case is untouched.
    other = client.get(f"/api/cases/{cases[1]}").json()
    assert entry(other, "governing_law")["status"] == "stated"


def test_the_first_fix_after_a_run_makes_a_new_version(client: TestClient) -> None:
    suite_id, cases = make_suite([(RENEWS, "short"), (NO_RENEWAL, "long")])
    make_run(suite_id, cases)
    fix(client, cases[0], "governing_law")
    assert suite_version(client, suite_id) == "1.1"
    fix(client, cases[1], "parties", "Lists defined terms, not names.")
    assert suite_version(client, suite_id) == "1.1"  # fixes before the next run share it
    make_run(suite_id, cases, suite_version="1.1")
    fix(client, cases[1], "agreement_date", "Two dates in the filing.")
    assert suite_version(client, suite_id) == "1.2"
    notes = client.get(f"/api/cases/{cases[1]}").json()["label_notes"]
    assert [note["suite_version"] for note in notes] == ["1.1", "1.2"]


def test_a_fix_to_the_renewal_also_fixes_the_deadline(client: TestClient) -> None:
    _, cases = make_suite([(RENEWS, "short"), (NO_RENEWAL, "long")])
    case = fix(client, cases[0], "renewal_term", "The renewal is only by mutual agreement.").json()
    deadline = entry(case, "notice_deadline")
    assert deadline["status"] == "unlabelled"
    assert deadline["reason"] == (
        "It is worked out from the renewal term, which was marked unlabelled: The renewal is "
        "only by mutual agreement."
    )
    assert [note["item"] for note in case["label_notes"]] == ["renewal_term", "notice_deadline"]

    # Without a renewal the deadline is not stated whatever the notice: it stays.
    other = fix(client, cases[1], "notice_period", "CUAD's notice is for termination.").json()
    assert entry(other, "notice_deadline")["status"] == "not_stated"
    # But the renewal itself decides that the deadline is not stated.
    other = fix(client, cases[1], "renewal_term", "Renews by letter only.").json()
    assert entry(other, "notice_deadline")["status"] == "unlabelled"


def test_refusals(client: TestClient) -> None:
    _, cases = make_suite([(RENEWS, "short")])
    assert fix(client, cases[0], "effective_date").status_code == 409  # already unlabelled
    unknown = fix(client, cases[0], "price")
    assert unknown.status_code == 404
    assert unknown.json()["detail"] == "Contract key terms has no item called 'price'."
    assert fix(client, 999, "parties").status_code == 404
    assert fix(client, cases[0], "parties", "no").status_code == 422  # reason too short
    stated = client.put(
        f"/api/cases/{cases[0]}/expected/parties", json={"status": "stated", "reason": REASON}
    )
    assert stated.status_code == 422  # the MVP only marks items unlabelled


def test_a_draft_is_fixed_by_import(client: TestClient) -> None:
    _, cases = make_suite([(RENEWS, "short")], frozen=False)
    response = fix(client, cases[0], "parties")
    assert response.status_code == 409
    assert "label_overrides.json" in response.json()["detail"]


def test_a_fix_makes_older_judgements_stale(client: TestClient) -> None:
    suite_id, cases = make_suite([(NO_RENEWAL, "short")])
    run_id = make_run(suite_id, cases, (MODEL_A,))
    add_attempt(run_id, MODEL_A, cases[0], 1, answer=true_answer(NO_RENEWAL, governing_law="Texas"))
    task = client.post(f"/api/runs/{run_id}/recheck").json()
    deadline = time.monotonic() + 15
    while client.get(f"/api/tasks/{task['id']}").json()["status"] == "running":
        assert time.monotonic() < deadline
        time.sleep(0.02)
    [row] = client.get(f"/api/runs/{run_id}/attempts").json()
    assert (row["passed"], row["stale"], row["results"]["governing_law"]) == (False, False, "wrong")

    fix(client, cases[0], "governing_law")
    [row] = client.get(f"/api/runs/{run_id}/attempts").json()
    assert row["stale"] is True
    results = client.get(f"/api/runs/{run_id}/results").json()
    assert results["judging"]["stale"] == 1
    assert results["suite_version_now"] == "1.1"
    assert any("labels are now version 1.1" in message for message in results["messages"])

    task = client.post(f"/api/runs/{run_id}/recheck").json()
    while client.get(f"/api/tasks/{task['id']}").json()["status"] == "running":
        time.sleep(0.02)
    [row] = client.get(f"/api/runs/{run_id}/attempts").json()
    assert (row["passed"], row["stale"], row["results"]["governing_law"]) == (
        True,
        False,
        "skipped",
    )
