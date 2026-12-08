"""`/api/projects/{project_id}/graphic-briefs`: the briefs of the graphic shots of a continuous
explainer (EXG-004).

- `GET ...` answers everything the board panel shows for the stage in one call: each scene's
  graphic shots with their words, the sentences around them, where the newest brief stands (and
  why it is out of date), the newest job and the brief itself. "Out of date" is worked out on
  every read.
- `POST .../{scene_id}/{shot_id}/run` starts the `write_shot_graphic_brief` job of one shot: one
  model call writes the brief. The body may hold `feedback`, the owner's note on the newest brief,
  and `then_make`, the versions the job makes once the brief is saved (**Redo…**, REV-008).
- Each scene also lists its graphic **overlays** (OVL-004): the words the owner suggested a graphic
  for. `POST .../{scene_id}/overlays/{overlay_id}/run` writes the brief of one, the same way.
- `POST .../{scene_id}/{shot_id}/manual` (and `.../overlays/{overlay_id}/manual`) saves the
  owner's edit of the newest brief as the next version (REV-007), checked like the model's, and
  may then start new attempts of the versions named in `then_make`.

The rows and the job are made by `app/services/shot_graphic_briefs.py`. The answers never return
ORM objects.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Any, Literal, cast

from fastapi import APIRouter, HTTPException, Path, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.environment_links import DiscoveryId
from app.api.errors import ErrorResponse
from app.api.jobs import JobStatus
from app.api.projects import load_project
from app.db.models import Project, ShotGraphicBrief
from app.db.session import SessionDep
from app.jobs import dispatcher
from app.services import shot_graphic_briefs, shot_graphics, user_feedback

router = APIRouter()

# The id of an overlay in its scene: its first and last word in the take, counted from 1
# (`graphic_overlays.Overlay.overlay_id`). Checked here so a stray value never reaches a service.
OverlayId = Annotated[str, Path(pattern=r"^[1-9][0-9]*-[1-9][0-9]*$", max_length=20)]

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "No such project."}}
_INVALID = {
    422: {
        "model": ErrorResponse,
        "description": "Not a continuous explainer with graphics on, the Story Bible is missing, "
        "the scene's shots are not planned and current, the shot is not a graphic shot, or the "
        "note cannot be used.",
    }
}

Status = Literal["none", "writing", "ready", "failed", "out_of_date"]
Kind = Literal["kpi", "comparison", "trend", "process", "list", "statement", "concept"]
Unit = Literal["usd", "inr", "percent", "points", "multiple", "count", "none"]
Scale = Literal["none", "thousand", "lakh", "million", "crore", "billion", "trillion"]
Op = Literal["pct_change", "difference", "ratio", "sum"]
Engine = Literal["generated_component", "remotion_blocks"]

_CONFLICT = {
    409: {
        "model": ErrorResponse,
        "description": "The newest brief is no longer the version that was edited.",
    }
}
_INVALID_EDIT = {
    422: {
        "model": ErrorResponse,
        "description": "The brief cannot be edited now (see the run's refusals, or a brief job "
        "is waiting or running), there is no brief, the edit breaks a rule of the briefs (the "
        "checker's sentence), or it changes nothing.",
    }
}


# --- What the brief holds --------------------------------------------------------------------


class BriefFactOut(BaseModel):
    id: str
    label: str
    value: float
    unit: Unit
    scale: Scale
    said_as: str


class BriefDerivedOut(BaseModel):
    id: str
    label: str
    op: Op
    of: list[str]


class BriefBeatOut(BaseModel):
    id: str
    phrase: str
    shows: str
    refs: list[str]
    # The second the beat starts, counted from the start of the shot. None when it cannot be
    # worked out.
    at_s: float | None


class BriefContent(BaseModel):
    kind: Kind
    intent: str
    visual_brief: str
    facts: list[BriefFactOut]
    derived: list[BriefDerivedOut]
    beats: list[BriefBeatOut]


class BriefOut(BaseModel):
    id: int
    version: int
    source: Literal["ai", "manual"]
    job_id: int | None
    created_at: datetime
    # The owner's note this version was made with, or None.
    feedback: str | None
    content: BriefContent


class BriefJobOut(BaseModel):
    """The newest `write_shot_graphic_brief` job of the shot, whatever its status."""

    id: int
    status: JobStatus
    phase: str | None
    error: str | None


class GraphicShotOut(BaseModel):
    id: str
    description: str
    # The shot's words and where it sits in the scene's take, in seconds.
    spoken_text: str
    start_s: float
    end_s: float
    # The sentences around the shot that a number may be said in, as the take reads now. Empty
    # when the take is not ready.
    words_before: str
    words_after: str
    status: Status
    # One sentence for each thing the newest brief was built from that has changed.
    reasons: list[str]
    # Why the newest job made no brief newer than the newest one, or None.
    last_error: str | None
    can_run: bool
    blocked_reason: str | None
    job: BriefJobOut | None
    brief: BriefOut | None


class GraphicBriefOverlayOut(GraphicShotOut):
    """A graphic over words the owner suggested a graphic for (OVL-004), read like a graphic shot.
    `id` is `{first}-{last}`, `description` says it has no planner, `spoken_text` is its words and
    `start_s` and `end_s` are its place on the scene's clock, in seconds."""

    suggestion_id: str
    # The shots it is laid over.
    shot_ids: list[str]
    # The owner's note on the suggested graphic (REV-009), None when there is none.
    note: str | None


