"""The `trace_shot_graphic` job: the motion trace of one attempt of a graphic shot or overlay
(SND-002, `Graphic_sound_implementation_phases.md` §3.1, `services/graphic_traces.py`).

The input is `{shot_graphic_id}`. The attempt must have its video: the trace plays the same
component, from the same resolved brief and on the same stage, once more in the motion service.

1. The motion service plays the graphic without taking pictures and records every element of the
   component at every frame (`POST /traces`). The gzipped trace is downloaded.
2. It is checked: it unpacks whole, and its size, frame rate and length are the graphic's.
3. It is stored in the project's media folder, and the attempt gets `trace_path`.
4. Its motion events are worked out (SND-003, `graphic_traces.work_out_events`) and stored with
   it, in the same transaction. Events that cannot be worked out never fail the trace: they are
   stored as their error.
5. When there are events, the attempt's sound preview is queued (SND-006,
   `preview_graphic_sounds`).

A trace that the service says failed, or a file that is not a trace, is the graphic's doing: the
reason goes in `trace_error`, and no render queues the trace again. A service that cannot be
reached says nothing about the graphic: the job fails, and the next render queues it again. The
video, `last_error` and `failed_outright` are never touched, so the graphic stays usable.

A local job: nothing is paid for and no model is asked. A restart traces again from the start.
`draw_trace` is shared with the Graphics lab's `trace_lab_graphic`.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Final

import anyio.to_thread
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import settings as settings_service
from app.db.models import ShotGraphic
from app.db.session import SessionLocal
from app.jobs import motion_draw, phase_writer, phases, store
from app.jobs.handlers import JobHandler
from app.jobs.render_story import RenderFailed
from app.providers import motion_renderer
from app.services import graphic_sound_preview, graphic_traces, graphics_render
from app.services.storage import Storage, StorageError, TempFile, get_storage

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = graphic_traces.SHOT_JOB_TYPE


@dataclass
class TracePlan:
    """What one trace plays: the drawing's size, length, brief and input."""

    width: int
    height: int
    fps: int
    frames: int
    resolved: dict[str, Any]
    input: Any
    code: str


@dataclass
class TraceDrawn:
    """A trace in the temp folder, checked, with what was measured."""

    temp: TempFile
    metrics: dict[str, Any]


async def draw_trace(
    job_id: int, plan: TracePlan, storage: Storage, temp_paths: list[Path]
) -> TraceDrawn:
    """Has the motion service trace the graphic, downloads the trace and checks it. Raises
    `motion_draw.MotionRenderFailed` or `graphic_traces.TraceInvalid` for the graphic's doing,
    `motion_renderer.MotionServiceError` for the service's."""
    started = time.monotonic()
    async with SessionLocal() as session:
        base_url = await settings_service.get_str(session, settings_service.MOTION_URL_KEY)
    health = await motion_renderer.health(base_url)

    trace = storage.new_temp_path(graphic_traces.TRACE_EXT)
    temp_paths.append(trace)
    body = graphic_traces.trace_body(
        width=plan.width,
        height=plan.height,
        fps=plan.fps,
        frames=plan.frames,
        resolved=plan.resolved,
        input=plan.input,
        code=plan.code,
    )
    trace_s = await motion_draw.draw_in_motion(
        job_id, base_url, body, trace, path=motion_renderer.TRACES_PATH
    )

    await phase_writer.note(job_id, phases.CHECKING_TRACE)
    summary = await anyio.to_thread.run_sync(
        lambda: graphic_traces.check_trace(
            trace, width=plan.width, height=plan.height, fps=plan.fps, frames=plan.frames
        )
    )
    temp = await storage.describe_temp(trace)
    metrics = {
        "format": graphic_traces.TRACE_FORMAT,
        "trace_s": trace_s,
        "job_s": round(time.monotonic() - started, 3),
        "size_bytes": temp.size_bytes,
        "raw_bytes": summary.raw_bytes,
        "frames": summary.frames,
        "elements_max": summary.elements_max,
        "versions": {"remotion": health.get("remotion"), "chrome": health.get("chrome")},
    }
    return TraceDrawn(temp=temp, metrics=metrics)


def plan_of(resolved: Any, input: Any) -> TracePlan:
    """The trace plan of a drawing from its resolved brief and its input. Raises RenderFailed."""
    if not isinstance(resolved, dict):
        raise RenderFailed("The graphic has no resolved brief to trace from.")
    code = graphics_render.code_of(input)
    if code is None:
        raise RenderFailed("The graphic has no component code to trace.")
    return TracePlan(
        width=int(resolved["width"]),
        height=int(resolved["height"]),
        fps=int(resolved["fps"]),
        frames=int(resolved["frames"]),
        resolved=resolved,
        input=input,
        code=code,
    )


