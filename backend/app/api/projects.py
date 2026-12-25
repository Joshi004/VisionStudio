"""`/api/projects`: projects, their sizes and their story text.

The story is stored in the `script_text` column. Every edit is a PATCH on the project, so all
the rules sit in one function (`app/services/projects.py`). A project's detail also carries the
story's estimated length (`app/services/story_length.py`). The answers never return ORM objects.

`load_project`, `content_length` and `require_octet_stream` are shared by the lab
routers (the Image lab picks a project's frames, and every upload endpoint reads its
file as the raw request body).
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal, cast

from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.errors import ErrorResponse
from app.db.models import CharacterNamedLook, Project
from app.db.session import SessionDep
from app.services import graphic_suggestions as graphic_suggestions_service
from app.services import project_summaries
from app.services import projects as projects_service
from app.services import review_points as review_points_service
from app.services import story_length as story_length_service
from app.services import story_preview as story_preview_service
from app.services.review_points import ReviewPointKey

router = APIRouter()

Orientation = Literal["landscape", "portrait"]
SpeechMode = Literal["both", "no_dialogue", "no_narration"]
ProjectKind = Literal["story", "explainer"]
VoiceTrack = Literal["lines", "continuous"]
CaptionMode = Literal["burned", "ytt"]
CalloutStyle = Literal["boxes", "motion"]
TakeSource = Literal["generated", "recorded"]

# SQLite integers are 64-bit. Larger ids cannot exist, and must not reach the database.
_MAX_PROJECT_ID = 2**63 - 1

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "No project has this id."}}
_INVALID = {422: {"model": ErrorResponse, "description": "A value breaks a rule."}}


class ProjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: StrictStr
    orientation: Orientation
    speech_mode: SpeechMode = "both"
    # `explainer` (EXPLAINER-002) needs a presenter from the Character Lab and may have a set from
    # the Environment Lab. Its speech mode is always `both`, whatever is sent.
    kind: ProjectKind = "story"
    presenter_character_id: StrictInt | None = None
    set_environment_id: StrictInt | None = None
    # How captions are delivered (CAP-001) and callouts (EXPLAINER-007). Only an explainer keeps
    # them.
    caption_mode: CaptionMode = "burned"
    callouts: StrictBool = True
    # How callouts are drawn (CMO-002). `motion` only for a continuous explainer with graphics
    # and callouts on; any other project that asks for it is refused.
    callout_style: CalloutStyle = "boxes"
    # How an explainer's speech is made (FLOW-002). Left out, an explainer gets `continuous`. A
    # story is always `lines`. The delivery text is for a continuous explainer only.
    voice_track: VoiceTrack | None = None
    presenter_delivery: StrictStr | None = None
    # Where a continuous explainer's takes come from (REC-002). Left out, `generated`. `recorded`
    # is refused for any project that is not a continuous explainer.
    take_source: TakeSource | None = None
    # Graphic shots (EXG-001). Left out, a continuous explainer gets them on and every other
    # project off. Asking for them on any other project is refused.
    graphics: StrictBool | None = None
    # The evidence layer (EVD-001). Left out, a continuous explainer gets it on and every other
    # project off. Asking for it on any other project is refused.
    evidence: StrictBool | None = None
    # The project's sound effects (EXM-006). Left out, a continuous explainer gets them on and
    # every other project off. Asking for them on any other project is refused.
    sound_effects: StrictBool | None = None
    # The footage layer (FTG-001). Left out, a continuous explainer gets it on and every other
    # project off. Asking for it on any other project is refused.
    footage: StrictBool | None = None
    # Whether GLM is asked for evidence claims, footage marks and graphic proposals (VIS-001).
    # Off unless sent on; asking for it on any project but a continuous explainer is refused.
    ai_suggestions: StrictBool = False
    # How an explainer's presenter is placed and moves on camera. Only for an explainer.
    presenter_staging: StrictStr | None = None
    # What an explainer's presenter wears. Only for an explainer.
    presenter_outfit: StrictStr | None = None
    # Or one of the presenter's saved outfits (Character Lab). Not together with the text.
    presenter_named_look_id: StrictInt | None = None


class ProjectUpdate(BaseModel):
    """Only the fields that are sent are changed. The orientation, the speech mode, the kind,
    the voice track and the graphics setting cannot be changed. The evidence switch can be
    changed at any time, but only on a continuous explainer.
    """

    model_config = ConfigDict(extra="forbid")

    name: StrictStr | None = None
    gen_width: StrictInt | None = None
    gen_height: StrictInt | None = None
    out_width: StrictInt | None = None
    out_height: StrictInt | None = None
    fps: StrictInt | None = None
    script_text: StrictStr | None = None
    # The review points the pipeline stops at (PHASE-041). The whole list is sent.
    review_points: list[ReviewPointKey] | None = None
    # Whether the story gets planned music (MUSIC-006). Can be changed at any time.
    music_enabled: StrictBool | None = None
    # Whether a render includes the beds and point sounds (MUSIC-012). Can be changed at any time.
    ambience_enabled: StrictBool | None = None
    # How an explainer's captions are delivered (CAP-001), and whether it draws callouts
    # (EXPLAINER-007). Only an explainer can change them, at any time.
    caption_mode: CaptionMode | None = None
    callouts: StrictBool | None = None
    # How callouts are drawn (CMO-002). `motion` needs callouts on, so switching callouts off on
    # a motion project has to send `boxes` too.
    callout_style: CalloutStyle | None = None
    # The text that steers a continuous explainer's voice (FLOW-002). Null or blank clears it.
    presenter_delivery: StrictStr | None = None
    # Where a continuous explainer's takes come from (REC-002). Can be changed at any time.
    take_source: TakeSource | None = None
    # Whether a continuous explainer has the evidence layer (EVD-001). Can be changed at any time;
    # switching it off deletes nothing.
    evidence: StrictBool | None = None
    # Whether a continuous explainer has its two sound effects (EXM-006). Can be changed at any
    # time; switching it off deletes nothing.
    sound_effects: StrictBool | None = None
    # Whether a continuous explainer has footage (FTG-001). Can be changed at any time; switching
    # it off deletes nothing.
    footage: StrictBool | None = None
    # Whether GLM is asked for evidence claims, footage marks and graphic proposals (VIS-001).
    # Can be changed at any time on a continuous explainer; switching it off deletes nothing.
    ai_suggestions: StrictBool | None = None
    # VIS-009: whether each visuals layer is decided, so the run stops waiting for the visuals
    # pass. Set by the visuals agent's apply and by the owner (Done, None for this video, Reopen).
    evidence_decided: StrictBool | None = None
    footage_decided: StrictBool | None = None
    graphics_decided: StrictBool | None = None
    # How an explainer's presenter is placed and moves on camera. Null or blank clears it.
    presenter_staging: StrictStr | None = None
    # What an explainer's presenter wears. Null or blank clears it.
    presenter_outfit: StrictStr | None = None
    # One of the presenter's saved outfits. Null clears it. Not together with the text.
    presenter_named_look_id: StrictInt | None = None


class ProjectStepsOut(BaseModel):
    """The project's pipeline steps, counted from its board. `total` leaves out the steps that
    are off for the project.
    """

    done: int
    total: int
    # Steps that wait for the owner's own work, plus one while a run waits at a review point or
    # is paused for the owner to continue it.
    needs_you: int
    # Steps with failures or that cannot go on.
    problems: int
    out_of_date: int
    running: int


class ProjectSummary(BaseModel):
    id: int
    name: str
    orientation: Orientation
    kind: ProjectKind
    created_at: datetime
    has_script: bool
    # The newest of: when the project was made, when its jobs started and finished, and its last
    # saved change since the backend started.
    last_activity_at: datetime
    # The project's picture: its chosen thumbnail, else the poster of its newest render, else
    # its presenter's picture. None when it has none of them.
    picture_url: str | None
    picture_source: Literal["thumbnail", "render", "presenter"] | None
    # The newest render's length in seconds. None without a render.
    render_seconds: float | None
    # The project's jobs now: waiting to start (paused ones included), running, and whether a
    # run of the whole pipeline is going on.
    queued: int
    running: int
    pipeline_active: bool
    # Only when the list is asked for with `steps=true`: the step counts the backend holds, or
    # None when they have not been made yet. `steps_current` is false while newer counts are
    # being made in the background: ask again in a few seconds.
    steps: ProjectStepsOut | None
    steps_current: bool


class GraphicSuggestionIn(BaseModel):
    """Words of the story the owner suggests a graphic for: `start` and `end` are character
    positions in the story (`end` not included) and `text` is the story between them. `note`
    is what the owner wants the graphic to show (REV-009), given to its brief writer.
    """

    model_config = ConfigDict(extra="forbid")

    start: StrictInt
    end: StrictInt
    text: StrictStr
    note: StrictStr | None = Field(
        default=None, max_length=graphic_suggestions_service.MAX_NOTE_CHARS
    )


class GraphicSuggestionsSet(BaseModel):
    """The whole list of suggestions. Sent again, it replaces the one before."""

    model_config = ConfigDict(extra="forbid")

    suggestions: list[GraphicSuggestionIn] = Field(
        max_length=graphic_suggestions_service.MAX_SUGGESTIONS
    )


class GraphicSuggestionOut(BaseModel):
    id: str
    start: int
    end: int
    text: str
    # The owner's note on what the graphic should show (REV-009), None when there is none.
    note: str | None = None


class StoryLengthOut(BaseModel):
    """The story's size and estimated length, and the pace and limit the estimate used."""

    word_count: int
    estimated_seconds: int
    words_per_minute: int
    limit_seconds: int
    over_limit: bool


