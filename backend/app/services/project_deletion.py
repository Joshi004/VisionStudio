"""Deleting a story project, and choosing which of its characters and environments go with it
(PHASE-055).

Deleting the project row removes every story artifact and job of the project (ON DELETE
CASCADE), and its media folder `media/<project_id>/` holds the files they made (and
`evidence/<project_id>/` and `footage/<project_id>/` the research rounds of the evidence layer,
EVD-003, and of the footage layer, FTG-007). The project's
music (the takes of its cues and the recordings of its themes) and sound effects (EXM-006) are
Music lab runs: their rows and files are removed after the project row, unless something else
(an edit of one, a trial case) uses a run. The library
characters and environments the project used are separate. Only the ones the project made
itself (the item's `origin_project_id` is the project) are offered for deletion with it, all
ticked by default, and the user can untick any of them. An item made in the Laboratory, or by
another project, is shown as kept and is refused here: it can only be deleted in the Laboratory,
which can delete anything. An owned item that another project uses as well is deleted just the
same when it is ticked, and that other project is flagged (`services/library_deletion.py`).

Order: everything that could refuse is checked first, then the project row is deleted and
committed, then the ticked library items, then the files. Once the project row is gone nothing
is refused any more: a problem with one library item or file is logged and the rest goes on.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Final, Literal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    Job,
    LabVoiceRun,
    LibraryCharacter,
    LibraryEnvironment,
    MusicTake,
    MusicTheme,
    MusicThemeCandidate,
    MusicThemeVersion,
    Project,
    ProjectCastCharacter,
    ProjectCastEnvironment,
    ProjectCharacterLink,
    ProjectEnvironmentLink,
    ShotTake,
    SoundEffectTake,
    StoryRender,
)
from app.jobs import store
from app.services import (
    evidence_rounds,
    footage_rounds,
    lab_deletion,
    library_deletion,
    server_cleanup,
)
from app.services.library_deletion import Kind
from app.services.server_cleanup import PurgePlan
from app.services.storage import Storage, StorageError

_logger = logging.getLogger(__name__)

How = Literal["created", "mapped", "cast", "made_for_project"]

_KINDS: Final[tuple[Kind, ...]] = ("character", "environment")


class ProjectDeletionError(ValueError):
    """A request that cannot be done. The message is meant to be shown to the user."""


class ProjectBusyError(ProjectDeletionError):
    """The project has work running."""


class InvalidSelectionError(ProjectDeletionError):
    """A chosen item is not one of the project's."""


@dataclass(frozen=True)
class ItemPreview:
    """One library item the project used."""

    kind: Kind
    library_id: int
    name: str
    # created: made for the project by the pipeline. mapped: chosen from the library. cast: in
    # the project's cast only. made_for_project: made for it earlier and no longer linked.
    how: How
    archived: bool
    in_cast: bool
    # True when the project made the item itself: only then can it be deleted with the project.
    owned: bool
    # For an item that is not owned: the name of the project that made it, or None when it was
    # made in the Laboratory (or its project is gone). Always None for an owned item.
    owner_project_name: str | None
    # The names of the other projects that use it. They are flagged if it is deleted.
    other_projects: list[str]
    # Why it cannot be deleted now, or None. Always None for an item that is not owned.
    blocked_reason: str | None


@dataclass(frozen=True)
class ProjectPreview:
    """What the delete dialog shows. `blocked_reason` is set while the project has work running."""

    project_id: int
    name: str
    blocked_reason: str | None
    take_count: int
    render_count: int
    characters: list[ItemPreview]
    environments: list[ItemPreview]


async def _is_busy(session: AsyncSession, project_id: int) -> bool:
    found = await session.execute(
        select(Job.id)
        .where(Job.project_id == project_id, Job.status.in_(store.ACTIVE_STATUSES))
        .limit(1)
    )
    return found.first() is not None


async def _how_by_id(
    session: AsyncSession, kind: Kind, project_id: int
) -> tuple[dict[int, How], set[int]]:
    """The library ids the project used and how (a link, else the cast, else made for it), and
    which of them are in its cast.
    """
    how: dict[int, How] = {}
    if kind == "character":
        links = await session.execute(
            select(ProjectCharacterLink.character_id, ProjectCharacterLink.how).where(
                ProjectCharacterLink.project_id == project_id
            )
        )
        cast = await session.execute(
            select(ProjectCastCharacter.character_id).where(
                ProjectCastCharacter.project_id == project_id
            )
        )
        origin = await session.execute(
            select(LibraryCharacter.id).where(LibraryCharacter.origin_project_id == project_id)
        )
    else:
        links = await session.execute(
            select(ProjectEnvironmentLink.environment_id, ProjectEnvironmentLink.how).where(
                ProjectEnvironmentLink.project_id == project_id
            )
        )
        cast = await session.execute(
            select(ProjectCastEnvironment.environment_id).where(
                ProjectCastEnvironment.project_id == project_id
            )
        )
        origin = await session.execute(
            select(LibraryEnvironment.id).where(LibraryEnvironment.origin_project_id == project_id)
        )
    for library_id, link_how in links.all():
        how[library_id] = "created" if link_how == "created" else "mapped"
    in_cast = set(cast.scalars())
    for library_id in sorted(in_cast):
        how.setdefault(library_id, "cast")
    for library_id in origin.scalars():
        how.setdefault(library_id, "made_for_project")
    return how, in_cast


