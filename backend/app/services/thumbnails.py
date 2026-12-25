"""The thumbnails of a project: drawing one image prompt of one idea, drawing the headline on it,
and choosing one.

The ideas and their prompts are `services/thumbnail_ideas.py`. This module takes one prompt of
one idea and:

1. builds the picture's prompt in code (`image_prompt`) around the prompt that was written for
   the idea, so what the idea decided (who appears, where the headline goes) is what the picture
   is asked for;
2. starts one Image lab run: text to image when nobody and no place is used, Qwen-Image-2.1's
   edit endpoint otherwise, with the person's look picture as the first reference ("image 1" in
   the prompt) and the place's picture after it (YTF-006);
3. when the picture is stored (`on_thumbnail_image_stored`, called by `jobs/generate_lab_image`),
   draws the headline on it (`services/thumbnail_compose.py`) and stores the finished PNG under
   the project's media folder.

The owner can also bring a picture of their own (`add_upload`): an uploaded lab image becomes a
thumbnail with no idea and no run, cropped to the thumbnail size where the owner placed the crop
(`set_crop` moves it later), and is chosen at once.

Changing the headline later draws the same picture again with no GPU work. At most one thumbnail
of a project is chosen. Whether a thumbnail is out of date is worked out on read from its idea;
nothing is stored and nothing is deleted.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Final

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import settings as settings_service
from app.db.models import (
    Job,
    LabImage,
    LabRun,
    Project,
    Thumbnail,
    ThumbnailIdea,
    ThumbnailPrompt,
)
from app.db.session import SessionLocal
from app.db.state_memo import memoized_state
from app.jobs.store import ACTIVE_STATUSES
from app.services import (
    frame_images,
    graphic_theme,
    image_lab,
    image_models,
    thumbnail_compose,
    thumbnail_ideas,
)
from app.services import thumbnail_idea_writer as writer
from app.services.image_lab import LabInputError, QwenEditForm, QwenLabForm, Ref
from app.services.image_models import IMAGE_MODE_KEY
from app.services.storage import StorageError, get_storage
from app.services.thumbnail_prompt_writer import AREA_WORDS

_logger = logging.getLogger(__name__)

NO_PROMPT_MESSAGE: Final = "This idea has no prompt yet. Write its prompt first."
NO_SUCH_PROMPT_MESSAGE: Final = "There is no such prompt of this idea."
NO_THUMBNAIL_MESSAGE: Final = "There is no such thumbnail."
NOT_READY_MESSAGE: Final = "This thumbnail has no picture yet."
NO_UPLOAD_MESSAGE: Final = "There is no such uploaded picture. Upload it again."
NOT_AN_UPLOAD_MESSAGE: Final = "Only a picture you uploaded can be cropped again."

# `thumbnails.origin`: drawn from an idea's prompt, or brought by the owner.
ORIGIN_GENERATED: Final = "generated"
ORIGIN_UPLOAD: Final = "upload"
# The headline area of an uploaded picture. Its headline starts empty (the owner's picture has
# its own text, if any); the owner may add one later, and it is drawn here.
_UPLOAD_TEXT_AREA: Final = "left"

# The key on a picture's `lab_image` job input that asks for the picture to be chosen once it is
# ready (the YouTube draft, YT-003): `{"chosen_before": id or None}`, the thumbnail that was the
# chosen one when the draft was asked for. It is chosen only if that is still the chosen one.
CHOOSE_WHEN_READY_KEY: Final = "choose_when_ready"


class ThumbnailError(ValueError):
    """A request that cannot be done. The message is meant to be shown to the user."""


# --- The picture's prompt ------------------------------------------------------------------


def _sentence(text: str) -> str:
    text = text.strip()
    return text if text.endswith((".", "!", "?")) else text + "."


def image_prompt(
    written: str,
    text_area: str,
    people: list[str],
    shape: str,
    place_name: str | None = None,
) -> str:
    """The prompt the image model gets for one picture: the shape, what each reference picture
    is, the prompt written for the idea (`written`), and the closing rules (the empty area for
    the headline, no text). `people` is the name of each person who appears, in the order of the
    references (the first person is image 1). `place_name` is the place that is the setting,
    when there is one: its picture is the reference after the people's. With no people and no
    place the prompt is for text to image. `shape` is the picture's shape, for example `16:9`.
    """
    area = AREA_WORDS.get(text_area, "one side")
    parts = [f"A bold, eye-catching video thumbnail picture, {shape} shape."]
    for number, name in enumerate(people, start=1):
        parts.append(
            f"Image {number} shows {name}. Draw {name} in the new picture with exactly the face, "
            f"hair, skin and clothes of image {number}, and do not copy the plain backdrop of "
            f"image {number}."
        )
    if place_name is not None:
        number = len(people) + 1
        parts.append(
            f"Image {number} shows the place {place_name}. Use it as the setting of the new "
            f"picture, with its look, materials and colours, and do not copy any person that is "
            f"in image {number}."
        )
    parts.append(_sentence(written))
    parts.append(
        f"Keep the {area} of the picture empty, plain and calm, with nothing important in it, "
        "because a headline is added there later. Sharp focus, strong contrast, clear and easy "
        "to read when small. There is no text, letter, word, number, logo, caption or watermark "
        "anywhere in the picture."
    )
    return " ".join(parts)


# --- Making a picture ----------------------------------------------------------------------


async def _prompt_of(
    session: AsyncSession, idea: ThumbnailIdea, prompt_id: int | None
) -> ThumbnailPrompt:
    if prompt_id is None:
        prompt = await thumbnail_ideas.newest_prompt(session, idea.id)
        if prompt is None:
            raise ThumbnailError(NO_PROMPT_MESSAGE)
        return prompt
    prompt = await session.get(ThumbnailPrompt, prompt_id)
    if prompt is None or prompt.idea_id != idea.id:
        raise ThumbnailError(NO_SUCH_PROMPT_MESSAGE)
    return prompt


async def start_picture(
    session: AsyncSession,
    project: Project,
    idea: ThumbnailIdea,
    prompt_id: int | None = None,
    *,
    choose_when_ready: dict[str, Any] | None = None,
    commit: bool = True,
) -> Thumbnail:
    """Starts the Image lab run that draws one prompt of an idea (the newest when `prompt_id` is
    None) and adds its `thumbnails` row, and commits (with `commit=False` it only flushes).
    `choose_when_ready` is written on the picture's job (see `on_thumbnail_image_stored`). The
    caller nudges the dispatcher. Raises ThumbnailError.
    """
    prompt = await _prompt_of(session, idea, prompt_id)
    try:
        subjects = await thumbnail_ideas.subjects_of(session, project, idea)
    except thumbnail_ideas.ThumbnailIdeasError as exc:
        raise ThumbnailError(str(exc)) from exc
    content = idea.content if isinstance(idea.content, dict) else {}
    references: list[Ref] = []
    people: list[str] = []
    if subjects.person is not None and subjects.look is not None:
        people.append(subjects.person.name)
        references.append(Ref(source="lab", id=subjects.look.image_id))
    if subjects.place is not None:
        references.append(Ref(source="lab", id=subjects.place.image_id))
    shape = thumbnail_ideas.picture_shape(project)
    text_area = str(content.get("text_area") or "left")
    full_prompt = image_prompt(
        prompt.prompt,
        text_area,
        people,
        shape,
        subjects.place.name if subjects.place is not None else None,
    )
    mode = image_models.resolve_mode(await settings_service.get_str(session, IMAGE_MODE_KEY))
    try:
        if references:
            run, job = await image_lab.create_qwen_edit_run(
                session,
                QwenEditForm(
                    prompt=full_prompt,
                    mode=mode,
                    aspect_ratio=shape,
                    seed=None,
                    steps=None,
                    references=references,
                ),
                commit=False,
            )
        else:
            run, job = await image_lab.create_qwen_run(
                session,
                QwenLabForm(
                    prompt=full_prompt, mode=mode, aspect_ratio=shape, seed=None, steps=None
                ),
                commit=False,
            )
    except LabInputError as exc:
        await session.rollback()
        raise ThumbnailError(f"Idea {idea.number}: {exc}") from exc
    if choose_when_ready is not None:
        # The job has not run yet, and nothing rewrites its input afterwards.
        job.input = {
            **(job.input if isinstance(job.input, dict) else {}),
            CHOOSE_WHEN_READY_KEY: choose_when_ready,
        }
    row = Thumbnail(
        project_id=project.id,
        idea_id=idea.id,
        prompt_id=prompt.id,
        lab_run_id=run.id,
        headline=str(content.get("headline") or ""),
        text_area=text_area,
    )
    session.add(row)
    await session.flush()
    if commit:
        await session.commit()
    _logger.info(
        "project %d: thumbnail picture started from idea %d, prompt version %d",
        project.id,
        idea.number,
        prompt.version,
    )
    return row


async def chosen_id(session: AsyncSession, project_id: int) -> int | None:
    """The id of the project's chosen thumbnail, or None when none is chosen."""
    statement = (
        select(Thumbnail.id)
        .where(Thumbnail.project_id == project_id, Thumbnail.chosen.is_(True))
        .limit(1)
    )
    return (await session.execute(statement)).scalars().first()


