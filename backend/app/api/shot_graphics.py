"""`/api/projects/{project_id}/graphics`: the graphics of the graphic shots of a continuous
explainer: the generated component of each shot (EXG-005).

- `GET ...` answers everything the board panel shows for the stage in one call: each scene's
  graphic shots with where the graphics stand, the resolved brief they are drawn from (for the
  safe-area and caption-area overlays), the voice take with the time it has at the clip's first
  frame, and for each of the two versions every attempt with its video, jobs and checks. "Out of
  date" is worked out on every read.
- `POST .../{scene_id}/{shot_id}/run` makes what is missing for one shot (the pipeline's own start
  function): a new model call for a version that has nothing, the render again for an input with
  no video, and a new render of the input it already has for a video that is out of date (a new
  theme), which asks no model.
- `POST .../{scene_id}/{shot_id}/ask-again` makes a new attempt of the graphic, with the
  same brief and a new model call (**New try** on the card). An optional body `{note,
  from_attempt}` gives the model the owner's note on that attempt (**New try with a note…**,
  REV-005); each attempt returns the note it was written with (`note`).
- `PUT .../{scene_id}/{shot_id}/choice` pins one attempt of any brief the video uses for one shot
  (`attempt_id`, REV-006), or `null` for Automatic (the newest current video).
  Each shot of the `GET` says which attempt is `used` and why, and the `pick` and why it no longer
  fits (`pick_problem`).
- `PUT .../{scene_id}/{shot_id}/reviewed` marks a graphic as reviewed, or unmarks it (REV-003).
  The server records what the video uses now; each shot of the `GET` says whether it is
  `reviewed`, or whether the mark has lapsed because the video used changed (`review_lapsed`).
- Each attempt names the brief it was drawn from (`brief`: id, version, who wrote it and the
  owner's note it was written with), and each shot lists those briefs once, in full (`briefs`),
  for the hover card of an attempt (REV-004). `missing` says whether **Make the graphics** would
  make anything now.
- Each version lists the attempts of the shot's earlier briefs after the newest brief's
  (`earlier`), and every attempt says whether it may be used now (`fits`) or why not (`misfit`)
  (REV-006).
- Each scene also lists its graphic **overlays** (OVL-004), read the same way. They have the same
  endpoints under `.../{scene_id}/overlays/{overlay_id}/...`.

The rows and the jobs are made by `app/services/shot_graphics.py`. The answers never return ORM
objects.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, cast

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.environment_links import DiscoveryId
from app.api.errors import ErrorResponse
from app.api.graphic_briefs import BriefOut, OverlayId, brief_out
from app.api.graphics_lab import GraphicCallOut, GraphicResolvedOut
from app.api.jobs import JobSummary, job_summary
from app.api.motion_events import (
    MotionEventsOut,
    SoundPreviewRun,
    motion_events_out,
    queue_sound_preview,
)
from app.api.projects import load_project
from app.db.models import Job, Project, ShotGraphic, ShotGraphicBrief
from app.db.session import SessionDep
from app.jobs import dispatcher, store
from app.jobs.store import JobRow
from app.services import (
    graphic_traces,
    graphics_lab,
    shot_graphic_briefs,
    shot_graphics,
    user_feedback,
)
from app.services.posters import poster_url
from app.services.storage import media_url

router = APIRouter()

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "No such project."}}
_INVALID = {
    422: {
        "model": ErrorResponse,
        "description": "Not a continuous explainer with graphics on, the shot is not a graphic "
        "shot, the theme or the brief is missing or out of date, or a version is already being "
        "made.",
    }
}

EngineKey = Literal["generated_component"]
Status = Literal["none", "writing", "rendering", "ready", "out_of_date", "failed"]
ShotStatus = Literal["none", "working", "ready", "out_of_date", "failed"]
BriefStatus = Literal["none", "writing", "ready", "failed", "out_of_date"]


class ShotGraphicAttemptBriefOut(BaseModel):
    """The brief an attempt was drawn from (REV-004). Its content is in the shot's `briefs`."""

    id: int
    version: int
    # `ai`: written by the model. `manual`: edited by the owner.
    source: Literal["ai", "manual"]
    # The owner's note the brief was written with, or None.
    note: str | None


