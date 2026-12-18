"""The test set screens' endpoints (CL-003): page images, locate, and freezing a suite."""

from __future__ import annotations

import asyncio
import shutil
import threading
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.families.base import ImportContext, SuiteDraft
from app.families.legal_contracts.cuad import DATASET_DIR, ZIP_NAME
from app.families.legal_contracts.overrides import parse_overrides
from app.families.registry import FAMILIES
from tests import cuad_fake
from tests.text_pdf import plain_text, text_pdf

IMPORT = "/api/families/legal_contracts/import/cuad_v1"


@pytest.fixture(scope="module")
def fake_zip(tmp_path_factory: pytest.TempPathFactory) -> tuple[Path, int, str]:
    path = tmp_path_factory.mktemp("cuad") / ZIP_NAME
    size, md5 = cuad_fake.build_zip(path)
    return path, size, md5


@pytest.fixture
def data_dir(with_marker: Path) -> Iterator[Path]:
    yield with_marker
    for folder in ("datasets", "suites", "tmp"):
        shutil.rmtree(with_marker / folder, ignore_errors=True)


@pytest.fixture
def fake_importer(
    monkeypatch: pytest.MonkeyPatch, data_dir: Path, fake_zip: tuple[Path, int, str]
) -> None:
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
    return _finished(client, response.json()["id"])


@pytest.fixture
def suite_id(client: TestClient, fake_importer: None) -> int:
    task = _import(client)
    assert task["status"] == "done", task
    return int(task["result"]["suite_id"])


@pytest.fixture
def text_case(client: TestClient, suite_id: int, data_dir: Path) -> dict[str, Any]:
    """The first case, its PDF and text replaced by ones with a real text layer."""
    first = client.get(f"/api/suites/{suite_id}/cases").json()[0]
    case = client.get(f"/api/cases/{first['id']}").json()
    files = {file["kind"]: file["path"] for file in case["files"]}
    (data_dir / files["pdf"]).write_bytes(text_pdf())
    (data_dir / files["text"]).write_text(plain_text() + "Schedule A.\n", encoding="utf-8")
    return case


# -- page images ----------------------------------------------------------------------------


def test_a_page_image(client: TestClient, text_case: dict[str, Any], data_dir: Path) -> None:
    url = f"/api/cases/{text_case['id']}/pages/2"
    response = client.get(url, params={"width": 800})
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert "max-age" in response.headers["cache-control"]
    assert response.content.startswith(b"\x89PNG")
    assert int.from_bytes(response.content[16:20], "big") == 800

    cache = data_dir / "tmp" / "pages" / "contracts_cuad_v1" / text_case["case_key"]
    [cached] = list(cache.glob("*-p2-w800.png"))
    written = cached.stat().st_mtime_ns
    again = client.get(url, params={"width": 800})
    assert again.content == response.content
    assert cached.stat().st_mtime_ns == written  # served from the cache

    default = client.get(f"/api/cases/{text_case['id']}/pages/1")
    assert int.from_bytes(default.content[16:20], "big") == 1200


@pytest.mark.parametrize("page", [0, 3])
def test_a_missing_page_is_404(client: TestClient, text_case: dict[str, Any], page: int) -> None:
    assert client.get(f"/api/cases/{text_case['id']}/pages/{page}").status_code == 404


def test_a_bad_width_is_422(client: TestClient, text_case: dict[str, Any]) -> None:
    response = client.get(f"/api/cases/{text_case['id']}/pages/1", params={"width": 999})
    assert response.status_code == 422


def test_an_unknown_case_is_404(client: TestClient, data_dir: Path) -> None:
    assert client.get("/api/cases/999/pages/1").status_code == 404
    assert client.post("/api/cases/999/locate", json={"texts": ["x"]}).status_code == 404


def test_page_images_need_the_data_folder(
    client: TestClient, text_case: dict[str, Any], data_dir: Path
) -> None:
    (data_dir / ".demo-lab-files").unlink()
    response = client.get(f"/api/cases/{text_case['id']}/pages/1")
    assert response.status_code == 503
    assert ".demo-lab-files" in response.json()["detail"]
    located = client.post(f"/api/cases/{text_case['id']}/locate", json={"texts": ["x"]})
    assert located.status_code == 503