class ProjectDetail(BaseModel):
    id: int
    name: str
    orientation: Orientation
    speech_mode: SpeechMode
    kind: ProjectKind
    created_at: datetime
    gen_width: int
    gen_height: int
    out_width: int
    out_height: int
    fps: int
    script_text: str | None
    # The review points the project has enabled, in the order of the pipeline. None by default.
    review_points: list[ReviewPointKey]
    # Whether the story gets planned music. On by default.
    music_enabled: bool
    # Whether a render includes the beds and point sounds. On by default.
    ambience_enabled: bool
    # How an explainer's captions are delivered: `burned` (drawn on the picture, the default) or
    # `ytt` (a caption file). Whether it gets callouts. A story never reads them.
    caption_mode: CaptionMode
    callouts: bool
    # How callouts are drawn: `boxes` (text boxes) or `motion` (small animated graphics).
    callout_style: CalloutStyle
    # How the speech is made: `lines` for a story and for an explainer made before FLOW-002.
    voice_track: VoiceTrack
    # Where a continuous explainer's takes come from: `generated` (the default) or `recorded`.
    take_source: TakeSource
    # The owner's voice text for a continuous explainer. Null when there is none.
    presenter_delivery: str | None
    # The owner's text for how an explainer's presenter is placed and moves. Null when there is
    # none: the presenter stands.
    presenter_staging: str | None
    # The owner's text for what an explainer's presenter wears. Null when there is none: the
    # presenter wears their default outfit.
    presenter_outfit: str | None
    # The saved outfit of the presenter (a Character Lab outfit) in place of the text, or None.
    presenter_named_look_id: int | None
    # That outfit's name and whether it was deleted since (a deleted one still applies to this
    # project), or None.
    presenter_named_look_name: str | None
    presenter_named_look_deleted: bool
    # Whether a continuous explainer gets graphic shots (EXG-001). Off for every other project.
    graphics: bool
    # Whether a continuous explainer has the evidence layer (EVD-001). Off for every other project.
    evidence: bool
    # Whether a continuous explainer has its two sound effects (EXM-006). Off for every other
    # project.
    sound_effects: bool
    # Whether a continuous explainer has footage (FTG-001). Off for every other project.
    footage: bool
    # Whether GLM is asked for evidence claims, footage marks and graphic proposals (VIS-001).
    ai_suggestions: bool
    # VIS-009: whether each visuals layer is decided (read while AI suggestions are off).
    evidence_decided: bool
    footage_decided: bool
    graphics_decided: bool
    # The words of the story the owner suggests a graphic for, in story order. Empty when none.
    graphic_suggestions: list[GraphicSuggestionOut]
    story_length: StoryLengthOut


