"""The pictures and videos of the targets a review point shows (UI/UX revamp B-3, UX-016).

A run waiting at a review point lists what the owner can approve or reject
(`story_pipeline_targets.review_targets`). The review screen shows each target with a preview
when it has one: a character's front picture, an environment's picture, the first picture of a
place's views, a shot's chosen clip. The steps that make text (the lists, definitions, events,
staging and shot plans) have none.

Read-only. Each step is read once for all its targets, from the stage's own `state()`, and the
answer is kept in memory under the project's activity revision: the run's page asks every few
seconds while it waits, and nothing changes between two answers while the revision is the same.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Collection
from dataclasses import dataclass
from typing import Final

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import LabImage, Project
from app.services import (
    activity as activity_service,
)
from app.services import (
    character_images,
    environment_definitions,
    environment_views,
    shot_takes,
)
from app.services.posters import poster_url
from app.services.storage import media_url


@dataclass(frozen=True)
class Preview:
    """What a target looks like: a picture, or a video with its poster frame."""

    picture_url: str | None = None
    video_url: str | None = None
    poster_url: str | None = None


# A step's previews by target key (`story_pipeline_targets`' keys: `character:<id>`,
# `environment:<id>`, `shot:<scene>/<shot>`).
Previews = dict[str, Preview]


async def _lab_image_paths(session: AsyncSession, ids: Collection[int]) -> dict[int, str]:
    if not ids:
        return {}
    rows = await session.execute(select(LabImage.id, LabImage.path).where(LabImage.id.in_(ids)))
    return {image_id: path for image_id, path in rows.all() if path}


async def _character_images(session: AsyncSession, project: Project) -> Previews:
    """Each character's front picture: the front of the version the project pins."""
    state = await character_images.state(session, project)
    fronts = {key: front for key, front in state.fronts.items() if front is not None}
    paths = await _lab_image_paths(session, {front.lab_image_id for front in fronts.values()})
    found: Previews = {}
    for entry in state.entries:
        discovery_id = entry.definition.item["id"]
        front = fronts.get(discovery_id)
        path = paths.get(front.lab_image_id) if front is not None else None
        if path is not None:
            found[f"character:{discovery_id}"] = Preview(picture_url=media_url(path))
    return found


async def _environment_definitions(session: AsyncSession, project: Project) -> Previews:
    """Each environment's canonical picture."""
    state = await environment_definitions.state(session, project)
    found: Previews = {}
    for entry in state.entries:
        image = entry.picture.image
        if image is not None and image.path:
            found[f"environment:{entry.item['id']}"] = Preview(picture_url=media_url(image.path))
    return found


async def _environment_views(session: AsyncSession, project: Project) -> Previews:
    """Each place's first view that has a picture."""
    state = await environment_views.state(session, project)
    found: Previews = {}
    for entry in state.entries:
        image = next(
            (view.image for view in entry.views if view.image is not None and view.image.path),
            None,
        )
        if image is not None:
            found[f"environment:{entry.discovery_id}"] = Preview(picture_url=media_url(image.path))
    return found


async def _shot_generation(session: AsyncSession, project: Project) -> Previews:
    """Each shot's chosen clip, with its poster frame."""
    state = await shot_takes.state(session, project)
    found: Previews = {}
    for scene in state.entries:
        for shot in scene.shots:
            take = shot.selected
            path = take.row.path if take is not None else None
            if path:
                found[f"shot:{scene.item['id']}/{shot.shot['id']}"] = Preview(
                    video_url=media_url(path), poster_url=poster_url(path)
                )
    return found


# The review-point steps whose targets have something to see. Any other step has no previews.
_READERS: Final[dict[str, Callable[[AsyncSession, Project], Awaitable[Previews]]]] = {
    "character_images": _character_images,
    "environment_definitions": _environment_definitions,
    "environment_views": _environment_views,
    "shot_generation": _shot_generation,
}

# The newest previews of each project and step, with the revision they were read at.
_CACHE: dict[tuple[int, str], tuple[str, Previews]] = {}


def has_previews(step_key: str) -> bool:
    """Whether the targets of this step can have a preview."""
    return step_key in _READERS


async def previews(session: AsyncSession, project: Project, step_key: str) -> Previews:
    """The previews of one step's targets, by target key. Empty for a step that makes text.
    Read-only; kept in memory while the project's activity revision stays the same.
    """
    reader = _READERS.get(step_key)
    if reader is None:
        return {}
    # The revision is read first: a change while the previews are read gives a new revision
    # next time, so nothing is missed.
    revision = (await activity_service.snapshot(session, project.id)).revision
    cached = _CACHE.get((project.id, step_key))
    if cached is not None and cached[0] == revision:
        return cached[1]
    found = await reader(session, project)
    _CACHE[(project.id, step_key)] = (revision, found)
    return found


def forget(project_id: int) -> None:
    """Drops a project's kept previews (for tests)."""
    for key in [key for key in _CACHE if key[0] == project_id]:
        del _CACHE[key]