class TraceShotGraphicHandler(JobHandler):
    job_type = JOB_TYPE
    provider = "local"
    restart_rule = "start_again"

    async def concurrency_limit(self, session: AsyncSession) -> int:
        return await settings_service.get_int(session, settings_service.GRAPHICS_MAX_RENDERS_KEY)

    async def start(self, job_id: int) -> None:
        storage = get_storage()
        temp_paths: list[Path] = []
        row_id: int | None = None
        try:
            async with SessionLocal() as session:
                job = await store.get_job(session, job_id)
                await session.commit()
            if job is None or job.status != "running":
                return
            recorded = job.input if isinstance(job.input, dict) else {}
            value = recorded.get(graphic_traces.SHOT_DEDUPE_KEY)
            row_id = value if isinstance(value, int) and not isinstance(value, bool) else None
            if row_id is None:
                raise RenderFailed("The job names no graphic.")
            await self._trace(job_id, row_id, storage, temp_paths)
        except (motion_draw.MotionRenderFailed, graphic_traces.TraceInvalid) as exc:
            await _fail(job_id, row_id, str(exc), graphic=True)
        except (RenderFailed, motion_renderer.MotionServiceError) as exc:
            await _fail(job_id, row_id, str(exc), graphic=False)
        except StorageError as exc:
            await _fail(job_id, row_id, f"A file could not be stored: {exc}", graphic=False)
        finally:
            for path in temp_paths:
                storage.discard(path)

    async def _trace(
        self, job_id: int, row_id: int, storage: Storage, temp_paths: list[Path]
    ) -> None:
        async with SessionLocal() as session:
            row = await session.get(ShotGraphic, row_id)
            if row is None:
                raise RenderFailed("The graphic this job was made for is gone.")
            if row.trace_path is not None:
                # Traced already (a trace is the same every time): nothing to do.
                output = {"shot_graphic_id": row_id, "path": row.trace_path, "skipped": True}
                if await store.finish_job(session, job_id, output):
                    await session.commit()
                return
            if row.media_path is None:
                raise RenderFailed("The graphic has no video yet, so there is nothing to trace.")
            inputs = row.inputs if isinstance(row.inputs, dict) else {}
            plan = plan_of(inputs.get("resolved"), row.input)
            project_id = row.project_id
            await session.commit()

        drawn = await draw_trace(job_id, plan, storage, temp_paths)
        await phase_writer.note(job_id, phases.SAVING_TRACE)
        stored = await storage.save(drawn.temp, project_id, graphic_traces.TRACE_EXT)
        await phase_writer.note(job_id, phases.FINDING_EVENTS)
        events, events_s = await graphic_traces.events_of_trace(
            storage.get_path(stored.relative_path), plan.resolved
        )
        metrics = {**drawn.metrics, "events_s": events_s}
        await _save(job_id, row_id, stored.relative_path, metrics, events)


async def _save(
    job_id: int, row_id: int, path: str, metrics: dict[str, Any], events: dict[str, Any]
) -> None:
    """Saves the trace and its motion events on the attempt and finishes the job in one
    transaction."""
    async with SessionLocal() as session:
        row = await session.get(ShotGraphic, row_id)
        if row is None:
            await session.rollback()
            _logger.warning("job %d: trace stored but the graphic is gone: %s", job_id, path)
            return
        row.trace_path = path
        row.trace_error = None
        graphic_traces.apply_events(row, events)
        # Its sound preview (SND-006) is made from the events right away.
        await graphic_sound_preview.queue_preview(session, row)
        output = {
            "shot_graphic_id": row_id,
            "path": path,
            "metrics": metrics,
            "events": graphic_traces.events_summary(events),
        }
        if not await store.finish_job(session, job_id, output):
            await session.rollback()
            # Stored files are never deleted here.
            _logger.warning("job %d: trace stored but the job is gone: %s", job_id, path)
            return
        await session.commit()
    _logger.info(
        "job %d: shot graphic %d traced (%d frames, up to %d elements, %d bytes)",
        job_id,
        row_id,
        metrics["frames"],
        metrics["elements_max"],
        metrics["size_bytes"],
    )


async def _fail(job_id: int, row_id: int | None, message: str, *, graphic: bool) -> None:
    """Fails the job. A failure of the graphic's doing (`graphic`) also goes in the attempt's
    `trace_error`, so no render queues the trace again."""
    async with SessionLocal() as session:
        if graphic and row_id is not None:
            row = await session.get(ShotGraphic, row_id)
            if row is not None:
                row.trace_error = message[: store.ERROR_MAX_CHARS]
        await store.fail_job(session, job_id, message)
