"""The families, suites and tasks endpoints, with a fake CUAD zip placed in the data folder."""

from __future__ import annotations

import shutil
import sqlite3
import threading
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.engine.tasks import RESTARTED, TaskFailed
from app.families.base import ImportContext, SuiteDraft
from app.families.legal_contracts.cuad import DATASET_DIR, ZIP_NAME
from app.families.registry import FAMILIES
from tests import cuad_fake
from tests.conftest import DB_PATH

IMPORT = "/api/families/legal_contracts/import/cuad_v1"


@pytest.fixture(scope="module")
def fake_zip(tmp_path_factory: pytest.TempPathFactory) -> tuple[Path, int, str]:
    path = tmp_path_factory.mktemp("cuad") / ZIP_NAME
    size, md5 = cuad_fake.build_zip(path)
    return path, size, md5


@pytest.fixture
def data_dir(with_marker: Path) -> Iterator[Path]:
    yield with_marker
    for folder in ("datasets", "suites"):
        shutil.rmtree(with_marker / folder, ignore_errors=True)


@pytest.fixture
def fake_importer(
    monkeypatch: pytest.MonkeyPatch, data_dir: Path, fake_zip: tuple[Path, int, str]
) -> None:
    """The real importer on the fake zip, placed by hand: no download."""
    path, size, md5 = fake_zip
    folder = data_dir / DATASET_DIR
    folder.mkdir(parents=True)
    shutil.copyfile(path, folder / ZIP_NAME)
    family = FAMILIES["legal_contracts"]
    monkeypatch.setitem(family._importers, "cuad_v1", cuad_fake.importer(size, md5))  # type: ignore[attr-defined]


@pytest.fixture
def client(empty_db: None) -> Iterator[TestClient]:
    from app.main import app

    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


def _finished(client: TestClient, task_id: int) -> dict[str, Any]:
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        task = client.get(f"/api/tasks/{task_id}").json()
        if task["status"] not in ("queued", "running"):
            return task
        time.sleep(0.05)
    raise AssertionError(f"task {task_id} did not finish")


def _import(client: TestClient) -> dict[str, Any]:
    response = client.post(IMPORT)
    assert response.status_code == 202, response.text
    started = response.json()
    assert started["kind"] == "import"
    assert started["key"] == "import:legal_contracts/cuad_v1"
    return _finished(client, started["id"])


def test_families(client: TestClient) -> None:
    families = client.get("/api/families").json()
    assert [family["key"] for family in families] == ["legal_contracts"]
    family = families[0]
    assert family["input_kind"] == "document_text"
    assert family["importers"] == [
        {
            "key": "cuad_v1",
            "title": "CUAD v1 (The Atticus Project)",
            "suite_key": "contracts_cuad_v1",
        }
    ]
    items = [item["id"] for item in family["items"]]
    assert items[0] == "parties" and items[-1] == "notice_deadline"
    assert "Counting from 2026-12-16" in family["items"][-1]["question"]


@pytest.mark.parametrize(
    "path", ["/api/families/nope/import/cuad_v1", "/api/families/legal_contracts/import/nope"]
)
def test_an_unknown_import_is_404(client: TestClient, data_dir: Path, path: str) -> None:
    assert client.post(path).status_code == 404


def test_an_import_needs_the_data_folder(client: TestClient, without_marker: Path) -> None:
    response = client.post(IMPORT)
    assert response.status_code == 503
    assert ".demo-lab-files" in response.json()["detail"]


def test_an_import_from_another_origin_is_refused(client: TestClient, data_dir: Path) -> None:
    response = client.post(IMPORT, headers={"Origin": "http://evil.example"})
    assert response.status_code == 403


