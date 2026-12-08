"""The `write_thumbnail_ideas` job: a language model writes one thumbnail idea from the owner's
hint, or a set of four, from the script of the video, a short description of it, the people who
may appear and the places that may appear. Code checks them
(`services/thumbnail_idea_writer.py`). The model reads text only: no frame of a render and no
photo is sent (YTF-006).

There are up to two calls. The first reads the script and finds the hooks: what would make the
viewer press play, each tagged with a strategy of the click playbook. A run for one idea skips it
when `services/thumbnail_ideas.start_ideas` copied the newest hooks onto the job (they are still
current). The second turns the hooks into the ideas, following the owner's hint and whether the
presenter appears, and away from the ideas the owner already has. The script is not sent in the
second call.

`start_ideas` creates the job with a copy of everything it needs, taken when the button was
pressed: `context` (what the model is told about the video, the people and the places),
`looks_of` and `place_ids` (for the checks), `saved_inputs` (the provenance each idea carries),
`count`, `presenter`, `hint`, `existing` and `then`.

The hooks (when found) and the ideas are saved in the same transaction that marks the job
succeeded. When a call fails nothing is saved. Afterwards, as best effort, the prompt of each new
idea is queued (`write_thumbnail_prompt`), which draws it too when `then` is `picture`.

The model is the **story role** (`llm_target.STORY_MODEL_KEY`). A paid job, so the rules in
`jobs/llm_call.py` hold: at most 2 attempts per call, a refusal never retried, every answer
saved the moment it arrives, and a restart does not run it again (`never_rerun`): the owner
asks again with a fresh job. Logs hold the job id, what each attempt did and its token counts,
never the Story Bible, the script, the hint or the answers.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from typing import Any, Final

from app.core.urls import docker_mapped
from app.db.models import Project
from app.db.session import SessionLocal
from app.jobs import dispatcher, llm_call, phase_writer, phases, store
from app.jobs.handlers import JobHandler
from app.providers import llm
from app.services import llm_target
from app.services import thumbnail_idea_writer as writer
from app.services import thumbnail_ideas as ideas_service
from app.services.llm_target import STORY_MODEL_KEY

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = ideas_service.IDEAS_JOB_TYPE
# The longest one call may take: the whole script goes in, and the model thinks before it writes.
# It applies to each of the two calls.
REQUEST_TIMEOUT_S: Final = 600.0

_BAD_INPUT = "This job has no description of the video to read."
_TOO_LONG = "The model's answer was cut off because it reached the token limit."


@dataclass(frozen=True)
class _Task:
    """The job's input, checked."""

    context: dict[str, Any]
    looks_of: dict[str, set[str]]
    place_ids: set[str]
    saved_inputs: dict[str, Any]
    count: int
    presenter: str
    hint: str | None
    existing: list[dict[str, Any]]
    then: str
    # The newest hooks, still current, to reuse: `{id, content}`; None to find them again.
    hooks: dict[str, Any] | None
    choose_when_ready: dict[str, Any] | None


def _read_task(job_input: dict[str, Any]) -> _Task | None:
    """The job's input as a task, or None when it is not complete."""
    context = job_input.get("context")
    looks = job_input.get("looks_of")
    places = job_input.get("place_ids", [])
    saved_inputs = job_input.get("saved_inputs")
    count = job_input.get("count")
    presenter = job_input.get("presenter")
    hint = job_input.get("hint")
    existing = job_input.get("existing", [])
    then = job_input.get("then")
    hooks = job_input.get("hooks")
    choose = job_input.get("choose_when_ready")
    if (
        not isinstance(context, dict)
        or not isinstance(looks, dict)
        or not isinstance(places, list)
        or not isinstance(saved_inputs, dict)
        or count not in writer.COUNTS
        or presenter not in writer.PRESENTER_CHOICES
        or not (hint is None or isinstance(hint, str))
        or not isinstance(existing, list)
        or then not in (ideas_service.THEN_PROMPT, ideas_service.THEN_PICTURE)
        or not (hooks is None or isinstance(hooks, dict))
        or not (choose is None or isinstance(choose, dict))
    ):
        return None
    if hooks is not None and (
        not isinstance(hooks.get("id"), int) or not isinstance(hooks.get("content"), dict)
    ):
        return None
    looks_of: dict[str, set[str]] = {}
    for person, slugs in looks.items():
        if not isinstance(person, str) or not isinstance(slugs, list):
            return None
        looks_of[person] = {slug for slug in slugs if isinstance(slug, str)}
    return _Task(
        context=context,
        looks_of=looks_of,
        place_ids={place for place in places if isinstance(place, str)},
        saved_inputs=saved_inputs,
        count=count,
        presenter=presenter,
        hint=hint or None,
        existing=[item for item in existing if isinstance(item, dict)],
        then=then,
        hooks=hooks,
        choose_when_ready=choose,
    )


