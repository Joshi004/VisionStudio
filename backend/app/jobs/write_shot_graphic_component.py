"""The `write_shot_graphic_component` job: a language model reads the brief of one graphic shot of
a continuous explainer and writes the Remotion component of the `generated_component` version
(EXG-005, `Explainer_graphics_implementation_phases.md` §3.6).

It is the Graphics lab's component job (`write_lab_graphic_component`) for a shot.
`services/shot_graphics` creates the job together with its attempt (a `shot_graphic` row) and
copies into the job's input everything it reads: the shot's words (`line`), the sentences around
them (`context`), the video's `mood`, the orientation, the stored `brief` and the `resolved` brief
(the theme, the take's word times and the clip's frames, already worked out by code).

The job makes the component call and then at most the repairs the setting
`graphics_component_repairs` still allows the chain of attempts (EXG-006, §3.7):

1. The component. Its request is built in `services/graphics_component_writer.py` and its answer
   is checked in `services/graphics_code_checks.py` (the static checks). An answer that breaks a
   rule is unusable, and the corrected retry of `jobs/llm_call.py` tells the model what was wrong
   (that is calls 1 and 2). No usable answer is a failure outright (§3.7).
2. The browser check. The motion service transpiles the code and draws still frames
   (`POST /checks`, the frames of `shot_graphic_common.check_frames`). With no error the
   component is done.
3. With an error, the model is asked again (each ask has one attempt of its own) with its code
   and the error, and the answer is checked in the browser the same way, until the check passes
   or the repairs are used up. A component that still fails is a failure outright: the attempt
   keeps the code and the errors, has no video and is marked `failed_outright`; no render is
   queued.

**Repair mode.** When a render of a component failed, `render_shot_graphic` queues this job for a
new attempt (`repair_of` set) with a `repair` block in its input: the code, the render error and
the repairs the chain has spent. The job then skips the component call and starts at step 3, with
the render's error as the first one to repair.

A component is never lost to the check: when the motion service cannot be reached, the code is
saved as "not checked" and the render then reports the service's message.

**Two sizes** (TRN-005). For an overlay that is also alone in its split stretch, the input has the
full-screen resolved brief (`full_resolved`): the call names both sizes, the browser check runs
at the panel's size and then full screen, and the words on screen at each checked frame must be
the same at both. A failure at either size is repaired the same way. The saved input lists the
`shapes` that passed, and the full-screen attempt is made from it in the same transaction. When
only the full size still fails, the panel is kept and the full-screen attempt records the failure
for good (the overlay is drawn at panel size only). **Second-shape mode** (`second_shape`): the
job's attempt is the full-screen drawing of a panel attempt whose code has the panel shape only.
The code is checked again first (no model call) for the words it shows, the model writes it again
for both sizes, and the panel must keep those words. Success makes a new panel attempt with the
new code beside the full-screen one; a failure leaves the panel as it is.

**A note** (REV-005). With `feedback` in its input (**New try with a note…**), the component call
is given the owner's note and the code of the attempt it was about. The repairs are built on that
request, so they keep the note; so does a repair queued after a failed render, whose input carries
the same `feedback`. A second-shape write is never given one.

In the transaction that marks the job succeeded, the component becomes the attempt's `input`,
`{code, checks, warnings, stage}`, and its render job is queued. `stage` is the version of the
moving background the component is drawn on (GRX-002); it is checked on it too. The warnings are
the numbers that are not traced to a fact (G-7): a fact's value typed in the code, and a number in
the text the browser showed that neither a fact nor the context says.

The model is the **story role**. A paid job, so the rules in `jobs/llm_call.py` hold: a refusal
is never retried, every answer is saved the moment it arrives, and a restart queues it again
(`never_rerun`). Logs hold the job id, what each attempt did and its token counts, never the
words or the code.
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
    graphics_code_checks,
    graphics_component_writer,
    llm_target,
    shot_graphics,
    user_feedback,
)
from app.services.llm_target import STORY_MODEL_KEY

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = shot_graphics.WRITE_JOB_TYPES[shot_graphics.COMPONENT]
# The longest one call may take: a component is long.
REQUEST_TIMEOUT_S: Final = 1500.0

_BAD_INPUT = "This job has no graphic to write."


@dataclass(frozen=True)
class _Repair:
    """What a job in repair mode starts from: the code whose render failed, the errors, and how
    many repair asks the chain has spent before this job.
    """

    code: str
    errors: list[str]
    repairs_before: int


@dataclass(frozen=True)
class _SecondShape:
    """What a second-shape write starts from (TRN-005): the panel attempt and its code."""

    of: int
    code: str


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
    repair: _Repair | None
    # The full-screen resolved brief of an overlay that is also alone in its stretch (TRN-005).
    full_resolved: dict[str, Any] | None = None
    second_shape: _SecondShape | None = None
    # The owner's note on an earlier attempt, and that attempt's code (REV-005).
    feedback: user_feedback.Feedback | None = None


def _read_second_shape(value: Any) -> _SecondShape | None:
    """The `second_shape` block of the job's input, or None when it is not a usable one."""
    if not isinstance(value, dict):
        return None
    of, code = value.get("of"), value.get("code")
    if not isinstance(of, int) or isinstance(of, bool) or not isinstance(code, str):
        return None
    if not code.strip():
        return None
    return _SecondShape(of, code)