class GraphicBriefSceneOut(BaseModel):
    id: str
    index: int | None
    title: str
    blocked_reason: str | None
    shots: list[GraphicShotOut]
    overlays: list[GraphicBriefOverlayOut]


class GraphicBriefsState(BaseModel):
    scenes: list[GraphicBriefSceneOut]
    # Why no brief can be written yet (or at all for this project), or None.
    blocked_reason: str | None
    # False for a story and for an explainer with graphics off.
    wanted: bool


class GraphicBriefRun(BaseModel):
    job_id: int


class GraphicBriefRunIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # The owner's note on the newest brief. `user_feedback.clean` checks it again.
    feedback: str | None = Field(default=None, max_length=user_feedback.MAX_CHARS)
    # The versions the job makes once the brief is saved, one new attempt each with the note
    # (**Redo…**, REV-008; a paid call each).
    then_make: list[Engine] | None = Field(default=None, max_length=2)


class GraphicBriefManualIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # The whole brief as edited: kind, intent, visual_brief, facts, derived, beats. Kept as an
    # object here on purpose: `check_answer` checks it and answers in sentences for the user.
    content: dict[str, Any]
    # The version the owner edited; refused (409) when it is no longer the newest.
    base_version: int = Field(ge=1)
    # The versions to make from the saved brief at once, one new attempt each (a paid call each).
    then_make: list[Engine] | None = Field(default=None, max_length=2)


class GraphicBriefManualOut(BaseModel):
    brief: BriefOut
    # The jobs started for `then_make`, and why a version could not be started (the brief is
    # saved either way).
    then_make_jobs: list[int]
    then_make_error: str | None


# --- Mapping ---------------------------------------------------------------------------------


def brief_out(row: ShotGraphicBrief, beat_times: dict[str, float]) -> BriefOut:
    """One version of a brief, with the second each beat starts (`beat_times`, by beat id). The
    Graphics step maps the briefs its attempts were drawn from with it too (REV-004)."""
    content: dict[str, Any] = dict(row.content)
    beats = [{**beat, "at_s": beat_times.get(beat["id"])} for beat in content.get("beats", [])]
    return BriefOut(
        id=row.id,
        version=row.version,
        source=cast(Literal["ai", "manual"], row.source),
        job_id=row.job_id,
        created_at=row.created_at,
        feedback=user_feedback.text_of(row.inputs),
        content=BriefContent.model_validate({**content, "beats": beats}),
    )


def _brief_out(
    entry: shot_graphic_briefs.ShotEntry | shot_graphic_briefs.OverlayEntry,
) -> BriefOut | None:
    return brief_out(entry.row, entry.beat_times) if entry.row is not None else None


