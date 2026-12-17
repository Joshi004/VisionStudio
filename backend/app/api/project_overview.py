"""`GET /api/projects/{project_id}/overview`: what a project's Overview shows beside the pipeline
board (UI/UX revamp §4.8, UX-014): the newest video and why it is out of date, what the run waits
for (a review point, scenes waiting for review, targets it needs consent to replace), the model's
suggestions to decide, the recent activity, and the scenes matrix (B-4: where each scene stands
in each step, from the board kept at the same revision). The board's own request gives the steps.

Read-only. The answer is kept in memory under the project's activity revision
(`services/project_overview.py`), so it is made again only when something in the project
changed. The answer never returns ORM objects.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, cast

from fastapi import APIRouter
from pydantic import BaseModel

from app.api.errors import ErrorResponse
from app.api.jobs import JobType
from app.api.projects import load_project
from app.db.session import SessionDep
from app.services import project_overview
from app.services.posters import poster_url
from app.services.storage import media_url

router = APIRouter()

_NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorResponse, "description": "No such project."}
}


BoardStatusOut = Literal[
    "off", "running", "attention", "owner", "out_of_date", "done", "waiting", "ready"
]


class OverviewCellOut(BaseModel):
    """Where one scene stands in one step: the step's targets in that scene (B-4)."""

    # The step's key.
    key: str
    status: BoardStatusOut
    done: int
    total: int
    # Why a target of the scene failed, cannot go on or waits for the owner. None otherwise.
    reason: str | None


class OverviewSceneOut(BaseModel):
    """One scene of the newest list of scenes, with a cell for each step that has targets in it,
    in the order of the steps. A step that is off, or has nothing for the scene, has no cell.
    """

    id: str
    index: int | None
    title: str
    cells: list[OverviewCellOut]


class OverviewRenderOut(BaseModel):
    """The newest full render."""

    render_number: int
    url: str
    # The video's poster frame (UX-008), or None.
    poster_url: str | None
    duration_s: float | None
    created_at: datetime
    out_of_date: bool
    # Why it is out of date, one sentence each, each said once. Empty when it is current.
    reasons: list[str]


class OverviewReviewOut(BaseModel):
    """The review point the newest run waits at."""

    key: str
    label: str
    # How many things there are to approve or reject.
    items: int


class OverviewSceneReviewOut(BaseModel):
    """A scene that waits at a review point of its own (SCN-010)."""

    scene_id: str
    index: int | None
    title: str
    key: str
    label: str
    items: int


class OverviewConsentOut(BaseModel):
    """A target the newest run left alone because replacing it needs the owner's consent."""

    step: str
    # What it is ("Mira", "Scene 2: The cellar"). Empty for the project.
    target: str


class OverviewSuggestionsOut(BaseModel):
    """The model's proposals that are neither kept nor dropped. 0 for a kind the project does
    not use.
    """

    claims: int
    footage: int
    graphics: int


class OverviewActivityOut(BaseModel):
    """Jobs of one type that ended one after another, newest first."""

    type: JobType
    succeeded: int
    failed: int
    # The newest of them.
    job_id: int
    finished_at: datetime


class ProjectOverviewOut(BaseModel):
    # The project's activity revision the answer was made at.
    revision: str
    # The scenes matrix (B-4): every scene in story order with its cells. Empty before the scenes
    # are found.
    scenes: list[OverviewSceneOut]
    # The newest full render, or None before the first one.
    render: OverviewRenderOut | None
    # The review point the newest run waits at, or None.
    review: OverviewReviewOut | None
    # The scenes that wait at a review point of their own, in story order.
    scene_reviews: list[OverviewSceneReviewOut]
    # The newest run's targets that need consent to be replaced: `consent_total` of them, the
    # first ones named.
    consent: list[OverviewConsentOut]
    consent_total: int
    suggestions: OverviewSuggestionsOut
    # The project's newest finished or failed jobs, grouped, newest first (at most ten groups).
    activity: list[OverviewActivityOut]


@router.get(
    "/projects/{project_id}/overview",
    response_model=ProjectOverviewOut,
    responses=_NOT_FOUND,
)
async def get_project_overview(project_id: int, session: SessionDep) -> ProjectOverviewOut:
    project = await load_project(session, project_id)
    overview = await project_overview.read(session, project)
    render = overview.render
    return ProjectOverviewOut(
        revision=overview.revision,
        scenes=[
            OverviewSceneOut(
                id=scene.id,
                index=scene.index,
                title=scene.title,
                cells=[
                    OverviewCellOut(
                        key=cell.key,
                        status=cell.status,
                        done=cell.done,
                        total=cell.total,
                        reason=cell.reason,
                    )
                    for cell in scene.cells
                ],
            )
            for scene in overview.scenes
        ],
        render=(
            OverviewRenderOut(
                render_number=render.render_number,
                url=media_url(render.path),
                poster_url=poster_url(render.path),
                duration_s=render.duration_s,
                created_at=render.created_at,
                out_of_date=render.out_of_date,
                reasons=list(render.reasons),
            )
            if render is not None
            else None
        ),
        review=(
            OverviewReviewOut(
                key=overview.review.key, label=overview.review.label, items=overview.review.items
            )
            if overview.review is not None
            else None
        ),
        scene_reviews=[
            OverviewSceneReviewOut(
                scene_id=item.scene_id,
                index=item.index,
                title=item.title,
                key=item.key,
                label=item.label,
                items=item.items,
            )
            for item in overview.scene_reviews
        ],
        consent=[
            OverviewConsentOut(step=item.step, target=item.target) for item in overview.consent
        ],
        consent_total=overview.consent_total,
        suggestions=OverviewSuggestionsOut(
            claims=overview.suggestions.claims,
            footage=overview.suggestions.footage,
            graphics=overview.suggestions.graphics,
        ),
        activity=[
            OverviewActivityOut(
                type=cast(JobType, item.job_type),
                succeeded=item.succeeded,
                failed=item.failed,
                job_id=item.job_id,
                finished_at=item.finished_at,
            )
            for item in overview.activity
        ],
    )
