"""`/api/lab/sound-kit`: the sound kit, one shared library of short sound takes by role
(SND-004, `app/services/sound_kit.py`).

- `GET /lab/sound-kit` answers everything the Sound kit screen shows in one call: each role with
  its target and counts, every take with its player URL, check and facts, and every source with
  where it stands. It also queues the slicing of a recording whose slicing never started.
- `POST /lab/sound-kit/batches` starts a generate batch: `calls` Stable Audio 3 runs on the GPU
  server for one role. The screen shows the number of calls and asks before it sends this.
- `POST /lab/sound-kit/app-takes` copies the projects' graphic sound effect takes in as swish
  candidates. No GPU call.
- `PATCH /lab/sound-kit/takes/{take_id}` keeps or puts back one take.
- `DELETE /lab/sound-kit/takes/{take_id}` drops one take: its row and its file are deleted for good.

The answers never return ORM objects.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, status
from pydantic import BaseModel, ConfigDict, Field

from app.api.errors import ErrorResponse
from app.api.jobs import JobSummary, job_summary
from app.db.models import Job
from app.db.session import SessionDep
from app.jobs import dispatcher, store
from app.jobs.store import JobRow
from app.services import music_models, sound_kit, sound_kit_audio
from app.services.storage import Storage, get_storage, media_url

router = APIRouter()
StorageDep = Annotated[Storage, Depends(get_storage)]

# SQLite integers are 64-bit. Larger numbers cannot exist, and must not reach the database.
_MAX_INT = 2**63 - 1

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "No such take."}}
_INVALID = {
    422: {
        "model": ErrorResponse,
        "description": "The request is not valid, or the GPU server cannot make the sound now.",
    }
}

# The roles of `sound_kit_roles.ROLES`, in its order (a test holds the two together).
Role = Literal["pop", "thump", "tick", "swish_short", "swish", "draw", "shimmer", "riser", "ding"]
RoleKind = Literal["hit", "texture"]
TakeState = Literal["candidate", "kept", "dropped"]
# What the owner sets; dropping is the DELETE route.
SettableState = Literal["candidate", "kept"]
Energy = Literal["soft", "medium", "bold"]
Origin = Literal["generated", "app"]
SourceStatus = Literal["generating", "waiting", "slicing", "done", "failed"]


class KitRoleOut(BaseModel):
    name: Role
    label: str
    kind: RoleKind
    # How many kept takes the role should have.
    target_min: int
    target_max: int
    # The length a take of the role should have, in seconds.
    min_s: float
    max_s: float
    # What the generate form starts from, without the "TrackType: SFX." prefix.
    starter_prompt: str
    # The length of one generated file the form starts from, in seconds.
    default_seconds: float
    kept: int
    candidates: int
    dropped: int
    # At least `target_min` takes are kept.
    target_met: bool


class KitTakeOut(BaseModel):
    id: int
    role: Role
    state: TakeState
    state_at: datetime | None
    # The stored take, already at the kit level, from /media.
    url: str
    source_id: int
    origin: Origin
    # Which hit of its source it is, from 0.
    hit_index: int
    duration_s: float
    # The moment of the take that lands on the frame.
    peak_s: float
    level_lufs: float | None
    true_peak_dbtp: float | None
    # The gain applied to bring it to the kit level.
    gain_db: float
    passed: bool
    # Why it did not pass, in plain words. Empty when it passed.
    problems: list[str]
    # Everything the check measured.
    facts: dict[str, Any]
    # What its source was made from.
    prompt: str | None
    seed: int | None
    energy: Energy | None
    # For a copied graphic sound effect: the project it was made for.
    project_id: int | None
    created_at: datetime


class KitSourceOut(BaseModel):
    id: int
    role: Role
    origin: Origin
    status: SourceStatus
    # Why it failed, or why it gave no takes.
    problem: str | None
    prompt: str | None
    seed: int | None
    requested_s: float | None
    energy: Energy | None
    # The sources of one generate click share it.
    batch_key: str
    takes: int
    # The job working on it now: the GPU run while it is made, then the slicing.
    job: JobSummary | None
    project_id: int | None
    created_at: datetime


class SoundKitOut(BaseModel):
    roles: list[KitRoleOut]
    # Newest first.
    takes: list[KitTakeOut]
    sources: list[KitSourceOut]
    # Something is being made or sliced: the screen polls.
    active: bool
    # The most calls one generate batch may make.
    max_calls_per_batch: int
    # The length limits of one generated file, in seconds.
    min_seconds: float
    max_seconds: float
    # The level every take is brought to (its highest momentary loudness).
    kit_level_lufs: float
    model_label: str


class KitBatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Role
    prompt: str = Field(min_length=1, max_length=sound_kit.PROMPT_MAX_CHARS)
    calls: int = Field(ge=1, le=sound_kit.MAX_CALLS_PER_BATCH)
    seconds: float
    energy: Energy | None = None


class KitBatchOut(BaseModel):
    calls: int
    source_ids: list[int]


class KitCopyOut(BaseModel):
    # How many graphic sound effect takes became swish sources.
    copied: int


class KitTakeStateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    state: SettableState


def _job_out(job: Job | None) -> JobSummary | None:
    if job is None:
        return None
    return job_summary(JobRow(job=job, project_name=store.owner_name(job, None)))


def _source_out(view: sound_kit.SourceView) -> KitSourceOut:
    source = view.source
    job = view.slice_job if view.status in ("slicing", "done") else view.run_job
    if view.status == "failed" and view.slice_job is not None:
        job = view.slice_job
    return KitSourceOut(
        id=source.id,
        role=source.role,  # type: ignore[arg-type]  # the database CHECK holds the roles
        origin=source.origin,  # type: ignore[arg-type]  # the database CHECK holds the two
        status=view.status,
        problem=view.problem,
        prompt=source.prompt,
        seed=source.seed,
        requested_s=source.requested_s,
        energy=source.energy,  # type: ignore[arg-type]  # the database CHECK holds the three
        batch_key=source.batch_key,
        takes=view.takes,
        job=_job_out(job),
        project_id=view.project_id,
        created_at=source.created_at,
    )


def _take_out(view: sound_kit.TakeView, projects: dict[int, int | None]) -> KitTakeOut:
    take = view.take
    source = view.source
    return KitTakeOut(
        id=take.id,
        role=take.role,  # type: ignore[arg-type]  # the database CHECK holds the roles
        state=take.state,  # type: ignore[arg-type]  # the database CHECK holds the three
        state_at=take.state_at,
        url=media_url(take.path),
        source_id=source.id,
        origin=source.origin,  # type: ignore[arg-type]  # the database CHECK holds the two
        hit_index=take.hit_index,
        duration_s=take.duration_s,
        peak_s=take.peak_s,
        level_lufs=take.level_lufs,
        true_peak_dbtp=take.true_peak_dbtp,
        gain_db=take.gain_db,
        passed=view.passed,
        problems=view.problems,
        facts=sound_kit.facts_of(take),
        prompt=source.prompt,
        seed=source.seed,
        energy=source.energy,  # type: ignore[arg-type]  # the database CHECK holds the three
        project_id=projects.get(source.id),
        created_at=take.created_at,
    )


def _role_out(view: sound_kit.RoleView) -> KitRoleOut:
    role = view.role
    return KitRoleOut(
        name=role.name,  # type: ignore[arg-type]  # the roles module holds the same names
        label=role.label,
        kind=role.kind,
        target_min=role.target_min,
        target_max=role.target_max,
        min_s=role.min_s,
        max_s=role.max_s,
        starter_prompt=role.starter_prompt,
        default_seconds=role.default_seconds,
        kept=view.kept,
        candidates=view.candidates,
        dropped=view.dropped,
        target_met=view.target_met,
    )


def _refused(exc: sound_kit.SoundKitError) -> HTTPException:
    if isinstance(exc, sound_kit.SoundKitNotFound):
        return HTTPException(status.HTTP_404_NOT_FOUND, str(exc))
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))


# --- Endpoints -----------------------------------------------------------------------------


@router.get("/lab/sound-kit", response_model=SoundKitOut)
async def get_sound_kit(session: SessionDep) -> SoundKitOut:
    if await sound_kit.settle(session):
        dispatcher.nudge()
    current = await sound_kit.state(session)
    projects = {view.source.id: view.project_id for view in current.sources}
    return SoundKitOut(
        roles=[_role_out(view) for view in current.roles],
        takes=[_take_out(view, projects) for view in current.takes],
        sources=[_source_out(view) for view in current.sources],
        active=current.active,
        max_calls_per_batch=sound_kit.MAX_CALLS_PER_BATCH,
        min_seconds=music_models.MIN_DURATION_S[sound_kit.MODEL] or 0.5,
        max_seconds=music_models.MAX_DURATION_S[sound_kit.MODEL] or 285.0,
        kit_level_lufs=sound_kit_audio.KIT_LEVEL_LUFS,
        model_label=music_models.label(sound_kit.MODEL),
    )


@router.post(
    "/lab/sound-kit/batches",
    response_model=KitBatchOut,
    status_code=status.HTTP_202_ACCEPTED,
    responses=_INVALID,
)
async def start_sound_kit_batch(body: KitBatchIn, session: SessionDep) -> KitBatchOut:
    """Starts `calls` Stable Audio 3 runs on the GPU server for one role, a seed each. Each
    recording is sliced into takes when it is stored. Only sent after the owner confirmed the
    number of calls.
    """
    try:
        sources = await sound_kit.start_batch(
            session,
            role=body.role,
            prompt=body.prompt,
            calls=body.calls,
            seconds=body.seconds,
            energy=body.energy,
        )
    except sound_kit.SoundKitError as exc:
        raise _refused(exc) from exc
    dispatcher.nudge()
    return KitBatchOut(calls=len(sources), source_ids=[source.id for source in sources])


@router.post(
    "/lab/sound-kit/app-takes",
    response_model=KitCopyOut,
    status_code=status.HTTP_202_ACCEPTED,
)
async def copy_sound_kit_app_takes(session: SessionDep) -> KitCopyOut:
    """Copies every passed graphic sound effect take of the projects in as a swish source, once
    each, and queues its slicing. No GPU call.
    """
    copied = await sound_kit.copy_app_takes(session)
    if copied:
        dispatcher.nudge()
    return KitCopyOut(copied=copied)


@router.patch(
    "/lab/sound-kit/takes/{take_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**_NOT_FOUND, **_INVALID},
)
async def set_sound_kit_take_state(
    take_id: Annotated[int, Path(ge=1, le=_MAX_INT)],
    body: KitTakeStateIn,
    session: SessionDep,
) -> None:
    """Keeps or puts back one take. A take that failed its checks can be kept too."""
    try:
        await sound_kit.set_state(session, take_id, body.state)
    except sound_kit.SoundKitError as exc:
        raise _refused(exc) from exc


@router.delete(
    "/lab/sound-kit/takes/{take_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**_NOT_FOUND},
)
async def delete_sound_kit_take(
    take_id: Annotated[int, Path(ge=1, le=_MAX_INT)],
    session: SessionDep,
    storage: StorageDep,
) -> None:
    """Drops one take for good: its row and its file are deleted. It cannot be undone."""
    try:
        await sound_kit.delete_take(session, storage, take_id)
    except sound_kit.SoundKitError as exc:
        raise _refused(exc) from exc