async def _covered_ideas(session: AsyncSession, project_id: int) -> set[int]:
    """The ids of the ideas that have a picture: one stored, or one being made. An idea whose
    picture failed has none.
    """
    rows = list(
        (
            await session.execute(
                select(Thumbnail).where(
                    Thumbnail.project_id == project_id, Thumbnail.idea_id.is_not(None)
                )
            )
        ).scalars()
    )
    run_ids = [row.lab_run_id for row in rows if row.lab_run_id is not None]
    runs: list[LabRun] = []
    if run_ids:
        runs = list((await session.execute(select(LabRun).where(LabRun.id.in_(run_ids)))).scalars())
    jobs = await image_lab.jobs_for_runs(session, runs)
    run_by_id = {run.id: run for run in runs}
    covered: set[int] = set()
    for row in rows:
        run = run_by_id.get(row.lab_run_id) if row.lab_run_id is not None else None
        job = jobs.get(run.id) if run is not None else None
        if row.idea_id is not None and (
            row.background_image_id is not None
            or (job is not None and job.status in ACTIVE_STATUSES)
        ):
            covered.add(row.idea_id)
    return covered


async def ideas_without_picture(session: AsyncSession, project: Project) -> list[ThumbnailIdea]:
    """The shown ideas that have a prompt but no picture (none stored and none being made),
    newest first.
    """
    ideas = [
        idea for idea in await thumbnail_ideas.list_ideas(session, project.id) if not idea.hidden
    ]
    prompts = await thumbnail_ideas.prompts_of(session, [idea.id for idea in ideas])
    covered = await _covered_ideas(session, project.id)
    return [idea for idea in ideas if idea.id in prompts and idea.id not in covered]


