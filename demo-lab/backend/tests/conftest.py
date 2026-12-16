"""Shared test setup: a database and a data folder of their own, in a temp folder.

The environment is set here, at import, because `app.db.session` creates its engine from the
config when it is first imported, and pytest imports this file before any test module.
"""

from __future__ import annotations

import os
import tempfile
from collections.abc import Iterator
from pathlib import Path

import pytest

_ROOT = Path(tempfile.mkdtemp(prefix="demo-lab-tests-"))
DATA_DIR = _ROOT / "data"
DATA_DIR.mkdir()
os.environ["DEMO_LAB_DB"] = str(_ROOT / "demo_lab.db")
os.environ["DEMO_LAB_DATA"] = str(DATA_DIR)
os.environ["DEMO_LAB_DATA_HOST_DIR"] = "/Users/owner/VisionAIStdData/demo-lab"

_BACKEND_DIR = Path(__file__).resolve().parent.parent


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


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
