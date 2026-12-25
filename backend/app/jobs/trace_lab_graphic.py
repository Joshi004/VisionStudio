"""The `trace_lab_graphic` job: the motion trace of one Graphics lab render (SND-002,
`Graphic_sound_implementation_phases.md` §3.1, `services/graphic_traces.py`).

The Graphics lab's twin of `trace_shot_graphic`, which holds the drawing (`draw_trace`). The input
is `{render_id}`, a `generated_component` render with its video; the trace is drawn from the
run's resolved brief and the render's input, and stored as lab media (`media/lab/`), with its
motion events (SND-003), and its sound preview is queued (SND-006). Failures are handled as for
a shot: the graphic's doing goes in `trace_error`, the service's does not.

A local job: nothing is paid for and no model is asked. A restart traces again from the start.
"""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Final

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import settings as settings_service
from app.db.models import LabGraphicRender, LabGraphicRun
from app.db.session import SessionLocal
from app.jobs import motion_draw, phase_writer, phases, store
from app.jobs.handlers import JobHandler
from app.jobs.render_story import RenderFailed
from app.jobs.trace_shot_graphic import draw_trace, plan_of
from app.providers import motion_renderer
from app.services import graphic_sound_preview, graphic_traces
from app.services.storage import Storage, StorageError, get_storage

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = graphic_traces.LAB_JOB_TYPE


class TraceLabGraphicHandler(JobHandler):
    job_type = JOB_TYPE
    provider = "local"
    restart_rule = "start_again"

    async def concurrency_limit(self, session: AsyncSession) -> int:
        return await settings_service.get_int(session, settings_service.GRAPHICS_MAX_RENDERS_KEY)

    async def start(self, job_id: int) -> None:
        storage = get_storage()
        temp_paths: list[Path] = []
        render_id: int | None = None
        try:
            async with SessionLocal() as session:
                job = await store.get_job(session, job_id)
                await session.commit()
            if job is None or job.status != "running":
                return
            recorded = job.input if isinstance(job.input, dict) else {}
            value = recorded.get(graphic_traces.LAB_DEDUPE_KEY)
            render_id = value if isinstance(value, int) and not isinstance(value, bool) else None
            if render_id is None:
                raise RenderFailed("The job names no render.")
            await self._trace(job_id, render_id, storage, temp_paths)
        except (motion_draw.MotionRenderFailed, graphic_traces.TraceInvalid) as exc:
            await _fail(job_id, render_id, str(exc), graphic=True)
        except (RenderFailed, motion_renderer.MotionServiceError) as exc:
            await _fail(job_id, render_id, str(exc), graphic=False)
        except StorageError as exc:
            await _fail(job_id, render_id, f"A file could not be stored: {exc}", graphic=False)
        finally:
            for path in temp_paths:
                storage.discard(path)

    async def _trace(
        self, job_id: int, render_id: int, storage: Storage, temp_paths: list[Path]
    ) -> None:
        async with SessionLocal() as session:
            render = await session.get(LabGraphicRender, render_id)
            run = await session.get(LabGraphicRun, render.run_id) if render is not None else None
            if render is None or run is None:
                raise RenderFailed("The render this job was made for is gone.")
            if render.trace_path is not None:
                output = {"render_id": render_id, "path": render.trace_path, "skipped": True}
                if await store.finish_job(session, job_id, output):
                    await session.commit()
                return
            if render.engine != graphic_traces.TRACE_ENGINE:
                raise RenderFailed("Only a generated component can be traced.")
            if render.media_path is None:
                raise RenderFailed("The render has no video yet, so there is nothing to trace.")
            plan = plan_of(run.resolved, render.input)
            await session.commit()

        drawn = await draw_trace(job_id, plan, storage, temp_paths)
        await phase_writer.note(job_id, phases.SAVING_TRACE)
        stored = await storage.save_lab(drawn.temp, graphic_traces.TRACE_EXT)
        await phase_writer.note(job_id, phases.FINDING_EVENTS)
        events, events_s = await graphic_traces.events_of_trace(
            storage.get_path(stored.relative_path), plan.resolved
        )
        metrics = {**drawn.metrics, "events_s": events_s}
        await _save(job_id, render_id, stored.relative_path, metrics, events)


async def _save(
    job_id: int, render_id: int, path: str, metrics: dict[str, Any], events: dict[str, Any]
) -> None:
    """Saves the trace and its motion events on the render and finishes the job in one
    transaction."""
    async with SessionLocal() as session:
        render = await session.get(LabGraphicRender, render_id)
        if render is None:
            await session.rollback()
            _logger.warning("job %d: trace stored but the render is gone: %s", job_id, path)
            return
        render.trace_path = path
        render.trace_error = None
        graphic_traces.apply_events(render, events)
        # Its sound preview (SND-006) is made from the events right away.
        await graphic_sound_preview.queue_preview(session, render)
        output = {
            "render_id": render_id,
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
        "job %d: lab render %d traced (%d frames, up to %d elements, %d bytes)",
        job_id,
        render_id,
        metrics["frames"],
        metrics["elements_max"],
        metrics["size_bytes"],
    )


async def _fail(job_id: int, render_id: int | None, message: str, *, graphic: bool) -> None:
    """Fails the job; a failure of the graphic's doing also goes in the render's `trace_error`."""
    async with SessionLocal() as session:
        if graphic and render_id is not None:
            render = await session.get(LabGraphicRender, render_id)
            if render is not None:
                render.trace_error = message[: store.ERROR_MAX_CHARS]
        await store.fail_job(session, job_id, message)