# --- Drawing the headline ------------------------------------------------------------------


async def _accent(session: AsyncSession, project_id: int) -> str | None:
    """The accent colour of the project's graphics look, or None when it has none."""
    theme = await graphic_theme.latest(session, project_id)
    content = theme.content if theme is not None else None
    inner = content.get("theme") if isinstance(content, dict) else None
    accent = inner.get("accent") if isinstance(inner, dict) else None
    return thumbnail_compose.valid_accent(accent)


async def _draw(session: AsyncSession, row: Thumbnail, project: Project) -> str | None:
    """Draws the headline on the row's picture and stores the result as the row's finished
    PNG. Returns the path of the PNG it replaced (to delete after the commit), or None. Does
    not commit. Raises ThumbnailError.
    """
    image = (
        await session.get(LabImage, row.background_image_id)
        if row.background_image_id is not None
        else None
    )
    if image is None:
        raise ThumbnailError(NOT_READY_MESSAGE)
    storage = get_storage()
    width, height = thumbnail_compose.size_for(project.orientation)
    written: list[Path] = []

    def new_path(ext: str) -> Path:
        path = storage.new_temp_path(ext)
        written.append(path)
        return path

    try:
        temp = await thumbnail_compose.compose(
            storage.get_path(image.path),
            new_path,
            width=width,
            height=height,
            headline=row.headline,
            text_area=row.text_area,
            accent=await _accent(session, project.id),
            centering=thumbnail_compose.clamp_centering(row.crop_x, row.crop_y),
        )
        stored = await storage.save(
            await storage.describe_temp(temp), project.id, temp.suffix.lstrip(".")
        )
    except (thumbnail_compose.ThumbnailPictureError, StorageError) as exc:
        for path in written:
            storage.discard(path)
        raise ThumbnailError(f"The thumbnail could not be drawn: {exc}") from exc
    replaced = row.path
    row.path = stored.relative_path
    row.width = width
    row.height = height
    return replaced


async def _delete_file(relative_path: str | None) -> None:
    """Removes a replaced PNG of ours. Best effort: a file that is left behind does no harm."""
    if relative_path is None:
        return
    try:
        await get_storage().delete_media(relative_path)
    except StorageError:
        _logger.warning("a replaced thumbnail file could not be removed: %s", relative_path)


