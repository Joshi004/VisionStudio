"""The async database engine and session factory.

Pattern: Vision AI STD's `backend/app/db/session.py`, without its metrics and memo. Async
SQLAlchemy with aiosqlite, so the worker never blocks the event loop on a database call.
Alembic, which runs synchronously, uses the plain `sqlite://` driver (`migrations/env.py`).
"""

from __future__ import annotations

from collections.abc import AsyncGenerator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_config

engine = create_async_engine(get_config().async_database_url)


@event.listens_for(engine.sync_engine, "connect")
def _set_sqlite_pragmas(dbapi_connection: object, _record: object) -> None:
    """Runs on every new connection. `foreign_keys` is a per-connection SQLite setting, so it
    must be set here rather than once at startup.
    """
    cursor = dbapi_connection.cursor()  # type: ignore[attr-defined]
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA busy_timeout=5000")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.close()


# `expire_on_commit=False`: with async SQLAlchemy, lazy loading after a commit fails outside an
# active session. Model instances keep their values after commit.
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_session() -> AsyncGenerator[AsyncSession]:
    """FastAPI dependency: one session per request, always closed afterwards."""
    async with SessionLocal() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]