# -- locate ---------------------------------------------------------------------------------


def test_locate(client: TestClient, text_case: dict[str, Any]) -> None:
    response = client.post(
        f"/api/cases/{text_case['id']}/locate",
        json={
            "texts": [
                "governed by the laws of the State of New York",
                "end of the Initial Term",
                "Schedule A.",
                "an arbitration clause",
            ]
        },
    )
    assert response.status_code == 200, response.text
    law, over_break, text_only, missing = response.json()

    assert law["found"] == "pdf" and law["exact"]
    assert [location["page"] for location in law["locations"]] == [1]
    assert len(law["locations"][0]["boxes"]) == 2
    assert len(law["text_spans"]) == 1

    assert [location["page"] for location in over_break["locations"]] == [1, 2]

    assert text_only["found"] == "text"
    assert text_only["locations"] == []
    [[start, end]] = text_only["text_spans"]
    assert (plain_text() + "Schedule A.\n")[start:end] == "Schedule A."

    assert missing == {"locations": [], "text_spans": [], "exact": False, "found": "none"}


@pytest.mark.parametrize(
    "body",
    [{"texts": []}, {"texts": [""]}, {"texts": ["x"] * 51}, {"texts": ["x" * 20_001]}, {}],
)
def test_locate_limits(client: TestClient, text_case: dict[str, Any], body: Any) -> None:
    assert client.post(f"/api/cases/{text_case['id']}/locate", json=body).status_code == 422


# -- freezing -------------------------------------------------------------------------------


def test_freeze_once(
    client: TestClient,
    suite_id: int,
    monkeypatch: pytest.MonkeyPatch,
    fake_zip: tuple[Path, int, str],
) -> None:
    response = client.post(f"/api/suites/{suite_id}/freeze")
    assert response.status_code == 200, response.text
    frozen = response.json()
    assert frozen["status"] == "frozen"
    assert frozen["frozen_at"] is not None
    assert client.get("/api/suites").json()[0]["status"] == "frozen"

    again = client.post(f"/api/suites/{suite_id}/freeze")
    assert again.status_code == 409
    assert "already frozen" in again.json()["detail"]

    # The same import changes nothing; one that would change an answer fails.
    same = _import(client)
    assert same["status"] == "done"
    assert same["result"]["outcome"] == "unchanged"

    _, size, md5 = fake_zip
    fixes = parse_overrides(
        {
            row.filename: {
                "cap_on_liability": {
                    "status": "unlabelled",
                    "reason": "A test fix.",
                    "fixed_on": "2026-12-18",
                }
            }
            for row in cuad_fake.rows()
        }
    )
    changed = cuad_fake.importer(size, md5, overrides=fixes)
    monkeypatch.setitem(FAMILIES["legal_contracts"]._importers, "cuad_v1", changed)  # type: ignore[attr-defined]
    refused = _import(client)
    assert refused["status"] == "failed"
    assert "is frozen" in refused["error"]
    assert client.get(f"/api/suites/{suite_id}").json()["frozen_at"] == frozen["frozen_at"]


def test_freeze_an_unknown_suite_is_404(client: TestClient) -> None:
    assert client.post("/api/suites/999/freeze").status_code == 404


class _Waiting:
    key = "cuad_v1"
    title = "Waiting"
    suite_key = "contracts_cuad_v1"

    def __init__(self) -> None:
        self.go = threading.Event()

    async def run(self, ctx: ImportContext) -> SuiteDraft:
        await ctx.progress("Waiting for the test", 0, 1)
        await asyncio.to_thread(self.go.wait, 10)
        raise RuntimeError("let go")


def test_no_freeze_while_an_import_runs(
    client: TestClient, suite_id: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    waiting = _Waiting()
    monkeypatch.setitem(FAMILIES["legal_contracts"]._importers, "cuad_v1", waiting)  # type: ignore[attr-defined]
    started = client.post(IMPORT)
    assert started.status_code == 202
    try:
        refused = client.post(f"/api/suites/{suite_id}/freeze")
        assert refused.status_code == 409
        assert "import of this test set is running" in refused.json()["detail"]
    finally:
        waiting.go.set()
        _finished(client, started.json()["id"])
    assert client.post(f"/api/suites/{suite_id}/freeze").status_code == 200
