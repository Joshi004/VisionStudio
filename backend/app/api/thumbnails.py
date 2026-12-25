"""`/api/projects/{project_id}/thumbnails` and `.../thumbnail-ideas`: the optional thumbnail flow
of a project, for a story and for an explainer. A thumbnail is made in three steps (idea, image
prompt, picture), each of which can be done again on its own.

1. `POST .../thumbnail-ideas/run` starts the `write_thumbnail_ideas` job: one idea from the
   owner's hint or a set of four, with the presenter in it, not in it, or as the model decides.
   `then` says how far it goes by itself: each idea's prompt (`prompt`), or the prompt and the
   picture (`picture`).
2. `PUT .../thumbnail-ideas/{idea_id}` saves the owner's edit of an idea as a new idea and hides
   the edited one; `POST .../thumbnail-ideas/{idea_id}/hidden` hides or shows an idea.
3. `POST .../thumbnail-ideas/{idea_id}/prompts/run` starts the `write_thumbnail_prompt` job for
   one idea, with an optional note; `PUT .../thumbnail-ideas/{idea_id}/prompt` saves a prompt the
   owner wrote.
4. `POST .../thumbnail-ideas/{idea_id}/pictures` draws one prompt of the idea (GPU work).
5. `PUT .../thumbnails/{id}/headline` changes a headline and draws the picture again (no GPU).
6. `POST .../thumbnails/{id}/choose` makes a finished thumbnail the project's chosen one.
   `POST .../thumbnails/uploads` makes a picture the owner uploaded (to the Image lab's upload
   endpoint) a thumbnail, cropped where the owner placed the crop, and chooses it;
   `PUT .../thumbnails/{id}/crop` moves the crop of one (no GPU).
7. `GET .../thumbnails` answers everything the panels show in one call: the hooks, every idea
   with its prompts and why it is out of date, the newest ideas job, the people and places who
   may appear, and every thumbnail. "Out of date" is worked out on every read.

The rows and jobs are made by `app/services/thumbnail_ideas.py` and
`app/services/thumbnails.py`. The answers never return ORM objects.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal, cast

from fastapi import APIRouter, HTTPException, Path, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.errors import ErrorResponse
from app.api.jobs import JobStatus
from app.api.projects import load_project
from app.db.models import Job, LabImage, Project, ThumbnailPrompt
from app.db.session import SessionDep
from app.jobs import dispatcher
from app.services import thumbnail_idea_writer as writer
from app.services import thumbnail_ideas as ideas_service
from app.services import thumbnail_prompt_writer as prompt_writer
from app.services import thumbnails as thumbnails_service
from app.services import user_feedback
from app.services.storage import media_url

router = APIRouter()

# SQLite integers are 64-bit. Larger numbers cannot exist, and must not reach the database.
_MAX_INT = 2**63 - 1

IdeaId = Annotated[int, Path(ge=1, le=_MAX_INT)]

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "No such project."}}
_INVALID = {
    422: {
        "model": ErrorResponse,
        "description": "The Story Bible is missing, the idea, the prompt or the note cannot be "
        "used, the work is already running, or the thumbnail cannot be made.",
    }
}

Source = Literal["ai", "manual"]
TextArea = Literal[
    "left", "right", "top", "bottom", "top_left", "top_right", "bottom_left", "bottom_right"
]
Presenter = Literal["with", "without", "auto"]
Origin = Literal["generated", "upload"]
# Where a crop sits along one side: 0 keeps the left or top edge, 1 the right or bottom.
CropShare = Annotated[float, Field(ge=0.0, le=1.0)]


# --- What an idea holds ----------------------------------------------------------------------


class PersonIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(max_length=100)
    look: str = Field(max_length=100)


class IdeaIn(BaseModel):
    """One idea as the owner saves it. The service checks it again with the model's rules."""

    model_config = ConfigDict(extra="forbid")

    label: str = Field(max_length=500)
    # Empty only in an idea converted from before the click hooks.
    strategy: str | None = Field(default=None, max_length=100)
    hook_id: str | None = Field(default=None, max_length=100)
    click_reason: str | None = Field(default=None, max_length=2000)
    scene: str = Field(max_length=2000)
    headline: str = Field(max_length=500)
    text_area: TextArea
    people: list[PersonIn] = Field(max_length=writer.MAX_PEOPLE)
    # The id of the place that is the setting, or None. The service checks it again.
    environment: str | None = Field(default=None, max_length=100)
    people_reason: str = Field(default="", max_length=1000)


