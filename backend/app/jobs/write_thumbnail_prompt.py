"""The `write_thumbnail_prompt` job: a language model turns one thumbnail idea into the prompt the
image model draws it from (`services/thumbnail_prompt_writer.py`), and code checks it.

`services/thumbnail_ideas.start_prompt` creates the job with a copy of everything it needs:
`idea_id`, `context` (the video, the picture's shape, the idea, the person with their look and the
place), `person_name` (for the check), `saved_inputs` (what the prompt version records), `then`,
and the owner's note with the earlier prompt when there is one. One prompt job of an idea runs at
a time; the prompts of different ideas run side by side.

The prompt is saved as the idea's next version in the same transaction that marks the job
succeeded; when the call fails nothing is saved. When `then` is `picture`, the prompt is drawn
afterwards (`services/thumbnails.start_picture`), as best effort: a failure there never fails the
prompt, and the owner can press Draw.

The model is the **image-prompt role** (`llm_target.IMAGE_PROMPT_MODEL_KEY`). A paid job, so the
rules in `jobs/llm_call.py` hold: at most 2 attempts, a refusal never retried, every answer saved
the moment it arrives, and a restart does not run it again (`never_rerun`). Logs hold the job id,
what each attempt did and its token counts, never the idea, the note or the answer.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from typing import Any, Final

from app.core.urls import docker_mapped
from app.db.models import Project, ThumbnailIdea
from app.db.session import SessionLocal
from app.jobs import dispatcher, llm_call, phase_writer, phases, store
from app.jobs.handlers import JobHandler
from app.providers import llm
from app.services import llm_target, thumbnails, user_feedback
from app.services import thumbnail_ideas as ideas_service
from app.services import thumbnail_prompt_writer as writer
from app.services.llm_target import IMAGE_PROMPT_MODEL_KEY

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = ideas_service.PROMPT_JOB_TYPE
REQUEST_TIMEOUT_S: Final = 300.0

_BAD_INPUT = "This job has no thumbnail idea to write a prompt for."
_NO_IDEA = "The thumbnail idea is gone, so its prompt was not saved."
_TOO_LONG = "The model's answer was cut off because it reached the token limit."


@dataclass(frozen=True)
class _Task:
    """The job's input, checked."""

    idea_id: int
    context: dict[str, Any]
    person_name: str | None
    saved_inputs: dict[str, Any]
    then: str | None
    feedback: user_feedback.Feedback | None
    choose_when_ready: dict[str, Any] | None


def _read_task(job_input: dict[str, Any]) -> _Task | None:
    """The job's input as a task, or None when it is not complete."""
    idea_id = job_input.get(ideas_service.PROMPT_DEDUPE_KEY)
    context = job_input.get("context")
    person_name = job_input.get("person_name")
    saved_inputs = job_input.get("saved_inputs", {})
    then = job_input.get("then")
    choose = job_input.get("choose_when_ready")
    if (
        not isinstance(idea_id, int)
        or isinstance(idea_id, bool)
        or not isinstance(context, dict)
        or not (person_name is None or isinstance(person_name, str))
        or not isinstance(saved_inputs, dict)
        or then not in (None, ideas_service.THEN_PICTURE)
        or not (choose is None or isinstance(choose, dict))
    ):
        return None
    ok, feedback = user_feedback.read(job_input.get("feedback"))
    if not ok:
        return None
    return _Task(
        idea_id=idea_id,
        context=context,
        person_name=person_name,
        saved_inputs=saved_inputs,
        then=then,
        feedback=feedback,
        choose_when_ready=choose,
    )


def _reader(person_name: str | None) -> llm_call.ReadAnswer:
    """Reads the answer: the checked prompt, or why the answer cannot be used."""

    def read(result: llm.ChatResult) -> tuple[str | None, str | None]:
        if result.finish_reason == "length":
            return _TOO_LONG, None
        try:
            return None, writer.read_answer(result.content, person_name)
        except ValueError as exc:
            return str(exc), None

    return read


