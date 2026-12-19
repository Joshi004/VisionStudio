"""Shared test setup: a database and a data folder of their own, in a temp folder.

The environment is set here, at import, because `app.db.session` creates its engine from the
config when it is first imported, and pytest imports this file before any test module.
"""

from __future__ import annotations

import os
import sqlite3
import tempfile
from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import pytest

_ROOT = Path(tempfile.mkdtemp(prefix="demo-lab-tests-"))
DATA_DIR = _ROOT / "data"
DATA_DIR.mkdir()
DB_PATH = _ROOT / "demo_lab.db"
os.environ["DEMO_LAB_DB"] = str(DB_PATH)
os.environ["DEMO_LAB_DATA"] = str(DATA_DIR)
os.environ["DEMO_LAB_DATA_HOST_DIR"] = "/Users/owner/VisionAIStdData/demo-lab"

_BACKEND_DIR = Path(__file__).resolve().parent.parent


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture(autouse=True)
def _no_real_key(monkeypatch: pytest.MonkeyPatch) -> None:
    """No test ever sees a real Bitdeer key from the shell: tests that need one set a fake."""
    monkeypatch.delenv("BITDEEP_API_KEY", raising=False)


@pytest.fixture(scope="session")
def migrated() -> None:
    """Runs the real migrations once, as the container's entrypoint does."""
    from alembic import command
    from alembic.config import Config

    command.upgrade(Config(str(_BACKEND_DIR / "alembic.ini")), "head")


@pytest.fixture
def with_marker() -> Iterator[Path]:
    """The data folder with its marker file, removed again afterwards."""
    marker = DATA_DIR / ".demo-lab-files"
    marker.touch()
    yield DATA_DIR
    marker.unlink(missing_ok=True)


@pytest.fixture
def without_marker() -> Path:
    (DATA_DIR / ".demo-lab-files").unlink(missing_ok=True)
    return DATA_DIR


# Children first, so the foreign keys allow it.
_TABLES = ("judgement", "attempt", "run", "test_case", "suite", "price", "task")


def clear_tables() -> None:
    """Empties every table of the lab's test database."""
    with sqlite3.connect(DB_PATH) as connection:
        for table in _TABLES:
            connection.execute(f"DELETE FROM {table}")


@pytest.fixture
def empty_db(migrated: None) -> None:
    """A migrated database with no rows, for tests that go through the app."""
    clear_tables()


@pytest.fixture
async def db(migrated: None) -> AsyncIterator[None]:
    """A migrated, empty database for async tests. The engine's pooled connections belong to
    the test's event loop, so they are closed when the test ends.
    """
    from app.db.session import engine

    clear_tables()
    yield
    await engine.dispose()
