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

**Motion events** (SND-003, `graphic_motion_events`). Right after a trace is stored, the trace job
reads it for the graphic's motion events and stores them on the attempt (`motion_events`, with
`events_version`). When the rules change, `EVENTS_VERSION` goes up and `refresh_events`, started
with the app, works the events out again from every stored trace whose version is older: nothing
is drawn again. Events that cannot be worked out are stored as `{"error": ...}` with the version,
so the same failure is not tried again until the rules change; the trace is kept either way.
"""

from __future__ import annotations

import asyncio
import gzip
import json
import logging
import time
import zlib
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from pathlib import Path
from types import TracebackType
from typing import Any, Final, TextIO

import anyio.to_thread
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Job, LabGraphicRender, LabGraphicRun, ShotGraphic
from app.db.session import SessionLocal
from app.jobs import store
from app.services import graphic_motion_events, graphics_render
from app.services.graphic_motion_tracks import TraceHead
from app.services.storage import StorageError, get_storage

_logger = logging.getLogger(__name__)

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


# --- Reading a trace, and its motion events (SND-003) ------------------------------------------

# How much of the unpacked document is read at a time while its frames are decoded.
_READ_CHUNK_CHARS: Final = 1024 * 1024
# The most an error message stored in `motion_events` holds.
_EVENTS_ERROR_MAX_CHARS: Final = 500


class TraceReader:
    """Reads a stored trace one frame at a time, so a large one never sits in memory whole.
    Blocking: use it in a thread. Raises TraceInvalid when the file is not a trace.

        with TraceReader(path) as reader:
            for frame in reader.frames(): ...
    """

    def __init__(self, path: Path) -> None:
        self._file: TextIO = gzip.open(path, "rt", encoding="utf-8")
        try:
            self.head, self._buffer = self._read_head()
        except BaseException:
            self._file.close()
            raise

    def __enter__(self) -> TraceReader:
        return self

    def __exit__(
        self,
        _type: type[BaseException] | None,
        _value: BaseException | None,
        _traceback: TracebackType | None,
    ) -> None:
        self._file.close()

    def _read(self) -> str:
        try:
            return self._file.read(_READ_CHUNK_CHARS)
        except (OSError, EOFError, zlib.error, UnicodeDecodeError) as exc:
            raise TraceInvalid(f"The trace file cannot be unpacked: {exc}") from exc

    def _read_head(self) -> tuple[TraceHead, str]:
        text = self._read()
        key = _FRAMES_KEY.decode()
        cut = text.find(key)
        if cut < 0 or cut > _HEAD_MAX_BYTES:
            raise TraceInvalid("The trace file has no frames.")
        try:
            found = json.loads(text[:cut] + "}")
        except ValueError as exc:
            raise TraceInvalid("The trace file does not start with a trace's head.") from exc
        if not isinstance(found, dict) or found.get("v") != TRACE_FORMAT:
            raise TraceInvalid(f"The trace is not of format {TRACE_FORMAT}.")
        values = [found.get(key) for key in ("width", "height", "fps", "frames")]
        if not all(isinstance(v, int) and not isinstance(v, bool) and v > 0 for v in values):
            raise TraceInvalid("The trace's head has no size, frame rate or length.")
        width, height, fps, frames = values
        return TraceHead(width=width, height=height, fps=fps, frames=frames), text[cut + len(key) :]

    def frames(self) -> Iterator[list[dict[str, Any]]]:
        """Every frame's records, in order. Raises TraceInvalid on a broken document."""
        decoder = json.JSONDecoder()
        buffer = self._buffer
        position = 0
        while True:
            while True:
                while position < len(buffer) and buffer[position] in " \n\r\t,":
                    position += 1
                if position < len(buffer):
                    break
                more = self._read()
                if not more:
                    raise TraceInvalid("The trace file ends before its last frame.")
                buffer, position = buffer[position:] + more, 0
            if buffer[position] == "]":
                return
            while True:
                try:
                    frame, end = decoder.raw_decode(buffer, position)
                    break
                except ValueError as exc:
                    more = self._read()
                    if not more:
                        raise TraceInvalid("The trace file ends inside a frame.") from exc
                    buffer, position = buffer[position:] + more, 0
            if not isinstance(frame, list):
                raise TraceInvalid("A frame of the trace is not a list of elements.")
            yield frame
            position = end
            if position > _READ_CHUNK_CHARS:
                buffer, position = buffer[position:], 0


def beats_of(resolved: Any) -> dict[str, int]:
    """The narration beats of a resolved brief, as `{beat_id: frame}` on the graphic's own clock.
    A beat without a whole frame is left out."""
    beats = resolved.get("beats") if isinstance(resolved, dict) else None
    if not isinstance(beats, dict):
        return {}
    found: dict[str, int] = {}
    for beat_id, beat in beats.items():
        frame = beat.get("frame") if isinstance(beat, dict) else None
        if isinstance(frame, int) and not isinstance(frame, bool):
            found[str(beat_id)] = frame
    return found


