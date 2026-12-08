"""The `write_shot_graphic_scene` job: a language model reads the brief of one graphic shot of a
continuous explainer and the library of building blocks, and designs the scene of the
`remotion_blocks` version (EXG-005, `Explainer_graphics_implementation_phases.md` §3.6).

It is the Graphics lab's block-scene job (`write_lab_graphic_block_scene`) for a shot.
`services/shot_graphics` creates the job together with its attempt (a `shot_graphic` row) and
copies into the job's input everything it reads: the shot's words (`line`), the sentences around
them (`context`), the video's `mood`, the orientation, the stored `brief` and the `resolved` brief.

The job makes one to three calls to the model, in this order:

1. The scene. Its request is built in `services/graphics_block_scene_writer.py` and its answer is
   checked in `services/graphics_blocks.py`, against the **context** of the shot: a number in a
   text must be said in the shot's words or the sentences around them, or be shown by a fact
   (the soft rule, §3.2). An answer that breaks a rule is unusable, and the corrected retry of
   `jobs/llm_call.py` tells the model what was wrong (that is calls 1 and 2).
2. The layout. The motion service lays the scene out in the browser and reports where each text
   lands (`POST /layout`). Code turns the report into problems: text too small, outside the safe
   area, over the caption band, or on another element. With no problem the scene is done.
3. With problems, the model is asked once more (the call has one attempt of its own) with its
   scene and the list. A usable new scene is measured again and kept unless it has more problems
   than the first. A failed or unusable re-ask keeps the first scene.

A scene is never lost to the layout check: when the motion service cannot be reached, the scene
is saved as "layout not checked" and the render then reports the service's message.

**A note** (REV-005). With `feedback` in its input (**New try with a note…**), the scene call is
given the owner's note and the elements of the attempt it was about. The layout retry is built on
that request, so it keeps the note. The region map is not given it: it only places the scene.

In the transaction that marks the job succeeded, the scene becomes the attempt's `input` and its
render job is queued. A failure puts its message on the attempt.

**Two sizes** (TRN-005). An overlay that is also alone in its stretch is drawn a second time at
the output size, from the same blocks. With `full_resolved` in its input the job makes one more,
small call after the scene: the **region map**, a region for each block on the grid of the full
size (`graphics_block_scene_writer.region_map_request`, checked by
`graphics_blocks.check_region_map`). The placed scene is measured at the full size and, with
problems, asked once more the same way. The full-screen attempt is made with the scene in the
same transaction; when the map cannot be had it is made as failed for good, and the overlay is
drawn at panel size only. With `region_map` in its input (the full-screen drawing of a panel
attempt that has no such drawing yet), the job skips the scene call: it places the scene it is
given and saves it as the input of its own attempt.

The model is the **story role**. A paid job, so the rules in `jobs/llm_call.py` hold: a refusal
is never retried, every answer is saved the moment it arrives, and a restart queues it again
(`never_rerun`). Logs hold the job id, what each attempt did and its token counts, never the
words or the answers.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from typing import Any, Final

from app.core.urls import docker_mapped
from app.db.models import ShotGraphic
from app.db.session import SessionLocal
from app.jobs import llm_call, phase_writer, phases, shot_graphic_common, store
from app.jobs.handlers import JobHandler
from app.providers import llm
from app.services import (
    graphics_block_scene_writer,
    graphics_blocks,
    llm_target,
    shot_graphics,
    user_feedback,
)
from app.services.llm_target import STORY_MODEL_KEY

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = shot_graphics.WRITE_JOB_TYPES[shot_graphics.BLOCKS]
# The longest one call may take. Qwen3.8 raises it to its own minimum.
REQUEST_TIMEOUT_S: Final = 600.0

_BAD_INPUT = "This job has no graphic to design."


@dataclass(frozen=True)
class _Task:
    """The job's input, checked."""

    row_id: int
    line: str
    context: str
    mood: str
    orientation: str
    brief: dict[str, Any]
    resolved: dict[str, Any]
    # The full-screen size of an overlay that is also alone in its stretch (TRN-005).
    full_resolved: dict[str, Any] | None = None
    # The scene to place at the full size, without a scene call (TRN-005).
    region_map: dict[str, Any] | None = None
    # The owner's note on an earlier attempt, and that attempt's elements (REV-005).
    feedback: user_feedback.Feedback | None = None


