"""The `format_reading_text` job: a language model lays out one scene's take text as Markdown, so
a person can read it aloud while recording (`services/reading_text.py`).

`job.input` holds `scene_id`, `text` and `text_sha256`. The answer is on `job.output.markdown`,
and nothing is saved anywhere else. The answer is only accepted when it holds exactly the words
of the text, so layout is all the model can change.

It is a paid call, so the rules of `jobs/llm_call.py` hold: at most 2 attempts (the second is
told why the first answer was refused), a refusal (HTTP 400, 401, 403, 404, 422) is never
retried, the answer is saved the moment it arrives, and a restart does not run it again
(`never_rerun`). The model is the one that writes the scene descriptions
(`DESCRIPTION_MODEL_KEY`, GLM-5.3 by default). Logs hold the job id and token counts, never the
text or the answer.
"""

from __future__ import annotations

import logging
import time
from typing import Any, Final

from app.core.urls import docker_mapped
from app.db.session import SessionLocal
from app.jobs import llm_call, phase_writer, phases, store
from app.jobs.handlers import JobHandler
from app.providers import llm
from app.services import llm_target
from app.services import reading_text as writer
from app.services.llm_target import DESCRIPTION_MODEL_KEY

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = writer.JOB_TYPE
REQUEST_TIMEOUT_S: Final = 300.0

_BAD_INPUT = "This job does not hold the text to lay out."
_TOO_LONG = "The model's answer was cut off because it reached the token limit."


def _read(original: str) -> llm_call.ReadAnswer:
    def read(result: llm.ChatResult) -> tuple[str | None, str | None]:
        if result.finish_reason == "length":
            return _TOO_LONG, None
        try:
            return None, writer.check_answer(original, result.content)
        except ValueError as exc:
            return str(exc), None

    return read


class FormatReadingTextHandler(JobHandler):
    job_type = JOB_TYPE
    provider = "llm"
    restart_rule = "never_rerun"
    model_key = DESCRIPTION_MODEL_KEY

    async def start(self, job_id: int) -> None:
        started = time.monotonic()
        async with SessionLocal() as session:
            job = await store.get_job(session, job_id)
            if job is None or job.status != "running" or not isinstance(job.input, dict):
                await session.commit()
                return
            job_input: dict[str, Any] = dict(job.input)
            target = await llm_target.resolve(session, DESCRIPTION_MODEL_KEY)
            await session.commit()

        text = job_input.get("text")
        if not isinstance(text, str) or not text.strip():
            await self._fail(job_id, _BAD_INPUT)
            return

        await phase_writer.note(job_id, phases.PREPARING_PROMPT)
        body = writer.build_request(text, model=target.model)
        job_input.update(
            instructions_sha256=llm_call.instructions_sha256(body),
            server_url=docker_mapped(target.base_url),
            endpoint=llm_target.endpoint(target),
            request=body,
        )
        async with SessionLocal() as session:
            await store.update_input(session, job_id, job_input)

        outcome = await llm_call.ask_model(
            job_id, target, body, _read(text), timeout_s=REQUEST_TIMEOUT_S
        )
        markdown: str | None = outcome.value
        if markdown is None:
            await self._fail(job_id, f"The text could not be laid out: {outcome.failure}")
            return

        output = {
            **outcome.record(),
            "content": None,
            "markdown": markdown,
            "seconds": round(time.monotonic() - started, 1),
        }
        async with SessionLocal() as session:
            if not await store.finish_job(session, job_id, output):
                await session.rollback()
                return
            await session.commit()
        _logger.info("job %d: reading text laid out, usage=%s", job_id, outcome.usage)

    @staticmethod
    async def _fail(job_id: int, message: str) -> None:
        async with SessionLocal() as session:
            await store.fail_job(session, job_id, message)