def work_out_events(path: Path, resolved: Any) -> dict[str, Any]:
    """The motion events of a stored trace: the value for `motion_events`. Blocking: call it in a
    thread. Never raises: events that cannot be worked out are `{"error": ...}`, because a fault in
    the rules must never cost the graphic its trace."""
    try:
        with TraceReader(path) as reader:
            return graphic_motion_events.find_events(
                reader.head, reader.frames(), beats_of(resolved)
            )
    except TraceInvalid as exc:
        message = str(exc)
    except Exception as exc:  # noqa: BLE001 - a fault in the rules is recorded, never raised
        _logger.exception("motion events: %s could not be worked out", path.name)
        message = f"The motion events could not be worked out: {exc}"
    return {"error": message[:_EVENTS_ERROR_MAX_CHARS]}


async def events_of_trace(path: Path, resolved: Any) -> tuple[dict[str, Any], float]:
    """`work_out_events` in a thread, and the seconds it took."""
    started = time.monotonic()
    value = await anyio.to_thread.run_sync(lambda: work_out_events(path, resolved))
    return value, round(time.monotonic() - started, 3)


def apply_events(row: ShotGraphic | LabGraphicRender, value: dict[str, Any]) -> None:
    """Stores worked-out events on an attempt, with the version of the rules that made them."""
    row.motion_events = value
    row.events_version = graphic_motion_events.EVENTS_VERSION


def events_summary(value: Any) -> dict[str, Any]:
    """What a job's output says about the events it stored: their count or their error."""
    if isinstance(value, dict) and "error" in value:
        return {"error": value["error"]}
    events = value.get("events") if isinstance(value, dict) else None
    return {"count": len(events) if isinstance(events, list) else 0}


def events_state(row: ShotGraphic | LabGraphicRender) -> tuple[int | None, str | None]:
    """`(events_count, events_error)` for the API: the count when the attempt has events, the
    error when they could not be worked out, (None, None) when there are none yet."""
    value = row.motion_events
    if not isinstance(value, dict):
        return None, None
    if "error" in value:
        return None, str(value["error"])
    events = value.get("events")
    return (len(events) if isinstance(events, list) else 0), None


async def _resolved_of(session: AsyncSession, row: ShotGraphic | LabGraphicRender) -> Any:
    """The resolved brief a trace was drawn from: the attempt's own for a shot, the run's for a
    Graphics lab render."""
    if isinstance(row, ShotGraphic):
        inputs = row.inputs if isinstance(row.inputs, dict) else {}
        return inputs.get("resolved")
    run = await session.get(LabGraphicRun, row.run_id)
    return run.resolved if run is not None else None


async def refresh_events() -> int:
    """Works out the events of every traced attempt and lab render whose events are missing or of
    an older `EVENTS_VERSION`, one at a time. Nothing is drawn again. A row whose trace changed
    while its events were worked out is left for the next run. Returns how many rows were
    updated."""
    storage = get_storage()
    version = graphic_motion_events.EVENTS_VERSION
    updated = 0
    started = time.monotonic()
    for model in (ShotGraphic, LabGraphicRender):
        async with SessionLocal() as session:
            found = await session.execute(
                select(model.id)
                .where(
                    model.trace_path.is_not(None),
                    or_(model.events_version.is_(None), model.events_version != version),
                )
                .order_by(model.id)
            )
            row_ids = list(found.scalars())
        for row_id in row_ids:
            async with SessionLocal() as session:
                row = await session.get(model, row_id)
                if row is None or row.trace_path is None:
                    continue
                trace_path = row.trace_path
                resolved = await _resolved_of(session, row)
            try:
                path = storage.get_path(trace_path)
            except StorageError as exc:
                value: dict[str, Any] = {"error": f"The trace file cannot be found: {exc}"}
            else:
                value, _seconds = await events_of_trace(path, resolved)
            async with SessionLocal() as session:
                row = await session.get(model, row_id)
                if row is None or row.trace_path != trace_path:
                    continue
                apply_events(row, value)
                await session.commit()
            updated += 1
    if updated:
        _logger.info(
            "motion events: worked out again for %d traced graphics (version %d) in %.1f s",
            updated,
            version,
            time.monotonic() - started,
        )
    return updated


_refresh_task: asyncio.Task[None] | None = None


async def _refresh_once() -> None:
    try:
        await refresh_events()
    except asyncio.CancelledError:
        raise
    except Exception:
        _logger.exception("motion events: the refresh at startup failed")


def start_refresh() -> None:
    """Starts `refresh_events` in the background. Called at startup, after the dispatcher."""
    global _refresh_task
    if _refresh_task is None or _refresh_task.done():
        _refresh_task = asyncio.create_task(_refresh_once(), name="motion-events-refresh")


async def stop_refresh() -> None:
    """Stops a refresh still running. What it had not reached is done at the next start."""
    global _refresh_task
    task, _refresh_task = _refresh_task, None
    if task is not None:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)
