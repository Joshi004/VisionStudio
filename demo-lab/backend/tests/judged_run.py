"""A frozen `legal_contracts` suite with real expected answers, and runs with hand-made attempts,
for the CL-005 tests (results, Re-check, Re-price, label fixes, the proof and compare views).
Written with a plain (sync) SQLAlchemy session on the test database.

Two kinds of case:
- `RENEWS`: renews every 12 months with 90 days' notice, so the deadline is derived; its
  effective date is unlabelled. 9 scored items, none `not_stated`.
- `NO_RENEWAL`: perpetual, no renewal, so renewal, notice and deadline are `not_stated`.
  10 scored items, 3 of them `not_stated`.

Each case has `contract.txt` and `contract.pdf` (the two-page text PDF of `text_pdf.py`), and
CUAD clause text for the governing law, so the proof view can find both boxes.
"""

from __future__ import annotations

import copy
import json
from datetime import date
from typing import Any

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.db.models import Attempt, Judgement, Price, Run, Suite, TestCase
from app.db.types import utcnow
from app.engine.pricing import cost_of
from tests.conftest import DATA_DIR, DB_PATH
from tests.text_pdf import plain_text, text_pdf

SUITE_KEY = "judged_contracts"
RATES = {"input_per_m": 1.0, "cached_input_per_m": 0.5, "output_per_m": 10.0}
MODEL_A = "test/model-a"
MODEL_B = "test/model-b"
LAW_CLAUSE = "This Agreement is governed by the laws of the State of New York."
LAW_QUOTE = "governed by the laws of the State of New York"

RENEWS: dict[str, Any] = {
    "parties": {"status": "stated", "value": ["Ingram Micro", "NETGEAR, Inc."]},
    "agreement_date": {"status": "stated", "value": "2014-05-08"},
    "effective_date": {"status": "unlabelled", "reason": "CUAD has no answer for this field."},
    "governing_law": {"status": "stated", "value": "New York"},
    "expiration_date": {"status": "stated", "value": "2016-12-31"},
    "renewal_term": {"status": "stated", "value": {"months": 12}},
    "notice_period": {"status": "stated", "value": {"amount": 90, "unit": "day"}},
    "termination_for_convenience": {"status": "stated", "value": True},
    "cap_on_liability": {"status": "stated", "value": False},
    "notice_deadline": {
        "status": "derived",
        "value": "2027-10-02",
        "calculation": ["…", "→ Answer: 2027-10-02"],
        "review": "renews automatically unless notice",
    },
}
NO_RENEWAL: dict[str, Any] = {
    "parties": {"status": "stated", "value": ["Lifeway Foods, Inc.", "Ludmila Smolyansky"]},
    "agreement_date": {"status": "stated", "value": "2016-03-14"},
    "effective_date": {"status": "stated", "value": "2016-03-14"},
    "governing_law": {"status": "stated", "value": "New York"},
    "expiration_date": {"status": "stated", "value": "perpetual"},
    "renewal_term": {"status": "not_stated", "value": None, "reason": "No renewal term."},
    "notice_period": {"status": "not_stated", "value": None, "reason": "No notice period."},
    "termination_for_convenience": {"status": "stated", "value": False},
    "cap_on_liability": {"status": "stated", "value": True},
    "notice_deadline": {"status": "not_stated", "value": None, "reason": "Does not renew."},
}


def session() -> Session:
    return Session(create_engine(f"sqlite:///{DB_PATH}"))


def make_suite(
    kinds: list[tuple[dict[str, Any], str]], *, frozen: bool = True, key: str = SUITE_KEY
) -> tuple[int, list[int]]:
    """One case per (expected, bucket), keyed `case-1`, `case-2`, …"""
    with session() as db:
        suite = Suite(
            key=key,
            family_key="legal_contracts",
            version="1",
            title="Judged contracts",
            prompt_version="p1",
            prompt_text="You read a contract and answer in JSON.",
            settings={"as_of_date": "2026-12-16"},
            seed=1,
            quick_case_keys=[],
            status="frozen" if frozen else "draft",
            frozen_at=utcnow() if frozen else None,
        )
        db.add(suite)
        db.flush()
        ids = []
        for n, (expected, bucket) in enumerate(kinds, start=1):
            folder = f"suites/{key}/cases/case-{n}"
            (DATA_DIR / folder).mkdir(parents=True, exist_ok=True)
            (DATA_DIR / folder / "contract.txt").write_text(plain_text(), encoding="utf-8")
            (DATA_DIR / folder / "contract.pdf").write_bytes(text_pdf())
            row = TestCase(
                suite_id=suite.id,
                case_key=f"case-{n}",
                position=n,
                source="cuad_v1",
                source_ref=f"case-{n}.pdf",
                source_url=f"https://example.org/case-{n}.pdf",
                inputs={"text": f"{folder}/contract.txt", "pdf": f"{folder}/contract.pdf"},
                meta={"bucket": bucket, "characters": len(plain_text())},
                expected=copy.deepcopy(expected),
                labels_raw={"Governing Law": [LAW_CLAUSE], "Governing Law-Answer": "New York"},
                label_notes=[],
            )
            db.add(row)
            db.flush()
            ids.append(row.id)
        db.commit()
        return suite.id, ids


