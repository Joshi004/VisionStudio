"""Job helpers: every change to a `job` row goes through here (ANALYSIS.md Section 3.3, 4.2).

Rules that hold throughout:

- Each helper changes a row with a conditional UPDATE that names the status the row must
  be in. If something else changed the row first (a Cancel, for example), the UPDATE
  matches nothing and the helper returns False instead of overwriting that change.
- Each helper commits, except `finish_job`: its caller commits it together with the result
  rows, so a job is never "succeeded" without its result.
- To change a JSON column, a new object is assigned (Phase 1 decision).
- No transaction is held across a network call. Callers read, commit, call out, then write.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Iterable
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, cast

from sqlalchemy import CursorResult, func, literal, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Job, Project
from app.db.types import UTCDateTime, utcnow
from app.jobs import phases

if TYPE_CHECKING:
    from app.jobs.handlers import PollRecord

_logger = logging.getLogger(__name__)

ACTIVE_STATUSES = ("queued", "running")
ERROR_MAX_CHARS = 4000

# What the Activity page calls the owner of a job that belongs to no project (the Video lab,
# or for a speech the Voice lab, or for an image on the GPU server the Image lab).
NO_PROJECT_NAME = "Video lab"
VOICE_LAB_NAME = "Voice lab"
IMAGE_LAB_NAME = "Image lab"
CHARACTER_LAB_NAME = "Character lab"
MUSIC_LAB_NAME = "Music lab"
GRAPHICS_LAB_NAME = "Graphics lab"
TEXT_LAB_NAME = "Text lab"
SOUND_KIT_NAME = "Sound kit"

# The job types of the Graphics lab (GFX-002 made them, one phase writes each handler).
GRAPHICS_LAB_JOB_TYPES = frozenset(
    {
        "write_lab_graphic_brief",
        "write_lab_graphic_template_spec",
        "write_lab_graphic_component",
        "render_lab_graphic",
        "time_lab_graphic_words",
        "trace_lab_graphic",
        # A project's graphic previews belong to their project: only a lab render's has no
        # project (SND-006).
        "preview_graphic_sounds",
    }
)

# Job types that can be cancelled while they run, because the server has a cancel for them.
REMOTE_CANCEL_TYPES = frozenset({"lab_video", "lab_image", "generate_shot", "lab_music"})

# The job of one run of the whole story pipeline (PHASE-030). It does no work of its own, only
# starts the jobs of the stages, so stopping it is always safe.
PIPELINE_RUN_TYPE = "story_pipeline"

# One backend process, so a module lock is enough to make "create, unless one is active" atomic.
_create_lock = asyncio.Lock()


class JobActionError(Exception):
    """An action on a job that is refused. The message is meant to be shown to the user."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@dataclass(frozen=True)
class JobRow:
    """A job with the names the Activity page shows next to it."""

    job: Job
    project_name: str


def can_cancel(job: Job) -> bool:
    """A job that has not started, one the server no longer knows, a run of the story pipeline,
    or (for the types that have a cancel on the server) a running one that is not yet fetching
    its result.
    """
    if job.status == "queued" or is_not_found(job):
        return True
    if job.status == "running" and job.type == PIPELINE_RUN_TYPE:
        return True
    return (
        job.status == "running"
        and job.type in REMOTE_CANCEL_TYPES
        and job.phase not in phases.FINISHING_PHASES
    )


def needs_remote_cancel(job: Job) -> bool:
    """Is there a job on the server to cancel? Only a running job of a type the server can
    cancel, that has been submitted, and that the server still knows.
    """
    return (
        job.status == "running"
        and job.type in REMOTE_CANCEL_TYPES
        and job.provider_job_id is not None
        and not is_not_found(job)
    )


def can_resubmit(job: Job) -> bool:
    return is_not_found(job)


def priority_of(job: Job) -> int:
    """How early the dispatcher starts a queued job among the others: a higher number goes
    first, and jobs with the same number go in the order they were made. A job that has no
    `input.priority` (nearly all of them) is 0. The clips of shots that other shots continue
    have one (`services/shot_takes._chain_priority`).
    """
    recorded = job.input if isinstance(job.input, dict) else {}
    value = recorded.get("priority")
    return value if isinstance(value, int) and not isinstance(value, bool) else 0