class ShotGraphicAttemptOut(BaseModel):
    """One attempt of one version: what it draws from, the jobs, the video and the checks."""

    id: int
    created_at: datetime
    # The attempts of one brief's version of a shot are numbered from 1.
    attempt: int
    brief: ShotGraphicAttemptBriefOut
    # The video is drawn from what is current now (the theme, the timing and the size).
    current: bool
    # `writing` or `rendering` while a job of the attempt is waiting or running.
    stage: Literal["writing", "rendering"] | None
    # The component code, and the model call that wrote it. None until then.
    input: Any | None
    input_job: JobSummary | None
    # The time, attempts and tokens of that call. None while it has none, and for an attempt made
    # by a new theme, which asks no model.
    input_call: GraphicCallOut | None
    render_job: JobSummary | None
    # The finished video, from /media. None until the render job has stored it.
    url: str | None
    # The video's poster frame (UX-008, `GET /api/media/poster/...`), or None.
    poster_url: str | None
    metrics: Any | None
    warnings: Any | None
    # Why it has no video, or None.
    last_error: str | None
    # A component that has no video and that nothing more will be tried for.
    failed_outright: bool
    # The attempt whose input this one draws again for a new theme, or None.
    rerender_of: int | None
    # The attempt of a component whose render failed, which this one repairs, or None.
    repair_of: int | None
    # The owner's note this attempt was written with (**New try with a note…**, REV-005), or None.
    note: str | None
    # Drawn from an earlier brief than the shot's newest (REV-006).
    earlier: bool
    # It may be used (**Use this one**, REV-006): it has a video, its brief is not out of date and
    # its video is drawn from what that brief resolves to now.
    fits: bool
    # Why an attempt that has a video does not fit, or None.
    misfit: str | None
    # Its motion trace (SND-002) is stored.
    traced: bool
    # Why it could not be traced (the graphic's doing), or None. The video is still usable.
    trace_error: str | None
    # How many motion events its trace gave (SND-003), or None when there are none yet; the
    # events themselves are at GET .../graphics/attempts/{id}/events.
    events_count: int | None
    # Why its motion events could not be worked out, or None.
    events_error: str | None
    # Its video with its planned sounds (SND-006), from /media, or None; the plan and its state
    # are with the events.
    sounds_url: str | None


class ShotGraphicEngineOut(BaseModel):
    key: EngineKey
    label: str
    status: Status
    # A component that failed outright (no current video, nothing more will be tried).
    failed_outright: bool
    # Why the newest attempt has no video, or None.
    last_error: str | None
    # The newest brief's attempts, newest first, then those of the earlier briefs (`earlier`),
    # newest brief first and newest attempt first within a brief (REV-006).
    attempts: list[ShotGraphicAttemptOut]


class ShotVoiceOut(BaseModel):
    """The scene's voice take, which the panel plays with the videos. The clips have no sound."""

    # From /media.
    url: str
    # The take's time at the first frame of the clip, in seconds. Negative for the first shot of
    # a scene, which starts inside the lead-in.
    offset_s: float


UsedBecause = Literal["default", "picked"]


class ShotGraphicUsedOut(BaseModel):
    """The video the story render uses for a shot (§3.8)."""

    engine: EngineKey
    attempt_id: int
    attempt: int
    # The version of the brief the attempt was drawn from.
    brief_version: int
    # `picked`: the attempt the owner picked (REV-006). `default`: the newest current video.
    because: UsedBecause


class ShotGraphicPickOut(BaseModel):
    """The attempt the owner picked (REV-006), whether it still fits or not."""

    attempt_id: int
    engine: EngineKey
    attempt: int
    brief_version: int
    fits: bool


