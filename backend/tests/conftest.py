"""Shared fixtures: a database of its own for each test, and a media store in a temp folder.

The database is a file in the test's temp folder, made from the ORM metadata (not the
migrations). Foreign keys are left off, as SQLite's default, so a test can add the one row it
needs without its parents. Every module a test runs that opens its own session
(`SessionLocal`) or its own store (`get_storage`) is pointed at these.
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db.base import Base
from app.services.storage import Storage

# The modules whose `SessionLocal` and `get_storage` the tests replace.
_SESSION_USERS = (
    "app.jobs.phase_writer",
    "app.jobs.render_shot_graphic",
    "app.jobs.render_lab_graphic",
    "app.jobs.trace_shot_graphic",
    "app.jobs.trace_lab_graphic",
    "app.services.graphic_traces",
    "app.jobs.slice_sound_kit",
    "app.services.sound_kit",
    "app.jobs.preview_graphic_sounds",
)
_STORAGE_USERS = (
    "app.jobs.trace_shot_graphic",
    "app.jobs.trace_lab_graphic",
    "app.services.graphic_traces",
    "app.jobs.slice_sound_kit",
    "app.jobs.preview_graphic_sounds",
)


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture
async def sessions(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> AsyncIterator[async_sessionmaker[AsyncSession]]:
    import app.db.models  # noqa: F401  (registers the tables on Base.metadata)

    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'test.db'}")
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    for module in _SESSION_USERS:
        monkeypatch.setattr(f"{module}.SessionLocal", factory)
    yield factory
    await engine.dispose()


@pytest.fixture
def storage(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Storage:
    media = tmp_path / "media"
    tmp = tmp_path / "tmp"
    media.mkdir()
    tmp.mkdir()
    store = Storage(media, tmp)
    for module in _STORAGE_USERS:
        monkeypatch.setattr(f"{module}.get_storage", lambda: store)
    return store