def _orientation(project: Project) -> Orientation:
    # The database CHECK constraint keeps this to the two allowed values.
    return cast(Orientation, project.orientation)


def _speech_mode(project: Project) -> SpeechMode:
    # The database CHECK constraint keeps this to the three allowed values.
    return cast(SpeechMode, project.speech_mode)


def _kind(project: Project) -> ProjectKind:
    # The database CHECK constraint keeps this to the two allowed values.
    return cast(ProjectKind, project.kind)


def _voice_track(project: Project) -> VoiceTrack:
    # The database CHECK constraint keeps this to the two allowed values.
    return cast(VoiceTrack, project.voice_track)


def _take_source(project: Project) -> TakeSource:
    # The database CHECK constraint keeps this to the two allowed values.
    return cast(TakeSource, project.take_source)


def _caption_mode(project: Project) -> CaptionMode:
    # The database CHECK constraint keeps this to the two allowed values.
    return cast(CaptionMode, project.caption_mode)


def _callout_style(project: Project) -> CalloutStyle:
    # The database CHECK constraint keeps this to the two allowed values.
    return cast(CalloutStyle, project.callout_style)


def _review_points(project: Project) -> list[ReviewPointKey]:
    # Stored normalized, but read defensively: only known keys are ever returned.
    stored = project.review_points if isinstance(project.review_points, list) else []
    return cast(list[ReviewPointKey], review_points_service.normalize(stored))