class ShotGraphicShotOut(BaseModel):
    id: str
    description: str
    # The shot's words and where it sits in the scene's take, in seconds.
    spoken_text: str
    start_s: float
    end_s: float
    status: ShotStatus
    # One sentence for each thing the videos were drawn for that has changed.
    reasons: list[str]
    # What went wrong for each version that has nothing usable, or None.
    last_error: str | None
    can_run: bool
    blocked_reason: str | None
    brief_id: int | None
    brief_version: int | None
    brief_status: BriefStatus
    # The brief is being written and its job then makes the graphics (**Redo…**, REV-008).
    brief_then_make: bool
    # Why a version **Redo…** named was not started after the new brief, while something is
    # still missing, or None.
    then_make_error: str | None
    # The briefs the attempts were drawn from, and the newest brief, each once (REV-004).
    briefs: list[BriefOut]
    # **Make the graphics** would make something now: a version has no current video and is not
    # being made, or an overlay's full-screen drawing is missing. It does not look at `can_run`.
    missing: bool
    # What code worked out from the brief, the theme, the take and the timeline. None when it
    # cannot be worked out now.
    resolved: GraphicResolvedOut | None
    voice: ShotVoiceOut | None
    # The attempt the owner picked (REV-006), or None; and when it no longer fits, why the shot
    # is back on the rule.
    pick: ShotGraphicPickOut | None
    pick_problem: str | None
    # The video the render uses, or None when the shot has none yet.
    used: ShotGraphicUsedOut | None
    # One entry: the generated component.
    engines: list[ShotGraphicEngineOut]
    # The owner marked it as reviewed and the video used is still the one reviewed (REV-003).
    reviewed: bool
    # The owner marked it, but the video used changed since: it is to review again.
    review_lapsed: bool


class ShotGraphicOverlayOut(ShotGraphicShotOut):
    """A graphic overlay (OVL-004), read like a graphic shot. `id` is `{first}-{last}`,
    `spoken_text` its words, and `start_s` and `end_s` its place on the scene's clock."""

    suggestion_id: str
    # The shots it is laid over.
    shot_ids: list[str]
    # The owner's note on the suggested graphic (REV-009), None when there is none.
    note: str | None
    # Drawn beside evidence in a panel of the frame (OVL-007), `start_s` and `end_s` being the
    # stretch's span for this graphic.
    split: bool
    # Why the graphic is shown at its panel's size, centred, while it is alone in its stretch: its
    # full-screen drawing failed for good (TRN-005). None otherwise.
    full_screen_note: str | None
    # The full-screen drawing's attempt (TRN-005), its motion trace (SND-002) and why it could not
    # be traced. None, False and None while it has no full-screen drawing.
    full_attempt_id: int | None
    full_traced: bool
    full_trace_error: str | None


class ShotGraphicTraceRun(BaseModel):
    job_id: int


class ShotGraphicSceneOut(BaseModel):
    id: str
    index: int | None
    title: str
    blocked_reason: str | None
    shots: list[ShotGraphicShotOut]
    overlays: list[ShotGraphicOverlayOut]


class ShotGraphicsStateOut(BaseModel):
    scenes: list[ShotGraphicSceneOut]
    # Why nothing can be made for the project at all, or None.
    blocked_reason: str | None
    # False for a story and for an explainer with graphics off.
    wanted: bool
    # The version of the project's newest graphics look, and whether it is current.
    theme_version: int | None
    theme_current: bool


class ShotGraphicsRun(BaseModel):
    # The jobs started. Empty when the shot already has everything.
    job_ids: list[int]


class ShotGraphicAskRun(BaseModel):
    job_id: int


class ShotGraphicAskIn(BaseModel):
    """**New try with a note…** (REV-005). No body, or no note, is a plain **New try**."""

    model_config = ConfigDict(extra="forbid")

    # The owner's note for the model. `user_feedback.clean` checks it again.
    note: str | None = Field(default=None, max_length=user_feedback.MAX_CHARS)
    # The attempt the owner was looking at: its code or scene is what the note is about. None is
    # the version's newest attempt that has one. Ignored without a note.
    from_attempt: int | None = None


class ShotGraphicChoiceIn(BaseModel):
    """One attempt (`attempt_id`, REV-006), or None for Automatic."""

    model_config = ConfigDict(extra="forbid")

    # An attempt of any brief of the shot that fits: the shot uses it across new briefs. None is
    # Automatic: the newest current video.
    attempt_id: int | None = None


class ShotGraphicChoiceOut(BaseModel):
    attempt_id: int | None


class ShotGraphicReviewedIn(BaseModel):
    # True marks the graphic as reviewed, false removes the mark.
    reviewed: bool


class ShotGraphicReviewedOut(BaseModel):
    reviewed: bool
    review_lapsed: bool


# --- Mapping ---------------------------------------------------------------------------------


def _job_out(job: Job | None, project: Project) -> JobSummary | None:
    if job is None:
        return None
    return job_summary(JobRow(job=job, project_name=store.owner_name(job, project.name)))