def _read_region_map(value: object) -> dict[str, Any] | None:
    """The scene of a `region_map` input, or None when the input is not complete."""
    if not isinstance(value, dict):
        return None
    scene = value.get("scene")
    if not isinstance(scene, dict) or not isinstance(scene.get("elements"), list):
        return None
    return scene


def _read_task(job_input: dict[str, Any]) -> _Task | None:
    """The job's input as a task, or None when it is not complete."""
    row_id = job_input.get(shot_graphics.RENDER_DEDUPE_KEY)
    line = job_input.get("line")
    context = job_input.get("context")
    mood = job_input.get("mood")
    orientation = job_input.get("orientation")
    brief = job_input.get("brief")
    resolved = job_input.get("resolved")
    full_resolved = job_input.get("full_resolved")
    region_map = _read_region_map(job_input.get("region_map"))
    if full_resolved is not None and not isinstance(full_resolved, dict):
        return None
    if "region_map" in job_input and (region_map is None or full_resolved is None):
        return None
    if (
        not isinstance(row_id, int)
        or isinstance(row_id, bool)
        or not isinstance(line, str)
        or not line.strip()
        or not isinstance(context, str)
        or not isinstance(mood, str)
        or not isinstance(orientation, str)
        or not isinstance(brief, dict)
        or not isinstance(resolved, dict)
    ):
        return None
    feedback_ok, feedback = user_feedback.read(job_input.get("feedback"))
    if not feedback_ok:
        return None
    return _Task(
        row_id,
        line,
        context,
        mood,
        orientation,
        brief,
        resolved,
        full_resolved,
        region_map,
        feedback,
    )


def _scene_reader(context: str, resolved: dict[str, Any]) -> llm_call.ReadAnswer:
    """Reads the model's answer: the checked scene, or why the answer cannot be used. The numbers
    of a text are checked against the context of the shot.
    """

    def read(result: llm.ChatResult) -> tuple[str | None, dict[str, Any] | None]:
        if result.finish_reason == "length":
            return shot_graphic_common.TOO_LONG, None
        try:
            answer = graphics_block_scene_writer.parse_answer(result.content)
            if not isinstance(answer, dict):
                raise ValueError("The model's answer was not a JSON object.")
            scene = graphics_blocks.check_scene(answer, context, resolved)
        except ValueError as exc:
            return str(exc), None
        return None, scene

    return read


def _regions_reader(scene: dict[str, Any], resolved: dict[str, Any]) -> llm_call.ReadAnswer:
    """Reads the model's region map: the scene placed at the size of `resolved`, or why the
    answer cannot be used.
    """

    def read(result: llm.ChatResult) -> tuple[str | None, dict[str, Any] | None]:
        if result.finish_reason == "length":
            return shot_graphic_common.TOO_LONG, None
        try:
            answer = graphics_block_scene_writer.parse_answer(result.content)
            placed = graphics_blocks.check_region_map(scene, answer, resolved)
        except ValueError as exc:
            return str(exc), None
        return None, placed

    return read