def _shot_out(entry: shot_graphic_briefs.ShotEntry) -> GraphicShotOut:
    shot = entry.shot
    return GraphicShotOut(
        id=shot["id"],
        description=shot["description"],
        spoken_text=shot["spoken_text"],
        start_s=shot["start_s"],
        end_s=shot["end_s"],
        **_common_fields(entry),
    )


def _overlay_out(entry: shot_graphic_briefs.OverlayEntry) -> GraphicBriefOverlayOut:
    overlay = entry.overlay
    return GraphicBriefOverlayOut(
        id=overlay.overlay_id,
        description=shot_graphic_briefs.OVERLAY_DESCRIPTION,
        spoken_text=overlay.text,
        start_s=overlay.start_s,
        end_s=overlay.end_s,
        suggestion_id=overlay.suggestion_id,
        shot_ids=list(overlay.shot_ids),
        note=overlay.note,
        **_common_fields(entry),
    )


def _common_fields(
    entry: shot_graphic_briefs.ShotEntry | shot_graphic_briefs.OverlayEntry,
) -> dict[str, Any]:
    """What a shot and an overlay share in the answer: the words around it, where its brief
    stands, its newest job and the brief."""
    job = entry.job
    context = entry.context
    return {
        "words_before": context.before if context is not None else "",
        "words_after": context.after if context is not None else "",
        "status": cast(Status, entry.status),
        "reasons": entry.reasons,
        "last_error": entry.last_error,
        "can_run": entry.can_run,
        "blocked_reason": entry.blocked_reason,
        "job": (
            BriefJobOut(
                id=job.id,
                status=cast(JobStatus, job.status),
                phase=job.phase,
                error=job.error,
            )
            if job is not None
            else None
        ),
        "brief": _brief_out(entry),
    }


async def _state(session: AsyncSession, project: Project) -> GraphicBriefsState:
    state = await shot_graphic_briefs.state(session, project)
    return GraphicBriefsState(
        scenes=[
            GraphicBriefSceneOut(
                id=scene.item["id"],
                index=scene.item.get("index"),
                title=str(scene.item.get("title", scene.item["id"])),
                blocked_reason=scene.blocked_reason,
                shots=[_shot_out(entry) for entry in scene.shots],
                overlays=[_overlay_out(entry) for entry in scene.overlays],
            )
            for scene in state.entries
            # A scene with no graphic shot and no overlay has nothing to show.
            if scene.shots or scene.overlays
        ],
        blocked_reason=state.blocked_reason,
        wanted=state.wanted,
    )


# --- Endpoints -------------------------------------------------------------------------------


@router.get(
    "/projects/{project_id}/graphic-briefs",
    response_model=GraphicBriefsState,
    responses=_NOT_FOUND,
)
async def get_graphic_briefs(project_id: int, session: SessionDep) -> GraphicBriefsState:
    return await _state(session, await load_project(session, project_id))


