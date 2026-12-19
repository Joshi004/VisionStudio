from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client(migrated: None) -> Iterator[TestClient]:
    from app.main import app

    # The Host check accepts only localhost and 127.0.0.1, so not TestClient's "testserver".
    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


def test_health_ok(client: TestClient, with_marker: Path) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == {
        "ok": True,
        "journal_mode": "wal",
        "foreign_keys": 1,
        "revision": "0003",
    }
    assert body["data_folder"]["ok"] is True
    assert body["data_folder"]["host_path"] == "/Users/owner/VisionAIStdData/demo-lab"
    assert body["worker"] == {"running": True, "in_flight": 0}


def test_health_degraded_without_marker(client: TestClient, without_marker: Path) -> None:
    response = client.get("/api/health")
    assert response.status_code == 503
    body = response.json()
    assert body["status"] == "degraded"
    assert body["database"]["ok"] is True
    assert body["data_folder"]["ok"] is False
    assert ".demo-lab-files" in body["data_folder"]["problem"]


def test_live_is_ok_even_without_marker(client: TestClient, without_marker: Path) -> None:
    response = client.get("/api/health/live")
    assert response.status_code == 200
    assert response.json() == {"ok": True}


def test_other_host_is_rejected(client: TestClient) -> None:
    response = client.get("/api/health/live", headers={"Host": "evil.example"})
    assert response.status_code == 400


def test_cross_origin_post_is_rejected(client: TestClient) -> None:
    response = client.post("/api/health/live", headers={"Origin": "http://evil.example"})
    assert response.status_code == 403


def test_openapi_is_under_api(client: TestClient) -> None:
    response = client.get("/api/openapi.json")
    assert response.status_code == 200
    assert "/api/health" in response.json()["paths"]
