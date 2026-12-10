"""The motion trace of a drawn graphic (SND-002, `Graphic_sound_implementation_phases.md` §3.1).

After a generated component is drawn, the motion service plays it once more without taking any
picture and records every element of the component at every frame: its box, its opacity, its own
text and how much of a stroke is drawn (Appendix B.2). The record is a gzipped JSON document that
the trace jobs (`jobs/trace_shot_graphic.py`, `jobs/trace_lab_graphic.py`) store as media, next to
the video, and SND-003 turns into motion events.

**The document** (format `TRACE_FORMAT`):

    {"v": 1, "width", "height", "fps", "frames", "elements_max",
     "frames_data": [[{p, g, o, x, y, w, h, t?, da?, do?, dl?, dh?}, ...] per frame]}

**When a graphic is traced.** Its video is stored first: the render jobs queue the trace in the
transaction that saves the video, and a story or scene render queues one for every attempt it
plays that has none (OD-6). It never waits for it. A trace that fails because of the graphic (the
service answered `failed`, or the file is not a trace) puts the reason in `trace_error`, and no
render queues it again; a service that cannot be reached leaves nothing, so the next render tries
again. A trace never touches the video, `last_error` or `failed_outright`: the graphic stays usable.

Only `generated_component` is traced: the tracer lives in the `Generated` composition.
"""

from __future__ import annotations

import gzip
import json
import zlib
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Final

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Job, LabGraphicRender, ShotGraphic
from app.jobs import store
from app.services import graphics_render

TRACE_FORMAT: Final = 1
TRACE_ENGINE: Final = "generated_component"
# The stored file's extension: storage takes one extension only, so not `.json.gz`.
TRACE_EXT: Final = "gz"

SHOT_JOB_TYPE: Final = "trace_shot_graphic"
LAB_JOB_TYPE: Final = "trace_lab_graphic"
# Two queues of one attempt's trace make one job.
SHOT_DEDUPE_KEY: Final = "shot_graphic_id"
LAB_DEDUPE_KEY: Final = graphics_render.RENDER_DEDUPE_KEY

# The head of the document, before its frames, is short: the first bytes hold it.
_HEAD_MAX_BYTES: Final = 1024
_FRAMES_KEY: Final = b',"frames_data":['
# The motion service stops a trace at 256 MB of raw JSON; a file that unpacks to more is not one.
_RAW_MAX_BYTES: Final = 300 * 1024 * 1024


class TraceInvalid(Exception):
    """The file the motion service gave is not the trace that was asked for. The message says
    why."""


@dataclass(frozen=True)
class TraceSummary:
    """What `check_trace` read from a trace file."""

    frames: int
    elements_max: int
    raw_bytes: int


def trace_body(
    *,
    width: int,
    height: int,
    fps: int,
    frames: int,
    resolved: dict[str, Any],
    input: Any,
    code: str,
) -> dict[str, Any]:
    """The motion service's `POST /traces` body: a render's body without its encoding. `input`
    is the attempt's own, so the stage it was drawn on (GRX-002) is drawn under it again."""
    body = graphics_render.render_body(
        TRACE_ENGINE,
        width=width,
        height=height,
        fps=fps,
        frames=frames,
        resolved=resolved,
        input=input,
        code=code,
    )
    body.pop("encoding")
    return body


