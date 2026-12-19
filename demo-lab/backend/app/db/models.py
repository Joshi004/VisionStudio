"""The lab's tables (demo-lab/DATABASE.md; Demo_lab_mvp_implementation_phases.md §4.2).

The same tables serve every task family, industry and kind of model (CD-4). What is particular to
a family lives in JSON columns (`settings`, `inputs`, `meta`, `expected`, `items`, ...) and in the
family's own code under `app/families/`. Adding a family never needs a migration.

`case` and `check` are SQL keywords, so those tables are called `test_case` and `judgement`.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from sqlalchemy import JSON, CheckConstraint, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import utcnow

SUITE_STATUSES = ("draft", "frozen")
RUN_STATUSES = ("planned", "running", "stopping", "stopped", "done", "failed")
ATTEMPT_STATUSES = ("waiting", "running", "done", "failed", "interrupted")
TASK_STATUSES = ("queued", "running", "done", "failed", "interrupted")


def _one_of(column: str, values: tuple[str, ...]) -> str:
    """A CHECK expression: `column` holds one of `values`."""
    return f"{column} IN ({', '.join(repr(value) for value in values)})"


class Suite(Base):
    """A versioned test set: its cases share one prompt and one set of settings."""

    __tablename__ = "suite"
    __table_args__ = (CheckConstraint(_one_of("status", SUITE_STATUSES), name="status"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    key: Mapped[str] = mapped_column(unique=True)  # e.g. contracts_cuad_v1
    family_key: Mapped[str]  # e.g. legal_contracts
    version: Mapped[str]  # "1", then "1.1" after a label fix
    title: Mapped[str]
    prompt_version: Mapped[str]  # p1
    prompt_text: Mapped[str]  # the exact system message
    # Family-specific, e.g. {"as_of_date": "2026-12-16", "user_template": "...", ...}
    settings: Mapped[dict[str, Any]] = mapped_column(JSON)
    seed: Mapped[int | None]
    # The quick tier, by case key (stable when a draft is rebuilt).
    quick_case_keys: Mapped[list[str]] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(default="draft")
    frozen_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=utcnow)


class TestCase(Base):
    """One thing to test: its input files, its facts and its expected answers."""

    __tablename__ = "test_case"
    __table_args__ = (UniqueConstraint("suite_id", "case_key"),)
    __test__ = False  # not a pytest test class, despite its name

    id: Mapped[int] = mapped_column(primary_key=True)
    suite_id: Mapped[int] = mapped_column(ForeignKey("suite.id"))
    case_key: Mapped[str]  # e.g. cuad-042; unique per suite
    position: Mapped[int]  # display order within the suite
    source: Mapped[str]  # e.g. cuad_v1
    source_ref: Mapped[str]  # the source's own name for it, e.g. the CUAD file name
    source_url: Mapped[str | None]  # its public address
    # What is sent, as paths inside the data folder, e.g. {"text": "suites/.../contract.txt"}.
    inputs: Mapped[dict[str, Any]] = mapped_column(JSON)
    meta: Mapped[dict[str, Any]] = mapped_column(JSON)  # family-specific facts for the screens
    expected: Mapped[dict[str, Any]] = mapped_column(JSON)  # the family's expected answers
    labels_raw: Mapped[dict[str, Any]] = mapped_column(JSON)  # source labels, word for word
    label_notes: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)


class Price(Base):
    """One dated price for one model (§4.8). Costs are always units × a price like this."""

    __tablename__ = "price"
    __table_args__ = (Index(None, "provider", "model", "valid_from"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    provider: Mapped[str]
    model: Mapped[str]
    unit_kind: Mapped[str] = mapped_column(default="tokens")  # later images, seconds, ...
    # e.g. {"input_per_m": 0.0, "cached_input_per_m": null, "output_per_m": 0.0}
    rates: Mapped[dict[str, Any]] = mapped_column(JSON)
    valid_from: Mapped[date]
    source_url: Mapped[str | None]
    read_on: Mapped[date | None]
    note: Mapped[str | None]
    confirmed_at: Mapped[datetime | None]  # null until the owner confirms
    created_at: Mapped[datetime] = mapped_column(default=utcnow)


class Run(Base):
    """One run: targets × cases × repeats, within a budget cap (§4.9)."""

    __tablename__ = "run"
    __table_args__ = (CheckConstraint(_one_of("status", RUN_STATUSES), name="status"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    suite_id: Mapped[int] = mapped_column(ForeignKey("suite.id"))
    suite_version: Mapped[str]
    label: Mapped[str | None]
    # [{"provider": "bitdeer", "model": "...", "settings": {...}}]
    targets: Mapped[list[dict[str, Any]]] = mapped_column(JSON)
    case_ids: Mapped[list[int]] = mapped_column(JSON)
    repeats: Mapped[int]
    cap_usd: Mapped[float]
    estimate: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # with its calculation
    status: Mapped[str] = mapped_column(default="planned")
    stop_reason: Mapped[str | None]
    spend_usd: Mapped[float] = mapped_column(default=0.0)
    story_angles: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # CL-008
    story_pick: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # CL-008
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    finished_at: Mapped[datetime | None]


class Attempt(Base):
    """One call to one model for one case (§4.6)."""

    __tablename__ = "attempt"
    __table_args__ = (
        CheckConstraint(_one_of("status", ATTEMPT_STATUSES), name="status"),
        UniqueConstraint("run_id", "provider", "model", "case_id", "repeat"),
        Index(None, "run_id", "status"),
        Index(None, "case_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("run.id"))
    provider: Mapped[str]
    model: Mapped[str]
    case_id: Mapped[int] = mapped_column(ForeignKey("test_case.id"))
    repeat: Mapped[int]
    status: Mapped[str] = mapped_column(default="waiting")
    started_at: Mapped[datetime | None]
    ttft_s: Mapped[float | None]
    total_s: Mapped[float | None]
    http_status: Mapped[int | None]
    finish_reason: Mapped[str | None]
    error: Mapped[str | None]
    transport_retries: Mapped[int] = mapped_column(default=0)
    usage: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    usage_missing: Mapped[bool] = mapped_column(default=False)
    output_text: Mapped[str | None]
    output_files: Mapped[list[str] | None] = mapped_column(JSON)  # for images later
    reasoning_path: Mapped[str | None]  # inside the data folder
    cost: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # the calculation (§4.8)
    # One entry per try of the call: retries, cut-off streams, interruptions, the answer (CL-004).
    tries: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, server_default="[]")
    response_id: Mapped[str | None]  # the provider's id for the answer


class Judgement(Base):
    """One judge's verdict on one attempt (§4.7): `code` now; later `llm` or `human`."""

    __tablename__ = "judgement"
    __table_args__ = (UniqueConstraint("attempt_id", "judge"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    attempt_id: Mapped[int] = mapped_column(ForeignKey("attempt.id", ondelete="CASCADE"))
    judge: Mapped[str]
    judge_version: Mapped[str]
    items: Mapped[list[dict[str, Any]]] = mapped_column(JSON)  # one verdict per item, with why
    passed: Mapped[bool]  # every scored item right
    parse_failed: Mapped[bool]
    created_at: Mapped[datetime] = mapped_column(default=utcnow)


class Task(Base):
    """A background task the screens poll, such as an import (§4.14). Not a model call: those are
    attempts, run by the worker. At most one task per `key` is queued or running.
    """

    __tablename__ = "task"
    __table_args__ = (
        CheckConstraint(_one_of("status", TASK_STATUSES), name="status"),
        Index(None, "key", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str]  # e.g. import
    key: Mapped[str]  # e.g. import:legal_contracts/cuad_v1
    params: Mapped[dict[str, Any]] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(default="queued")
    progress: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # {"step", "done", "total"}
    message: Mapped[str | None]  # a readable line about where it is or how it ended
    result: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    error: Mapped[str | None]  # set when failed: readable, never a traceback
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    started_at: Mapped[datetime | None]
    finished_at: Mapped[datetime | None]
