"""What the projects list shows of each project, kept fast (UI/UX revamp B-1, UX-011).

Two kinds of facts:

- **Cheap facts**, read on every request in a fixed number of queries whatever the number of
  projects (`facts`): the project's activity (`services/activity.snapshots`), its last activity
  time, its picture and the length of its newest render.
- **Step counts** (`steps`): how many pipeline steps are done, need the owner, have problems, are
  out of date or running. They come from the pipeline board (`services/pipeline_board.build`),
  which takes from a fifth of a second to two seconds per project, far too slow to make in the
  request. So the counts are cached in memory under the project's activity revision:

  - the board endpoint puts the counts of every board it makes in the cache (`remember`), so a
    project that was just open is already counted;
  - the list answers with what the cache holds, and says whether it is current (made at the
    project's revision now). A project whose counts are missing or old is queued, and one
    background task counts the queued projects one at a time, each in its own read-only session
    with the state memo on, as a GET request does;
  - a project is counted again at most every `MIN_RECOUNT_S` seconds, so a project whose jobs
    keep changing its revision does not keep the task busy.

  The cache is lost with the process; the revision changes with every restart anyway.

The picture is the first there is of: the chosen thumbnail, the poster of the newest render, the
presenter's picture (an explainer's presenter, from the Character Lab). A stored picture is given
as its small copy (B-6, `services/small_pictures.py`), so the cards do not load full-size files.
Nothing here writes.
"""

from __future__ import annotations

import asyncio
import logging
import time
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Final, Literal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import activity as writes
from app.db import state_memo
from app.db.models import (
    CharacterReference,
    Job,
    LabImage,
    LibraryCharacter,
    Project,
    ProjectCastCharacter,
    StoryRender,
    Thumbnail,
)
from app.db.session import SessionLocal
from app.services import activity as activity_service
from app.services import pipeline_board, posters, small_pictures
from app.services.storage import media_url

_logger = logging.getLogger(__name__)

# A project is counted again at most this often, however often its revision changes.
MIN_RECOUNT_S: Final = 15.0
# A short pause before counting starts and between two projects, so the request that asked and
# the requests that come meanwhile are answered first.
_START_DELAY_S: Final = 0.5
_PAUSE_S: Final = 0.05
# The presenter's angles, in the order they are preferred for a project's picture.
_PRESENTER_ANGLES: Final = ("face", "front")

PictureSource = Literal["thumbnail", "render", "presenter"]


@dataclass(frozen=True)
class StepTally:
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


@dataclass(frozen=True)
class Picture:
    url: str
    source: PictureSource


@dataclass(frozen=True)
class ProjectFacts:
    activity: activity_service.Activity
    # The newest of: when the project was made, its jobs' start and finish, and its last write
    # in this process.
    last_activity_at: datetime
    picture: Picture | None
    # The newest render's length in seconds, None without a render or a measured length.
    render_seconds: float | None


def tally(board: pipeline_board.Board) -> StepTally:
    """The counts of one board."""
    statuses = [step.status for step in board.steps]
    waiting_at_run = board.mode in ("pipeline_review", "pipeline_paused")
    return StepTally(
        done=statuses.count("done"),
        total=sum(1 for status in statuses if status != "off"),
        needs_you=statuses.count("owner") + (1 if waiting_at_run else 0),
        problems=statuses.count("attention"),
        out_of_date=statuses.count("out_of_date"),
        running=statuses.count("running"),
    )


# --- Cheap facts ------------------------------------------------------------------------------


async def facts(session: AsyncSession, projects: Sequence[Project]) -> dict[int, ProjectFacts]:
    """The cheap facts of the projects: six queries, whatever their number."""
    ids = [project.id for project in projects]
    if not ids:
        return {}
    activities = await activity_service.snapshots(session, ids)
    job_times = await _job_times(session, ids)
    thumbnails = await _chosen_thumbnails(session, ids)
    renders = await _newest_renders(session, ids)
    presenters = await _presenter_pictures(
        session, [project.id for project in projects if project.kind == "explainer"]
    )
    result: dict[int, ProjectFacts] = {}
    for project in projects:
        times = [project.created_at, *job_times.get(project.id, ())]
        written = writes.written_at(project.id)
        if written is not None:
            times.append(written)
        render = renders.get(project.id)
        picture: Picture | None = None
        if project.id in thumbnails:
            picture = Picture(_small(thumbnails[project.id]), "thumbnail")
        elif render is not None and (poster := posters.poster_url(render[0])) is not None:
            picture = Picture(poster, "render")
        elif project.id in presenters:
            picture = Picture(_small(presenters[project.id]), "presenter")
        result[project.id] = ProjectFacts(
            activity=activities[project.id],
            last_activity_at=max(times),
            picture=picture,
            render_seconds=render[1] if render is not None else None,
        )
    return result


async def _job_times(session: AsyncSession, ids: list[int]) -> dict[int, tuple[datetime, ...]]:
    rows = await session.execute(
        select(
            Job.project_id,
            func.max(Job.created_at),
            func.max(Job.started_at),
            func.max(Job.finished_at),
        )
        .where(Job.project_id.in_(ids))
        .group_by(Job.project_id)
    )
    return {
        row[0]: tuple(time for time in row[1:] if isinstance(time, datetime)) for row in rows.all()
    }