async def on_thumbnail_image_stored(run_id: int) -> bool:
    """Called (best effort) once a `lab_image` job has stored its picture. When the picture is
    the one a thumbnail was waiting for, it becomes the thumbnail's picture and the headline is
    drawn on it. Returns True when the thumbnail was finished. Does nothing (False) for any
    other picture. A headline that cannot be drawn leaves the picture attached, and drawing
    again (changing the headline) can be tried by hand.
    """
    async with SessionLocal() as session:
        row = (
            (await session.execute(select(Thumbnail).where(Thumbnail.lab_run_id == run_id)))
            .scalars()
            .first()
        )
        if row is None or row.background_image_id is not None:
            await session.commit()
            return False
        image = (
            (await session.execute(select(LabImage).where(LabImage.run_id == run_id)))
            .scalars()
            .first()
        )
        project = await session.get(Project, row.project_id)
        if image is None or project is None:
            await session.commit()
            return False
        row.background_image_id = image.id
        await session.flush()
        try:
            await _draw(session, row, project)
        except ThumbnailError as exc:
            _logger.warning("thumbnail %d: %s", row.id, exc)
            await session.commit()
            return False
        await _choose_if_asked(session, row, run_id)
        await session.commit()
    _logger.info("thumbnail %d: finished from run %d", row.id, run_id)
    return True


async def _choose_if_asked(session: AsyncSession, row: Thumbnail, run_id: int) -> None:
    """Makes the finished thumbnail the chosen one when its picture's job asks for it
    (`choose_when_ready`) and the chosen thumbnail is still the one that was chosen when it was
    asked for. A choice the owner made meanwhile is never replaced. Does not commit.
    """
    run = await session.get(LabRun, run_id)
    job = await session.get(Job, run.job_id) if run is not None and run.job_id is not None else None
    marker = (
        job.input.get(CHOOSE_WHEN_READY_KEY)
        if job is not None and isinstance(job.input, dict)
        else None
    )
    if not isinstance(marker, dict) or row.path is None:
        return
    if await chosen_id(session, row.project_id) != marker.get("chosen_before"):
        return
    await session.execute(
        update(Thumbnail).where(Thumbnail.project_id == row.project_id).values(chosen=False)
    )
    row.chosen = True


# --- A picture the owner brought -----------------------------------------------------------


async def _choose(session: AsyncSession, row: Thumbnail) -> None:
    """Makes `row` the project's chosen thumbnail, clearing the earlier choice. Does not
    commit.
    """
    await session.execute(
        update(Thumbnail).where(Thumbnail.project_id == row.project_id).values(chosen=False)
    )
    row.chosen = True


async def add_upload(
    session: AsyncSession,
    project: Project,
    image_id: int,
    crop_x: float | None,
    crop_y: float | None,
) -> Thumbnail:
    """Makes the owner's uploaded lab image a thumbnail of the project: cropped to the
    thumbnail size around (`crop_x`, `crop_y`), each 0 to 1 and the middle when None, with no
    headline. It becomes the chosen one, and everything is committed. No GPU work. Raises
    ThumbnailError.
    """
    image = await session.get(LabImage, image_id)
    if image is None or image.origin != "upload":
        raise ThumbnailError(NO_UPLOAD_MESSAGE)
    row = Thumbnail(
        project_id=project.id,
        origin=ORIGIN_UPLOAD,
        background_image_id=image.id,
        headline="",
        text_area=_UPLOAD_TEXT_AREA,
        crop_x=crop_x,
        crop_y=crop_y,
    )
    session.add(row)
    await session.flush()
    try:
        await _draw(session, row, project)
    except ThumbnailError:
        await session.rollback()
        raise
    await _choose(session, row)
    await session.commit()
    _logger.info(
        "project %d: thumbnail %d uploaded from lab image %d", project.id, row.id, image.id
    )
    return row


async def set_crop(
    session: AsyncSession,
    project: Project,
    thumbnail_id: int,
    crop_x: float | None,
    crop_y: float | None,
) -> Thumbnail:
    """Moves the crop of an uploaded thumbnail and draws it again (no GPU work), and commits.
    Raises ThumbnailError.
    """
    row = await _get(session, project, thumbnail_id)
    if row.origin != ORIGIN_UPLOAD:
        raise ThumbnailError(NOT_AN_UPLOAD_MESSAGE)
    row.crop_x = crop_x
    row.crop_y = crop_y
    replaced = await _draw(session, row, project)
    await session.commit()
    await _delete_file(replaced)
    return row


def fit_warnings(project: Project, image: LabImage) -> list[str]:
    """What the owner should know about fitting an uploaded picture to the thumbnail size (a
    large part cropped away, or a small picture enlarged). Warnings only.
    """
    width, height = thumbnail_compose.size_for(project.orientation)
    return frame_images.frame_warnings(image.width, image.height, width, height)


# --- Editing and choosing ------------------------------------------------------------------