def _attempt_brief_out(brief: ShotGraphicBrief) -> ShotGraphicAttemptBriefOut:
    return ShotGraphicAttemptBriefOut(
        id=brief.id,
        version=brief.version,
        source=cast(Literal["ai", "manual"], brief.source),
        note=user_feedback.text_of(brief.inputs),
    )


def _attempt_out(
    entry: shot_graphics.AttemptEntry,
    project: Project,
    briefs: dict[int, ShotGraphicAttemptBriefOut],
    newest_brief_id: int | None,
) -> ShotGraphicAttemptOut:
    row = entry.row
    call = graphics_lab.input_call_of(entry.input_job)
    rerender = row.inputs.get("rerender_of") if isinstance(row.inputs, dict) else None
    events_count, events_error = graphic_traces.events_state(row)
    return ShotGraphicAttemptOut(
        id=row.id,
        created_at=row.created_at,
        attempt=row.attempt,
        brief=briefs[row.brief_id],
        current=entry.current,
        stage=cast(Literal["writing", "rendering"] | None, entry.stage),
        input=row.input,
        input_job=_job_out(entry.input_job, project),
        input_call=(
            GraphicCallOut(
                seconds=call.seconds,
                attempts=call.attempts,
                prompt_tokens=call.prompt_tokens,
                completion_tokens=call.completion_tokens,
                reasoning_tokens=call.reasoning_tokens,
            )
            if call is not None
            else None
        ),
        render_job=_job_out(entry.render_job, project),
        url=media_url(row.media_path) if row.media_path is not None else None,
        poster_url=poster_url(row.media_path),
        metrics=row.metrics,
        warnings=row.warnings,
        last_error=entry.error,
        failed_outright=row.failed_outright,
        rerender_of=rerender if isinstance(rerender, int) else None,
        repair_of=row.repair_of,
        note=user_feedback.text_of(row.inputs),
        earlier=row.brief_id != newest_brief_id,
        fits=entry.fits,
        misfit=entry.misfit,
        traced=row.trace_path is not None,
        trace_error=row.trace_error,
        events_count=events_count,
        events_error=events_error,
        sounds_url=media_url(row.sounds_path) if row.sounds_path is not None else None,
    )


def _engine_out(
    entry: shot_graphics.EngineEntry,
    project: Project,
    briefs: dict[int, ShotGraphicAttemptBriefOut],
    newest_brief_id: int | None,
) -> ShotGraphicEngineOut:
    return ShotGraphicEngineOut(
        key=cast(EngineKey, entry.key),
        label=entry.label,
        status=cast(Status, entry.status),
        failed_outright=entry.failed_outright,
        last_error=entry.last_error,
        attempts=[
            _attempt_out(attempt, project, briefs, newest_brief_id) for attempt in entry.listed
        ],
    )


def _shot_out(entry: shot_graphics.ShotEntry, project: Project) -> ShotGraphicShotOut:
    shot = entry.shot
    voice_url = shot_graphics.voice_url(entry)
    # Read once per shot: the newest brief and every earlier brief an attempt is listed of.
    rows = entry.briefs
    briefs = {row.id: _attempt_brief_out(row) for row in rows}
    newest_id = entry.brief.id if entry.brief is not None else None
    return ShotGraphicShotOut(
        id=shot["id"],
        description=shot["description"],
        spoken_text=shot["spoken_text"],
        start_s=shot["start_s"],
        end_s=shot["end_s"],
        status=cast(ShotStatus, entry.status),
        reasons=entry.reasons,
        last_error=entry.last_error,
        can_run=entry.can_run,
        blocked_reason=entry.blocked_reason,
        brief_id=entry.brief.id if entry.brief is not None else None,
        brief_version=entry.brief.version if entry.brief is not None else None,
        brief_status=cast(BriefStatus, entry.brief_status),
        brief_then_make=entry.brief_then_make,
        then_make_error=entry.then_make_error,
        briefs=[brief_out(row, shot_graphic_briefs.beat_times(row)) for row in rows],
        missing=entry.missing,
        resolved=(
            GraphicResolvedOut.model_validate(entry.resolved)
            if entry.resolved is not None
            else None
        ),
        voice=(
            ShotVoiceOut(url=voice_url, offset_s=entry.voice_offset_s)
            if voice_url is not None
            else None
        ),
        pick=(
            ShotGraphicPickOut(
                attempt_id=entry.pick.row.id,
                engine=cast(EngineKey, entry.pick.row.engine),
                attempt=entry.pick.row.attempt,
                brief_version=briefs[entry.pick.row.brief_id].version,
                fits=entry.pick.fits,
            )
            if entry.pick is not None
            else None
        ),
        pick_problem=entry.pick_problem,
        used=(
            ShotGraphicUsedOut(
                engine=cast(EngineKey, entry.used.engine),
                attempt_id=entry.used.attempt.row.id,
                attempt=entry.used.attempt.row.attempt,
                brief_version=briefs[entry.used.attempt.row.brief_id].version,
                because=cast(UsedBecause, entry.used.because),
            )
            if entry.used is not None
            else None
        ),
        engines=[_engine_out(engine, project, briefs, newest_id) for engine in entry.engines],
        reviewed=entry.reviewed,
        review_lapsed=entry.review_lapsed,
    )


