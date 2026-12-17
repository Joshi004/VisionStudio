"""What a project's Overview shows beside the pipeline board (UI/UX revamp §4.8, UX-014).

The board's own request (`services/pipeline_board.py`) gives the steps and their statuses. This
module gives the rest of the page in one read-only answer:

- **the scenes matrix** (B-4): where each scene stands in each step with targets in it, made by the
  board from the same targets. The board kept at the project's revision is read, so the stages are
  not read again when the board's request came first (the page asks for it first); otherwise the
  board is made here;

- **the newest video**: the newest full render, its length, when it was made and why it is out of
  date (`story_renders.state`, the same reasons the render page shows);
- **what the run waits for**: the review point the newest run waits at and how many things there
  are to approve, the scenes that wait at a review point of their own (SCN-010), and the targets
  the newest run left alone because replacing them needs the owner's consent;
- **suggestions to decide**: the model's evidence claims, footage marks and graphic proposals that
  the owner has neither kept nor dropped (what the story mark-up's "Suggestions to review" counts);
- **recent activity**: the project's newest finished or failed jobs, runs of the same job type
  put together, newest first.

The render's reasons are the heavy part (about half a second on a long explainer), so the answer
is kept in memory under the project's activity revision: while nothing changes in the project, the
Overview is answered from memory. Nothing here writes.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any, Final

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Job, Project
from app.jobs import store
from app.services import activity as activity_service
from app.services import (
    evidence_claims,
    footage_marks,
    graphic_proposals,
    pipeline_board,
    review_points,
    story_pipeline,
    story_pipeline_targets,
    story_renders,
)

# How many groups of jobs "Recent activity" lists, and how many jobs are read to make them.
ACTIVITY_GROUPS: Final = 10
_ACTIVITY_JOBS_READ: Final = 400
# How many consent problems are named; the count covers all of them.
_CONSENT_NAMED: Final = 20
# The job statuses "Recent activity" lists.
_FINISHED: Final = ("succeeded", "failed")


@dataclass(frozen=True)
class OverviewRender:
    """The newest full render."""

    render_number: int
    path: str
    duration_s: float | None
    created_at: datetime
    out_of_date: bool
    # Why it is out of date, one sentence each. Empty when it is current.
    reasons: tuple[str, ...]


@dataclass(frozen=True)
class OverviewReview:
    """The review point the newest run waits at, and how many things there are to approve."""

    key: str
    label: str
    items: int


@dataclass(frozen=True)
class OverviewSceneReview:
    """A scene that waits at a review point of its own (SCN-010)."""

    scene_id: str
    index: int | None
    title: str
    key: str
    label: str
    items: int


@dataclass(frozen=True)
class OverviewConsent:
    """A target the newest run left alone: replacing it needs the owner's consent."""

    step: str
    target: str


@dataclass(frozen=True)
class OverviewSuggestions:
    """The model's proposals the owner has neither kept nor dropped."""

    claims: int
    footage: int
    graphics: int


@dataclass(frozen=True)
class OverviewActivity:
    """Jobs of one type that finished one after another, newest first."""

    job_type: str
    succeeded: int
    failed: int
    # The newest of them: its id and when it ended.
    job_id: int
    finished_at: datetime


@dataclass(frozen=True)
class Overview:
    revision: str
    # Every scene in story order with its cells (B-4).
    scenes: tuple[pipeline_board.BoardScene, ...]
    render: OverviewRender | None
    review: OverviewReview | None
    scene_reviews: tuple[OverviewSceneReview, ...]
    # The run's consent problems: `consent_total` of them, the first few named.
    consent: tuple[OverviewConsent, ...]
    consent_total: int
    suggestions: OverviewSuggestions
    activity: tuple[OverviewActivity, ...]


# The newest answer of each project, with the revision it was made at.
_CACHE: dict[int, Overview] = {}