def _hooks_reader() -> llm_call.ReadAnswer:
    """Reads the hooks call's answer: the checked hooks, or why the answer cannot be used."""

    def read(result: llm.ChatResult) -> tuple[str | None, dict[str, Any] | None]:
        if result.finish_reason == "length":
            return _TOO_LONG, None
        try:
            answer = writer.parse_answer(result.content)
            hooks = writer.check_hooks(answer)
        except ValueError as exc:
            return str(exc), None
        return None, hooks

    return read


def _ideas_reader(task: _Task, hooks: dict[str, Any]) -> llm_call.ReadAnswer:
    """Reads the ideas call's answer: the checked ideas, or why the answer cannot be used."""

    def read(result: llm.ChatResult) -> tuple[str | None, list[dict[str, Any]] | None]:
        if result.finish_reason == "length":
            return _TOO_LONG, None
        try:
            answer = writer.parse_answer(result.content)
            ideas = writer.check_ideas(
                answer,
                task.looks_of,
                task.place_ids,
                hooks,
                count=task.count,
                presenter=task.presenter,
            )
        except ValueError as exc:
            return str(exc), None
        return None, ideas

    return read


class WriteThumbnailIdeasHandler(JobHandler):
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
            project_id = job.project_id
            target = await llm_target.resolve(session, STORY_MODEL_KEY)
            await session.commit()

        task = _read_task(job_input)
        if project_id is None or task is None:
            await self._fail(job_id, _BAD_INPUT)
            return

        await self._phase(job_id, phases.PREPARING_PROMPT)
        job_input.update(
            server_url=docker_mapped(target.base_url),
            endpoint=llm_target.endpoint(target),
            calls_sent={},
        )
        calls: dict[str, Any] = {}
        usage: dict[str, int] = {}

        hooks: dict[str, Any]
        # The id of the reused hooks; None when they are found here (and saved with the ideas).
        reused_hooks_id: int | None = None
        if task.hooks is not None:
            hooks = task.hooks["content"]
            reused_hooks_id = int(task.hooks["id"])
        else:
            hooks_body = writer.build_hooks_request(task.context, model=target.model)
            job_input["calls_sent"] = {
                "hooks": {
                    "instructions_sha256": llm_call.instructions_sha256(hooks_body),
                    "request": hooks_body,
                }
            }
            async with SessionLocal() as session:
                await store.update_input(session, job_id, job_input)

            await self._phase(job_id, phases.FINDING_THUMBNAIL_HOOKS)
            hooks_outcome = await llm_call.ask_model(
                job_id, target, hooks_body, _hooks_reader(), timeout_s=REQUEST_TIMEOUT_S
            )
            if hooks_outcome.value is None:
                await self._fail(
                    job_id,
                    f"What would make people click could not be found: {hooks_outcome.failure}",
                )
                return
            hooks = hooks_outcome.value
            calls["hooks"] = hooks_outcome.record()
            usage.update(hooks_outcome.usage or {})

        ideas_body = writer.build_request(
            task.context,
            hooks,
            model=target.model,
            count=task.count,
            presenter=task.presenter,
            hint=task.hint,
            existing=task.existing,
        )
        sent = dict(job_input["calls_sent"])
        sent["ideas"] = {
            "instructions_sha256": llm_call.instructions_sha256(ideas_body),
            "request": ideas_body,
        }
        job_input["calls_sent"] = sent
        async with SessionLocal() as session:
            await store.update_input(session, job_id, job_input)

        await self._phase(job_id, phases.WRITING_THUMBNAIL_IDEAS)
        outcome = await llm_call.ask_model(
            job_id,
            target,
            ideas_body,
            _ideas_reader(task, hooks),
            timeout_s=REQUEST_TIMEOUT_S,
            keep={"calls": dict(calls)},
        )
        calls["ideas"] = outcome.record()
        for key, count in (outcome.usage or {}).items():
            usage[key] = usage.get(key, 0) + count
        contents: list[dict[str, Any]] | None = outcome.value
        if contents is None:
            await self._fail(job_id, f"The thumbnail ideas could not be written: {outcome.failure}")
            return

        await self._phase(job_id, phases.SAVING_THUMBNAIL_IDEAS)
        async with SessionLocal() as session:
            if reused_hooks_id is None:
                hooks_row = await ideas_service.save_hooks(
                    session,
                    project_id=project_id,
                    job_id=job_id,
                    inputs=task.saved_inputs,
                    content=hooks,
                )
                hooks_id = hooks_row.id
            else:
                hooks_id = reused_hooks_id
            rows = await ideas_service.save_ideas(
                session,
                project_id=project_id,
                job_id=job_id,
                hooks_id=hooks_id,
                request={"hint": task.hint, "presenter": task.presenter, "count": task.count},
                inputs=task.saved_inputs,
                contents=contents,
            )
            idea_ids = [row.id for row in rows]
            output = {
                "calls": calls,
                "usage": usage,
                "hooks_id": hooks_id,
                "idea_ids": idea_ids,
                "seconds": round(time.monotonic() - started, 1),
            }
            if not await store.finish_job(session, job_id, output):
                # The job was cancelled meanwhile: the ideas are not kept.
                await session.rollback()
                return
            await session.commit()

        _logger.info(
            "job %d: %d thumbnail ideas saved for project %d, usage=%s",
            job_id,
            len(idea_ids),
            project_id,
            usage,
        )
        await self._start_prompts(job_id, project_id, idea_ids, task)

    @staticmethod
    async def _start_prompts(
        job_id: int, project_id: int, idea_ids: list[int], task: _Task
    ) -> None:
        """Queues the prompt of each new idea, which draws it too when the run goes as far as the
        picture. Best effort: a failure never fails the ideas (they are stored), and the owner
        can ask for the prompt on the idea.
        """
        then = ideas_service.THEN_PICTURE if task.then == ideas_service.THEN_PICTURE else None
        started = 0
        async with SessionLocal() as session:
            project = await session.get(Project, project_id)
            if project is None:
                await session.commit()
                return
            for idea_id in idea_ids:
                try:
                    idea = await ideas_service.get_idea(session, project, idea_id)
                    await ideas_service.start_prompt(
                        session,
                        project,
                        idea,
                        then=then,
                        choose_when_ready=task.choose_when_ready,
                        refuse_if_busy=False,
                    )
                    started += 1
                except ideas_service.ThumbnailIdeasError as exc:
                    _logger.warning(
                        "job %d: the prompt of idea %d was not started: %s", job_id, idea_id, exc
                    )
                except Exception:
                    _logger.exception(
                        "job %d: the prompt of idea %d could not be started", job_id, idea_id
                    )
            await session.commit()
        if started:
            dispatcher.nudge()

    # --- Small helpers ------------------------------------------------------------------

    @staticmethod
    async def _phase(job_id: int, phase: str) -> None:
        await phase_writer.note(job_id, phase)

    @staticmethod
    async def _fail(job_id: int, message: str) -> None:
        async with SessionLocal() as session:
            await store.fail_job(session, job_id, message)