def _overlay_out(entry: shot_graphics.ShotEntry, project: Project) -> ShotGraphicOverlayOut:
    assert entry.overlay is not None
    full = entry.full_video.row if entry.full_video is not None else None
    return ShotGraphicOverlayOut(
        **dict(_shot_out(entry, project)),
        suggestion_id=entry.overlay.suggestion_id,
        shot_ids=list(entry.overlay.shot_ids),
        note=entry.overlay.note,
        split=entry.stretch is not None,
        full_screen_note=shot_graphics.panel_only_note(entry),
        full_attempt_id=full.id if full is not None else None,
        full_traced=full is not None and full.trace_path is not None,
        full_trace_error=full.trace_error if full is not None else None,
    )


async def _state(session: AsyncSession, project: Project) -> ShotGraphicsStateOut:
    state = await shot_graphics.state(session, project)
    return ShotGraphicsStateOut(
        scenes=[
            ShotGraphicSceneOut(
                id=scene.item["id"],
                index=scene.item.get("index"),
                title=str(scene.item.get("title", scene.item["id"])),
                blocked_reason=scene.blocked_reason,
                shots=[_shot_out(entry, project) for entry in scene.shots],
                overlays=[_overlay_out(entry, project) for entry in scene.overlays],
            )
            for scene in state.entries
            # A scene with no graphic shot and no overlay has nothing to show.
            if scene.shots or scene.overlays
        ],
        blocked_reason=state.blocked_reason,
        wanted=state.wanted,
        theme_version=state.theme_version,
        theme_current=state.theme_current,
    )


# --- Endpoints -------------------------------------------------------------------------------


@router.get(
    "/projects/{project_id}/graphics",
    response_model=ShotGraphicsStateOut,
    responses=_NOT_FOUND,
)
async def get_shot_graphics(project_id: int, session: SessionDep) -> ShotGraphicsStateOut:
    return await _state(session, await load_project(session, project_id))