async def _get(session: AsyncSession, project: Project, thumbnail_id: int) -> Thumbnail:
    row = await session.get(Thumbnail, thumbnail_id)
    if row is None or row.project_id != project.id:
        raise ThumbnailError(NO_THUMBNAIL_MESSAGE)
    return row


async def set_headline(
    session: AsyncSession, project: Project, thumbnail_id: int, headline: str
) -> Thumbnail:
    """Changes a thumbnail's headline and draws the picture again (no GPU work), and commits.
    An empty headline draws no text. Raises ThumbnailError.
    """
    row = await _get(session, project, thumbnail_id)
    try:
        text = writer.check_headline(headline)
    except ValueError as exc:
        raise ThumbnailError(str(exc)) from exc
    row.headline = text
    replaced = await _draw(session, row, project)
    await session.commit()
    await _delete_file(replaced)
    return row


async def set_chosen(
    session: AsyncSession, project: Project, thumbnail_id: int, chosen: bool
) -> Thumbnail:
    """Makes a thumbnail the project's chosen one (clearing the earlier choice), or clears the
    choice, and commits. Only a finished thumbnail can be chosen. Raises ThumbnailError.
    """
    row = await _get(session, project, thumbnail_id)
    if chosen and row.path is None:
        raise ThumbnailError(NOT_READY_MESSAGE)
    await _choose(session, row)
    row.chosen = chosen
    await session.commit()
    return row


# --- Reading the state ---------------------------------------------------------------------


@dataclass(frozen=True)
class ThumbnailEntry:
    """One thumbnail and where it stands."""

    row: Thumbnail
    # The `lab_image` job that makes the picture; None when its run or job is gone.
    job: Job | None
    # The run's error when the picture failed.
    error: str | None
    # Why the idea this thumbnail was made from is out of date. Empty when it is current.
    reasons: list[str]
    # The version of the idea's prompt it was drawn from, or None when it is gone.
    prompt_version: int | None
    # The uploaded picture an uploaded thumbnail is cropped from, or None (a generated
    # thumbnail, or an upload whose picture is gone).
    source: LabImage | None = None


@dataclass(frozen=True)
class ThumbnailsState:
    """What the thumbnail panels show."""

    ideas: thumbnail_ideas.IdeasState
    thumbnails: list[ThumbnailEntry]
    # The size of a finished thumbnail of this project.
    width: int
    height: int


@memoized_state
async def state(session: AsyncSession, project: Project) -> ThumbnailsState:
    """The ideas and every thumbnail with where it stands, newest first. Worked out on every
    read; nothing here is stored.
    """
    ideas = await thumbnail_ideas.state(session, project)
    rows = list(
        (
            await session.execute(
                select(Thumbnail)
                .where(Thumbnail.project_id == project.id)
                .order_by(Thumbnail.id.desc())
                .execution_options(populate_existing=True)
            )
        ).scalars()
    )
    run_ids = [row.lab_run_id for row in rows if row.lab_run_id is not None]
    runs: list[LabRun] = []
    if run_ids:
        runs = list((await session.execute(select(LabRun).where(LabRun.id.in_(run_ids)))).scalars())
    jobs = await image_lab.jobs_for_runs(session, runs)
    run_by_id = {run.id: run for run in runs}
    upload_image_ids = [
        row.background_image_id
        for row in rows
        if row.origin == ORIGIN_UPLOAD and row.background_image_id is not None
    ]
    sources: dict[int, LabImage] = {}
    if upload_image_ids:
        sources = {
            image.id: image
            for image in (
                await session.execute(select(LabImage).where(LabImage.id.in_(upload_image_ids)))
            ).scalars()
        }
    reasons_of = {entry.row.id: entry.reasons for entry in ideas.ideas}
    version_of = {prompt.id: prompt.version for entry in ideas.ideas for prompt in entry.prompts}

    entries: list[ThumbnailEntry] = []
    for row in rows:
        run = run_by_id.get(row.lab_run_id) if row.lab_run_id is not None else None
        entries.append(
            ThumbnailEntry(
                row=row,
                job=jobs.get(run.id) if run is not None else None,
                error=run.error if run is not None else None,
                reasons=reasons_of.get(row.idea_id, []) if row.idea_id is not None else [],
                prompt_version=version_of.get(row.prompt_id) if row.prompt_id is not None else None,
                source=(
                    sources.get(row.background_image_id)
                    if row.origin == ORIGIN_UPLOAD and row.background_image_id is not None
                    else None
                ),
            )
        )
    width, height = thumbnail_compose.size_for(project.orientation)
    return ThumbnailsState(ideas=ideas, thumbnails=entries, width=width, height=height)