def is_not_found(job: Job) -> bool:
    return job.status == "running" and job.phase == phases.NOT_FOUND


def _drop_buffered_phase(job_id: int) -> None:
    """A phase is being written now, so one still waiting in `phase_writer` is older and must
    not overwrite it when it is flushed. (Imported here: `phase_writer` imports this module.)
    """
    from app.jobs import phase_writer

    phase_writer.discard(job_id)


async def _update(
    session: AsyncSession, job_id: int, expected: tuple[str, ...], **values: Any
) -> bool:
    """UPDATE the row only while it is in one of the `expected` statuses. No commit."""
    if "phase" in values:
        _drop_buffered_phase(job_id)
    statement = (
        update(Job)
        .where(Job.id == job_id, Job.status.in_(expected))
        .values(**values)
        .execution_options(synchronize_session=False)
    )
    result = cast(CursorResult[Any], await session.execute(statement))
    return result.rowcount == 1


def _same_target(job: Job, input: dict[str, Any], dedupe_key: str | None) -> bool:
    """Whether an active job is the one a new job would repeat: any of its type, or (with a
    `dedupe_key`) the one whose input has the same value under that key.
    """
    if dedupe_key is None:
        return True
    return isinstance(job.input, dict) and job.input.get(dedupe_key) == input.get(dedupe_key)


async def create_job(
    session: AsyncSession,
    *,
    project_id: int | None,
    type: str,
    provider: str,
    input: dict[str, Any],
    commit: bool = True,
    dedupe: bool = True,
    dedupe_key: str | None = None,
) -> tuple[Job, bool]:
    """Creates a queued job, unless one of this type is already active for the project.
    Returns `(job, created)`: the existing job when it was not created.

    This is what makes two quick clicks on one button create one job (Section 3.3).

    `dedupe_key` is for a job type that runs once per item of a project (one per character, in
    PHASE-009): an active job only counts as the same when its `input[dedupe_key]` equals this
    job's, so two characters run side by side while two presses on one character make one job.
    Without it, any active job of the type for the project is the same job.

    `project_id` is None for a lab's jobs, which belong to no project. They pass
    `dedupe=False`: each click is a paid run of its own (two runs of one prompt with another
    seed, or of one prompt on both models, are what the lab is for), so none is merged into
    an earlier one.

    With `commit=False` the job is only flushed, so a caller can create several jobs in one
    transaction and commit them together.
    """
    async with _create_lock:
        if dedupe:
            statement = (
                select(Job)
                .where(
                    Job.project_id.is_(None)
                    if project_id is None
                    else Job.project_id == project_id,
                    Job.type == type,
                    Job.status.in_(ACTIVE_STATUSES),
                )
                .order_by(Job.id)
                .execution_options(populate_existing=True)
            )
            active = (await session.execute(statement)).scalars().all()
            existing = next(
                (job for job in active if _same_target(job, input, dedupe_key)),
                None,
            )
            if existing is not None:
                if commit:
                    await session.commit()
                return existing, False

        job = Job(
            project_id=project_id,
            type=type,
            status="queued",
            phase=phases.WAITING_TO_START,
            provider=provider,
            input=input,
            attempt=1,
        )
        session.add(job)
        if commit:
            await session.commit()
        else:
            await session.flush()
    _logger.info("job %d created: type=%s project=%s", job.id, type, project_id)
    return job, True


async def claim(session: AsyncSession, job_id: int) -> bool:
    """queued -> running. False when the job is no longer queued (it was cancelled)."""
    claimed = await _update(
        session,
        job_id,
        ("queued",),
        status="running",
        phase=phases.STARTING,
        started_at=func.coalesce(Job.started_at, literal(utcnow(), UTCDateTime())),
    )
    await session.commit()
    return claimed


async def set_phase(
    session: AsyncSession, job_id: int, phase: str, *, status: str, commit: bool = True
) -> None:
    """Changes the phase of a job in `status`. Writes nothing when it is already that phase.
    With `commit=False` the caller commits, so it can change many jobs in one transaction.
    """
    _drop_buffered_phase(job_id)
    statement = (
        update(Job)
        .where(
            Job.id == job_id,
            Job.status == status,
            or_(Job.phase.is_(None), Job.phase != phase),
        )
        .values(phase=phase)
        .execution_options(synchronize_session=False)
    )
    await session.execute(statement)
    if commit:
        await session.commit()