async def read(session: AsyncSession, project: Project) -> Overview:
    """The project's Overview, from memory while its revision has not changed. Read-only."""
    # The revision is read first: a change while the answer is made gives a new revision next
    # time, so nothing is missed.
    activity = await activity_service.snapshot(session, project.id)
    cached = _CACHE.get(project.id)
    if cached is not None and cached.revision == activity.revision:
        return cached
    overview = await _make(session, project, activity.revision)
    _CACHE[project.id] = overview
    return overview


def forget(project_id: int) -> None:
    """Drops a project's kept answer (for tests)."""
    _CACHE.pop(project_id, None)


async def _make(session: AsyncSession, project: Project, revision: str) -> Overview:
    board = await pipeline_board.current(session, project)
    run = await _latest_run(session, project.id)
    review, scene_reviews = await _reviews(session, project, run)
    consent = _consent(run)
    return Overview(
        revision=revision,
        scenes=board.scenes,
        render=await _render(session, project, board),
        review=review,
        scene_reviews=scene_reviews,
        consent=tuple(consent[:_CONSENT_NAMED]),
        consent_total=len(consent),
        suggestions=await _suggestions(session, project),
        activity=await recent_activity(session, project.id),
    )


async def _latest_run(session: AsyncSession, project_id: int) -> Job | None:
    return await store.latest_job(session, project_id, story_pipeline.JOB_TYPE)


async def _render(
    session: AsyncSession, project: Project, board: pipeline_board.Board
) -> OverviewRender | None:
    # The board read the newest render while it was made (UX-031): reading it again here would
    # read every stage it depends on again when the board was kept from an earlier request.
    if board.render_read:
        kept = board.newest_render
        if kept is None:
            return None
        return OverviewRender(
            render_number=kept.render_number,
            path=kept.path,
            duration_s=kept.duration_s,
            created_at=kept.created_at,
            out_of_date=kept.out_of_date,
            reasons=kept.reasons,
        )
    state = await story_renders.state(session, project)
    if not state.renders:
        return None
    newest = state.renders[0]
    row = newest.row
    return OverviewRender(
        render_number=row.render_number,
        path=row.path,
        duration_s=row.duration_s,
        created_at=row.created_at,
        out_of_date=newest.status == "out_of_date",
        # The same sentence can come once per place it applies to: each is said once.
        reasons=tuple(dict.fromkeys(newest.reasons)),
    )


async def _reviews(
    session: AsyncSession, project: Project, run: Job | None
) -> tuple[OverviewReview | None, tuple[OverviewSceneReview, ...]]:
    """The review point the run waits at and the scenes that wait at their own, with how many
    things each has to approve. Read only while the run waits.
    """
    if run is None or run.status not in store.ACTIVE_STATUSES:
        return None, ()
    output = story_pipeline.read_output(run.output)
    options = story_pipeline.RunOptions.from_input(run.input)
    read: dict[str, list[story_pipeline_targets.ReviewStep]] = {}

    async def targets_of(key: str) -> list[story_pipeline_targets.ReviewStep]:
        if key not in read:
            read[key] = await story_pipeline_targets.review_targets(session, project, key, options)
        return read[key]

    review: OverviewReview | None = None
    point = review_points.POINTS_BY_KEY.get(output["review_at"] or "")
    if point is not None:
        steps = await targets_of(point.key)
        review = OverviewReview(
            key=point.key,
            label=point.label,
            items=sum(len(step.targets) for step in steps),
        )

    waiting: dict[str, str] = output["scene_review_at"]
    scene_reviews: list[OverviewSceneReview] = []
    if waiting:
        for item in await story_pipeline.scene_items(session, project.id):
            scene_point = review_points.POINTS_BY_KEY.get(waiting.get(item["id"], ""))
            if scene_point is None:
                continue
            steps = await targets_of(scene_point.key)
            index = item.get("index")
            scene_reviews.append(
                OverviewSceneReview(
                    scene_id=item["id"],
                    index=index if isinstance(index, int) else None,
                    title=str(item.get("title") or item["id"]),
                    key=scene_point.key,
                    label=scene_point.label,
                    items=sum(
                        1
                        for step in steps
                        for target in step.targets
                        if item["id"] in story_pipeline.target_scenes(target)
                    ),
                )
            )
    return review, tuple(scene_reviews)