def add_price(
    model: str,
    *,
    valid_from: date = date(2026, 1, 1),
    confirmed: bool = True,
    rates: dict[str, Any] | None = None,
) -> int:
    with session() as db:
        row = Price(
            provider="bitdeer",
            model=model,
            unit_kind="tokens",
            rates=dict(rates or RATES),
            valid_from=valid_from,
            source_url="https://example.org/prices",
            read_on=valid_from,
            note=None,
            confirmed_at=utcnow() if confirmed else None,
        )
        db.add(row)
        db.commit()
        return row.id


def make_run(
    suite_id: int,
    case_ids: list[int],
    models: tuple[str, ...] = (MODEL_A, MODEL_B),
    *,
    repeats: int = 1,
    status: str = "done",
    price_ids: dict[str, int] | None = None,
    suite_version: str = "1",
) -> int:
    with session() as db:
        run = Run(
            suite_id=suite_id,
            suite_version=suite_version,
            label="judged",
            targets=[
                {
                    "provider": "bitdeer",
                    "model": model,
                    "label": model.split("/")[-1],
                    "settings": {"max_tokens": 16000},
                    "price_id": (price_ids or {}).get(model),
                }
                for model in models
            ],
            case_ids=list(case_ids),
            repeats=repeats,
            cap_usd=50.0,
            estimate=None,
            status=status,
        )
        db.add(run)
        db.commit()
        return run.id


def true_answer(expected: dict[str, Any], **changes: Any) -> dict[str, Any]:
    """The expected values as a model answer, with some fields changed."""
    answer = {
        item: {
            "value": entry.get("value") if entry["status"] in ("stated", "derived") else None,
            "quote": None,
        }
        for item, entry in expected.items()
    }
    answer["governing_law"]["quote"] = LAW_QUOTE
    for item, value in changes.items():
        answer[item] = {"value": value, "quote": None}
    return answer


def add_attempt(
    run_id: int,
    model: str,
    case_id: int,
    repeat: int,
    *,
    answer: dict[str, Any] | str | None = None,
    status: str = "done",
    prompt: int = 1000,
    completion: int = 500,
    reasoning: int = 250,
    cached: int = 0,
    ttft: float | None = 1.0,
    total: float | None = 10.0,
    finish: str | None = "stop",
    usage_missing: bool = False,
    tries: list[dict[str, Any]] | None = None,
    price_id: int | None = None,
    rates: dict[str, Any] | None = None,
) -> int:
    done = status == "done"
    usage = (
        {
            "prompt_tokens": prompt,
            "completion_tokens": completion,
            "completion_tokens_details": {"reasoning_tokens": reasoning},
            "prompt_tokens_details": {"cached_tokens": cached},
        }
        if done and not usage_missing
        else None
    )
    counts = {
        "prompt_tokens": prompt,
        "completion_tokens": completion,
        "reasoning_tokens": reasoning,
        "cached_tokens": cached,
    }
    cost = (
        cost_of(price_id, "tokens", rates or RATES, counts, estimated=usage_missing)
        if done
        else None
    )
    with session() as db:
        row = Attempt(
            run_id=run_id,
            provider="bitdeer",
            model=model,
            case_id=case_id,
            repeat=repeat,
            status=status,
            started_at=utcnow(),
            ttft_s=ttft if done else None,
            total_s=total if done else None,
            http_status=200 if done else 503,
            finish_reason=finish if done else None,
            error=None if done else "server_error: upstream unavailable",
            transport_retries=0 if done else 3,
            usage=usage,
            usage_missing=usage_missing if done else False,
            output_text=(answer if isinstance(answer, str) else json.dumps(answer))
            if done and answer is not None
            else None,
            cost=cost,
            tries=tries
            if tries is not None
            else (
                [{"n": 1, "outcome": "answer"}] if done else [{"n": 1, "outcome": "server_error"}]
            ),
        )
        db.add(row)
        db.commit()
        return row.id


def judgement_of(attempt_id: int) -> Judgement | None:
    with session() as db:
        row = db.scalar(select(Judgement).where(Judgement.attempt_id == attempt_id))
        if row is not None:
            db.expunge(row)
        return row


def attempt_row(attempt_id: int) -> Attempt:
    with session() as db:
        row = db.get(Attempt, attempt_id)
        assert row is not None
        db.expunge(row)
        return row