async def set_phases(session: AsyncSession, phases_by_job: dict[int, str], *, status: str) -> None:
    """`set_phase` for many jobs, all in `status`, in one transaction."""
    for job_id, phase in phases_by_job.items():
        await set_phase(session, job_id, phase, status=status, commit=False)
    await session.commit()


async def mark_submitted(
    session: AsyncSession, job_id: int, provider_job_id: str, input: dict[str, Any]
) -> bool:
    """Saves the server's job id and the exact request, right after the submit succeeded."""
    saved = await _update(
        session,
        job_id,
        ("running",),
        provider_job_id=provider_job_id,
        input=input,
        phase=phases.QUEUED_ON_CLUSTER,
        last_checked_at=utcnow(),
    )
    await session.commit()
    if saved:
        _logger.info("job %d submitted: provider_job_id=%s", job_id, provider_job_id)
    return saved


async def update_input(session: AsyncSession, job_id: int, input: dict[str, Any]) -> bool:
    """Replaces the `input` of a running job with the exact request, before it is sent."""
    saved = await _update(session, job_id, ("running",), input=input)
    await session.commit()
    return saved


async def record_output(session: AsyncSession, job_id: int, output: dict[str, Any]) -> bool:
    """Saves what a running job has so far (for a paid call: the answer, at once). The final
    `output` is written by `finish_job`, which replaces this.
    """
    saved = await _update(session, job_id, ("running",), output=output)
    await session.commit()
    return saved


async def save_progress(
    session: AsyncSession,
    job_id: int,
    *,
    phase: str,
    output: dict[str, Any],
    provider_job_id: str | None = None,
) -> bool:
    """Saves where a long-running job is (a story pipeline run): its phase and output, in one
    UPDATE, and notes that it was checked. `provider_job_id`, when given, is the marker that
    makes the dispatcher check the job every tick. It is not an id on any server.

    Does not commit: the caller commits it together with what the run did in the same step.
    False means the job is no longer running (it was cancelled): the caller rolls back.
    """
    values: dict[str, Any] = {"phase": phase, "output": output, "last_checked_at": utcnow()}
    if provider_job_id is not None:
        values["provider_job_id"] = provider_job_id
    return await _update(session, job_id, ("running",), **values)


async def record_poll(
    session: AsyncSession,
    job_id: int,
    phase: str,
    output: dict[str, Any] | None = None,
) -> None:
    """Notes that the server was asked about a running job, and what it said. `output`, when
    given, replaces the job's output (a clip job keeps the server's progress there).
    """
    values: dict[str, Any] = {"phase": phase, "last_checked_at": utcnow()}
    if output is not None:
        values["output"] = output
    await _update(session, job_id, ("running",), **values)
    await session.commit()


async def record_polls(session: AsyncSession, records: Iterable[PollRecord]) -> None:
    """`record_poll` for every poll of one dispatcher tick, in one transaction. A job that is no
    longer running (it was cancelled while the tick polled) is left alone, as in `record_poll`.
    """
    checked_at = utcnow()
    for record in records:
        values: dict[str, Any] = {"phase": record.phase, "last_checked_at": checked_at}
        if record.output is not None:
            values["output"] = record.output
        await _update(session, record.job_id, ("running",), **values)
    await session.commit()


async def merge_output(session: AsyncSession, job_id: int, values: dict[str, Any]) -> None:
    """Adds keys to the output of a job that has finished (succeeded, failed or cancelled):
    what the cleanup or the cancel on the server answered. A new object is assigned.
    """
    job = await _load(session, job_id)
    if job is None or job.status in ACTIVE_STATUSES:
        await session.commit()
        return
    merged = {**(job.output if isinstance(job.output, dict) else {}), **values}
    await _update(session, job_id, ("succeeded", "failed", "cancelled"), output=merged)
    await session.commit()


async def requeue(
    session: AsyncSession, job_id: int, phase: str, *, next_attempt: bool = False
) -> bool:
    """running -> queued, forgetting the server's job id so the next start submits afresh."""
    values: dict[str, Any] = {"status": "queued", "phase": phase, "provider_job_id": None}
    if next_attempt:
        values["attempt"] = Job.attempt + 1
    requeued = await _update(session, job_id, ("running",), **values)
    await session.commit()
    if requeued:
        _logger.info("job %d queued again: %s", job_id, phase)
    return requeued