class PersonOut(BaseModel):
    id: str
    look: str


class IdeaContentOut(BaseModel):
    """What an idea says. `strategy`, `hook_id` and `click_reason` are None only in an idea
    converted from before the click hooks.
    """

    label: str
    strategy: str | None = None
    hook_id: str | None = None
    click_reason: str | None = None
    scene: str
    headline: str
    text_area: TextArea
    people: list[PersonOut]
    # The id of the place that is the setting, or None.
    environment: str | None = None
    people_reason: str = ""


class IdeaRequestOut(BaseModel):
    """What the owner asked for when the idea was written."""

    hint: str | None = None
    presenter: Presenter = "auto"
    count: int = writer.FULL_SET


class HookOut(BaseModel):
    """One thing in the video that would make the viewer press play."""

    id: str
    hook: str
    strategy: str
    emotion: str
    visual: str
    delivered_by: str


class HooksOut(BaseModel):
    """What the model found clickable: who the viewer is, what the video promises, and the hooks."""

    id: int
    version: int
    viewer: str
    promise: str
    hooks: list[HookOut]


class ThumbnailLookOut(BaseModel):
    slug: str
    description: str


class CastOptionOut(BaseModel):
    """A person who may appear, with the looks the owner may give them."""

    id: str
    name: str
    about: str
    looks: list[ThumbnailLookOut]


class PlaceOptionOut(BaseModel):
    """A place that may be the setting of a thumbnail."""

    id: str
    name: str


class ThumbnailJobOut(BaseModel):
    """A job's status, whatever it is."""

    id: int
    status: JobStatus
    phase: str | None
    error: str | None


class PromptOut(BaseModel):
    """One version of an idea's image prompt."""

    id: int
    version: int
    source: Source
    prompt: str
    # The owner's note this version was written with, or None.
    note: str | None
    created_at: datetime


class IdeaOut(BaseModel):
    id: int
    # The idea's number in the project, from 1 ("Idea 7").
    number: int
    source: Source
    hidden: bool
    # The idea this one is the owner's edit of, or None.
    edited_from_id: int | None
    # What the owner asked for; None for an idea the owner edited or one converted from before.
    request: IdeaRequestOut | None
    content: IdeaContentOut
    # Why the idea is out of date. Empty when it is current.
    reasons: list[str]
    # Its prompts, newest first.
    prompts: list[PromptOut]
    # Its newest prompt job, whatever its status, or None.
    prompt_job: ThumbnailJobOut | None
    created_at: datetime


# --- What a thumbnail holds ------------------------------------------------------------------


class ThumbnailSourceOut(BaseModel):
    """The picture an uploaded thumbnail is cropped from, so its crop can be placed again."""

    url: str
    width: int
    height: int


class ThumbnailOut(BaseModel):
    id: int
    # `upload` for a picture the owner brought; it has no idea, prompt or job.
    origin: Origin
    # Where the crop of an uploaded picture sits (0 to 1); None for the middle.
    crop_x: float | None
    crop_y: float | None
    # The uploaded picture itself; None for a generated thumbnail.
    source: ThumbnailSourceOut | None
    # The idea and the prompt it was drawn from; None when they are gone.
    idea_id: int | None
    prompt_id: int | None
    prompt_version: int | None
    headline: str
    text_area: TextArea
    chosen: bool
    # The finished picture with the headline drawn on it, or None until it exists.
    url: str | None
    width: int | None
    height: int | None
    # Whether the image model's picture is stored. False while it is still being made, and
    # also when the picture failed.
    has_picture: bool
    created_at: datetime
    # The job that makes the picture; None when it is gone.
    job: ThumbnailJobOut | None
    error: str | None
    # Why the idea it was made from is out of date. Empty when it is current.
    reasons: list[str]


class ThumbnailsState(BaseModel):
    # The newest hooks, or None.
    hooks: HooksOut | None
    # Every idea, hidden ones too, newest first.
    ideas: list[IdeaOut]
    # The newest ideas job, whatever its status.
    job: ThumbnailJobOut | None
    # Why no ideas can be written yet, or None.
    blocked_reason: str | None
    cast: list[CastOptionOut]
    # The places that may be the setting now. Empty for an explainer.
    places: list[PlaceOptionOut]
    thumbnails: list[ThumbnailOut]
    # The size of a finished thumbnail of this project.
    width: int
    height: int