def _read_repair(value: Any) -> _Repair | None:
    """The `repair` block of the job's input, or None when it is not a usable one."""
    if not isinstance(value, dict):
        return None
    code = value.get("code")
    errors = value.get("errors")
    before = value.get("repairs_before")
    if (
        not isinstance(code, str)
        or not code.strip()
        or not isinstance(errors, list)
        or not errors
        or not all(isinstance(error, str) for error in errors)
        or not isinstance(before, int)
        or isinstance(before, bool)
        or before < 0
    ):
        return None
    return _Repair(code, list(errors), before)


def _read_task(job_input: dict[str, Any]) -> _Task | None:
    """The job's input as a task, or None when it is not complete."""
    row_id = job_input.get(shot_graphics.RENDER_DEDUPE_KEY)
    line = job_input.get("line")
    context = job_input.get("context")
    mood = job_input.get("mood")
    orientation = job_input.get("orientation")
    brief = job_input.get("brief")
    resolved = job_input.get("resolved")
    repair = _read_repair(job_input.get("repair"))
    if "repair" in job_input and repair is None:
        return None
    full_resolved = job_input.get("full_resolved")
    second_shape = _read_second_shape(job_input.get("second_shape"))
    if (
        ("full_resolved" in job_input and not isinstance(full_resolved, dict))
        or ("second_shape" in job_input and (second_shape is None or full_resolved is None))
        or (second_shape is not None and repair is not None)
    ):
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
        repair,
        full_resolved if isinstance(full_resolved, dict) else None,
        second_shape,
        feedback,
    )


def _code_reader() -> llm_call.ReadAnswer:
    """Reads the model's answer: code that passes the static checks, or why it cannot be used."""

    def read(result: llm.ChatResult) -> tuple[str | None, str | None]:
        if result.finish_reason == "length":
            return shot_graphic_common.TOO_LONG, None
        try:
            code = graphics_component_writer.parse_code(result.content)
            graphics_code_checks.check_code(code)
        except ValueError as exc:
            return str(exc), None
        return None, code

    return read