async def _owned_ids(session: AsyncSession, kind: Kind, project_id: int) -> set[int]:
    """The library ids of the items the project made itself: the only ones it may delete."""
    if kind == "character":
        found = await session.execute(
            select(LibraryCharacter.id).where(LibraryCharacter.origin_project_id == project_id)
        )
    else:
        found = await session.execute(
            select(LibraryEnvironment.id).where(LibraryEnvironment.origin_project_id == project_id)
        )
    return set(found.scalars())


async def _item_previews(session: AsyncSession, kind: Kind, project_id: int) -> list[ItemPreview]:
    how_by_id, in_cast = await _how_by_id(session, kind, project_id)
    previews: list[ItemPreview] = []
    for library_id in sorted(how_by_id):
        item = (
            await session.get(LibraryCharacter, library_id)
            if kind == "character"
            else await session.get(LibraryEnvironment, library_id)
        )
        if item is None:
            continue
        info = await library_deletion.preview(
            session, kind, library_id, ignore_project_id=project_id
        )
        owned = item.origin_project_id == project_id
        owner_name: str | None = None
        if not owned and item.origin_project_id is not None:
            owner = await session.get(Project, item.origin_project_id)
            owner_name = owner.name if owner is not None else None
        previews.append(
            ItemPreview(
                kind=kind,
                library_id=library_id,
                name=item.name,
                how=how_by_id[library_id],
                archived=item.archived,
                in_cast=library_id in in_cast,
                owned=owned,
                owner_project_name=owner_name,
                other_projects=[use.project_name for use in info.projects],
                # An item that is not owned is never offered, so nothing blocks it here.
                blocked_reason=info.blocked_reason if owned else None,
            )
        )
    return previews


async def preview(session: AsyncSession, project: Project) -> ProjectPreview:
    """Everything the user is asked about before the project is deleted."""
    busy = await _is_busy(session, project.id)
    characters = await _item_previews(session, "character", project.id)
    environments = await _item_previews(session, "environment", project.id)
    if busy:
        # The whole project is refused, so one reason says it all.
        characters = [_without_reason(item) for item in characters]
        environments = [_without_reason(item) for item in environments]
    takes = await session.execute(
        select(func.count()).select_from(ShotTake).where(ShotTake.project_id == project.id)
    )
    renders = await session.execute(
        select(func.count()).select_from(StoryRender).where(StoryRender.project_id == project.id)
    )
    return ProjectPreview(
        project_id=project.id,
        name=project.name,
        blocked_reason="Stop the pipeline and any running work of this project first."
        if busy
        else None,
        take_count=takes.scalar_one(),
        render_count=renders.scalar_one(),
        characters=characters,
        environments=environments,
    )


def _without_reason(item: ItemPreview) -> ItemPreview:
    return ItemPreview(
        kind=item.kind,
        library_id=item.library_id,
        name=item.name,
        how=item.how,
        archived=item.archived,
        in_cast=item.in_cast,
        owned=item.owned,
        owner_project_name=item.owner_project_name,
        other_projects=item.other_projects,
        blocked_reason=None,
    )


async def _server_job_ids(
    session: AsyncSession, project_id: int, voice_run_ids: set[int]
) -> set[int]:
    """The project's jobs, and the jobs of the speech samples made for it, for the optional
    cleanup of the GPU server. The jobs of the project go with its row, so they are read first.
    """
    project_jobs = await session.execute(select(Job.id).where(Job.project_id == project_id))
    job_ids = set(project_jobs.scalars())
    if voice_run_ids:
        voice_jobs = await session.execute(
            select(LabVoiceRun.job_id).where(
                LabVoiceRun.id.in_(voice_run_ids), LabVoiceRun.job_id.is_not(None)
            )
        )
        job_ids |= set(voice_jobs.scalars())
    return job_ids