def _consent(run: Job | None) -> list[OverviewConsent]:
    """The targets the newest run left alone because replacing them needs consent."""
    if run is None:
        return []
    found: list[OverviewConsent] = []
    for problem in story_pipeline.read_output(run.output)["problems"]:
        if not isinstance(problem, dict):
            continue
        message = problem.get("message")
        step = problem.get("step")
        if not isinstance(message, str) or not isinstance(step, str):
            continue
        if step in story_pipeline.STEP_LABELS and story_pipeline.is_consent_message(message):
            found.append(OverviewConsent(step=step, target=str(problem.get("label") or "")))
    return found


def _undecided(items: Any, *, own_only: bool) -> int:
    """How many proposals of a stored list are neither kept nor dropped. `own_only`: count only
    the model's (an owner's mark is never undecided).
    """
    if not isinstance(items, list):
        return 0
    return sum(
        1
        for item in items
        if isinstance(item, dict)
        and item.get("kept") is None
        and (not own_only or item.get("origin") == "glm")
    )


async def _suggestions(session: AsyncSession, project: Project) -> OverviewSuggestions:
    claims = footage = graphics = 0
    if evidence_claims.wanted(project):
        row = await evidence_claims.latest(session, project.id)
        content = row.content if row is not None and isinstance(row.content, dict) else {}
        claims = _undecided(content.get("claims"), own_only=True)
    if footage_marks.wanted(project):
        row_f = await footage_marks.latest(session, project.id)
        content = row_f.content if row_f is not None and isinstance(row_f.content, dict) else {}
        footage = _undecided(content.get("marks"), own_only=True)
    if graphic_proposals.wanted(project):
        row_g = await graphic_proposals.latest(session, project.id)
        content = row_g.content if row_g is not None and isinstance(row_g.content, dict) else {}
        graphics = _undecided(content.get("proposals"), own_only=False)
    return OverviewSuggestions(claims=claims, footage=footage, graphics=graphics)


async def recent_activity(session: AsyncSession, project_id: int) -> tuple[OverviewActivity, ...]:
    """The newest finished or failed jobs of the project, newest first, with jobs of the same type
    that ended one after another put together. At most `ACTIVITY_GROUPS` groups.
    """
    statement = (
        select(Job.id, Job.type, Job.status, Job.finished_at)
        .where(
            Job.project_id == project_id,
            Job.status.in_(_FINISHED),
            Job.finished_at.is_not(None),
        )
        .order_by(Job.finished_at.desc(), Job.id.desc())
        .limit(_ACTIVITY_JOBS_READ)
    )
    rows = (await session.execute(statement)).all()
    return group_jobs([(row.id, row.type, row.status, row.finished_at) for row in rows])


def group_jobs(
    rows: list[tuple[int, str, str, datetime]], limit: int = ACTIVITY_GROUPS
) -> tuple[OverviewActivity, ...]:
    """Jobs (newest first) put together while the type stays the same. Pure."""
    groups: list[OverviewActivity] = []
    for job_id, job_type, status, finished_at in rows:
        last = groups[-1] if groups else None
        if last is not None and last.job_type == job_type:
            groups[-1] = OverviewActivity(
                job_type=job_type,
                succeeded=last.succeeded + (status == "succeeded"),
                failed=last.failed + (status == "failed"),
                job_id=last.job_id,
                finished_at=last.finished_at,
            )
            continue
        if len(groups) == limit:
            break
        groups.append(
            OverviewActivity(
                job_type=job_type,
                succeeded=int(status == "succeeded"),
                failed=int(status == "failed"),
                job_id=job_id,
                finished_at=finished_at,
            )
        )
    return tuple(groups)