class WriteShotGraphicComponentHandler(JobHandler):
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
            limit = await shot_graphics.repair_limit(session)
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
        body = graphics_component_writer.build_request(
            task.line,
            task.orientation,
            task.brief,
            task.resolved,
            model=target.model,
            mood=task.mood,
            full_resolved=task.full_resolved,
            feedback=task.feedback,
        )
        stage = graphics_component_writer.STAGE_VERSION
        # A second-shape write (TRN-005) starts from the code the panel draws now, and the panel
        # must keep showing what it shows now.
        baseline: object = None
        if task.second_shape is not None:
            before = await shot_graphic_common.check_component(
                job_id, task.resolved, task.second_shape.code, stage=stage
            )
            if before.failed:
                assert before.answer is not None
                await shot_graphic_common.fail_attempt(
                    job_id,
                    task.row_id,
                    "The code this graphic uses no longer draws, so it cannot be drawn full "
                    "screen: " + " ".join(shot_graphic_common.errors_of(before.answer)),
                    outright=True,
                )
                return
            baseline = before.answer.get("texts") if before.answer is not None else None
            body = graphics_component_writer.second_shape_request(body, task.second_shape.code)
        job_input.update(
            server_url=docker_mapped(target.base_url),
            endpoint=llm_target.endpoint(target),
            instructions_sha256=llm_call.instructions_sha256(body),
            request=body,
        )
        async with SessionLocal() as session:
            await store.update_input(session, job_id, job_input)

        read = _code_reader()
        calls: dict[str, Any] = {}
        usage: dict[str, int] = {}
        # The errors the next repair ask is given come from a render (not from the browser check).
        rendered = task.repair is not None

        async def check(code: str) -> shot_graphic_common.ShapeChecks:
            return await shot_graphic_common.check_shapes(
                job_id, task.resolved, task.full_resolved, code, stage=stage, baseline=baseline
            )

        if task.repair is None:
            first = await llm_call.ask_model(
                job_id,
                target,
                body,
                read,
                timeout_s=REQUEST_TIMEOUT_S,
                cut_off_correction=graphics_component_writer.CUT_OFF_CORRECTION,
                keep_thinking=True,
            )
            if first.value is None:
                what = (
                    "graphic could not be written for full screen"
                    if task.second_shape is not None
                    else "component could not be written"
                )
                await shot_graphic_common.fail_attempt(
                    job_id,
                    task.row_id,
                    f"The {what}: {first.failure}",
                    outright=True,
                )
                return
            code = first.value
            calls["second_shape" if task.second_shape is not None else "component"] = first.record()
            usage = shot_graphic_common.sum_usage(first.usage)
            checked = await check(code)
            repairs_before = 0
        else:
            # A repair of a component whose render failed: it starts from that code and error,
            # and the first ask is already a repair.
            code = task.repair.code
            checked = shot_graphic_common.ShapeChecks(
                shot_graphic_common.Checked(
                    {
                        "ok": False,
                        "stage": "render",
                        "errors": [
                            {"frame": None, "message": error} for error in task.repair.errors
                        ],
                    }
                )
            )
            repairs_before = task.repair.repairs_before

        # The repairs: one ask each (its own single attempt) with the code and the errors, and an
        # answer is checked again. An unusable answer keeps the code and its errors, and still
        # spends the repair. A check the service could not make leaves no error to repair.
        repairs = 0
        while checked.failed and repairs_before + repairs < limit:
            repair_body = graphics_component_writer.repair_request(
                body,
                code,
                shot_graphic_common.repair_errors(checked.errors()),
                rendered=rendered,
            )
            answer = await llm_call.ask_model(
                job_id,
                target,
                repair_body,
                read,
                timeout_s=REQUEST_TIMEOUT_S,
                keep={"calls": dict(calls)},
                max_attempts=1,
                keep_thinking=True,
            )
            repairs += 1
            calls[f"repair_{repairs}"] = answer.record()
            usage = shot_graphic_common.sum_usage(usage, answer.usage)
            if answer.value is not None:
                code = answer.value
                checked = await check(code)
                rendered = False

        warnings = shot_graphic_common.component_warnings(
            code, checked.panel, task.brief, task.context, task.resolved
        )
        saved: dict[str, Any] = {
            "code": code,
            "checks": shot_graphic_common.checks_record(checked.panel, repairs, limit),
            "warnings": warnings,
            "stage": stage,
        }
        full_error: str | None = None
        if task.full_resolved is not None:
            saved["checks"]["full"] = shot_graphic_common.shapes_record(checked, repairs, limit)
            saved["shapes"] = [
                _size_of(task.resolved),
                *([] if checked.full_failed else [_size_of(task.full_resolved)]),
            ]
            if checked.full_failed:
                full_error = (
                    f"The graphic could not be drawn full screen after "
                    f"{repairs_before + repairs} repairs: " + " ".join(checked.errors())
                )

        if task.second_shape is not None:
            if checked.failed:
                message = full_error or shot_graphic_common.outright_message(
                    repairs, checked.errors()
                )
                await shot_graphic_common.fail_attempt(job_id, task.row_id, message, outright=True)
                return
            await phase_writer.note(job_id, phases.SAVING_COMPONENT)
            await self._save_second_shape(job_id, task, saved, calls, usage, started)
            return

        if checked.panel.failed:
            message = shot_graphic_common.outright_message(
                repairs_before + repairs, checked.errors()
            )
            await shot_graphic_common.fail_attempt(
                job_id, task.row_id, message, saved=saved, outright=True
            )
            return

        await phase_writer.note(job_id, phases.SAVING_COMPONENT)
        # A full size that could not be checked is checked again when it is drawn.
        recheck = checked.full is None or checked.full.answer is None
        await self._save(job_id, task, saved, calls, usage, started, full_error, recheck)

    async def _save(
        self,
        job_id: int,
        task: _Task,
        saved: dict[str, Any],
        calls: dict[str, Any],
        usage: dict[str, int],
        started: float,
        full_error: str | None = None,
        recheck: bool = False,
    ) -> None:
        """Saves the component as the input of the attempt, queues its render, and finishes the
        job, in one transaction. For an overlay that is also alone in its stretch (TRN-005) it
        also makes the full-screen drawing from the same input and queues its render, or, with
        `full_error`, records that it failed for good.
        """
        async with SessionLocal() as session:
            row = await session.get(ShotGraphic, task.row_id)
            if row is None:
                await store.fail_job(session, job_id, "The attempt this job was made for is gone.")
                return
            row.input = saved
            row.last_error = None
            row.failed_outright = False
            render = await shot_graphics.queue_render(session, row)
            output = {
                "calls": calls,
                "checks": saved["checks"],
                "usage": usage,
                "shot_graphic_id": row.id,
                "render_job_id": render.id,
                "seconds": round(time.monotonic() - started, 1),
            }
            if task.full_resolved is not None:
                full = await shot_graphics.add_full_attempt(
                    session,
                    row,
                    task.full_resolved,
                    input=saved,
                    recheck=recheck,
                    error=full_error,
                )
                full.input_job_id = job_id
                output["full_shot_graphic_id"] = full.id
                if full_error is None:
                    output["full_render_job_id"] = (
                        await shot_graphics.queue_render(session, full)
                    ).id
            if not await store.finish_job(session, job_id, output):
                # The job was cancelled meanwhile: the component is not kept.
                await session.rollback()
                return
            await session.commit()
        _logger.info(
            "job %d: shot component saved (%d characters, checked=%s, repairs=%d, "
            "warnings=%d), usage=%s",
            job_id,
            len(saved["code"]),
            saved["checks"]["checked"],
            saved["checks"]["repairs"],
            len(saved["warnings"]),
            usage,
        )

    async def _save_second_shape(
        self,
        job_id: int,
        task: _Task,
        saved: dict[str, Any],
        calls: dict[str, Any],
        usage: dict[str, int],
        started: float,
    ) -> None:
        """Saves a second-shape write (TRN-005): a new panel attempt with the code, the
        full-screen attempt of this job moved onto it with the same code, and both renders, in
        one transaction.
        """
        async with SessionLocal() as session:
            full = await session.get(ShotGraphic, task.row_id)
            panel = (
                await shot_graphics.add_second_shape_panel(session, full, saved)
                if full is not None
                else None
            )
            if full is None or panel is None:
                await store.fail_job(session, job_id, "The attempt this job was made for is gone.")
                return
            panel.input_job_id = job_id
            full.last_error = None
            full.failed_outright = False
            panel_render = await shot_graphics.queue_render(session, panel)
            full_render = await shot_graphics.queue_render(session, full)
            output = {
                "calls": calls,
                "checks": saved["checks"],
                "usage": usage,
                "shot_graphic_id": panel.id,
                "render_job_id": panel_render.id,
                "full_shot_graphic_id": full.id,
                "full_render_job_id": full_render.id,
                "seconds": round(time.monotonic() - started, 1),
            }
            if not await store.finish_job(session, job_id, output):
                await session.rollback()
                return
            await session.commit()
        _logger.info(
            "job %d: shot component written for both sizes (%d characters, repairs=%d), usage=%s",
            job_id,
            len(saved["code"]),
            saved["checks"]["repairs"],
            usage,
        )


def _size_of(resolved: dict[str, Any]) -> list[int]:
    return [int(resolved["width"]), int(resolved["height"])]