def _graphic_suggestions(project: Project) -> list[GraphicSuggestionOut]:
    stored = project.graphic_suggestions if isinstance(project.graphic_suggestions, list) else []
    return [GraphicSuggestionOut(**entry) for entry in stored]


async def _detail(session: AsyncSession, project: Project) -> ProjectDetail:
    policy = await story_length_service.read_story_length_policy(session)
    length = story_length_service.story_length(project.script_text, policy)
    picked = (
        await session.get(CharacterNamedLook, project.presenter_named_look_id)
        if project.presenter_named_look_id is not None
        else None
    )
    return ProjectDetail(
        id=project.id,
        name=project.name,
        orientation=_orientation(project),
        speech_mode=_speech_mode(project),
        kind=_kind(project),
        created_at=project.created_at,
        gen_width=project.gen_width,
        gen_height=project.gen_height,
        out_width=project.out_width,
        out_height=project.out_height,
        fps=project.fps,
        script_text=project.script_text,
        review_points=_review_points(project),
        music_enabled=project.music_enabled,
        ambience_enabled=project.ambience_enabled,
        caption_mode=_caption_mode(project),
        callouts=project.callouts,
        callout_style=_callout_style(project),
        voice_track=_voice_track(project),
        take_source=_take_source(project),
        presenter_delivery=project.presenter_delivery,
        presenter_staging=project.presenter_staging,
        presenter_outfit=project.presenter_outfit,
        presenter_named_look_id=project.presenter_named_look_id,
        presenter_named_look_name=picked.name if picked is not None else None,
        presenter_named_look_deleted=picked is not None and picked.deleted_at is not None,
        graphics=project.graphics,
        evidence=project.evidence,
        sound_effects=project.sound_effects,
        footage=project.footage,
        ai_suggestions=project.ai_suggestions,
        evidence_decided=project.evidence_decided,
        footage_decided=project.footage_decided,
        graphics_decided=project.graphics_decided,
        graphic_suggestions=_graphic_suggestions(project),
        story_length=StoryLengthOut(
            word_count=length.word_count,
            estimated_seconds=length.estimated_seconds,
            words_per_minute=length.words_per_minute,
            limit_seconds=length.limit_seconds,
            over_limit=length.over_limit,
        ),
    )


