"""Rows for the run tests: a small suite of the `legal_contracts` family with its contract files,
prices, and finished attempts for a pilot. Written with a plain (sync) SQLAlchemy session on the
test database, so both sync and async tests can use them.
"""

from __future__ import annotations

import time
from collections.abc import Callable
from datetime import date
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.db.models import Attempt, Price, Run, Suite, TestCase
from app.db.types import utcnow
from tests.conftest import DATA_DIR, DB_PATH

SUITE_KEY = "test_contracts"
PROMPT = "You read a contract and answer in JSON."
TEXT_CHARS = 4000
MODELS = ("test/model-a", "test/model-b", "test/model-c")
RATES = {"input_per_m": 1.0, "cached_input_per_m": 0.5, "output_per_m": 10.0}


def _session() -> Session:
    return Session(create_engine(f"sqlite:///{DB_PATH}"))


def make_suite(*, frozen: bool = True, cases: int = 3, quick: int = 2) -> tuple[int, list[int]]:
    """A suite with `cases` cases, each with a contract.txt of `TEXT_CHARS` characters."""
    with _session() as session:
        suite = Suite(
            key=SUITE_KEY,
            family_key="legal_contracts",
            version="1",
            title="Test contracts",
            prompt_version="p1",
            prompt_text=PROMPT,
            settings={"as_of_date": "2026-12-16"},
            seed=1,
            quick_case_keys=[f"case-{n}" for n in range(1, quick + 1)],
            status="frozen" if frozen else "draft",
            frozen_at=utcnow() if frozen else None,
        )
        session.add(suite)
        session.flush()
        ids = []
        for n in range(1, cases + 1):
            relative = f"suites/{SUITE_KEY}/cases/case-{n}/contract.txt"
            path = DATA_DIR / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(f"Contract {n}. " + "x" * (TEXT_CHARS - 12), encoding="utf-8")
            row = TestCase(
                suite_id=suite.id,
                case_key=f"case-{n}",
                position=n,
                source="test",
                source_ref=f"case-{n}.pdf",
                source_url=None,
                inputs={"text": relative},
                meta={"characters": TEXT_CHARS},
                expected={},
                labels_raw={},
                label_notes=[],
            )
            session.add(row)
            session.flush()
            ids.append(row.id)
        session.commit()
        return suite.id, ids


def add_price(
    model: str,
    *,
    confirmed: bool = True,
    rates: dict[str, Any] | None = None,
    valid_from: date = date(2026, 1, 1),
    provider: str = "bitdeer",
) -> int:
    with _session() as session:
        row = Price(
            provider=provider,
            model=model,
            unit_kind="tokens",
            rates=dict(rates or RATES),
            valid_from=valid_from,
            source_url="https://example.org/prices",
            read_on=valid_from,
            note=None,
            confirmed_at=utcnow() if confirmed else None,
        )
        session.add(row)
        session.commit()
        return row.id


def add_pilot(suite_id: int, case_id: int, model: str, completions: list[int]) -> None:
    """A finished run on the suite with one done attempt per completion count."""
    with _session() as session:
        run = Run(
            suite_id=suite_id,
            suite_version="1",
            label="pilot",
            targets=[{"provider": "bitdeer", "model": model, "settings": {}, "price_id": None}],
            case_ids=[case_id],
            repeats=len(completions),
            cap_usd=1.0,
            estimate=None,
            status="done",
        )
        session.add(run)
        session.flush()
        for repeat, completion in enumerate(completions, start=1):
            session.add(
                Attempt(
                    run_id=run.id,
                    provider="bitdeer",
                    model=model,
                    case_id=case_id,
                    repeat=repeat,
                    status="done",
                    usage={"prompt_tokens": 100, "completion_tokens": completion},
                    usage_missing=False,
                    tries=[],
                )
            )
        session.commit()


def attempts_of(run_id: int) -> list[Attempt]:
    with _session() as session:
        rows = session.scalars(select(Attempt).where(Attempt.run_id == run_id).order_by(Attempt.id))
        result = list(rows)
        session.expunge_all()
        return result


def run_row(run_id: int) -> Run:
    with _session() as session:
        row = session.get(Run, run_id)
        assert row is not None
        session.expunge(row)
        return row


def wait_for(
    client: TestClient, run_id: int, check: Callable[[dict[str, Any]], bool], timeout: float = 15
) -> dict[str, Any]:
    """Polls `GET /api/runs/{id}` until `check` holds."""
    deadline = time.monotonic() + timeout
    body: dict[str, Any] = {}
    while time.monotonic() < deadline:
        body = client.get(f"/api/runs/{run_id}").json()
        if check(body):
            return body
        time.sleep(0.02)
    raise AssertionError(
        f"run {run_id} never got there: {body.get('status')} {body.get('progress')}"
    )


def run_body(suite_id: int, models: tuple[str, ...] = MODELS[:2], **extra: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "suite_id": suite_id,
        "targets": [{"provider": "bitdeer", "model": model} for model in models],
        "cases": "all",
        "repeats": 1,
        "cap_usd": 50,
    }
    body.update(extra)
    return body