class WriteShotGraphicSceneHandler(JobHandler):
    job_type = JOB_TYPE
    provider = "llm"
    restart_rule = "never_rerun"
    model_key = STORY_MODEL_KEY

    async def start(self, job_id: int) -> None:
        started = time.monotonic()
        async with SessionLocal() as session:
            job = await store.get_job(session, job_id)
            if job is None or job.status != "running" or not isinstance(job.input, dict):
                await session.commit()
                return
            job_input: dict[str, Any] = dict(job.input)
            target = await llm_target.resolve(session, STORY_MODEL_KEY)
            await session.commit()

        task = _read_task(job_input)
        if task is None:
            row_id = job_input.get(shot_graphics.RENDER_DEDUPE_KEY)
            if isinstance(row_id, int):
                await shot_graphic_common.fail_attempt(job_id, row_id, _BAD_INPUT)
            else:
                async with SessionLocal() as session:
                    await store.fail_job(session, job_id, _BAD_INPUT)
            return

        await phase_writer.note(job_id, phases.PREPARING_PROMPT)
        if task.region_map is not None:
            await self._place_only(job_id, target, task, job_input, started)
            return
        body = graphics_block_scene_writer.build_request(
            task.line,
            task.orientation,
            task.brief,
            task.resolved,
            model=target.model,
            mood=task.mood,
            feedback=task.feedback,
        )
        job_input.update(
            server_url=docker_mapped(target.base_url),
            endpoint=llm_target.endpoint(target),
            instructions_sha256=llm_call.instructions_sha256(body),
            request=body,
        )
        async with SessionLocal() as session:
            await store.update_input(session, job_id, job_input)

        read = _scene_reader(task.context, task.resolved)
        first = await llm_call.ask_model(job_id, target, body, read, timeout_s=REQUEST_TIMEOUT_S)
        scene: dict[str, Any] | None = first.value
        if scene is None:
            await shot_graphic_common.fail_attempt(
                job_id, task.row_id, f"The block scene could not be written: {first.failure}"
            )
            return

        measured = await shot_graphic_common.measure_layout(job_id, task.resolved, scene)
        layout: dict[str, Any] = {"checked": measured.problems is not None, "asked_again": False}
        calls: dict[str, Any] = {"block_scene": first.record()}
        usage = shot_graphic_common.sum_usage(first.usage)

        if measured.problems:
            # The one more ask: its own single attempt, with the scene and the problems.
            retry_body = graphics_block_scene_writer.layout_retry_request(
                body, scene, measured.problems
            )
            second = await llm_call.ask_model(
                job_id,
                target,
                retry_body,
                read,
                timeout_s=REQUEST_TIMEOUT_S,
                keep={"calls": dict(calls)},
                max_attempts=1,
            )
            calls["layout_retry"] = second.record()
            usage = shot_graphic_common.sum_usage(first.usage, second.usage)
            layout["asked_again"] = True
            if second.value is not None:
                again = await shot_graphic_common.measure_layout(
                    job_id, task.resolved, second.value
                )
                if again.problems is not None and len(again.problems) <= len(measured.problems):
                    scene, measured = second.value, again
                else:
                    layout["kept_first"] = True
            else:
                layout["kept_first"] = True

        layout["problems"] = measured.problems or []
        if measured.problems is None:
            layout["reason"] = measured.reason

        full_scene: dict[str, Any] | None = None
        full_error: str | None = None
        if task.full_resolved is not None:
            full_scene, full_error, full_usage = await self._place(
                job_id, target, task, {**scene, "layout": layout}, calls
            )
            usage = shot_graphic_common.sum_usage(usage, full_usage)

        await phase_writer.note(job_id, phases.SAVING_BLOCK_SCENE)
        await self._save(job_id, task, scene, layout, calls, usage, started, full_scene, full_error)

    async def _place(
        self,
        job_id: int,
        target: llm_target.LlmTarget,
        task: _Task,
        scene: dict[str, Any],
        calls: dict[str, Any],
    ) -> tuple[dict[str, Any] | None, str | None, dict[str, int]]:
        """The region map of `scene` at the full size (TRN-005), measured there and asked once
        more with problems, like the scene itself. Returns the placed scene with its layout
        record, or None and why it could not be had, and the tokens of the calls. The calls are
        recorded in `calls`.
        """
        assert task.full_resolved is not None
        body = graphics_block_scene_writer.region_map_request(
            task.line, scene, task.full_resolved, model=target.model
        )
        read = _regions_reader(scene, task.full_resolved)
        first = await llm_call.ask_model(
            job_id, target, body, read, timeout_s=REQUEST_TIMEOUT_S, keep={"calls": dict(calls)}
        )
        calls["region_map"] = first.record()
        usage = shot_graphic_common.sum_usage(first.usage)
        placed: dict[str, Any] | None = first.value
        if placed is None:
            return None, f"The graphic could not be placed full screen: {first.failure}", usage

        measured = await shot_graphic_common.measure_layout(job_id, task.full_resolved, placed)
        layout: dict[str, Any] = {"checked": measured.problems is not None, "asked_again": False}
        if measured.problems:
            retry_body = graphics_block_scene_writer.region_retry_request(
                body, placed, measured.problems
            )
            second = await llm_call.ask_model(
                job_id,
                target,
                retry_body,
                read,
                timeout_s=REQUEST_TIMEOUT_S,
                keep={"calls": dict(calls)},
                max_attempts=1,
            )
            calls["region_retry"] = second.record()
            usage = shot_graphic_common.sum_usage(first.usage, second.usage)
            layout["asked_again"] = True
            if second.value is not None:
                again = await shot_graphic_common.measure_layout(
                    job_id, task.full_resolved, second.value
                )
                if again.problems is not None and len(again.problems) <= len(measured.problems):
                    placed, measured = second.value, again
                else:
                    layout["kept_first"] = True
            else:
                layout["kept_first"] = True

        layout["problems"] = measured.problems or []
        if measured.problems is None:
            layout["reason"] = measured.reason
        return {**placed, "layout": layout}, None, usage

    async def _place_only(
        self,
        job_id: int,
        target: llm_target.LlmTarget,
        task: _Task,
        job_input: dict[str, Any],
        started: float,
    ) -> None:
        """The `region_map` mode (TRN-005): places the given scene at the full size and saves it
        as the input of this job's attempt, the full-screen drawing, and queues its render. A
        map that cannot be had fails the drawing for good.
        """
        assert task.region_map is not None and task.full_resolved is not None
        body = graphics_block_scene_writer.region_map_request(
            task.line, task.region_map, task.full_resolved, model=target.model
        )
        job_input.update(
            server_url=docker_mapped(target.base_url),
            endpoint=llm_target.endpoint(target),
            instructions_sha256=llm_call.instructions_sha256(body),
            request=body,
        )
        async with SessionLocal() as session:
            await store.update_input(session, job_id, job_input)

        calls: dict[str, Any] = {}
        placed, error, usage = await self._place(job_id, target, task, task.region_map, calls)
        if placed is None:
            await shot_graphic_common.fail_attempt(
                job_id, task.row_id, error or "The graphic could not be placed.", outright=True
            )
            return

        await phase_writer.note(job_id, phases.SAVING_BLOCK_SCENE)
        async with SessionLocal() as session:
            row = await session.get(ShotGraphic, task.row_id)
            if row is None:
                await store.fail_job(session, job_id, "The attempt this job was made for is gone.")
                return
            row.input = placed
            row.last_error = None
            row.failed_outright = False
            render = await shot_graphics.queue_render(session, row)
            output = {
                "calls": calls,
                "layout": placed["layout"],
                "usage": usage,
                "shot_graphic_id": row.id,
                "render_job_id": render.id,
                "seconds": round(time.monotonic() - started, 1),
            }
            if not await store.finish_job(session, job_id, output):
                await session.rollback()
                return
            await session.commit()
        _logger.info(
            "job %d: shot block scene placed full screen (problems=%d, asked again=%s), usage=%s",
            job_id,
            len(placed["layout"]["problems"]),
            placed["layout"]["asked_again"],
            usage,
        )

    async def _save(
        self,
        job_id: int,
        task: _Task,
        scene: dict[str, Any],
        layout: dict[str, Any],
        calls: dict[str, Any],
        usage: dict[str, int],
        started: float,
        full_scene: dict[str, Any] | None = None,
        full_error: str | None = None,
    ) -> None:
        """Saves the scene as the input of the attempt, queues its render, and finishes the job,
        in one transaction. For an overlay that is also alone in its stretch (TRN-005) it also
        makes the full-screen drawing with `full_scene` and queues its render, or, with
        `full_error`, records that it failed for good.
        """
        async with SessionLocal() as session:
            row = await session.get(ShotGraphic, task.row_id)
            if row is None:
                await store.fail_job(session, job_id, "The attempt this job was made for is gone.")
                return
            row.input = {**scene, "layout": layout}
            row.last_error = None
            render = await shot_graphics.queue_render(session, row)
            output = {
                "calls": calls,
                "layout": layout,
                "usage": usage,
                "shot_graphic_id": row.id,
                "render_job_id": render.id,
                "seconds": round(time.monotonic() - started, 1),
            }
            if task.full_resolved is not None:
                full = await shot_graphics.add_full_attempt(
                    session, row, task.full_resolved, input=full_scene, error=full_error
                )
                full.input_job_id = job_id
                output["full_shot_graphic_id"] = full.id
                if full_error is None:
                    output["full_render_job_id"] = (
                        await shot_graphics.queue_render(session, full)
                    ).id
            if not await store.finish_job(session, job_id, output):
                # The job was cancelled meanwhile: the scene is not kept.
                await session.rollback()
                return
            await session.commit()
        _logger.info(
            "job %d: shot block scene saved (%d elements, layout checked=%s, problems=%d, "
            "asked again=%s), usage=%s",
            job_id,
            len(scene["elements"]),
            layout["checked"],
            len(layout["problems"]),
            layout["asked_again"],
            usage,
        )