class ThumbnailRunOut(BaseModel):
    job_id: int


class ThumbnailUploadOut(ThumbnailsState):
    # What the owner should know about fitting the picture (much cropped away, or enlarged).
    warnings: list[str]


class ThumbnailUploadIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # The lab image the owner uploaded (`POST /api/lab/images/uploads`).
    image_id: int = Field(ge=1, le=_MAX_INT)
    crop_x: CropShare | None = None
    crop_y: CropShare | None = None


class ThumbnailCropIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    crop_x: CropShare | None = None
    crop_y: CropShare | None = None


class IdeasRunIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    count: Literal[1, 4] = 1
    # The owner's hint; `thumbnail_idea_writer.clean_hint` checks it again.
    hint: str | None = Field(default=None, max_length=writer.HINT_MAX_CHARS * 2)
    presenter: Presenter = "auto"
    then: Literal["prompt", "picture"] = "prompt"


class IdeaHiddenIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    hidden: bool


class PromptRunIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # The owner's note on the newest prompt. `user_feedback.clean` checks it again.
    note: str | None = Field(default=None, max_length=user_feedback.MAX_CHARS)
    # `picture` draws the prompt once it is written.
    then: Literal["picture"] | None = None


class PromptIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    prompt: str = Field(max_length=prompt_writer.IMAGE_PROMPT_MAX_CHARS * 2)


class DrawIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # The prompt to draw; None for the idea's newest.
    prompt_id: int | None = Field(default=None, ge=1, le=_MAX_INT)


class ThumbnailHeadlineIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    headline: str = Field(max_length=500)


class ThumbnailChooseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    chosen: bool = True


# --- Mapping ---------------------------------------------------------------------------------


def _job_out(job: Job | None) -> ThumbnailJobOut | None:
    if job is None:
        return None
    return ThumbnailJobOut(
        id=job.id, status=cast(JobStatus, job.status), phase=job.phase, error=job.error
    )


def _prompt_out(row: ThumbnailPrompt) -> PromptOut:
    return PromptOut(
        id=row.id,
        version=row.version,
        source=cast(Source, row.source),
        prompt=row.prompt,
        note=user_feedback.text_of(row.inputs),
        created_at=row.created_at,
    )


def _idea_out(entry: ideas_service.IdeaEntry) -> IdeaOut:
    row = entry.row
    request = row.request if isinstance(row.request, dict) else None
    return IdeaOut(
        id=row.id,
        number=row.number,
        source=cast(Source, row.source),
        hidden=row.hidden,
        edited_from_id=row.edited_from_id,
        request=IdeaRequestOut.model_validate(request) if request is not None else None,
        content=IdeaContentOut.model_validate(row.content),
        reasons=entry.reasons,
        prompts=[_prompt_out(prompt) for prompt in entry.prompts],
        prompt_job=_job_out(entry.prompt_job),
        created_at=row.created_at,
    )


async def _state(session: AsyncSession, project: Project) -> ThumbnailsState:
    state = await thumbnails_service.state(session, project)
    ideas = state.ideas
    hooks = ideas.hooks
    return ThumbnailsState(
        hooks=(
            HooksOut(id=hooks.id, version=hooks.version, **hooks.content)
            if hooks is not None and isinstance(hooks.content, dict)
            else None
        ),
        ideas=[_idea_out(entry) for entry in ideas.ideas],
        job=_job_out(ideas.job),
        blocked_reason=ideas.blocked_reason,
        cast=[
            CastOptionOut(
                id=option.id,
                name=option.name,
                about=option.about,
                looks=[
                    ThumbnailLookOut(slug=look.slug, description=look.description)
                    for look in option.looks
                ],
            )
            for option in ideas.cast
        ],
        places=[PlaceOptionOut(id=place.id, name=place.name) for place in ideas.places],
        thumbnails=[
            ThumbnailOut(
                id=entry.row.id,
                origin=cast(Origin, entry.row.origin),
                crop_x=entry.row.crop_x,
                crop_y=entry.row.crop_y,
                source=(
                    ThumbnailSourceOut(
                        url=media_url(entry.source.path),
                        width=entry.source.width,
                        height=entry.source.height,
                    )
                    if entry.source is not None
                    else None
                ),
                idea_id=entry.row.idea_id,
                prompt_id=entry.row.prompt_id,
                prompt_version=entry.prompt_version,
                headline=entry.row.headline,
                text_area=cast(TextArea, entry.row.text_area),
                chosen=entry.row.chosen,
                url=media_url(entry.row.path) if entry.row.path is not None else None,
                width=entry.row.width,
                height=entry.row.height,
                has_picture=entry.row.background_image_id is not None,
                created_at=entry.row.created_at,
                job=_job_out(entry.job),
                error=entry.error,
                reasons=entry.reasons,
            )
            for entry in state.thumbnails
        ],
        width=state.width,
        height=state.height,
    )