def check_trace(path: Path, *, width: int, height: int, fps: int, frames: int) -> TraceSummary:
    """Reads a downloaded trace file: it must unpack whole, start with the head of
    `TRACE_FORMAT` for this size and length, and end its frames. Blocking: call it in a thread.
    Raises TraceInvalid.
    """
    try:
        with gzip.open(path, "rb") as file:
            head = file.read(_HEAD_MAX_BYTES)
            raw_bytes = len(head)
            tail = head[-2:]
            while chunk := file.read(1024 * 1024):
                raw_bytes += len(chunk)
                tail = (tail + chunk)[-2:]
                if raw_bytes > _RAW_MAX_BYTES:
                    raise TraceInvalid("The trace unpacks to more than any trace can be.")
    except (OSError, EOFError, zlib.error) as exc:
        raise TraceInvalid(f"The trace file cannot be unpacked: {exc}") from exc

    cut = head.find(_FRAMES_KEY)
    if cut < 0:
        raise TraceInvalid("The trace file has no frames.")
    try:
        found = json.loads(head[:cut] + b"}")
    except ValueError as exc:
        raise TraceInvalid("The trace file does not start with a trace's head.") from exc
    if not isinstance(found, dict) or found.get("v") != TRACE_FORMAT:
        raise TraceInvalid(f"The trace is not of format {TRACE_FORMAT}.")
    expected = {"width": width, "height": height, "fps": fps, "frames": frames}
    for key, value in expected.items():
        if found.get(key) != value:
            raise TraceInvalid(
                f"The trace's {key} is {found.get(key)!r}; the graphic's is {value}."
            )
    if tail != b"]}":
        raise TraceInvalid("The trace file ends before its last frame.")
    elements_max = found.get("elements_max")
    return TraceSummary(
        frames=frames,
        elements_max=elements_max if isinstance(elements_max, int) else 0,
        raw_bytes=raw_bytes,
    )


def needs_trace(row: ShotGraphic | LabGraphicRender) -> bool:
    """Whether a trace should be queued for this attempt: a generated component with a video, no
    trace yet and no trace that failed because of the graphic."""
    return (
        row.engine == TRACE_ENGINE
        and row.media_path is not None
        and row.trace_path is None
        and row.trace_error is None
    )


async def queue_shot_trace(session: AsyncSession, row: ShotGraphic) -> Job | None:
    """Queues the trace of a shot graphic's attempt when it needs one, and links it as the
    attempt's `trace_job_id`. No commit: the caller commits it with what it saves. A trace already
    queued for the attempt is the same job. None when the attempt needs no trace."""
    if not needs_trace(row):
        return None
    job, _created = await store.create_job(
        session,
        project_id=row.project_id,
        type=SHOT_JOB_TYPE,
        provider="local",
        input={SHOT_DEDUPE_KEY: row.id},
        commit=False,
        dedupe_key=SHOT_DEDUPE_KEY,
    )
    row.trace_job_id = job.id
    return job


async def queue_shot_traces(session: AsyncSession, rows: Iterable[ShotGraphic]) -> int:
    """Queues the trace of every attempt that needs one (OD-6): a render that plays an untraced
    graphic does not wait for it, and the next render uses it. No commit. Returns how many
    attempts got a trace job."""
    queued = 0
    seen: set[int] = set()
    for row in rows:
        if row.id in seen:
            continue
        seen.add(row.id)
        if await queue_shot_trace(session, row) is not None:
            queued += 1
    return queued


async def queue_lab_trace(session: AsyncSession, render: LabGraphicRender) -> Job | None:
    """Queues the trace of a Graphics lab render, as `queue_shot_trace` does for a shot."""
    if not needs_trace(render):
        return None
    job, _created = await store.create_job(
        session,
        project_id=None,
        type=LAB_JOB_TYPE,
        provider="local",
        input={LAB_DEDUPE_KEY: render.id},
        commit=False,
        dedupe_key=LAB_DEDUPE_KEY,
    )
    render.trace_job_id = job.id
    return job


class TraceRefused(Exception):
    """A trace asked for by hand that cannot be made. The message is for the owner."""


def clear_for_retrace(row: ShotGraphic | LabGraphicRender) -> None:
    """Readies an attempt for a trace asked for by hand: its earlier failure is forgotten. Raises
    TraceRefused when it has a trace, has no video, or is not a generated component."""
    if row.engine != TRACE_ENGINE:
        raise TraceRefused("Only a generated component can be traced.")
    if row.media_path is None:
        raise TraceRefused("The graphic has no video yet, so there is nothing to trace.")
    if row.trace_path is not None:
        raise TraceRefused("The graphic is traced already.")
    row.trace_error = None