async def load_project(session: AsyncSession, project_id: int) -> Project:
    """The project, or a 404 with a readable message."""
    project = None
    if 1 <= project_id <= _MAX_PROJECT_ID:
        project = await projects_service.get_project(session, project_id)
    if project is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Project {project_id} does not exist.")
    return project


@router.get("/projects", response_model=list[ProjectSummary])
async def list_projects(
    session: SessionDep,
    response: Response,
    limit: Annotated[int | None, Query(ge=1, le=200)] = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    steps: bool = False,
) -> list[ProjectSummary]:
    """Projects, newest first: all of them, or one page (`limit`, `offset`). The header
    `X-Total-Count` is how many projects there are in all.

    With `steps=true` each project also carries its step counts (UI/UX revamp B-1), from a cache
    that is filled in the background (`services/project_summaries.py`).
    """
    response.headers["X-Total-Count"] = str(await projects_service.count_projects(session))
    projects = await projects_service.list_projects(session, limit=limit, offset=offset)
    facts = await project_summaries.facts(session, projects)
    if steps and limit is None and offset == 0:
        project_summaries.forget_others([project.id for project in projects])
    summaries: list[ProjectSummary] = []
    for project in projects:
        fact = facts[project.id]
        tally, current = (
            project_summaries.steps(project.id, fact.activity.revision) if steps else (None, False)
        )
        summaries.append(
            ProjectSummary(
                id=project.id,
                name=project.name,
                orientation=_orientation(project),
                kind=_kind(project),
                created_at=project.created_at,
                has_script=project.script_text is not None,
                last_activity_at=fact.last_activity_at,
                picture_url=fact.picture.url if fact.picture is not None else None,
                picture_source=fact.picture.source if fact.picture is not None else None,
                render_seconds=fact.render_seconds,
                queued=fact.activity.queued + fact.activity.paused,
                running=fact.activity.running,
                pipeline_active=fact.activity.pipeline_active,
                steps=(
                    ProjectStepsOut(
                        done=tally.done,
                        total=tally.total,
                        needs_you=tally.needs_you,
                        problems=tally.problems,
                        out_of_date=tally.out_of_date,
                        running=tally.running,
                    )
                    if tally is not None
                    else None
                ),
                steps_current=current,
            )
        )
    return summaries


@router.post(
    "/projects",
    response_model=ProjectDetail,
    status_code=status.HTTP_201_CREATED,
    responses=_INVALID,
)
async def create_project(body: ProjectCreate, session: SessionDep) -> ProjectDetail:
    try:
        project = await projects_service.create_project(
            session,
            body.name,
            body.orientation,
            body.speech_mode,
            body.kind,
            body.presenter_character_id,
            body.set_environment_id,
            body.caption_mode,
            body.callouts,
            body.voice_track,
            body.presenter_delivery,
            body.graphics,
            presenter_staging=body.presenter_staging,
            presenter_outfit=body.presenter_outfit,
            presenter_named_look_id=body.presenter_named_look_id,
            callout_style=body.callout_style,
            take_source=body.take_source,
            evidence=body.evidence,
            sound_effects=body.sound_effects,
            footage=body.footage,
            ai_suggestions=body.ai_suggestions,
        )
    except projects_service.ProjectValidationError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    return await _detail(session, project)


@router.get("/projects/{project_id}", response_model=ProjectDetail, responses=_NOT_FOUND)
async def get_project(project_id: int, session: SessionDep) -> ProjectDetail:
    return await _detail(session, await load_project(session, project_id))


