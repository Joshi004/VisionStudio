"""Reading text: a scene's take text laid out as Markdown, so a person can read it aloud while
recording (the `format_reading_text` job).

The take text of a scene is one unbroken flow. A language model adds layout only: a line break
where a short pause goes, a blank line where a longer pause goes, and `**bold**` on a word to
stress. It never changes a word, because the recording is matched to the script word for word
afterwards. `check_answer` enforces that: with the `**` marks and the whitespace removed, the
answer must hold exactly the words of the original, in the same order.

Nothing is stored apart from the job. `job.input` holds the scene id, the text and its SHA-256;
`job.output.markdown` holds the answer. `ensure` finds the newest job for the same scene and the
same text, so each version of a scene's text is paid for once, and a job that failed is only
started again when the caller asks for it (`retry`).
"""

from __future__ import annotations

import hashlib
import logging
import re
from dataclasses import dataclass
from typing import Any, Final, Literal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Job, Project
from app.jobs import store
from app.services import speech_synthesis

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = "format_reading_text"

# The text is a few hundred words at most, so the answer is short. Hidden reasoning is billed as
# output and counts in this limit, so it leaves room to think.
MAX_TOKENS: Final = 24000
REASONING_EFFORT: Final = "low"

NOT_RECORDED: Final = (
    "This explainer's voice is generated. Choose Recorded voice in the project settings first."
)
NO_TEXT: Final = "This scene has no speech to read."

_SYSTEM_PROMPT = """\
You lay out the script of a video narration so a person can read it aloud while recording. \
The text arrives as one unbroken flow. You add layout only, and you never change the words.

Rules:
- Keep every word, every punctuation mark and the order of the words exactly as given. Do not \
add, remove, reorder, respell or rephrase anything. Do not add headings, lists, quotes, labels, \
emoji, symbols or notes.
- Start a new line where the reader takes a short breath: at a comma, a clause boundary or a \
natural phrase break. Keep each line short enough to read in one breath.
- Leave a blank line where the reader pauses longer: at the end of a sentence or a thought.
- Put `**` around a word or two only where the speaker should lean on it. Use it sparingly, at \
most a few times in a paragraph.
- Use no other Markdown.
- Answer with the laid-out text only, with no introduction and no code fence."""

_FENCE = re.compile(r"\A```[a-zA-Z]*\n(.*?)\n?```\Z", re.DOTALL)


@dataclass(frozen=True)
class ReadingTextState:
    """Where the reading text of one scene stands. `markdown` is set when `status` is `ready`,
    `error` when it is `failed`.
    """

    scene_id: str
    status: Literal["ready", "working", "failed"]
    markdown: str | None
    error: str | None
    job_id: int | None


class ReadingTextError(Exception):
    """The scene cannot have a reading text. The message is meant for the user."""


def text_sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def build_request(text: str, *, model: str) -> dict[str, Any]:
    """The exact request body sent to the language model (`model` is its name). It is stored on
    the job (`job.input.request`).
    """
    return {
        "model": model,
        "messages": [
            {"role": "system", "content": _SYSTEM_PROMPT},
            {"role": "user", "content": "Lay out this text for reading:\n\n" + text},
        ],
        "max_tokens": MAX_TOKENS,
        "stream": True,
        # Without this the stream carries no token counts, which the job records.
        "stream_options": {"include_usage": True},
        "reasoning_effort": REASONING_EFFORT,
    }


def check_answer(original: str, content: str) -> str:
    """The model's answer as Markdown. Raises ValueError, with a message fit for the model and the
    user, when it is empty or its words differ from `original`.
    """
    markdown = content.strip()
    fenced = _FENCE.match(markdown)
    if fenced is not None:
        markdown = fenced.group(1).strip()
    if not markdown:
        raise ValueError("The answer was empty.")

    expected = original.split()
    found = markdown.replace("**", "").split()
    if found == expected:
        return markdown
    for position, (want, got) in enumerate(zip(expected, found, strict=False)):
        if want != got:
            raise ValueError(
                f"The words changed at word {position + 1}: the original has '{want}' and the "
                f"answer has '{got}'. Keep every word exactly as given."
            )
    if len(found) < len(expected):
        raise ValueError(
            f"The answer stops after {len(found)} of {len(expected)} words. Keep every word."
        )
    raise ValueError(
        f"The answer has {len(found) - len(expected)} extra words. Add no words, only layout."
    )


async def scene_text(session: AsyncSession, project: Project, scene_id: str) -> str:
    """The take text of this scene now: what the person reads. Raises ReadingTextError."""
    if not speech_synthesis.is_recorded(project):
        raise ReadingTextError(NOT_RECORDED)
    current = await speech_synthesis.state(session, project)
    if current.blocked_reason is not None:
        raise ReadingTextError(current.blocked_reason)
    scene = next((item for item in current.scenes if item.scene.item["id"] == scene_id), None)
    if scene is None:
        raise ReadingTextError(f"There is no scene '{scene_id}' in the newest list of scenes.")
    if scene.take is None or not scene.take.text.strip():
        raise ReadingTextError(NO_TEXT)
    return scene.take.text


async def _newest_job(
    session: AsyncSession, project_id: int, scene_id: str, sha256: str
) -> Job | None:
    """The newest job that formats this scene's text, whatever it is doing."""
    statement = (
        select(Job)
        .where(
            Job.project_id == project_id,
            Job.type == JOB_TYPE,
            Job.input["scene_id"].as_string() == scene_id,
            Job.input["text_sha256"].as_string() == sha256,
        )
        .order_by(Job.id.desc())
        .limit(1)
        .execution_options(populate_existing=True)
    )
    return (await session.execute(statement)).scalars().first()


def _markdown_of(job: Job) -> str | None:
    output = job.output
    markdown = output.get("markdown") if isinstance(output, dict) else None
    return markdown if isinstance(markdown, str) and markdown.strip() else None


def _state_of(scene_id: str, job: Job) -> ReadingTextState:
    if job.status in store.ACTIVE_STATUSES:
        return ReadingTextState(scene_id, "working", None, None, job.id)
    if job.status == "succeeded":
        markdown = _markdown_of(job)
        if markdown is not None:
            return ReadingTextState(scene_id, "ready", markdown, None, job.id)
        return ReadingTextState(scene_id, "failed", None, "The job left no text.", job.id)
    message = job.error or ("The job was cancelled." if job.status == "cancelled" else None)
    return ReadingTextState(
        scene_id, "failed", None, message or "The text could not be laid out.", job.id
    )


async def ensure(
    session: AsyncSession, project: Project, scene_id: str, *, retry: bool = False
) -> tuple[ReadingTextState, bool]:
    """The reading text of one scene for its current text, and whether a job was just queued
    (the caller then nudges the dispatcher).

    A saved answer or a running job for this text is returned as it is. A job that failed is
    returned too, unless `retry` is set: a failure is never paid for again by itself. Raises
    ReadingTextError. Commits.
    """
    text = await scene_text(session, project, scene_id)
    sha256 = text_sha256(text)
    existing = await _newest_job(session, project.id, scene_id, sha256)
    if existing is not None:
        state = _state_of(scene_id, existing)
        if state.status != "failed" or not retry:
            await session.commit()
            return state, False

    job, created = await store.create_job(
        session,
        project_id=project.id,
        type=JOB_TYPE,
        provider="llm",
        input={"scene_id": scene_id, "text": text, "text_sha256": sha256},
        dedupe_key="scene_id",
    )
    if created:
        _logger.info("job %d: reading text queued for a scene (%d characters)", job.id, len(text))
    return ReadingTextState(scene_id, "working", None, None, job.id), created
