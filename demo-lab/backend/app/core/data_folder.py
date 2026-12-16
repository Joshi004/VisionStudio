"""The lab's data folder: `~/VisionAIStdData/demo-lab/` on the Mac, `/data` in the container.

Pattern: `files_folder_problem` and `_require_files_folder` in Vision AI STD's
`backend/app/services/storage.py`. The owner creates the folder once, with an empty marker file
in it. Nothing is written into the folder unless the marker is there: a missing disk or a
mistyped path would otherwise look like an empty folder, and new files would go into it. The
app never writes the marker itself, or a wrong folder would get one too and look right.
"""

from __future__ import annotations

import uuid

from app.core.config import get_config

MARKER = ".demo-lab-files"


class DataFolderUnavailable(Exception):
    """The data folder is missing its marker, or cannot be written. The message is readable."""


def _shown_path() -> str:
    config = get_config()
    return str(config.data_host_dir or config.data_dir)


def data_folder_problem() -> str | None:
    """A plain sentence saying why files cannot be stored, or None when all is well.

    Checks the marker, then that `tmp/` can be written (creating it once the marker is found).
    Blocking: call it from a thread.
    """
    config = get_config()
    if not (config.data_dir / MARKER).is_file():
        return (
            f"The data folder {_shown_path()} is not the Demo lab's data folder (its {MARKER} "
            "marker file is missing). Check DEMO_LAB_DATA_DIR in .env and create the marker "
            f"with: touch {_shown_path()}/{MARKER}"
        )
    probe = config.tmp_dir / f"{uuid.uuid4().hex}.probe"
    try:
        config.tmp_dir.mkdir(parents=True, exist_ok=True)
        with probe.open("xb"):
            pass
        probe.unlink()
    except OSError as exc:
        reason = exc.strerror or str(exc)
        return f"The data folder {_shown_path()} cannot be written: {reason}."
    return None


def require_data_folder() -> None:
    """Raises `DataFolderUnavailable` when the marker is missing. Call it before any file work.
    Only the cheap marker check: the write probe is for startup and the health check.
    """
    if not (get_config().data_dir / MARKER).is_file():
        raise DataFolderUnavailable(data_folder_problem() or "The data folder is not available.")