class WriteThumbnailPromptHandler(JobHandler):
    job_type = JOB_TYPE
    provider = "llm"
    restart_rule = "never_rerun"
    model_key = IMAGE_PROMPT_MODEL_KEY

    async def start(self, job_id: int) -> None:
        started = time.monotonic()
        async with SessionLocal() as session:
            job = await store.get_job(session, job_id)
            if job is None or job.status != "running" or not isinstance(job.input, dict):
                await session.commit()
                return
            job_input: dict[str, Any] = dict(job.input)
            project_id = job.project_id
            target = await llm_target.resolve(session, IMAGE_PROMPT_MODEL_KEY)
            await session.commit()

        task = _read_task(job_input)
        if project_id is None or task is None:
            await self._fail(job_id, _BAD_INPUT)
            return

        await self._phase(job_id, phases.PREPARING_PROMPT)
        body = writer.build_request(task.context, model=target.model, feedback=task.feedback)
        job_input.update(
            server_url=docker_mapped(target.base_url),
            endpoint=llm_target.endpoint(target),
            instructions_sha256=llm_call.instructions_sha256(body),
            request=body,
        )
        async with SessionLocal() as session:
            await store.update_input(session, job_id, job_input)

        await self._phase(job_id, phases.WRITING_THUMBNAIL_PROMPT)
        outcome = await llm_call.ask_model(
            job_id, target, body, _reader(task.person_name), timeout_s=REQUEST_TIMEOUT_S
        )
        text: str | None = outcome.value
        if text is None:
            await self._fail(job_id, f"The image prompt could not be written: {outcome.failure}")
            return

        await self._phase(job_id, phases.SAVING_THUMBNAIL_PROMPT)
        async with SessionLocal() as session:
            idea = await session.get(ThumbnailIdea, task.idea_id)
            if idea is None or idea.project_id != project_id:
                await store.fail_job(session, job_id, _NO_IDEA)
                return
            row = await ideas_service.save_prompt(
                session,
                idea=idea,
                source=ideas_service.SOURCE_AI,
                job_id=job_id,
                inputs=task.saved_inputs,
                text=text,
            )
            prompt_id = row.id
            output = {
                "call": outcome.record(),
                "usage": outcome.usage,
                "prompt_id": prompt_id,
                "version": row.version,
                "seconds": round(time.monotonic() - started, 1),
            }
            if not await store.finish_job(session, job_id, output):
                # The job was cancelled meanwhile: the prompt is not kept.
                await session.rollback()
                return
            await session.commit()

        _logger.info(
            "job %d: thumbnail prompt saved for idea %d, usage=%s",
            job_id,
            task.idea_id,
            outcome.usage,
        )
        if task.then == ideas_service.THEN_PICTURE:
            await self._draw(job_id, project_id, task, prompt_id)

    @staticmethod
    async def _draw(job_id: int, project_id: int, task: _Task, prompt_id: int) -> None:
        """Starts the picture of the new prompt. Best effort: the prompt is stored either way."""
        try:
            async with SessionLocal() as session:
                project = await session.get(Project, project_id)
                idea = await session.get(ThumbnailIdea, task.idea_id)
                if project is None or idea is None:
                    await session.commit()
                    return
                await thumbnails.start_picture(
                    session, project, idea, prompt_id, choose_when_ready=task.choose_when_ready
                )
        except thumbnails.ThumbnailError as exc:
            _logger.warning("job %d: the thumbnail picture was not started: %s", job_id, exc)
            return
        except Exception:
            _logger.exception("job %d: the thumbnail picture could not be started", job_id)
            return
        dispatcher.nudge()

    # --- Small helpers ------------------------------------------------------------------

    @staticmethod
    async def _phase(job_id: int, phase: str) -> None:
        await phase_writer.note(job_id, phase)

    @staticmethod
    async def _fail(job_id: int, message: str) -> None:
        async with SessionLocal() as session:
            await store.fail_job(session, job_id, message)
