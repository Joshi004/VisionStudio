"""`/api/jobs`: every unit of background work (ANALYSIS.md Section 3.3, 4.2, 8).

The Activity page reads these. The answers never return ORM objects. Cancelling and
resubmitting are the only actions: starting work belongs to the resource that owns it
(for example `POST /api/lab/images/runs`).
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Any, Literal, cast

from fastapi import APIRouter, HTTPException, Query, Response, status
from pydantic import BaseModel, Field, computed_field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.errors import ErrorResponse
from app.core import metrics
from app.core import settings as settings_service
from app.db.models import Job
from app.db.session import SessionDep
from app.jobs import dispatcher, handlers, live_status, phases, pools, store
from app.jobs.store import JobActionError, JobRow
from app.providers import video_generator
from app.providers.gpu_server import GpuCallError
from app.services import prompt_view, server_cleanup, story_pipeline

GPU_URL_KEY = "gpu_api_base_url"

router = APIRouter()

JobType = Literal[
    "lab_video",
    "write_lab_video_prompt",
    "lab_voice",
    "lab_image",
    "write_character_look_prompt",
    "write_character_take_prompt",
    "write_story_bible",
    "discover_characters",
    "discover_environments",
    "discover_scenes",
    "define_character",
    "discover_relations",
    "design_voice",
    "write_environment_prompt",
    "define_environment",
    "define_scene",
    "extract_events",
    "resolve_looks_states",
    "synthesize_speech_unit",
    "plan_shots",
    "define_shot",
    "check_shot_continuity",
    "repair_shot_cut",
    "compile_shot_prompt",
    "generate_shot",
    "render_story",
    "check_shot_takes",
    "story_pipeline",
    "check_take_dialogue",
    "select_shot_references",
    "lab_music",
    "write_lab_music_prompt",
    "stage_scene",
    "plan_environment_views",
    "write_environment_view_prompt",
    "write_music_bible",
    "write_music_theme_prompt",
    "write_music_plan",
    "write_music_cue",
    "audit_music_cues",
    "rewrite_music_prompt",
    "write_sound_effect",
    "place_music",
    "preview_music_mix",
    "time_speech_words",
    "write_callout_plan",
    "time_lab_speech_words",
    "render_av_test",
    "write_lab_graphic_brief",
    "write_lab_graphic_template_spec",
    "write_lab_graphic_component",
    "render_lab_graphic",
    "time_lab_graphic_words",
    "write_graphic_theme",
    "write_shot_graphic_brief",
    "write_shot_graphic_component",
    "render_shot_graphic",
    "trace_shot_graphic",
    "trace_lab_graphic",
    "slice_sound_kit",
    "preview_graphic_sounds",
    "describe_photo",
    "render_scene",
    "write_thumbnail_concepts",
    "write_callout_look",
    "write_callout_component",
    "render_callout_preview",
    "time_voice_recording",
    "split_voice_recording",
    "splice_voice_recording",
    "write_chat_reply",
    "write_youtube_draft",
    "publish_youtube",
    "suggest_evidence_claims",
    "write_evidence_brief",
    "import_evidence",
    "render_evidence_clip",
    "transcribe_evidence_clip",
    "suggest_footage_marks",
    "write_footage_brief",
    "import_footage",
    "prepare_footage_file",
    "render_footage_clip",
    "suggest_graphic_suggestions",
    "format_reading_text",
    "write_thumbnail_ideas",
    "write_thumbnail_prompt",
]
JobStatus = Literal["queued", "running", "succeeded", "failed", "cancelled"]
JobProvider = Literal["gpu", "llm", "image", "local"]

# SQLite integers are 64-bit. Larger ids cannot exist, and must not reach the database.
_MAX_JOB_ID = 2**63 - 1

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "No job has this id."}}
_NOT_ALLOWED = {
    409: {"model": ErrorResponse, "description": "The job is not in a state that allows it."}
}


class UploadProgressOut(BaseModel):
    """The file a job is sending now. The bytes are those handed to the connection: through the
    SSH tunnel the last few MB can still be on their way when the bar is full.
    """

    filename: str
    sent_bytes: int
    total_bytes: int
    # Files of this job the server has accepted already, those it already had included.
    files_done: int
    # Of `files_done`, the files the server already held (found by SHA-256): not sent again.
    files_reused: int


class DownloadProgressOut(BaseModel):
    """The result file of a finished server job being fetched. `received_bytes` counts the file
    on disk, the part kept from an earlier try included; `resumed_from` is how many bytes that
    part was (0 for a download from the start). `total_bytes` is 0 when the server did not say.
    """

    received_bytes: int
    total_bytes: int
    resumed_from: int


class JobConnectionOut(BaseModel):
    """The GPU server does not answer for this job. The job's `phase` and `last_checked_at` are
    what the server last confirmed. Kept in memory, so it is gone after a restart.
    """

    message: str
    since: datetime
    last_failed_at: datetime


class JobSummary(BaseModel):
    id: int
    # None for a lab's jobs, which belong to no project (`project_name` then says so).
    project_id: int | None
    project_name: str
    type: JobType
    status: JobStatus
    phase: str | None
    provider: JobProvider
    attempt: int
    error: str | None
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None
    last_checked_at: datetime | None
    can_cancel: bool
    can_resubmit: bool
    # A finished GPU job whose files and logs are still on the server (the Activity page's purge).
    can_purge: bool
    # Only for a queued or running job, and only while there is something to say.
    upload: UploadProgressOut | None = None
    download: DownloadProgressOut | None = None
    connection: JobConnectionOut | None = None
    # SCN-002. The GPU server's priority for the job, from 1 (most urgent) to 10 (what the server
    # uses when none is sent). None for a job that is not on the server or sent none.
    server_priority: int | None = None
    # Why the server holds the job back (`gpu_server.QUEUE_STATES`), only while the server has
    # it queued and said so at the last check.
    queue_state: str | None = None

    @computed_field  # type: ignore[prop-decorator]
    @property
    def stage(self) -> phases.JobStage:
        """The step the job is in, worked out from `status` and `phase` (`phases.stage_of`)."""
        return phases.stage_of(self.status, self.phase)


class JobDetail(JobSummary):
    provider_job_id: str | None
    # The exact request and the provider's answer, as stored (DATABASE_STRUCTURE.md Section 5).
    input: Any
    output: Any
    result_asset_id: int | None


def _live(
    job: Job,
) -> tuple[UploadProgressOut | None, DownloadProgressOut | None, JobConnectionOut | None]:
    """What `live_status` knows about an active job: its upload, the download of its result,
    and its trouble reaching the GPU server. The upload is only shown while the job is in a step
    that sends files, and the download while it fetches its result.
    """
    if job.status not in ("queued", "running"):
        return None, None, None
    stage = phases.stage_of(job.status, job.phase)
    upload = None
    state = live_status.upload_of(job.id)
    if state is not None and stage in ("uploading", "waiting_to_upload"):
        upload = UploadProgressOut(
            filename=state.filename,
            sent_bytes=state.sent_bytes,
            total_bytes=state.total_bytes,
            files_done=state.files_done,
            files_reused=state.files_reused,
        )
    download = None
    received = (
        live_status.download_of(job.provider_job_id)
        if stage == "fetching_result" and job.provider_job_id
        else None
    )
    if received is not None:
        download = DownloadProgressOut(
            received_bytes=received.received_bytes,
            total_bytes=received.total_bytes,
            resumed_from=received.resumed_from,
        )
    problem = live_status.problem_of(job.id, needs_gpu=job.provider == "gpu")
    connection = (
        None
        if problem is None
        else JobConnectionOut(
            message=problem.message, since=problem.since, last_failed_at=problem.last_failed_at
        )
    )
    return upload, download, connection


def _server_view(job: Job) -> tuple[int | None, str | None]:
    """The server's priority for a job and why it is queued: what the server last said about
    the job (`output.remote`), else the priority in the request that was sent (`input.body`).
    """
    output = job.output if isinstance(job.output, dict) else {}
    remote = output.get("remote")
    remote = remote if isinstance(remote, dict) else {}
    priority = remote.get("priority")
    if isinstance(priority, bool) or not isinstance(priority, int):
        recorded = job.input if isinstance(job.input, dict) else {}
        body = recorded.get("body")
        priority = body.get("priority") if isinstance(body, dict) else None
    if isinstance(priority, bool) or not isinstance(priority, int):
        priority = None
    state = remote.get("queue_state")
    queue_state = state if job.status in ("queued", "running") and isinstance(state, str) else None
    return priority, queue_state


def job_summary(row: JobRow) -> JobSummary:
    job = row.job
    upload, download, connection = _live(job)
    server_priority, queue_state = _server_view(job)
    return JobSummary(
        id=job.id,
        project_id=job.project_id,
        project_name=row.project_name,
        # The database CHECK constraints keep these to the allowed values.
        type=cast(JobType, job.type),
        status=cast(JobStatus, job.status),
        phase=job.phase,
        provider=cast(JobProvider, job.provider),
        attempt=job.attempt,
        error=job.error,
        created_at=job.created_at,
        started_at=job.started_at,
        finished_at=job.finished_at,
        last_checked_at=job.last_checked_at,
        can_cancel=store.can_cancel(job),
        can_resubmit=store.can_resubmit(job),
        can_purge=server_cleanup.can_purge(job),
        upload=upload,
        download=download,
        connection=connection,
        server_priority=server_priority,
        queue_state=queue_state,
    )


def job_detail(row: JobRow) -> JobDetail:
    job: Job = row.job
    return JobDetail(
        **job_summary(row).model_dump(),
        provider_job_id=job.provider_job_id,
        input=job.input,
        output=job.output,
        result_asset_id=job.result_asset_id,
    )


async def _load_row(session: AsyncSession, job_id: int) -> JobRow:
    row = None
    if 1 <= job_id <= _MAX_JOB_ID:
        row = await store.get_job_row(session, job_id)
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Job {job_id} does not exist.")
    return row


@router.get(
    "/jobs",
    response_model=list[JobSummary],
    responses={
        422: {
            "model": ErrorResponse,
            "description": "A value breaks a rule, or `project_id` and `no_project` are both set.",
        }
    },
)
async def list_jobs(
    session: SessionDep,
    response: Response,
    project_id: Annotated[int | None, Query(ge=1, le=_MAX_JOB_ID)] = None,
    no_project: Annotated[
        bool, Query(description="Only the jobs of the labs, which belong to no project.")
    ] = False,
    job_status: Annotated[
        list[JobStatus] | None,
        Query(alias="status", description="Only jobs with one of these statuses (repeat it)."),
    ] = None,
    job_type: Annotated[
        list[JobType] | None,
        Query(alias="type", description="Only jobs of one of these types (repeat it)."),
    ] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[JobSummary]:
    """Jobs, newest first: all of them, or only those that match the filters (one project or
    the labs, any of some statuses, any of some types); `limit` jobs from `offset`.
    The header `X-Total-Count` is how many jobs match in all, not only on this page.
    """
    if project_id is not None and no_project:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Give a project or no_project, not both.",
        )
    response.headers["X-Total-Count"] = str(
        await store.count_jobs(
            session,
            project_id=project_id,
            no_project=no_project,
            statuses=job_status,
            types=job_type,
        )
    )
    rows = await store.list_jobs(
        session,
        project_id=project_id,
        no_project=no_project,
        statuses=job_status,
        types=job_type,
        limit=limit,
        offset=offset,
    )
    return [job_summary(row) for row in rows]


class PoolTypeCount(BaseModel):
    """What one kind of job is using in a pool right now."""

    type: JobType
    running: int
    queued: int


class ModelCapacity(BaseModel):
    """One model family of the remote server: its own limit, and what it has now."""

    model: str
    label: str
    # The setting, counted in jobs. 0 means the family has no limit of its own.
    limit: int
    running: int
    queued: int


class PoolCapacity(BaseModel):
    """One of the two shared pools: how many jobs may run in it, and what is in it now."""

    pool: Literal["gpu", "paid_api"]
    label: str
    # The setting. Running jobs are never stopped when it is lowered, so `running` can be
    # above it for a while.
    limit: int
    # How many jobs are running, and how many of the `limit` they count for. Every job counts as
    # one, so both numbers are the same.
    running: int
    slots_used: int
    queued: int
    # Only the kinds of job that have a job running or queued in the pool.
    by_type: list[PoolTypeCount]
    # The GPU server's pool only: the model families that have a limit or a job running or
    # queued. Empty for the paid API.
    models: list[ModelCapacity]


class JobCapacity(BaseModel):
    pools: list[PoolCapacity]


class SeriesStats(BaseModel):
    """The recent samples of one measurement: how many, the median, the 90th percentile and the
    largest. Seconds for names ending in `_s`, plain numbers otherwise.
    """

    count: int
    p50: float
    p90: float
    max: float


class JobDiagnostics(BaseModel):
    """How the scheduler is doing, from the last `window_s` seconds (`app/core/metrics.py`).
    Kept in memory, so it starts empty after a restart.
    """

    window_s: int
    series: dict[str, SeriesStats]
    counters: dict[str, int]


# Registered before `/jobs/{job_id}`, which would take "diagnostics" for a job id.
@router.get("/jobs/diagnostics", response_model=JobDiagnostics)
async def get_diagnostics() -> JobDiagnostics:
    """Timings of the dispatcher, the pipeline run and the database pool, and the time jobs
    wait before they start. Read-only, and costs no database read.
    """
    return JobDiagnostics.model_validate(metrics.summary())


# Registered before `/jobs/{job_id}`, which would take "capacity" for a job id.
@router.get("/jobs/capacity", response_model=JobCapacity)
async def get_capacity(session: SessionDep) -> JobCapacity:
    """The GPU server's and the paid inference API's shared slots: the limit, how many jobs
    are running and waiting for a slot in each, and which kinds of job they are.
    """
    limits = await pools.shared_limits(session)
    qwen38_keys = await pools.qwen38_model_keys(session)
    active = [(job, handlers.get_handler(job.type)) for job in await store.active_jobs(session)]

    by_type: dict[str, dict[str, PoolTypeCount]] = {pool: {} for pool in limits}
    for job, handler in sorted(active, key=lambda pair: pair[0].type):
        pool = job.type if handler is None else pools.job_pool(job, handler, qwen38_keys)
        if pool not in by_type:
            continue  # a local job is in no shared pool
        entry = by_type[pool].setdefault(
            job.type, PoolTypeCount(type=cast(JobType, job.type), running=0, queued=0)
        )
        if job.status == "running":
            entry.running += 1
        else:
            entry.queued += 1

    jobs_running = pools.jobs_in_use(
        [(job, handler) for job, handler in active if job.status == "running"], qwen38_keys
    )

    # The model families of the GPU server, in the order the settings page lists them.
    model_limits = await pools.model_limits(session)
    running_by_model = pools.jobs_by_model(
        [(job, handler) for job, handler in active if job.status == "running"], qwen38_keys
    )
    queued_by_model = pools.jobs_by_model(
        [(job, handler) for job, handler in active if job.status != "running"], qwen38_keys
    )
    models = [
        ModelCapacity(
            model=model,
            label=pools.MODEL_LABELS[model],
            limit=limit,
            running=running_by_model[model],
            queued=queued_by_model[model],
        )
        for model, limit in model_limits.items()
        if limit > 0 or running_by_model[model] > 0 or queued_by_model[model] > 0
    ]

    return JobCapacity(
        pools=[
            PoolCapacity(
                pool=cast(Literal["gpu", "paid_api"], pool),
                label=pools.POOL_LABELS[pool],
                limit=limit,
                running=sum(entry.running for entry in by_type[pool].values()),
                slots_used=jobs_running[pool],
                queued=sum(entry.queued for entry in by_type[pool].values()),
                by_type=list(by_type[pool].values()),
                models=models if pool == pools.GPU_POOL else [],
            )
            for pool, limit in limits.items()
        ]
    )


@router.get("/jobs/{job_id}", response_model=JobDetail, responses=_NOT_FOUND)
async def get_job(job_id: int, session: SessionDep) -> JobDetail:
    return job_detail(await _load_row(session, job_id))


class PromptMessageOut(BaseModel):
    role: str
    content: str


class MediaRequestOut(BaseModel):
    endpoint: str | None
    prompt: str
    seed: int | None
    width: int | None
    height: int | None
    num_frames: int | None
    pictures: int
    audios: int


class JobPromptOut(BaseModel):
    """The prompt a job sent to a model, as it was stored (PHASE-038). `kind` is `none` for a
    job that sent nothing to a model.
    """

    job_id: int
    type: JobType
    kind: Literal["llm", "video", "image", "none"]
    model: str | None
    # The call's other settings (the token limit, the reasoning effort, the answer format).
    settings: dict[str, str | int | float | bool]
    messages: list[PromptMessageOut]
    # What the model answered, after the stage's checks (what was stored).
    answer: Any | None
    # The last answer that could not be used, as the model wrote it.
    unusable_answer: str | None
    # What the user asked for in their own words, when the call was made from feedback.
    feedback: str | None
    media: MediaRequestOut | None


@router.get("/jobs/{job_id}/prompt", response_model=JobPromptOut, responses=_NOT_FOUND)
async def get_job_prompt(job_id: int, session: SessionDep) -> JobPromptOut:
    """The prompt behind what a job made: the messages sent to the language model, or the prompt
    and numbers sent to the video or image model. Only what the job stored is returned.
    """
    job = (await _load_row(session, job_id)).job
    view = prompt_view.view_of(job.input, job.output)
    return JobPromptOut(
        job_id=job.id,
        type=cast(JobType, job.type),
        kind=view.kind,
        model=view.model,
        settings=view.settings,
        messages=[PromptMessageOut(role=m.role, content=m.content) for m in view.messages],
        answer=view.answer,
        unusable_answer=view.unusable_answer,
        feedback=view.feedback,
        media=(
            MediaRequestOut(
                endpoint=view.media.endpoint,
                prompt=view.media.prompt,
                seed=view.media.seed,
                width=view.media.width,
                height=view.media.height,
                num_frames=view.media.num_frames,
                pictures=view.media.pictures,
                audios=view.media.audios,
            )
            if view.media is not None
            else None
        ),
    )


async def _cancel_on_server(base_url: str, provider_job_id: str) -> dict[str, Any]:
    """Asks the GPU server to stop a job. What it answers, whatever it says, is recorded.

    "Whatever it says" means an answer: the job is unknown (404), or the request was refused.
    No answer at all (no connection, a server error, a busy server) raises 503 and the job is
    left as it is, because cancelling here while the job keeps running there would waste a GPU.
    """
    try:
        return (await video_generator.cancel(base_url, provider_job_id)).to_json()
    except GpuCallError as exc:
        if exc.kind in ("not_found", "rejected", "bad_answer"):
            return {"cancelled": False, "error": str(exc)}
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "The remote server did not answer, so the job was not cancelled. Try again.",
        ) from exc


@router.post(
    "/jobs/{job_id}/cancel",
    response_model=JobDetail,
    responses={
        **_NOT_FOUND,
        **_NOT_ALLOWED,
        503: {
            "model": ErrorResponse,
            "description": "The remote server did not answer the cancel, so nothing changed.",
        },
    },
)
async def cancel_job(job_id: int, session: SessionDep) -> JobDetail:
    """Cancels a job that has not started, one the GPU server no longer knows, a running
    image or video job (which is cancelled on the GPU server first), or a story pipeline run
    (which also cancels the jobs it made that have not started).
    """
    job = (await _load_row(session, job_id)).job
    was_not_found = store.is_not_found(job)

    remote_answer: dict[str, Any] | None = None
    if store.can_cancel(job) and store.needs_remote_cancel(job):
        base_url = await settings_service.get_str(session, GPU_URL_KEY)
        provider_job_id = job.provider_job_id
        await session.commit()  # end the read before the call
        if provider_job_id is not None:
            remote_answer = await _cancel_on_server(base_url, provider_job_id)

    try:
        await store.cancel_job(session, job_id)
    except JobActionError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc

    # Stopping a story pipeline run also cancels the jobs it made that have not started, so a
    # stopped run leaves no paid work waiting. A job that is already running finishes.
    if job.type == store.PIPELINE_RUN_TYPE:
        await story_pipeline.cancel_queued_children(session, job)

    # A job that was still uploading may have been submitted while it was being cancelled.
    # Its start notices (`mark_submitted` fails) and cancels it too; this covers the other order.
    after = (await _load_row(session, job_id)).job
    if (
        remote_answer is None
        and not was_not_found
        and after.provider_job_id is not None
        and after.type in store.REMOTE_CANCEL_TYPES
    ):
        base_url = await settings_service.get_str(session, GPU_URL_KEY)
        provider_job_id = after.provider_job_id
        await session.commit()
        try:
            remote_answer = (await video_generator.cancel(base_url, provider_job_id)).to_json()
        except GpuCallError as exc:
            remote_answer = {"cancelled": False, "error": str(exc)}

    if remote_answer is not None:
        await store.merge_output(session, job_id, {"cancel": remote_answer})
    dispatcher.nudge()
    return job_detail(await _load_row(session, job_id))


@router.post(
    "/jobs/{job_id}/resubmit",
    response_model=JobDetail,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_NOT_ALLOWED},
)
async def resubmit_job(job_id: int, session: SessionDep) -> JobDetail:
    """Queues a job the remote server does not know again, as a new attempt."""
    await _load_row(session, job_id)
    try:
        await store.resubmit_job(session, job_id)
    except JobActionError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    dispatcher.nudge()
    return job_detail(await _load_row(session, job_id))


_MAX_PURGE_JOBS = 100


class PurgeJobsRequest(BaseModel):
    job_ids: list[Annotated[int, Field(ge=1, le=_MAX_JOB_ID)]] = Field(
        min_length=1, max_length=_MAX_PURGE_JOBS
    )


class JobPurgeOut(BaseModel):
    job_id: int
    outcome: Literal["purged", "already_gone", "skipped", "failed"]
    message: str


class PurgeJobsResponse(BaseModel):
    results: list[JobPurgeOut]


@router.post("/jobs/purge", response_model=PurgeJobsResponse)
async def purge_jobs(body: PurgeJobsRequest, session: SessionDep) -> PurgeJobsResponse:
    """Deletes finished GPU jobs on the server: their output, logs and the uploads no other job
    uses. This cannot be undone, and it never touches the app's own files. The answer says what
    happened to each job; a job that cannot be purged is skipped with the reason, and when the
    server does not answer the rest are not tried. Nothing else purges a job by itself.
    """
    results = await server_cleanup.purge_jobs(session, body.job_ids)
    return PurgeJobsResponse(
        results=[
            JobPurgeOut(job_id=item.job_id, outcome=item.outcome, message=item.message)
            for item in results
        ]
    )