def _refused(exc: ValueError) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))


# --- Endpoints -------------------------------------------------------------------------------


@router.get(
    "/projects/{project_id}/thumbnails",
    response_model=ThumbnailsState,
    responses=_NOT_FOUND,
)
async def get_thumbnails(project_id: int, session: SessionDep) -> ThumbnailsState:
    return await _state(session, await load_project(session, project_id))


@router.post(
    "/projects/{project_id}/thumbnail-ideas/run",
    response_model=ThumbnailRunOut,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def run_thumbnail_ideas(
    project_id: int, session: SessionDep, body: IdeasRunIn | None = None
) -> ThumbnailRunOut:
    """Starts the job that writes one idea or four. Refused while ideas are being written, so
    what was asked for is never dropped.
    """
    body = body or IdeasRunIn()
    project = await load_project(session, project_id)
    try:
        job = await ideas_service.start_ideas(
            session,
            project,
            count=body.count,
            presenter=body.presenter,
            hint=body.hint,
            then=body.then,
        )
    except ideas_service.ThumbnailIdeasError as exc:
        raise _refused(exc) from exc
    dispatcher.nudge()
    return ThumbnailRunOut(job_id=job.id)


@router.put(
    "/projects/{project_id}/thumbnail-ideas/{idea_id}",
    response_model=ThumbnailsState,
    responses={**_NOT_FOUND, **_INVALID},
)
async def save_thumbnail_idea(
    project_id: int, idea_id: IdeaId, body: IdeaIn, session: SessionDep
) -> ThumbnailsState:
    """Saves the owner's edit of an idea as a new idea, and hides the edited one."""
    project = await load_project(session, project_id)
    try:
        await ideas_service.save_manual_idea(session, project, idea_id, body.model_dump())
    except ideas_service.ThumbnailIdeasError as exc:
        raise _refused(exc) from exc
    return await _state(session, project)


@router.post(
    "/projects/{project_id}/thumbnail-ideas/{idea_id}/hidden",
    response_model=ThumbnailsState,
    responses={**_NOT_FOUND, **_INVALID},
)
async def hide_thumbnail_idea(
    project_id: int, idea_id: IdeaId, body: IdeaHiddenIn, session: SessionDep
) -> ThumbnailsState:
    """Hides an idea from the list, or shows it again. Its pictures stay."""
    project = await load_project(session, project_id)
    try:
        await ideas_service.set_hidden(session, project, idea_id, body.hidden)
    except ideas_service.ThumbnailIdeasError as exc:
        raise _refused(exc) from exc
    return await _state(session, project)


@router.post(
    "/projects/{project_id}/thumbnail-ideas/{idea_id}/prompts/run",
    response_model=ThumbnailsState,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def run_thumbnail_prompt(
    project_id: int, idea_id: IdeaId, session: SessionDep, body: PromptRunIn | None = None
) -> ThumbnailsState:
    """Starts the job that writes the idea's next prompt, and draws it when `then` is
    `picture`. Refused while a prompt of the idea is being written.
    """
    body = body or PromptRunIn()
    project = await load_project(session, project_id)
    try:
        idea = await ideas_service.get_idea(session, project, idea_id)
        await ideas_service.start_prompt(
            session, project, idea, note=body.note or None, then=body.then
        )
    except ideas_service.ThumbnailIdeasError as exc:
        raise _refused(exc) from exc
    dispatcher.nudge()
    return await _state(session, project)


@router.put(
    "/projects/{project_id}/thumbnail-ideas/{idea_id}/prompt",
    response_model=ThumbnailsState,
    responses={**_NOT_FOUND, **_INVALID},
)
async def save_thumbnail_prompt(
    project_id: int, idea_id: IdeaId, body: PromptIn, session: SessionDep
) -> ThumbnailsState:
    """Saves a prompt the owner wrote as the idea's next version."""
    project = await load_project(session, project_id)
    try:
        await ideas_service.save_manual_prompt(session, project, idea_id, body.prompt)
    except ideas_service.ThumbnailIdeasError as exc:
        raise _refused(exc) from exc
    return await _state(session, project)


@router.post(
    "/projects/{project_id}/thumbnail-ideas/{idea_id}/pictures",
    response_model=ThumbnailsState,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def draw_thumbnail(
    project_id: int, idea_id: IdeaId, session: SessionDep, body: DrawIn | None = None
) -> ThumbnailsState:
    """Draws one prompt of the idea (its newest when none is named)."""
    project = await load_project(session, project_id)
    try:
        idea = await ideas_service.get_idea(session, project, idea_id)
        await thumbnails_service.start_picture(
            session, project, idea, body.prompt_id if body is not None else None
        )
    except (ideas_service.ThumbnailIdeasError, thumbnails_service.ThumbnailError) as exc:
        raise _refused(exc) from exc
    dispatcher.nudge()
    return await _state(session, project)


@router.put(
    "/projects/{project_id}/thumbnails/{thumbnail_id}/headline",
    response_model=ThumbnailsState,
    responses={**_NOT_FOUND, **_INVALID},
)
async def change_headline(
    project_id: int, thumbnail_id: int, body: ThumbnailHeadlineIn, session: SessionDep
) -> ThumbnailsState:
    """Changes a headline and draws the picture again. No GPU work."""
    project = await load_project(session, project_id)
    try:
        await thumbnails_service.set_headline(session, project, thumbnail_id, body.headline)
    except thumbnails_service.ThumbnailError as exc:
        raise _refused(exc) from exc
    return await _state(session, project)


@router.post(
    "/projects/{project_id}/thumbnails/{thumbnail_id}/choose",
    response_model=ThumbnailsState,
    responses={**_NOT_FOUND, **_INVALID},
)
async def choose_thumbnail(
    project_id: int, thumbnail_id: int, session: SessionDep, body: ThumbnailChooseIn | None = None
) -> ThumbnailsState:
    """Makes a finished thumbnail the project's chosen one (`chosen` false clears the choice)."""
    project = await load_project(session, project_id)
    try:
        await thumbnails_service.set_chosen(
            session, project, thumbnail_id, body.chosen if body is not None else True
        )
    except thumbnails_service.ThumbnailError as exc:
        raise _refused(exc) from exc
    return await _state(session, project)


@router.post(
    "/projects/{project_id}/thumbnails/uploads",
    response_model=ThumbnailUploadOut,
    status_code=status.HTTP_201_CREATED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def add_thumbnail_upload(
    project_id: int, body: ThumbnailUploadIn, session: SessionDep
) -> ThumbnailUploadOut:
    """Makes a picture the owner uploaded a thumbnail: cropped to the thumbnail size where the
    crop was placed (the middle when it was not), with no headline, and chosen. No GPU work.
    """
    project = await load_project(session, project_id)
    try:
        row = await thumbnails_service.add_upload(
            session, project, body.image_id, body.crop_x, body.crop_y
        )
    except thumbnails_service.ThumbnailError as exc:
        raise _refused(exc) from exc
    image = await session.get(LabImage, row.background_image_id)
    warnings = thumbnails_service.fit_warnings(project, image) if image is not None else []
    state = await _state(session, project)
    return ThumbnailUploadOut(**state.model_dump(), warnings=warnings)


@router.put(
    "/projects/{project_id}/thumbnails/{thumbnail_id}/crop",
    response_model=ThumbnailsState,
    responses={**_NOT_FOUND, **_INVALID},
)
async def change_crop(
    project_id: int, thumbnail_id: int, body: ThumbnailCropIn, session: SessionDep
) -> ThumbnailsState:
    """Moves the crop of an uploaded thumbnail and draws it again. No GPU work."""
    project = await load_project(session, project_id)
    try:
        await thumbnails_service.set_crop(session, project, thumbnail_id, body.crop_x, body.crop_y)
    except thumbnails_service.ThumbnailError as exc:
        raise _refused(exc) from exc
    return await _state(session, project)