def test_import_then_read(client: TestClient, fake_importer: None, data_dir: Path) -> None:
    task = _import(client)
    assert task["status"] == "done", task
    result = task["result"]
    assert result["outcome"] == "created"
    assert task["message"] == "Suite contracts_cuad_v1 created (8 cases, 4 quick)."
    assert task["finished_at"] is not None

    suites = client.get("/api/suites").json()
    assert len(suites) == 1
    summary = suites[0]
    assert summary["key"] == "contracts_cuad_v1"
    assert summary["status"] == "draft"
    assert (summary["case_count"], summary["quick_count"]) == (8, 4)

    suite = client.get(f"/api/suites/{summary['id']}").json()
    assert suite["prompt_version"] == "p1"
    assert "2026-12-16" in suite["prompt_text"]
    assert suite["seed"] == 20261216
    assert suite["settings"]["as_of_date"] == "2026-12-16"
    assert suite["cases_by_bucket"] == {"short": 2, "medium": 2, "long": 2, "very_long": 2}
    assert suite["statuses_by_item"]["notice_deadline"] == {
        "stated": 0,
        "not_stated": 4,
        "derived": 4,
        "unlabelled": 0,
    }

    cases = client.get(f"/api/suites/{summary['id']}/cases").json()
    assert [case["case_key"] for case in cases] == [f"cuad-{n:03d}" for n in range(1, 9)]
    assert sum(case["quick"] for case in cases) == 4
    quick = client.get(f"/api/suites/{summary['id']}/cases", params={"quick": True}).json()
    assert len(quick) == 4
    short = client.get(f"/api/suites/{summary['id']}/cases", params={"bucket": "short"}).json()
    assert {case["meta"]["bucket"] for case in short} == {"short"}
    derived = client.get(
        f"/api/suites/{summary['id']}/cases",
        params={"item": "notice_deadline", "status": "derived"},
    ).json()
    assert len(derived) == 4

    case = client.get(f"/api/cases/{derived[0]['id']}").json()
    deadline = next(entry for entry in case["expected"] if entry["item"] == "notice_deadline")
    assert deadline["value"] == "2027-10-02"
    assert deadline["value_shown"] == "2 October 2027"
    assert deadline["scored"] is True
    assert deadline["calculation"][-1] == "→ Answer: 2027-10-02"
    files = {file["kind"]: file for file in case["files"]}
    key = derived[0]["case_key"]
    assert files["pdf"]["url"] == f"/files/suites/contracts_cuad_v1/cases/{key}/contract.pdf"
    for file in files.values():
        assert (data_dir / file["path"]).is_file()

    # Again: nothing changes, not even the files' times.
    listed = client.get(f"/api/suites/{summary['id']}/cases").content
    times = {p: p.stat().st_mtime_ns for p in (data_dir / "suites").rglob("*")}
    again = _import(client)
    assert again["status"] == "done"
    assert again["result"]["outcome"] == "unchanged"
    assert again["result"]["files_written"] == 0
    assert client.get(f"/api/suites/{summary['id']}/cases").content == listed
    assert {p: p.stat().st_mtime_ns for p in (data_dir / "suites").rglob("*")} == times

    tasks = client.get("/api/tasks", params={"kind": "import"}).json()
    assert [t["id"] for t in tasks] == [again["id"], task["id"]]


def test_selftest_on_an_imported_suite(
    client: TestClient, fake_importer: None, data_dir: Path
) -> None:
    """CL-005: the judge's self-test on the fake CUAD suite, through the endpoint."""
    assert _import(client)["status"] == "done"
    suite_id = client.get("/api/suites").json()[0]["id"]
    response = client.post(f"/api/suites/{suite_id}/selftest")
    assert response.status_code == 200, response.text
    body = response.json()
    assert (body["passed"], body["judge_version"], body["suite_version"]) == (True, "1", "1")
    checks = {check["key"]: check for check in body["checks"]}
    assert checks["true_answers"]["cases"] == 8
    for key in ("date_moved", "renewal_doubled", "notice_changed", "value_made_up"):
        assert checks[key]["cases"] >= 1 and checks[key]["caught"] == checks[key]["cases"]
    assert client.post("/api/suites/999/selftest").status_code == 404


@pytest.mark.parametrize(
    ("path", "params"),
    [
        ("/api/suites/999", None),
        ("/api/suites/999/cases", None),
        ("/api/cases/999", None),
        ("/api/tasks/999", None),
    ],
)
def test_missing_rows_are_404(client: TestClient, path: str, params: Any) -> None:
    assert client.get(path, params=params).status_code == 404


class _Waiting:
    """An importer that waits until the test lets it go, then fails readably."""

    key = "cuad_v1"
    title = "Waiting"
    suite_key = "waiting"

    def __init__(self) -> None:
        self.go = threading.Event()

    async def run(self, ctx: ImportContext) -> SuiteDraft:
        import asyncio

        await ctx.progress("Waiting for the test", 0, 1)
        await asyncio.to_thread(self.go.wait, 10)
        raise TaskFailed("The source said no. Try again later.")


def test_a_second_import_while_one_runs_is_409(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, data_dir: Path
) -> None:
    waiting = _Waiting()
    monkeypatch.setitem(FAMILIES["legal_contracts"]._importers, "cuad_v1", waiting)  # type: ignore[attr-defined]
    first = client.post(IMPORT)
    assert first.status_code == 202
    task_id = first.json()["id"]

    busy = client.post(IMPORT)
    assert busy.status_code == 409
    assert busy.json() == {"detail": "This import is already running.", "task_id": task_id}

    deadline = time.monotonic() + 10
    while client.get(f"/api/tasks/{task_id}").json()["progress"] is None:
        assert time.monotonic() < deadline
        time.sleep(0.02)
    running = client.get(f"/api/tasks/{task_id}").json()
    assert running["status"] == "running"
    assert running["progress"] == {"step": "Waiting for the test", "done": 0, "total": 1}

    waiting.go.set()
    failed = _finished(client, task_id)
    assert failed["status"] == "failed"
    assert failed["error"] == "The source said no. Try again later."
    assert client.post(IMPORT).status_code == 202  # free again
    _finished(client, task_id + 1)


def test_a_task_left_running_is_interrupted_at_startup(empty_db: None) -> None:
    with sqlite3.connect(DB_PATH) as connection:
        connection.execute(
            "INSERT INTO task (kind, key, params, status, created_at) "
            "VALUES ('import', 'import:legal_contracts/cuad_v1', '{}', 'running', "
            "'2026-12-17 10:00:00.000000')"
        )
        (task_id,) = connection.execute("SELECT max(id) FROM task").fetchone()

    from app.main import app

    with TestClient(app, base_url="http://localhost") as client:
        task = client.get(f"/api/tasks/{task_id}").json()
    assert task["status"] == "interrupted"
    assert task["error"] == RESTARTED
    assert task["finished_at"] is not None