@router.patch(
    "/projects/{project_id}",
    response_model=ProjectDetail,
    responses={**_NOT_FOUND, **_INVALID},
)
async def update_project(
    project_id: int, body: ProjectUpdate, session: SessionDep
) -> ProjectDetail:
    """Changes the fields that are sent: the name, the sizes, the frame rate, the story and the
    review points.
    """
    project = await load_project(session, project_id)
    try:
        project = await projects_service.update_project(
            session, project, body.model_dump(exclude_unset=True)
        )
    except projects_service.ProjectValidationError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    return await _detail(session, project)


@router.put(
    "/projects/{project_id}/graphic-suggestions",
    response_model=ProjectDetail,
    responses={**_NOT_FOUND, **_INVALID},
)
async def set_graphic_suggestions(
    project_id: int, body: GraphicSuggestionsSet, session: SessionDep
) -> ProjectDetail:
    """Replaces the words of the story marked as a suggested graphic. Only for an explainer with
    a continuous voice and graphics on. A suggestion is a hint: the shot planner may decline it.
    """
    project = await load_project(session, project_id)
    try:
        project = await projects_service.set_graphic_suggestions(
            session, project, [entry.model_dump() for entry in body.suggestions]
        )
    except projects_service.ProjectValidationError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    return await _detail(session, project)


class StoryPreviewIn(BaseModel):
    """The story as it would be saved: the editor's draft."""

    model_config = ConfigDict(extra="forbid")

    script_text: StrictStr | None = Field(max_length=projects_service.SCRIPT_MAX_CHARS)


class LostMarkOut(BaseModel):
    id: str
    text: str
    # "owner" for the owner's own mark, "glm" for a suggestion of the model.
    origin: Literal["owner", "glm"]
    # None while a suggestion is undecided.
    kept: bool | None


class StoryPreviewOut(BaseModel):
    """What saving the story would do to the words marked on it (B-7). Nothing is saved."""

    # The draft differs from the saved story.
    changed: bool
    # The owner's graphics whose words are gone: saving removes them.
    graphics_dropped: list[GraphicSuggestionOut]
    # The owner's graphics that follow their words.
    graphics_kept: int
    # Marks that would keep their place in the lists but lose their words ("Words changed").
    claims_lost: list[LostMarkOut]
    footage_lost: list[LostMarkOut]
    proposals_lost: list[LostMarkOut]


def _lost_marks(marks: list[story_preview_service.LostMark]) -> list[LostMarkOut]:
    return [
        LostMarkOut(
            id=mark.id,
            text=mark.text,
            origin="owner" if mark.origin == "owner" else "glm",
            kept=mark.kept,
        )
        for mark in marks
    ]


@router.post(
    "/projects/{project_id}/story-preview",
    response_model=StoryPreviewOut,
    responses={**_NOT_FOUND, **_INVALID},
)
async def preview_story(
    project_id: int, body: StoryPreviewIn, session: SessionDep
) -> StoryPreviewOut:
    """What saving this story would do, before it is saved (UI/UX revamp B-7): the graphics it
    drops and the claims, footage and graphic suggestions that would lose their words. Reads
    only; a POST because the draft can be long.
    """
    project = await load_project(session, project_id)
    preview = await story_preview_service.preview(session, project, body.script_text)
    return StoryPreviewOut(
        changed=preview.changed,
        graphics_dropped=[GraphicSuggestionOut(**entry) for entry in preview.graphics_dropped],
        graphics_kept=preview.graphics_kept,
        claims_lost=_lost_marks(preview.claims_lost),
        footage_lost=_lost_marks(preview.footage_lost),
        proposals_lost=_lost_marks(preview.proposals_lost),
    )


def content_length(request: Request) -> int | None:
    value = request.headers.get("content-length", "")
    return int(value) if value.isascii() and value.isdigit() else None


def require_octet_stream(request: Request) -> None:
    """415 unless the file is sent as the raw body with the content type
    application/octet-stream. A web page on another site cannot send this type without a
    CORS preflight, which this API never answers. Shared by every upload endpoint.
    """
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type != "application/octet-stream":
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "Send the file as the request body with the content type application/octet-stream.",
        )