@router.post(
    "/projects/{project_id}/graphics/{scene_id}/{shot_id}/run",
    response_model=ShotGraphicsRun,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def run_shot_graphics(
    project_id: int, scene_id: DiscoveryId, shot_id: DiscoveryId, session: SessionDep
) -> ShotGraphicsRun:
    """Makes what is missing for one graphic shot. A version that has a current video, or that
    failed outright, is left alone (a shot that has everything starts no job). A shot whose
    graphics are being made is refused with 422.
    """
    project = await load_project(session, project_id)
    try:
        jobs = await shot_graphics.start_shot(session, project, scene_id, shot_id)
    except shot_graphics.ShotGraphicsError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    dispatcher.nudge()
    return ShotGraphicsRun(job_ids=[job.id for job in jobs])


@router.post(
    "/projects/{project_id}/graphics/{scene_id}/{shot_id}/ask-again",
    response_model=ShotGraphicAskRun,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def ask_shot_graphic_again(
    project_id: int,
    scene_id: DiscoveryId,
    shot_id: DiscoveryId,
    session: SessionDep,
    body: ShotGraphicAskIn | None = None,
) -> ShotGraphicAskRun:
    """A paid model call: makes the graphic again as a new attempt, from the same brief (**New
    try** on the card). With a `note`, the model is given it with the code of `from_attempt`
    (REV-005); an empty or unusable note is refused with 422."""
    project = await load_project(session, project_id)
    ask = body or ShotGraphicAskIn()
    try:
        job = await shot_graphics.ask_again(
            session,
            project,
            scene_id,
            shot_id,
            note=ask.note,
            from_attempt=ask.from_attempt,
        )
    except shot_graphics.ShotGraphicsError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    dispatcher.nudge()
    return ShotGraphicAskRun(job_id=job.id)


@router.put(
    "/projects/{project_id}/graphics/{scene_id}/{shot_id}/choice",
    response_model=ShotGraphicChoiceOut,
    responses={**_NOT_FOUND, **_INVALID},
)
async def set_shot_graphic_choice(
    project_id: int,
    scene_id: DiscoveryId,
    shot_id: DiscoveryId,
    body: ShotGraphicChoiceIn,
    session: SessionDep,
) -> ShotGraphicChoiceOut:
    """Pins one attempt of any of the shot's briefs (`attempt_id`, REV-006), or None for the rule
    (the newest current video). A pinned attempt must fit, and holds across new briefs while it
    fits.
    """
    project = await load_project(session, project_id)
    try:
        attempt_id = await shot_graphics.set_pick(
            session, project, scene_id, shot_id, body.attempt_id
        )
    except shot_graphics.ShotGraphicsError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    return ShotGraphicChoiceOut(attempt_id=attempt_id)


@router.put(
    "/projects/{project_id}/graphics/{scene_id}/{shot_id}/reviewed",
    response_model=ShotGraphicReviewedOut,
    responses={**_NOT_FOUND, **_INVALID},
)
async def set_shot_graphic_reviewed(
    project_id: int,
    scene_id: DiscoveryId,
    shot_id: DiscoveryId,
    body: ShotGraphicReviewedIn,
    session: SessionDep,
) -> ShotGraphicReviewedOut:
    """Marks a graphic shot as reviewed, or removes the mark (REV-003). The mark records the
    video used now, worked out here; it lapses when that video changes. A shot with no video used
    cannot be marked. Nothing in the pipeline reads the mark.
    """
    project = await load_project(session, project_id)
    try:
        reviewed, lapsed = await shot_graphics.set_reviewed(
            session, project, scene_id, shot_id, body.reviewed
        )
    except shot_graphics.ShotGraphicsError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    return ShotGraphicReviewedOut(reviewed=reviewed, review_lapsed=lapsed)


@router.post(
    "/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/run",
    response_model=ShotGraphicsRun,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def run_overlay_graphics(
    project_id: int, scene_id: DiscoveryId, overlay_id: OverlayId, session: SessionDep
) -> ShotGraphicsRun:
    """Makes what is missing for one graphic overlay, like `run_shot_graphics` (OVL-004)."""
    project = await load_project(session, project_id)
    try:
        jobs = await shot_graphics.start_overlay(session, project, scene_id, overlay_id)
    except shot_graphics.ShotGraphicsError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    dispatcher.nudge()
    return ShotGraphicsRun(job_ids=[job.id for job in jobs])


@router.post(
    "/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/ask-again",
    response_model=ShotGraphicAskRun,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def ask_overlay_graphic_again(
    project_id: int,
    scene_id: DiscoveryId,
    overlay_id: OverlayId,
    session: SessionDep,
    body: ShotGraphicAskIn | None = None,
) -> ShotGraphicAskRun:
    """A paid model call: makes the graphic of an overlay again as a new attempt, with the
    owner's note when the body has one (REV-005)."""
    project = await load_project(session, project_id)
    ask = body or ShotGraphicAskIn()
    try:
        job = await shot_graphics.ask_again(
            session,
            project,
            scene_id,
            overlay_id,
            target=shot_graphic_briefs.TARGET_OVERLAY,
            note=ask.note,
            from_attempt=ask.from_attempt,
        )
    except shot_graphics.ShotGraphicsError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    dispatcher.nudge()
    return ShotGraphicAskRun(job_id=job.id)


@router.put(
    "/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/choice",
    response_model=ShotGraphicChoiceOut,
    responses={**_NOT_FOUND, **_INVALID},
)
async def set_overlay_graphic_choice(
    project_id: int,
    scene_id: DiscoveryId,
    overlay_id: OverlayId,
    body: ShotGraphicChoiceIn,
    session: SessionDep,
) -> ShotGraphicChoiceOut:
    """Pins one attempt of an overlay (`attempt_id`, REV-006), or None for the rule."""
    project = await load_project(session, project_id)
    try:
        attempt_id = await shot_graphics.set_pick(
            session,
            project,
            scene_id,
            overlay_id,
            body.attempt_id,
            target=shot_graphic_briefs.TARGET_OVERLAY,
        )
    except shot_graphics.ShotGraphicsError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    return ShotGraphicChoiceOut(attempt_id=attempt_id)


@router.put(
    "/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/reviewed",
    response_model=ShotGraphicReviewedOut,
    responses={**_NOT_FOUND, **_INVALID},
)
async def set_overlay_graphic_reviewed(
    project_id: int,
    scene_id: DiscoveryId,
    overlay_id: OverlayId,
    body: ShotGraphicReviewedIn,
    session: SessionDep,
) -> ShotGraphicReviewedOut:
    """Marks a graphic overlay as reviewed, or removes the mark, like
    `set_shot_graphic_reviewed`. An overlay's mark also covers its full-screen drawing (TRN-005)."""
    project = await load_project(session, project_id)
    try:
        reviewed, lapsed = await shot_graphics.set_reviewed(
            session,
            project,
            scene_id,
            overlay_id,
            body.reviewed,
            target=shot_graphic_briefs.TARGET_OVERLAY,
        )
    except shot_graphics.ShotGraphicsError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    return ShotGraphicReviewedOut(reviewed=reviewed, review_lapsed=lapsed)


@router.post(
    "/projects/{project_id}/graphics/attempts/{attempt_id}/trace",
    response_model=ShotGraphicTraceRun,
    status_code=status.HTTP_202_ACCEPTED,
    responses={
        404: {"model": ErrorResponse, "description": "No such project or attempt."},
        409: {
            "model": ErrorResponse,
            "description": "The attempt is traced already, has no video yet, or is not a "
            "generated component.",
        },
    },
)
async def trace_shot_graphic(
    project_id: int, attempt_id: int, session: SessionDep
) -> ShotGraphicTraceRun:
    """Queues the motion trace (SND-002) of one attempt, also one whose trace failed before. A
    render queues the traces it needs by itself; this is for tracing a graphic now. Local and
    free: nothing is paid for."""
    project = await load_project(session, project_id)
    row = await session.get(ShotGraphic, attempt_id)
    if row is None or row.project_id != project.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such graphic attempt.")
    try:
        graphic_traces.clear_for_retrace(row)
    except graphic_traces.TraceRefused as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    job = await graphic_traces.queue_shot_trace(session, row)
    assert job is not None
    await session.commit()
    dispatcher.nudge()
    return ShotGraphicTraceRun(job_id=job.id)


@router.get(
    "/projects/{project_id}/graphics/attempts/{attempt_id}/events",
    response_model=MotionEventsOut,
    responses={
        404: {
            "model": ErrorResponse,
            "description": "No such project or attempt, or it has no motion events yet.",
        },
        409: {"model": ErrorResponse, "description": "The events could not be worked out."},
    },
)
async def shot_graphic_events(
    project_id: int, attempt_id: int, session: SessionDep
) -> MotionEventsOut:
    """The motion events of a traced attempt (SND-003): what moves on it, frame by frame, and
    how. Frames count from the graphic's own first frame."""
    project = await load_project(session, project_id)
    row = await session.get(ShotGraphic, attempt_id)
    if row is None or row.project_id != project.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such graphic attempt.")
    return await motion_events_out(session, row)


@router.post(
    "/projects/{project_id}/graphics/attempts/{attempt_id}/sounds",
    response_model=SoundPreviewRun,
    status_code=status.HTTP_202_ACCEPTED,
    responses={
        404: {"model": ErrorResponse, "description": "No such project or attempt."},
        409: {"model": ErrorResponse, "description": "The attempt has no motion events yet."},
    },
)
async def preview_shot_graphic_sounds(
    project_id: int, attempt_id: int, session: SessionDep
) -> SoundPreviewRun:
    """Makes the attempt's sound preview again (SND-006), from today's kit: its video with the
    planned sounds and no voice. An attempt gets one by itself when its events are found; this is
    for after the kit changed. Local and free: nothing is paid for."""
    project = await load_project(session, project_id)
    row = await session.get(ShotGraphic, attempt_id)
    if row is None or row.project_id != project.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such graphic attempt.")
    run = await queue_sound_preview(session, row)
    await session.commit()
    dispatcher.nudge()
    return run
