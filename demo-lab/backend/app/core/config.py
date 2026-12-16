"""The lab's configuration, read from environment variables.

Pattern: Vision AI STD's `backend/app/core/config.py`. Keys are not part of this: they are read
at the moment of each call (`env_value`), through the provider table in `app/core/outbound.py`.

- `DEMO_LAB_DB`: the SQLite file, in the lab's own Docker volume (default `/db/demo_lab.db`).
- `DEMO_LAB_DATA`: where the data folder is mounted in the container (default `/data`).
- `DEMO_LAB_DATA_HOST_DIR`: where the same folder is on the Mac, only for messages.
- `LOG_LEVEL`.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path, PurePosixPath


def _env(name: str, default: str) -> str:
    """Reads an environment variable, treating a blank value as unset."""
    value = os.environ.get(name, "")
    return value if value.strip() else default


def env_value(name: str) -> str | None:
    """Reads an environment variable at the moment of use. None when unset or blank, so a blank
    `.env` line never counts as a value. Nothing is cached.
    """
    value = os.environ.get(name, "").strip()
    return value or None


@dataclass(frozen=True)
class LabConfig:
    """Resolved configuration for this process. Construct via `get_config()`."""

    db_path: Path
    data_dir: Path
    # Where the data folder is on the Mac, for showing the owner a path. None when not known.
    data_host_dir: PurePosixPath | None
    log_level: str

    @property
    def tmp_dir(self) -> Path:
        """Caches and working files (page images and the like)."""
        return self.data_dir / "tmp"

    @property
    def async_database_url(self) -> str:
        """Used by the app itself: async SQLAlchemy with the aiosqlite driver."""
        return f"sqlite+aiosqlite:///{self.db_path}"

    @property
    def sync_database_url(self) -> str:
        """Used by Alembic only, which runs synchronously."""
        return f"sqlite:///{self.db_path}"


@lru_cache
def get_config() -> LabConfig:
    """The process-wide configuration, read once and cached."""
    host_dir = env_value("DEMO_LAB_DATA_HOST_DIR")
    return LabConfig(
        db_path=Path(_env("DEMO_LAB_DB", "/db/demo_lab.db")),
        data_dir=Path(_env("DEMO_LAB_DATA", "/data")),
        data_host_dir=PurePosixPath(host_dir) if host_dir is not None else None,
        log_level=_env("LOG_LEVEL", "INFO").upper(),
    )