async def finish_job(
    session: AsyncSession,
    job_id: int,
    output: dict[str, Any],
    result_asset_id: int | None = None,
) -> bool:
    """running -> succeeded. Flushes but does not commit: the caller commits it together
    with the rows the job produced. False means the job was no longer running.
    """
    finished = await _update(
        session,
        job_id,
        ("running",),
        status="succeeded",
        phase=phases.DONE,
        output=output,
        result_asset_id=result_asset_id,
        error=None,
        finished_at=utcnow(),
    )
    await session.flush()
    return finished


async def fail_job(session: AsyncSession, job_id: int, error: str) -> bool:
    """queued or running -> failed, with the reason shown to the user."""
    failed = await _update(
        session,
        job_id,
        ACTIVE_STATUSES,
        status="failed",
        phase=phases.FAILED,
        error=error[:ERROR_MAX_CHARS],
        finished_at=utcnow(),
    )
    await session.commit()
    if failed:
        _logger.info("job %d failed: %s", job_id, error[:200].replace("\n", " "))
    return failed


async def _load(session: AsyncSession, job_id: int) -> Job | None:
    statement = select(Job).where(Job.id == job_id).execution_options(populate_existing=True)
    return (await session.execute(statement)).scalars().first()


async def cancel_job(session: AsyncSession, job_id: int) -> Job:
    """Cancels a job that has not started, one the server no longer knows, or a running image
    or video job (the caller cancels it on the server first, see `needs_remote_cancel`).

    Any other running job cannot be cancelled: a speech is already on the GPU server (its
    cancel is not built), and a call to the language model cannot be taken back.
    """
    job = await _load(session, job_id)
    if job is None:
        raise JobActionError(404, f"Job {job_id} does not exist.")
    if not can_cancel(job):
        if job.status == "running" and job.phase in phases.FINISHING_PHASES:
            message = (
                "The result has been made and is being downloaded and checked, so it can no "
                "longer be cancelled. Wait a moment and refresh."
            )
        elif job.status == "running" and job.provider == "gpu":
            message = "This job is already running on the remote server and cannot be cancelled."
        elif job.status == "running":
            message = "This job is already running and cannot be cancelled."
        else:
            message = f"This job has already finished ({job.status})."
        raise JobActionError(409, message)

    cancelled = await _update(
        session,
        job_id,
        ("queued", "running"),
        status="cancelled",
        phase=phases.CANCELLED,
        finished_at=utcnow(),
    )
    await session.commit()
    job = await _load(session, job_id)
    if not cancelled or job is None or job.status != "cancelled":
        raise JobActionError(
            409, "The job changed while it was being cancelled. Refresh and try again."
        )
    _logger.info("job %d cancelled", job_id)
    return job


async def resubmit_job(session: AsyncSession, job_id: int) -> Job:
    """Queues a job the server does not know again, with the next attempt number."""
    job = await _load(session, job_id)
    if job is None:
        raise JobActionError(404, f"Job {job_id} does not exist.")
    if not can_resubmit(job):
        raise JobActionError(
            409, "Only a job that is not found on the server can be submitted again."
        )

    requeued = await _update(
        session,
        job_id,
        ("running",),
        status="queued",
        phase=phases.WAITING_TO_START,
        provider_job_id=None,
        attempt=Job.attempt + 1,
        error=None,
    )
    await session.commit()
    job = await _load(session, job_id)
    if not requeued or job is None:
        raise JobActionError(
            409, "The job changed while it was being resubmitted. Refresh and try again."
        )
    _logger.info("job %d resubmitted: attempt %d", job_id, job.attempt)
    return job


async def get_job(session: AsyncSession, job_id: int) -> Job | None:
    return await _load(session, job_id)


async def latest_job(session: AsyncSession, project_id: int, type: str) -> Job | None:
    """The newest job of a type for a project, whatever its status."""
    statement = (
        select(Job)
        .where(Job.project_id == project_id, Job.type == type)
        .order_by(Job.id.desc())
        .limit(1)
        .execution_options(populate_existing=True)
    )
    return (await session.execute(statement)).scalars().first()