@router.post(
    "/projects/{project_id}/graphic-briefs/{scene_id}/{shot_id}/run",
    response_model=GraphicBriefRun,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def run_graphic_brief(
    project_id: int,
    scene_id: DiscoveryId,
    shot_id: DiscoveryId,
    session: SessionDep,
    body: GraphicBriefRunIn | None = None,
) -> GraphicBriefRun:
    """Starts the job that writes the brief of one graphic shot. If the shot already has a job
    waiting or running, its id is returned and no second job is made; with a note or `then_make`
    that is refused (422) instead. `then_make` names the versions the job starts once the brief is
    saved, each with the note (REV-008).
    """
    project = await load_project(session, project_id)
    try:
        job = await shot_graphic_briefs.start_shot(
            session,
            project,
            scene_id,
            shot_id,
            feedback=body.feedback if body is not None else None,
            then_make=body.then_make if body is not None else None,
        )
    except shot_graphic_briefs.ShotGraphicBriefError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    dispatcher.nudge()
    return GraphicBriefRun(job_id=job.id)


@router.post(
    "/projects/{project_id}/graphic-briefs/{scene_id}/overlays/{overlay_id}/run",
    response_model=GraphicBriefRun,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def run_overlay_brief(
    project_id: int,
    scene_id: DiscoveryId,
    overlay_id: OverlayId,
    session: SessionDep,
    body: GraphicBriefRunIn | None = None,
) -> GraphicBriefRun:
    """Starts the job that writes the brief of one graphic overlay (OVL-004). If it already has
    a job waiting or running, its id is returned and no second job is made.
    """
    project = await load_project(session, project_id)
    try:
        job = await shot_graphic_briefs.start_overlay(
            session,
            project,
            scene_id,
            overlay_id,
            feedback=body.feedback if body is not None else None,
            then_make=body.then_make if body is not None else None,
        )
    except shot_graphic_briefs.ShotGraphicBriefError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    dispatcher.nudge()
    return GraphicBriefRun(job_id=job.id)


async def _then_make(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    item_id: str,
    engines: list[Engine] | None,
    target: str,
) -> tuple[list[int], str | None]:
    """Starts the versions named in `then_make` from the brief just saved (REV-007)."""
    if not engines:
        return [], None
    jobs, problems = await shot_graphics.start_versions(
        session, project, scene_id, item_id, engines, target=target
    )
    dispatcher.nudge()
    return [job.id for job in jobs], " ".join(problems) or None


def _edit_refused(exc: shot_graphic_briefs.ShotGraphicBriefError) -> HTTPException:
    if isinstance(exc, shot_graphic_briefs.BriefChangedError):
        return HTTPException(status.HTTP_409_CONFLICT, str(exc))
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))


@router.post(
    "/projects/{project_id}/graphic-briefs/{scene_id}/{shot_id}/manual",
    response_model=GraphicBriefManualOut,
    responses={**_NOT_FOUND, **_CONFLICT, **_INVALID_EDIT},
)
async def save_manual_graphic_brief(
    project_id: int,
    scene_id: DiscoveryId,
    shot_id: DiscoveryId,
    body: GraphicBriefManualIn,
    session: SessionDep,
) -> GraphicBriefManualOut:
    """Saves the owner's edit of the newest brief of one graphic shot as the next version
    (`source` `manual`), then starts the versions named in `then_make`. A version that cannot be
    started does not undo the save: it is named in `then_make_error`.
    """
    project = await load_project(session, project_id)
    try:
        row = await shot_graphic_briefs.save_manual(
            session,
            project,
            scene_id,
            shot_id,
            content=body.content,
            base_version=body.base_version,
        )
    except shot_graphic_briefs.ShotGraphicBriefError as exc:
        raise _edit_refused(exc) from exc
    brief = brief_out(row, shot_graphic_briefs.beat_times(row))
    jobs, error = await _then_make(
        session, project, scene_id, shot_id, body.then_make, shot_graphic_briefs.TARGET_SHOT
    )
    return GraphicBriefManualOut(brief=brief, then_make_jobs=jobs, then_make_error=error)


@router.post(
    "/projects/{project_id}/graphic-briefs/{scene_id}/overlays/{overlay_id}/manual",
    response_model=GraphicBriefManualOut,
    responses={**_NOT_FOUND, **_CONFLICT, **_INVALID_EDIT},
)
async def save_manual_overlay_brief(
    project_id: int,
    scene_id: DiscoveryId,
    overlay_id: OverlayId,
    body: GraphicBriefManualIn,
    session: SessionDep,
) -> GraphicBriefManualOut:
    """Saves the owner's edit of the newest brief of one graphic overlay, like the shot's."""
    project = await load_project(session, project_id)
    try:
        row = await shot_graphic_briefs.save_manual_overlay(
            session,
            project,
            scene_id,
            overlay_id,
            content=body.content,
            base_version=body.base_version,
        )
    except shot_graphic_briefs.ShotGraphicBriefError as exc:
        raise _edit_refused(exc) from exc
    brief = brief_out(row, shot_graphic_briefs.beat_times(row))
    jobs, error = await _then_make(
        session, project, scene_id, overlay_id, body.then_make, shot_graphic_briefs.TARGET_OVERLAY
    )
    return GraphicBriefManualOut(brief=brief, then_make_jobs=jobs, then_make_error=error)