async def _music_run_ids(session: AsyncSession, project_id: int) -> set[int]:
    """The Music lab runs made for the project: the takes of its music cues, the recordings of
    its themes (candidates and emotional versions) and its sound effects. Their rows go with the
    project (the link is SET NULL on the run), but the runs and their files do not, so they are
    read before the project row is deleted.
    """
    queries = (
        select(MusicTake.lab_run_id).where(MusicTake.project_id == project_id),
        select(SoundEffectTake.lab_run_id).where(SoundEffectTake.project_id == project_id),
        select(MusicThemeCandidate.lab_run_id)
        .join(MusicTheme, MusicTheme.id == MusicThemeCandidate.theme_row_id)
        .where(MusicTheme.project_id == project_id),
        select(MusicThemeVersion.lab_run_id)
        .join(MusicTheme, MusicTheme.id == MusicThemeVersion.theme_row_id)
        .where(MusicTheme.project_id == project_id),
    )
    run_ids: set[int] = set()
    for query in queries:
        found = await session.execute(query)
        run_ids |= {run_id for run_id in found.scalars() if run_id is not None}
    return run_ids


async def delete_project(
    session: AsyncSession,
    storage: Storage,
    project: Project,
    character_ids: list[int],
    environment_ids: list[int],
    *,
    purge_server: bool = False,
) -> PurgePlan | None:
    """Deletes the project, the chosen characters and environments, and the files, and commits.

    Raises ProjectBusyError while the project has work running, InvalidSelectionError for an
    item that the project did not make itself, and LibraryItemBusyError for an item that cannot be
    deleted now. Nothing is deleted when any of these is raised.

    With `purge_server` it returns what to purge on the GPU server afterwards
    (`server_cleanup.purge`): the jobs of the project and of the items deleted with it, read
    before the rows are gone. Otherwise None.
    """
    if await _is_busy(session, project.id):
        raise ProjectBusyError("Stop the pipeline and any running work of this project first.")

    project_id = project.id
    # Only what the project made itself can go with it. What it merely used belongs to the
    # Laboratory (or to another project) and is deleted there.
    allowed = {
        "character": await _owned_ids(session, "character", project_id),
        "environment": await _owned_ids(session, "environment", project_id),
    }
    used = {
        "character": set((await _how_by_id(session, "character", project_id))[0]),
        "environment": set((await _how_by_id(session, "environment", project_id))[0]),
    }
    chosen: list[tuple[Kind, int]] = []
    selection: list[tuple[Kind, list[int]]] = [
        ("character", character_ids),
        ("environment", environment_ids),
    ]
    for kind, ids in selection:
        for library_id in dict.fromkeys(ids):
            if library_id not in allowed[kind]:
                if library_id in used[kind]:
                    raise InvalidSelectionError(
                        f"The {kind} {library_id} was not made by this project, so it cannot be "
                        "deleted with it. Delete it in the Laboratory."
                    )
                raise InvalidSelectionError(
                    f"The {kind} {library_id} is not used by this project, so it cannot be "
                    "deleted with it."
                )
            await library_deletion.ensure_deletable(
                session, kind, library_id, ignore_project_id=project_id
            )
            chosen.append((kind, library_id))

    # Speech samples made for the project stay in the Voice lab's tables after the project is
    # gone (the link is SET NULL), so they are found now.
    voice_runs = await session.execute(
        select(LabVoiceRun.id).where(LabVoiceRun.project_id == project_id)
    )
    voice_run_ids = set(voice_runs.scalars())

    # The music, theme recordings and sounds made for the project are Music lab runs that stay in
    # the lab's table after the project is gone (their takes go with the row), so they are found
    # now.
    music_run_ids = await _music_run_ids(session, project_id)

    plan: PurgePlan | None = None
    if purge_server:
        job_ids = await _server_job_ids(session, project_id, voice_run_ids)
        plan = await server_cleanup.make_plan(session, job_ids)

    await session.delete(project)
    await session.commit()
    _logger.info("project %d deleted; %d library item(s) chosen", project_id, len(chosen))

    for kind, library_id in chosen:
        try:
            item_plan = await library_deletion.delete_item(
                session, storage, kind, library_id, purge_server=purge_server
            )
            plan = server_cleanup.merge(plan, item_plan)
        except library_deletion.LibraryDeletionError:
            # Something started on it since the check. The project is already gone, so the
            # item stays in the library and the user can delete it there.
            await session.rollback()
            _logger.warning("could not delete %s %d with the project", kind, library_id)

    await library_deletion.remove_voice_runs(session, storage, voice_run_ids)
    await lab_deletion.remove_music_runs(session, storage, music_run_ids)
    try:
        await storage.delete_project_dir(project_id)
    except (StorageError, OSError):
        _logger.exception("could not remove the media folder of project %d", project_id)
    # The research rounds of the evidence layer (EVD-003) are files of the project too.
    try:
        await evidence_rounds.remove_project_folder(project_id)
    except (StorageError, OSError):
        _logger.exception("could not remove the evidence folder of project %d", project_id)
    # The research rounds of the footage layer (FTG-007) are files of the project too.
    try:
        await footage_rounds.remove_project_folder(project_id)
    except (StorageError, OSError):
        _logger.exception("could not remove the footage folder of project %d", project_id)
    return plan