async def waiting_job_count(session: AsyncSession) -> int:
    """GPU jobs that are waiting because the GPU API changed or is not approved (the banner)."""
    statement = select(func.count(Job.id)).where(
        Job.status == "queued",
        Job.provider == "gpu",
        Job.phase.like(f"{phases.PAUSED_PREFIX}%"),
    )
    return int((await session.execute(statement)).scalar_one())


async def active_jobs(session: AsyncSession) -> list[Job]:
    """Every queued and running job (for the pool counts the Activity page shows: which pool a
    language-model job is in, and how many slots a job takes, depend on the job itself).
    """
    statement = (
        select(Job).where(Job.status.in_(ACTIVE_STATUSES)).execution_options(populate_existing=True)
    )
    return list((await session.execute(statement)).scalars().all())


def owner_name(job: Job, project_name: str | None) -> str:
    """The project's name, or the lab the job belongs to when it has no project."""
    if project_name:
        return project_name
    if job.type == "lab_voice":
        return VOICE_LAB_NAME
    if job.type in (
        "write_character_look_prompt",
        "write_character_take_prompt",
        "describe_photo",
    ):
        return CHARACTER_LAB_NAME
    if job.type in ("lab_music", "write_lab_music_prompt"):
        return MUSIC_LAB_NAME
    if job.type in GRAPHICS_LAB_JOB_TYPES:
        return GRAPHICS_LAB_NAME
    if job.type == "write_chat_reply":
        return TEXT_LAB_NAME
    if job.type == "slice_sound_kit":
        return SOUND_KIT_NAME
    return IMAGE_LAB_NAME if job.type == "lab_image" else NO_PROJECT_NAME


def _rows_statement() -> Any:
    return (
        select(Job, Project.name)
        .outerjoin(Project, Project.id == Job.project_id)
        .execution_options(populate_existing=True)
    )


def _apply_filters(
    statement: Any,
    *,
    project_id: int | None,
    no_project: bool,
    statuses: Iterable[str] | None,
    types: Iterable[str] | None,
) -> Any:
    """Narrows a statement over `Job` to the jobs the Activity page asked for. A filter that is
    not given (None or empty) leaves the jobs as they are. The list and the count both use it,
    so the total always matches the list.
    """
    if project_id is not None:
        statement = statement.where(Job.project_id == project_id)
    if no_project:
        statement = statement.where(Job.project_id.is_(None))
    if statuses:
        statement = statement.where(Job.status.in_(list(statuses)))
    if types:
        statement = statement.where(Job.type.in_(list(types)))
    return statement


async def list_jobs(
    session: AsyncSession,
    *,
    project_id: int | None,
    limit: int,
    offset: int = 0,
    no_project: bool = False,
    statuses: Iterable[str] | None = None,
    types: Iterable[str] | None = None,
) -> list[JobRow]:
    """Jobs with their project names, newest first. `no_project` keeps only the jobs of the
    labs; `statuses` and `types` keep only jobs with one of those values.
    """
    statement = _rows_statement().order_by(Job.id.desc()).limit(limit).offset(offset)
    statement = _apply_filters(
        statement,
        project_id=project_id,
        no_project=no_project,
        statuses=statuses,
        types=types,
    )
    result = await session.execute(statement)
    return [JobRow(job=job, project_name=owner_name(job, name)) for job, name in result.all()]


async def count_jobs(
    session: AsyncSession,
    *,
    project_id: int | None,
    no_project: bool = False,
    statuses: Iterable[str] | None = None,
    types: Iterable[str] | None = None,
) -> int:
    """How many jobs there are that `list_jobs` would find with the same filters, whatever
    the page.
    """
    statement = select(func.count()).select_from(Job)
    statement = _apply_filters(
        statement,
        project_id=project_id,
        no_project=no_project,
        statuses=statuses,
        types=types,
    )
    return (await session.execute(statement)).scalar_one()


async def get_job_row(session: AsyncSession, job_id: int) -> JobRow | None:
    result = await session.execute(_rows_statement().where(Job.id == job_id))
    row = result.first()
    if row is None:
        return None
    job, name = row
    return JobRow(job=job, project_name=owner_name(job, name))
