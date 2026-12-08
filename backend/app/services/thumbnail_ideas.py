"""The thumbnail ideas of a project and their image prompts: who may appear, starting the jobs
that write them, saving the owner's edits, and reading them back.

A thumbnail is made in three steps, each of which can be done again on its own:

1. **Ideas.** `start_ideas` queues the `write_thumbnail_ideas` job: the story model finds the
   hooks of the script (or reuses the newest ones when they are current and one idea is asked
   for), then writes one idea from the owner's hint or a set of four. Each idea is a
   `thumbnail_ideas` row; what the model found clickable is a `thumbnail_hooks` row.
2. **Prompt.** `start_prompt` queues the `write_thumbnail_prompt` job for one idea: the
   image-prompt model turns the idea into the image model's prompt, a new `thumbnail_prompts`
   version. The owner may add a note, or write a version by hand (`save_manual_prompt`).
3. **Picture.** `services/thumbnails.start_picture` draws one prompt.

A run can go on by itself (`then`): ideas then prompts (`prompt`), or ideas then prompts then
pictures (`picture`), the first finished picture chosen when `choose_when_ready` is set.

Stored ideas and prompts are never changed. A hand edit of an idea is a new idea and the edited
one is hidden; `hidden` is the only column that changes. Whether an idea is out of date is worked
out on read from its `inputs` (the Story Bible and the hash of the script).

**Who may appear.** An explainer: its presenter. A story: every character linked to the project.
Each person is offered with the looks that have a picture (the character's usual look, and each
named look the pinned version froze); a character with no picture is left out, because the
picture step needs one to draw them. A picture shows at most one person.

**Which place may appear.** A story only: every environment linked to the project whose pinned
version has a reference picture. An explainer has none. A picture uses at most one place.

**When ideas can be made.** The Story Bible must exist. A render is not needed, and none is
used.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Final

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    CharacterNamedLook,
    Job,
    LibraryCharacter,
    LibraryCharacterVersion,
    Project,
    ProjectCharacterLink,
    StoryRender,
    ThumbnailHooks,
    ThumbnailIdea,
    ThumbnailPrompt,
    YouTubeDraft,
)
from app.db.state_memo import memoized_state
from app.jobs import store
from app.services import (
    character_links,
    character_versions,
    discovery,
    environment_links,
    environment_versions,
    explainer,
    image_models,
    provenance,
    story_bible,
    thumbnail_compose,
    user_feedback,
)
from app.services import thumbnail_idea_writer as writer
from app.services import thumbnail_prompt_writer as prompt_writer

IDEAS_JOB_TYPE: Final = "write_thumbnail_ideas"
PROMPT_JOB_TYPE: Final = "write_thumbnail_prompt"
# One prompt job per idea runs at a time: the key of `job.input` that names the idea.
PROMPT_DEDUPE_KEY: Final = "idea_id"

SOURCE_AI: Final = "ai"
SOURCE_MANUAL: Final = "manual"

# What a run does once its result is stored.
THEN_PROMPT: Final = "prompt"
THEN_PICTURE: Final = "picture"

STORY_BIBLE_KIND: Final = "story_bible"

DEFAULT_LOOK: Final = "default"

NO_BIBLE_MESSAGE: Final = "Write the Story Bible first: the thumbnail follows its tone."
BEING_WRITTEN_MESSAGE: Final = (
    "Thumbnail ideas are already being written. Wait for them, then ask again."
)
PROMPT_BEING_WRITTEN_MESSAGE: Final = (
    "A prompt is already being written for this idea. Wait for it, then ask again."
)
NO_IDEA_MESSAGE: Final = "There is no such thumbnail idea."
NO_PERSON_MESSAGE: Final = (
    "Nobody can appear in this project's thumbnails yet: the presenter or a character needs a "
    "look with a picture."
)
_FIELDS_OF_THE_PICTURE: Final = ("scene", "people", "environment", "text_area")

_ABOUT_MAX_CHARS: Final = 300
_LOOK_TEXT_MAX_CHARS: Final = 150
# The angle to draw a person from, best first: the face must be clear.
_PICTURE_ORDER: Final = ("front", "three_quarter", "face", "profile", "back")


class ThumbnailIdeasError(ValueError):
    """A request that cannot be done. The message is meant to be shown to the user."""


# --- Who may appear --------------------------------------------------------------------------


@dataclass(frozen=True)
class Look:
    """One look a person can wear in a thumbnail, with the lab image the picture is drawn from."""

    slug: str
    description: str
    image_id: int


@dataclass(frozen=True)
class CastOption:
    """One person who may appear. `id` is what the ideas call them."""

    id: str
    name: str
    about: str
    looks: list[Look]

    def for_model(self) -> dict[str, Any]:
        """What the model is told: no description of the person (the picture step shows the
        look's photo to the image model), only the id, the name and the looks. The lab image ids
        stay in the app.
        """
        return {
            "id": self.id,
            "name": self.name,
            "looks": [{"slug": look.slug, "description": look.description} for look in self.looks],
        }

    def look(self, slug: str) -> Look | None:
        return next((look for look in self.looks if look.slug == slug), None)


def _cut(text: str | None, limit: int) -> str:
    one_line = " ".join((text or "").split())
    return one_line if len(one_line) <= limit else one_line[:limit].rstrip()


def _best_picture(references: Any) -> int | None:
    """The lab image id of the clearest angle of a frozen list of `{angle, lab_image_id, ...}`."""
    found: dict[str, int] = {}
    for entry in references if isinstance(references, list) else []:
        if (
            isinstance(entry, dict)
            and isinstance(entry.get("angle"), str)
            and isinstance(entry.get("lab_image_id"), int)
        ):
            found[entry["angle"]] = entry["lab_image_id"]
    return next((found[angle] for angle in _PICTURE_ORDER if angle in found), None)


async def _looks_of(
    session: AsyncSession, character: LibraryCharacter, version: LibraryCharacterVersion
) -> list[Look]:
    """The looks of one pinned version that have a picture, the usual look first."""
    looks: list[Look] = []
    usual = _best_picture(version.look_references)
    if usual is not None:
        looks.append(
            Look(
                slug=DEFAULT_LOOK,
                description=_cut(
                    f"usual look: {character.outfit}" if character.outfit else "usual look",
                    _LOOK_TEXT_MAX_CHARS,
                ),
                image_id=usual,
            )
        )
    named = [item for item in version.named_looks or [] if isinstance(item, dict)]
    slugs = [str(item.get("slug")) for item in named if item.get("slug")]
    descriptions: dict[str, str] = {}
    if slugs:
        rows = await session.execute(
            select(CharacterNamedLook.slug, CharacterNamedLook.description).where(
                CharacterNamedLook.character_id == character.id,
                CharacterNamedLook.slug.in_(slugs),
            )
        )
        descriptions = {slug: description for slug, description in rows}
    for item in named:
        slug = item.get("slug")
        picture = _best_picture(item.get("references"))
        if isinstance(slug, str) and slug != DEFAULT_LOOK and picture is not None:
            looks.append(
                Look(
                    slug=slug,
                    description=_cut(descriptions.get(slug) or slug, _LOOK_TEXT_MAX_CHARS),
                    image_id=picture,
                )
            )
    return looks


async def _explainer_options(session: AsyncSession, project: Project) -> list[CastOption]:
    presenter = await explainer.presenter_of(session, project.id)
    if presenter is None:
        return []
    link = (
        (
            await session.execute(
                select(ProjectCharacterLink).where(
                    ProjectCharacterLink.project_id == project.id,
                    ProjectCharacterLink.character_id == presenter.id,
                )
            )
        )
        .scalars()
        .first()
    )
    version = (
        await character_versions.get_version(session, presenter.id, link.pinned_version)
        if link is not None
        else await character_versions.latest_version(session, presenter.id)
    )
    if version is None:
        return []
    looks = await _looks_of(session, presenter, version)
    # The outfit the owner chose for the presenter is listed first.
    if project.presenter_named_look_id is not None:
        chosen = await session.get(CharacterNamedLook, project.presenter_named_look_id)
        if chosen is not None:
            looks.sort(key=lambda look: look.slug != chosen.slug)
    if not looks:
        return []
    return [
        CastOption(
            id=explainer.slug_of(presenter.name, "presenter"),
            name=presenter.name,
            about=_cut(presenter.appearance, _ABOUT_MAX_CHARS),
            looks=looks,
        )
    ]


async def _story_options(session: AsyncSession, project: Project) -> list[CastOption]:
    links = await character_links.state(session, project.id)
    options: list[CastOption] = []
    for entry in links.entries:
        info = entry.info
        if info is None:
            continue
        version = await character_versions.get_version(
            session, info.character.id, info.link.pinned_version
        )
        if version is None:
            continue
        looks = await _looks_of(session, info.character, version)
        if not looks:
            continue
        description = entry.item.get("description")
        options.append(
            CastOption(
                id=str(entry.item["id"]),
                name=str(entry.item.get("name") or info.character.name),
                about=_cut(
                    description if isinstance(description, str) else info.character.appearance,
                    _ABOUT_MAX_CHARS,
                ),
                looks=looks,
            )
        )
    return options


async def cast_options(session: AsyncSession, project: Project) -> list[CastOption]:
    """The people who may appear in this project's thumbnails, each with the looks that have a
    picture. Worked out on every call.
    """
    if explainer.is_explainer(project):
        return await _explainer_options(session, project)
    return await _story_options(session, project)


@dataclass(frozen=True)
class PlaceOption:
    """One place that may be the setting of a thumbnail. `id` is what the ideas call it, and
    `image_id` the lab image of the place's reference picture.
    """

    id: str
    name: str
    image_id: int

    def for_model(self) -> dict[str, Any]:
        """What the model is told. The lab image id stays in the app."""
        return {"id": self.id, "name": self.name}


async def place_options(session: AsyncSession, project: Project) -> list[PlaceOption]:
    """The places that may be the setting of this project's thumbnails: for a story, each linked
    environment whose pinned version has a reference picture. An explainer has none. Worked out
    on every call.
    """
    if explainer.is_explainer(project):
        return []
    links = await environment_links.state(session, project.id)
    options: list[PlaceOption] = []
    for entry in links.entries:
        info = entry.info
        if info is None:
            continue
        version = await environment_versions.get_version(
            session, info.environment.id, info.link.pinned_version
        )
        if version is None or version.reference_image_id is None:
            continue
        options.append(
            PlaceOption(
                id=str(entry.item["id"]),
                name=str(entry.item.get("name") or info.environment.name),
                image_id=version.reference_image_id,
            )
        )
    return options


def looks_of(options: list[CastOption]) -> dict[str, set[str]]:
    """The checker's view of `options`: each person's id with the look slugs they may wear."""
    return {option.id: {look.slug for look in option.looks} for option in options}


# --- Hooks, ideas and prompts ----------------------------------------------------------------


async def latest_hooks(session: AsyncSession, project_id: int) -> ThumbnailHooks | None:
    """The project's newest hooks, or None when it has none."""
    statement = (
        select(ThumbnailHooks)
        .where(ThumbnailHooks.project_id == project_id)
        .order_by(ThumbnailHooks.version.desc())
        .limit(1)
    )
    return (await session.execute(statement)).scalars().first()


async def save_hooks(
    session: AsyncSession,
    *,
    project_id: int,
    job_id: int,
    inputs: dict[str, Any],
    content: dict[str, Any],
) -> ThumbnailHooks:
    """Adds the next version of the hooks. Flushes but does not commit."""
    highest = (
        await session.execute(
            select(func.max(ThumbnailHooks.version)).where(ThumbnailHooks.project_id == project_id)
        )
    ).scalar_one_or_none()
    row = ThumbnailHooks(
        project_id=project_id,
        version=(highest or 0) + 1,
        job_id=job_id,
        inputs=inputs,
        content=content,
    )
    session.add(row)
    await session.flush()
    return row


async def list_ideas(session: AsyncSession, project_id: int) -> list[ThumbnailIdea]:
    """Every idea of the project, hidden ones too, newest first."""
    statement = (
        select(ThumbnailIdea)
        .where(ThumbnailIdea.project_id == project_id)
        .order_by(ThumbnailIdea.number.desc())
        .execution_options(populate_existing=True)
    )
    return list((await session.execute(statement)).scalars())


async def get_idea(session: AsyncSession, project: Project, idea_id: int) -> ThumbnailIdea:
    """One idea of the project. Raises ThumbnailIdeasError when it is not one of its ideas."""
    row = await session.get(ThumbnailIdea, idea_id)
    if row is None or row.project_id != project.id:
        raise ThumbnailIdeasError(NO_IDEA_MESSAGE)
    return row


async def _add_idea(
    session: AsyncSession,
    *,
    project_id: int,
    source: str,
    job_id: int | None,
    hooks_id: int | None,
    request: dict[str, Any] | None,
    inputs: dict[str, Any],
    content: dict[str, Any],
    edited_from_id: int | None = None,
) -> ThumbnailIdea:
    highest = (
        await session.execute(
            select(func.max(ThumbnailIdea.number)).where(ThumbnailIdea.project_id == project_id)
        )
    ).scalar_one_or_none()
    row = ThumbnailIdea(
        project_id=project_id,
        number=(highest or 0) + 1,
        hooks_id=hooks_id,
        source=source,
        job_id=job_id,
        edited_from_id=edited_from_id,
        request=request,
        inputs=inputs,
        content=content,
    )
    session.add(row)
    await session.flush()
    return row


async def save_ideas(
    session: AsyncSession,
    *,
    project_id: int,
    job_id: int,
    hooks_id: int,
    request: dict[str, Any] | None,
    inputs: dict[str, Any],
    contents: list[dict[str, Any]],
) -> list[ThumbnailIdea]:
    """Adds the ideas the model wrote, in the order it wrote them. Flushes but does not commit:
    the job commits them together with finishing itself.
    """
    rows: list[ThumbnailIdea] = []
    for content in contents:
        rows.append(
            await _add_idea(
                session,
                project_id=project_id,
                source=SOURCE_AI,
                job_id=job_id,
                hooks_id=hooks_id,
                request=request,
                inputs=inputs,
                content=content,
            )
        )
    return rows


async def prompts_of(
    session: AsyncSession, idea_ids: list[int]
) -> dict[int, list[ThumbnailPrompt]]:
    """The prompts of each idea, newest first. An idea with none is left out."""
    if not idea_ids:
        return {}
    statement = (
        select(ThumbnailPrompt)
        .where(ThumbnailPrompt.idea_id.in_(idea_ids))
        .order_by(ThumbnailPrompt.idea_id, ThumbnailPrompt.version.desc())
    )
    found: dict[int, list[ThumbnailPrompt]] = {}
    for row in (await session.execute(statement)).scalars():
        found.setdefault(row.idea_id, []).append(row)
    return found


async def newest_prompt(session: AsyncSession, idea_id: int) -> ThumbnailPrompt | None:
    """The idea's newest prompt, or None when it has none."""
    statement = (
        select(ThumbnailPrompt)
        .where(ThumbnailPrompt.idea_id == idea_id)
        .order_by(ThumbnailPrompt.version.desc())
        .limit(1)
    )
    return (await session.execute(statement)).scalars().first()


async def save_prompt(
    session: AsyncSession,
    *,
    idea: ThumbnailIdea,
    source: str,
    job_id: int | None,
    inputs: dict[str, Any],
    text: str,
) -> ThumbnailPrompt:
    """Adds the idea's next prompt version. Flushes but does not commit."""
    highest = (
        await session.execute(
            select(func.max(ThumbnailPrompt.version)).where(ThumbnailPrompt.idea_id == idea.id)
        )
    ).scalar_one_or_none()
    row = ThumbnailPrompt(
        project_id=idea.project_id,
        idea_id=idea.id,
        version=(highest or 0) + 1,
        source=source,
        job_id=job_id,
        inputs=inputs,
        prompt=text,
    )
    session.add(row)
    await session.flush()
    return row


async def newest_render(session: AsyncSession, project_id: int) -> StoryRender | None:
    """The project's newest finished render, or None when it has none."""
    statement = (
        select(StoryRender)
        .where(StoryRender.project_id == project_id)
        .order_by(StoryRender.render_number.desc())
        .limit(1)
    )
    return (await session.execute(statement)).scalars().first()


# --- What an idea is made from ---------------------------------------------------------------


def _saved_inputs(bible: Any, script: str) -> dict[str, Any]:
    """What an idea is built from, in the artifact shape of D-3: the Story Bible and the hash of
    the script that was read.
    """
    return {
        "artifacts": [{"kind": STORY_BIBLE_KIND, "id": bible.id, "version": bible.version}],
        "script_sha256": story_bible.story_sha256(script),
    }


def _recorded(inputs: Any, kind: str) -> dict[str, Any] | None:
    """The artifact record of this kind in `inputs`."""
    if not isinstance(inputs, dict):
        return None
    for artifact in inputs.get("artifacts") or []:
        if isinstance(artifact, dict) and artifact.get("kind") == kind:
            return artifact
    return None


def out_of_date_reasons(inputs: Any, bible: Any, script_text: str) -> list[str]:
    """Why an idea (or the hooks) made from `inputs` is no longer current, one sentence each. A
    render never makes it out of date: the model reads text only. Inputs made before the script
    was recorded are not judged on the script.
    """
    reasons: list[str] = []
    if not provenance.same_row(_recorded(inputs, STORY_BIBLE_KIND), bible):
        reasons.append("The Story Bible was written again since this idea was made.")
    recorded_script = inputs.get("script_sha256") if isinstance(inputs, dict) else None
    if recorded_script is not None and recorded_script != story_bible.story_sha256(script_text):
        reasons.append("The script changed since this idea was made.")
    return reasons


async def scene_titles(session: AsyncSession, project_id: int) -> list[str]:
    """The titles of the project's newest scene discovery, in order; empty when it has none."""
    row = await discovery.latest(session, "scenes", project_id)
    content = row.content if row is not None else None
    scenes = content.get("scenes") if isinstance(content, dict) else None
    titles: list[str] = []
    for scene in scenes if isinstance(scenes, list) else []:
        title = scene.get("title") if isinstance(scene, dict) else None
        if isinstance(title, str) and title.strip():
            titles.append(title.strip())
    return titles


async def youtube_title(session: AsyncSession, project_id: int) -> str | None:
    """The title of the project's newest YouTube draft, or None when it has none."""
    statement = (
        select(YouTubeDraft)
        .where(YouTubeDraft.project_id == project_id)
        .order_by(YouTubeDraft.version.desc())
        .limit(1)
    )
    draft = (await session.execute(statement)).scalars().first()
    content = draft.content if draft is not None else None
    title = content.get("title") if isinstance(content, dict) else None
    return title.strip() if isinstance(title, str) and title.strip() else None


# --- Starting the ideas ----------------------------------------------------------------------


async def start_ideas(
    session: AsyncSession,
    project: Project,
    *,
    count: int,
    presenter: str,
    hint: str | None = None,
    then: str = THEN_PROMPT,
    choose_when_ready: dict[str, Any] | None = None,
    refuse_if_busy: bool = True,
) -> Job:
    """Queues the job that writes `count` ideas (1 or 4), from a copy of what they are made
    from, and commits. `presenter` is `with`, `without` or `auto`; `hint` the owner's hint or
    None. `then` says how far the run goes by itself: `prompt` (each idea's prompt is written)
    or `picture` (and drawn). `choose_when_ready` (`{"chosen_before": id or None}`) makes the
    first finished picture the chosen one, unless the chosen thumbnail changed meanwhile (the
    YouTube draft).

    If a job is already waiting or running for the project, that job is returned and no new one
    is made; with `refuse_if_busy` that is refused instead, so what the owner asked for is never
    dropped silently. Raises ThumbnailIdeasError.
    """
    if count not in writer.COUNTS:
        raise ThumbnailIdeasError(f"Ask for {writer.ONE_IDEA} idea or {writer.FULL_SET}.")
    if presenter not in writer.PRESENTER_CHOICES:
        raise ThumbnailIdeasError("Say whether the presenter appears.")
    if then not in (THEN_PROMPT, THEN_PICTURE):
        raise ThumbnailIdeasError("Say how far the ideas should go.")
    try:
        clean_hint = writer.clean_hint(hint)
    except ValueError as exc:
        raise ThumbnailIdeasError(str(exc)) from exc
    bible = await story_bible.latest(session, project.id)
    if bible is None:
        raise ThumbnailIdeasError(NO_BIBLE_MESSAGE)
    options = await cast_options(session, project)
    if presenter == "with" and not options:
        raise ThumbnailIdeasError(NO_PERSON_MESSAGE)
    places = await place_options(session, project)
    script = project.script_text or ""
    context = writer.context_for_model(
        bible.content,
        project.orientation,
        script,
        await scene_titles(session, project.id),
        [option.for_model() for option in options],
        [place.for_model() for place in places],
        await youtube_title(session, project.id),
    )
    visible = [idea for idea in await list_ideas(session, project.id) if not idea.hidden]
    job_input: dict[str, Any] = {
        "context": context,
        "looks_of": {person: sorted(slugs) for person, slugs in looks_of(options).items()},
        "place_ids": [place.id for place in places],
        "saved_inputs": _saved_inputs(bible, script),
        "count": count,
        "presenter": presenter,
        "hint": clean_hint,
        "existing": writer.existing_for_model([idea.content for idea in visible]),
        "then": then,
    }
    hooks = await latest_hooks(session, project.id)
    if (
        count == writer.ONE_IDEA
        and hooks is not None
        and not out_of_date_reasons(hooks.inputs, bible, script)
    ):
        job_input["hooks"] = {"id": hooks.id, "content": hooks.content}
    if choose_when_ready is not None:
        job_input["choose_when_ready"] = choose_when_ready
    job, created = await store.create_job(
        session, project_id=project.id, type=IDEAS_JOB_TYPE, provider="llm", input=job_input
    )
    if not created and refuse_if_busy:
        raise ThumbnailIdeasError(BEING_WRITTEN_MESSAGE)
    return job


# --- Starting a prompt -----------------------------------------------------------------------


@dataclass(frozen=True)
class Subjects:
    """Who and what an idea shows, as the image model is given them."""

    person: CastOption | None
    look: Look | None
    place: PlaceOption | None


async def subjects_of(session: AsyncSession, project: Project, idea: ThumbnailIdea) -> Subjects:
    """The person (with the look) and the place of an idea. Raises ThumbnailIdeasError when one
    of them has no picture any more.
    """
    content = idea.content if isinstance(idea.content, dict) else {}
    person: CastOption | None = None
    look: Look | None = None
    people = content.get("people") or []
    if people:
        wanted = people[0]
        options = {option.id: option for option in await cast_options(session, project)}
        person = options.get(str(wanted.get("id")))
        look = person.look(str(wanted.get("look"))) if person is not None else None
        if person is None or look is None:
            raise ThumbnailIdeasError(
                f"Idea {idea.number}: {wanted.get('id')} with the look '{wanted.get('look')}' "
                "has no picture any more. Change the idea first."
            )
    place: PlaceOption | None = None
    place_id = content.get("environment")
    if place_id:
        place = next(
            (option for option in await place_options(session, project) if option.id == place_id),
            None,
        )
        if place is None:
            raise ThumbnailIdeasError(
                f"Idea {idea.number}: the place '{place_id}' has no picture any more. "
                "Change the idea first."
            )
    return Subjects(person=person, look=look, place=place)


def picture_shape(project: Project) -> str:
    """The shape of the project's thumbnails, for example `16:9`."""
    return image_models.pick_aspect_ratio(*thumbnail_compose.size_for(project.orientation))


async def active_prompt_job(session: AsyncSession, project_id: int, idea_id: int) -> Job | None:
    """The prompt job of the idea that is waiting or running, or None."""
    statement = (
        select(Job)
        .where(
            Job.project_id == project_id,
            Job.type == PROMPT_JOB_TYPE,
            Job.status.in_(store.ACTIVE_STATUSES),
        )
        .order_by(Job.id.desc())
        .execution_options(populate_existing=True)
    )
    for job in (await session.execute(statement)).scalars():
        if isinstance(job.input, dict) and job.input.get(PROMPT_DEDUPE_KEY) == idea_id:
            return job
    return None


async def start_prompt(
    session: AsyncSession,
    project: Project,
    idea: ThumbnailIdea,
    *,
    note: str | None = None,
    then: str | None = None,
    choose_when_ready: dict[str, Any] | None = None,
    commit: bool = True,
    refuse_if_busy: bool = True,
) -> Job:
    """Queues the job that writes the idea's next prompt. `note` is the owner's note on the
    newest prompt (the model gets both). `then` `picture` draws the prompt once it is stored,
    with `choose_when_ready` as `start_ideas` says. With `commit=False` the job is only flushed.
    If a prompt job of this idea is already waiting or running, it is returned, or refused with
    `refuse_if_busy`. Raises ThumbnailIdeasError.
    """
    if then not in (None, THEN_PICTURE):
        raise ThumbnailIdeasError("Say how far the prompt should go.")
    feedback: user_feedback.Feedback | None = None
    if note:
        try:
            text = user_feedback.clean(note)
        except ValueError as exc:
            raise ThumbnailIdeasError(str(exc)) from exc
        previous = await newest_prompt(session, idea.id)
        feedback = user_feedback.Feedback(
            text=text,
            previous=previous.prompt if previous is not None else None,
            base_version=previous.version if previous is not None else 0,
        )
    bible = await story_bible.latest(session, project.id)
    if bible is None:
        raise ThumbnailIdeasError(NO_BIBLE_MESSAGE)
    subjects = await subjects_of(session, project, idea)
    person = (
        {"name": subjects.person.name, "look": subjects.look.description}
        if subjects.person is not None and subjects.look is not None
        else None
    )
    context = prompt_writer.context_for_model(
        bible.content,
        picture_shape(project),
        dict(idea.content),
        person,
        subjects.place.name if subjects.place is not None else None,
    )
    saved_inputs: dict[str, Any] = {}
    if feedback is not None:
        saved_inputs["feedback"] = feedback.for_version()
    job_input: dict[str, Any] = {
        PROMPT_DEDUPE_KEY: idea.id,
        "context": context,
        "person_name": subjects.person.name if subjects.person is not None else None,
        "saved_inputs": saved_inputs,
        "then": then,
    }
    if feedback is not None:
        job_input["feedback"] = feedback.for_job()
    if choose_when_ready is not None:
        job_input["choose_when_ready"] = choose_when_ready
    job, created = await store.create_job(
        session,
        project_id=project.id,
        type=PROMPT_JOB_TYPE,
        provider="llm",
        input=job_input,
        commit=commit,
        dedupe_key=PROMPT_DEDUPE_KEY,
    )
    if not created and refuse_if_busy:
        raise ThumbnailIdeasError(PROMPT_BEING_WRITTEN_MESSAGE)
    return job


# --- The owner's edits -----------------------------------------------------------------------


async def save_manual_idea(
    session: AsyncSession, project: Project, idea_id: int, content: dict[str, Any]
) -> ThumbnailIdea:
    """Stores the owner's edit of an idea as a new idea (`source` `manual`), hides the edited
    one, and commits. The checks are the model's, with the edited idea's hooks. When what the
    picture shows did not change (only the label, the click reason or the headline), the edited
    idea's newest prompt is carried over, so the new idea can be drawn at once. Refused while a
    prompt is being written for the edited idea. Raises ThumbnailIdeasError.
    """
    edited = await get_idea(session, project, idea_id)
    if await active_prompt_job(session, project.id, edited.id) is not None:
        raise ThumbnailIdeasError(PROMPT_BEING_WRITTEN_MESSAGE)
    hooks = await session.get(ThumbnailHooks, edited.hooks_id) if edited.hooks_id else None
    hook_ids = (
        {hook["id"] for hook in hooks.content.get("hooks", [])}
        if hooks is not None and isinstance(hooks.content, dict)
        else None
    )
    options = await cast_options(session, project)
    place_ids = {place.id for place in await place_options(session, project)}
    try:
        checked = writer.check_idea(
            content, "idea", looks_of(options), place_ids, hook_ids, by_owner=True
        )
    except ValueError as exc:
        raise ThumbnailIdeasError(str(exc)) from exc
    row = await _add_idea(
        session,
        project_id=project.id,
        source=SOURCE_MANUAL,
        job_id=None,
        hooks_id=edited.hooks_id,
        request=None,
        inputs=edited.inputs if isinstance(edited.inputs, dict) else {},
        content=checked,
        edited_from_id=edited.id,
    )
    before = edited.content if isinstance(edited.content, dict) else {}
    if all(before.get(field) == checked.get(field) for field in _FIELDS_OF_THE_PICTURE):
        prompt = await newest_prompt(session, edited.id)
        if prompt is not None:
            await save_prompt(
                session,
                idea=row,
                source=prompt.source,
                job_id=prompt.job_id,
                inputs={"copied_from": prompt.id},
                text=prompt.prompt,
            )
    edited.hidden = True
    await session.commit()
    return row


async def set_hidden(
    session: AsyncSession, project: Project, idea_id: int, hidden: bool
) -> ThumbnailIdea:
    """Hides an idea from the list, or shows it again, and commits. Its pictures stay."""
    row = await get_idea(session, project, idea_id)
    row.hidden = hidden
    await session.commit()
    return row


async def save_manual_prompt(
    session: AsyncSession, project: Project, idea_id: int, text: str
) -> ThumbnailPrompt:
    """Stores the owner's prompt as the idea's next version (`source` `manual`), and commits.
    Raises ThumbnailIdeasError.
    """
    idea = await get_idea(session, project, idea_id)
    subjects = await subjects_of(session, project, idea)
    try:
        checked = prompt_writer.check_prompt(
            text, subjects.person.name if subjects.person is not None else None, by_owner=True
        )
    except ValueError as exc:
        raise ThumbnailIdeasError(str(exc)) from exc
    previous = await newest_prompt(session, idea.id)
    row = await save_prompt(
        session,
        idea=idea,
        source=SOURCE_MANUAL,
        job_id=None,
        inputs={"edited_from": previous.id} if previous is not None else {},
        text=checked,
    )
    await session.commit()
    return row


# --- Reading the state -----------------------------------------------------------------------


@dataclass(frozen=True)
class IdeaEntry:
    """One idea and where it stands."""

    row: ThumbnailIdea
    # Its prompts, newest first.
    prompts: list[ThumbnailPrompt]
    # Its newest prompt job, whatever its status, or None.
    prompt_job: Job | None
    # Why it is out of date. Empty when it is current.
    reasons: list[str]


@dataclass(frozen=True)
class IdeasState:
    """What the thumbnail panels show of the ideas."""

    hooks: ThumbnailHooks | None
    # Every idea, hidden ones too, newest first.
    ideas: list[IdeaEntry]
    # The newest ideas job, whatever its status.
    job: Job | None
    # Why no ideas can be written yet, or None.
    blocked_reason: str | None
    # The people who may appear now, each with their looks.
    cast: list[CastOption]
    # The places that may be the setting now.
    places: list[PlaceOption]


async def _newest_prompt_jobs(session: AsyncSession, project_id: int) -> dict[int, Job]:
    """The newest prompt job of each idea of the project."""
    statement = (
        select(Job)
        .where(Job.project_id == project_id, Job.type == PROMPT_JOB_TYPE)
        .order_by(Job.id.desc())
        .execution_options(populate_existing=True)
    )
    found: dict[int, Job] = {}
    for job in (await session.execute(statement)).scalars():
        idea_id = job.input.get(PROMPT_DEDUPE_KEY) if isinstance(job.input, dict) else None
        if isinstance(idea_id, int) and idea_id not in found:
            found[idea_id] = job
    return found


@memoized_state
async def state(session: AsyncSession, project: Project) -> IdeasState:
    """The project's thumbnail ideas with their prompts and where they stand. Worked out on
    every read; nothing here is stored.
    """
    bible = await story_bible.latest(session, project.id)
    script_text = project.script_text or ""
    ideas = await list_ideas(session, project.id)
    prompts = await prompts_of(session, [idea.id for idea in ideas])
    jobs = await _newest_prompt_jobs(session, project.id)
    return IdeasState(
        hooks=await latest_hooks(session, project.id),
        ideas=[
            IdeaEntry(
                row=idea,
                prompts=prompts.get(idea.id, []),
                prompt_job=jobs.get(idea.id),
                reasons=out_of_date_reasons(idea.inputs, bible, script_text),
            )
            for idea in ideas
        ],
        job=await store.latest_job(session, project.id, IDEAS_JOB_TYPE),
        blocked_reason=None if bible is not None else NO_BIBLE_MESSAGE,
        cast=await cast_options(session, project),
        places=await place_options(session, project),
    )