async def _chosen_thumbnails(session: AsyncSession, ids: list[int]) -> dict[int, str]:
    rows = await session.execute(
        select(Thumbnail.project_id, Thumbnail.path).where(
            Thumbnail.project_id.in_(ids),
            Thumbnail.chosen.is_(True),
            Thumbnail.path.is_not(None),
        )
    )
    return {project_id: path for project_id, path in rows.all() if path}


async def _newest_renders(
    session: AsyncSession, ids: list[int]
) -> dict[int, tuple[str, float | None]]:
    newest = (
        select(StoryRender.project_id, func.max(StoryRender.render_number).label("number"))
        .where(StoryRender.project_id.in_(ids))
        .group_by(StoryRender.project_id)
        .subquery()
    )
    rows = await session.execute(
        select(StoryRender.project_id, StoryRender.path, StoryRender.duration_s).join(
            newest,
            (StoryRender.project_id == newest.c.project_id)
            & (StoryRender.render_number == newest.c.number),
        )
    )
    return {project_id: (path, duration) for project_id, path, duration in rows.all()}


def _small(relative_path: str) -> str:
    """A stored picture's small copy, or its own address when it is not a picture we resize."""
    return small_pictures.small_url(relative_path) or media_url(relative_path)


async def _presenter_pictures(session: AsyncSession, ids: list[int]) -> dict[int, str]:
    """An explainer's presenter (the first character of its cast) as its current look shows it."""
    if not ids:
        return {}
    rows = await session.execute(
        select(
            ProjectCastCharacter.project_id,
            ProjectCastCharacter.id,
            CharacterReference.angle,
            LabImage.path,
        )
        .join(LibraryCharacter, LibraryCharacter.id == ProjectCastCharacter.character_id)
        .join(CharacterReference, CharacterReference.look_id == LibraryCharacter.current_look_id)
        .join(LabImage, LabImage.id == CharacterReference.lab_image_id)
        .where(
            ProjectCastCharacter.project_id.in_(ids),
            CharacterReference.angle.in_(_PRESENTER_ANGLES),
        )
    )
    # The first character of the cast is the presenter (`explainer.presenter_of`), and its
    # preferred angle wins.
    best: dict[int, tuple[int, int, str]] = {}
    for project_id, cast_id, angle, path in rows.all():
        rank = (cast_id, _PRESENTER_ANGLES.index(angle))
        if project_id not in best or rank < best[project_id][:2]:
            best[project_id] = (*rank, path)
    return {project_id: path for project_id, (_cast, _rank, path) in best.items()}


# --- Step counts ------------------------------------------------------------------------------


@dataclass(frozen=True)
class _Counted:
    revision: str
    tally: StepTally | None
    # `time.monotonic()` when it was counted.
    at: float


_counted: dict[int, _Counted] = {}
_queue: list[int] = []
_task: asyncio.Task[None] | None = None


def remember(project_id: int, board: pipeline_board.Board) -> None:
    """Keeps the counts of a board that was just made (the board endpoint calls this)."""
    _counted[project_id] = _Counted(board.revision, tally(board), time.monotonic())


def steps(project_id: int, revision: str) -> tuple[StepTally | None, bool]:
    """The counts the cache holds for the project, and whether they are current. Counts that are
    missing or old are queued to be made again in the background.
    """
    entry = _counted.get(project_id)
    if entry is not None and entry.revision == revision:
        return entry.tally, True
    if entry is None or time.monotonic() - entry.at >= MIN_RECOUNT_S:
        _enqueue(project_id)
    return (entry.tally if entry is not None else None), False


def forget_others(project_ids: Sequence[int]) -> None:
    """Drops the counts of projects that no longer exist (the list of every project calls it)."""
    keep = set(project_ids)
    for project_id in [key for key in _counted if key not in keep]:
        del _counted[project_id]


def _enqueue(project_id: int) -> None:
    global _task
    if project_id not in _queue:
        _queue.append(project_id)
    if _task is None or _task.done():
        _task = asyncio.create_task(_count_queued(), name="project-step-counts")


async def _count_queued() -> None:
    # The answer that queued the projects goes out first.
    await asyncio.sleep(_START_DELAY_S)
    while _queue:
        project_id = _queue.pop(0)
        try:
            await _count(project_id)
        except Exception:
            _logger.exception("project summaries: project %d could not be counted", project_id)
        await asyncio.sleep(_PAUSE_S)


async def _count(project_id: int) -> None:
    async with SessionLocal() as session:
        state_memo.enable(session)
        try:
            project = await session.get(Project, project_id)
            if project is None:
                _counted.pop(project_id, None)
                return
            board = await pipeline_board.current(session, project)
        except Exception:
            # The old counts stay, still not current, and are tried again after MIN_RECOUNT_S.
            old = _counted.get(project_id)
            _counted[project_id] = _Counted(
                old.revision if old else "", old.tally if old else None, time.monotonic()
            )
            raise
        finally:
            state_memo.disable(session)
    remember(project_id, board)


async def stop() -> None:
    """Stops the counting at shutdown. What was queued is counted again when it is asked for."""
    global _task
    task, _task = _task, None
    _queue.clear()
    if task is not None:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)
