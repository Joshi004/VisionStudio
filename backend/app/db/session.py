"""The async database engine and session factory.

Async SQLAlchemy with aiosqlite (Phase 1 decision, approved): the Phase 5
dispatcher loop lives in the event loop, so the app never blocks it on a
database call. Alembic, which runs synchronously, uses the plain
`sqlite://` driver instead (see `app/db/migrations/env.py`).

This module is deliberately not imported by `app/db/models.py`, so running
Alembic (which only needs the ORM metadata) never creates this async engine.
"""

from __future__ import annotations

import time
from collections.abc import AsyncGenerator
from typing import Annotated, Any, Final

from fastapi import Depends, Request
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core import metrics
from app.core.config import get_config
from app.db import activity, state_memo  # noqa: F401  (activity: registers its session listeners)

# SQLite allows one writer at a time, but most sessions only hold a connection for a few
# milliseconds. 64 paid calls, the GPU jobs, the pipeline pass and the API share the pool.
# A request holds its connection until it answers, so under a burst of slow reads (many pages
# opened at once) the requests wait for the event loop, not for SQLite. A SQLite connection is
# only a file handle and a thread, so the pool may grow far (UX-031: 40 connections gave HTTP 500
# under 150 parallel reads); a request that still finds none waits up to POOL_TIMEOUT_S.
POOL_SIZE: Final = 20
POOL_MAX_OVERFLOW: Final = 100
POOL_TIMEOUT_S: Final = 60

engine = create_async_engine(
    get_config().async_database_url,
    pool_size=POOL_SIZE,
    max_overflow=POOL_MAX_OVERFLOW,
    pool_timeout=POOL_TIMEOUT_S,
)


@event.listens_for(engine.sync_engine, "connect")
def _set_sqlite_pragmas(dbapi_connection: object, _record: object) -> None:
    """Runs on every new connection the pool opens (Phase 1 decision, approved).

    `foreign_keys` is a per-connection SQLite setting, not a database-wide
    one, so it must be set here rather than once at startup
    (ITERATION_1_PHASES.md Phase 1 [VERIFY]: check it through the app's
    engine, not a separate `sqlite3` session).
    """
    cursor = dbapi_connection.cursor()  # type: ignore[attr-defined]
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA busy_timeout=5000")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.close()


@event.listens_for(engine.sync_engine, "checkout")
def _note_checkout(_dbapi_connection: object, record: Any, _proxy: object) -> None:
    """For the scheduler diagnostics (`app/core/metrics.py`): when a connection was taken, and
    how many are held now. It changes nothing about the pool.
    """
    record.info["checked_out_at"] = time.monotonic()
    metrics.record("pool_in_use", engine.sync_engine.pool.checkedout())  # type: ignore[attr-defined]


@event.listens_for(engine.sync_engine, "checkin")
def _note_checkin(_dbapi_connection: object, record: Any) -> None:
    """How long the connection that is being given back was held."""
    taken = record.info.pop("checked_out_at", None) if record is not None else None
    if taken is not None:
        metrics.record("pool_hold_s", time.monotonic() - taken)


# `expire_on_commit=False`: with async SQLAlchemy, lazy loading (which a post-commit
# expire would trigger on next attribute access) fails outside an active session
# (ITERATION_1_PHASES.md Phase 1 pitfalls). Model instances keep their values after commit.
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_session(request: Request) -> AsyncGenerator[AsyncSession]:
    """FastAPI dependency: one session per request, always closed afterwards.

    A GET request only reads, so each stage's `state()` is computed once per project in it
    (`app/db/state_memo.py`). Any write on the session drops what was kept.
    """
    async with SessionLocal() as session:
        if request.method == "GET":
            state_memo.enable(session)
        try:
            yield session
        finally:
            state_memo.disable(session)


SessionDep = Annotated[AsyncSession, Depends(get_session)]
