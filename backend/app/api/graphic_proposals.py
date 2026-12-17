"""`/api/projects/{project_id}/graphic-proposals`: the words of the story that GLM suggests a
graphic for, and the owner keeps or drops.

- `GET ...` answers the proposals as they stand in the story now, the newest job, and whether
  the project has graphics at all. Proposals that moved with an edit of the story, and ones whose
  words are gone (`words_changed`), are worked out on every read.
- `POST .../suggest` starts the `suggest_graphic_suggestions` job: one model call proposes
  graphics.
- `PATCH .../{proposal_id}` keeps or drops a proposal. Keeping one also adds its words to the
  project's graphic suggestions, so the project must be read again.

Every change is a new version of the proposal list (`source` `manual`; the job's is `ai`). Every
route answers 422 for a project without graphics, and 409 while the model is proposing. The rows
and the job are made by `app/services/graphic_proposals.py`. The answers never return ORM
objects.
"""

from __future__ import annotations

from typing import Annotated, Literal, cast

from fastapi import APIRouter, HTTPException, Path, status
from pydantic import BaseModel, ConfigDict, StrictBool
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.errors import ErrorResponse
from app.api.jobs import JobStatus
from app.api.projects import load_project
from app.db.models import Project
from app.db.session import SessionDep
from app.jobs import dispatcher
from app.services import graphic_proposals as proposals_service

router = APIRouter()

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "No such project or proposal."}}
_INVALID = {
    422: {
        "model": ErrorResponse,
        "description": "The project has no graphics, the story is not saved, or the request "
        "breaks a rule.",
    },
    409: {"model": ErrorResponse, "description": "GLM is proposing graphics."},
}

GraphicKind = Literal["chart", "diagram", "text"]


class GraphicProposalOut(BaseModel):
    id: str
    # Character positions in the project's `script_text`; `end` is not included.
    start: int
    end: int
    text: str
    kind_hint: GraphicKind
    # GLM's reason.
    reason: str
    # Null until the owner decides, then true (kept: it is one of the graphics now) or false
    # (dropped).
    kept: bool | None
    # The words of the proposal are no longer in the story, or no longer stand alone there.
    words_changed: bool


class GraphicProposalsJobOut(BaseModel):
    """The newest `suggest_graphic_suggestions` job of the project, whatever its status."""

    id: int
    status: JobStatus
    phase: str | None
    error: str | None


class GraphicProposalsState(BaseModel):
    # The newest proposal list version, or null when there is none.
    version: int | None
    proposals: list[GraphicProposalOut]
    job: GraphicProposalsJobOut | None
    # Why no graphic can be proposed now (or at all for this project), or null.
    blocked_reason: str | None
    # False for a story, a lines explainer and a project with graphics off.
    wanted: bool
    # True once GLM has been asked, and answered, for this project.
    has_ai_version: bool


class GraphicProposalsRun(BaseModel):
    job_id: int


class GraphicProposalDecisionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # True keeps the proposal as a graphic, false drops it, null takes it back to undecided (the
    # undo of Keep and Dismiss; a kept one loses its graphic).
    kept: StrictBool | None


async def _state(session: AsyncSession, project: Project) -> GraphicProposalsState:
    state = await proposals_service.state(session, project)
    job = state.job
    return GraphicProposalsState(
        version=state.latest.version if state.latest is not None else None,
        proposals=[GraphicProposalOut(**item) for item in state.proposals],
        job=(
            GraphicProposalsJobOut(
                id=job.id,
                status=cast(JobStatus, job.status),
                phase=job.phase,
                error=job.error,
            )
            if job is not None
            else None
        ),
        blocked_reason=state.blocked_reason,
        wanted=state.wanted,
        has_ai_version=state.has_ai_version,
    )


def _refusal(exc: proposals_service.GraphicProposalsError) -> HTTPException:
    if isinstance(exc, proposals_service.ProposalNotFoundError):
        return HTTPException(status.HTTP_404_NOT_FOUND, str(exc))
    if isinstance(exc, proposals_service.BusyError):
        return HTTPException(status.HTTP_409_CONFLICT, str(exc))
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))


@router.get(
    "/projects/{project_id}/graphic-proposals",
    response_model=GraphicProposalsState,
    responses=_NOT_FOUND,
)
async def get_graphic_proposals(project_id: int, session: SessionDep) -> GraphicProposalsState:
    return await _state(session, await load_project(session, project_id))


@router.post(
    "/projects/{project_id}/graphic-proposals/suggest",
    response_model=GraphicProposalsRun,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def suggest_graphic_proposals(project_id: int, session: SessionDep) -> GraphicProposalsRun:
    """Starts the job that asks GLM for graphics. If one is already waiting or running for the
    project, its id is returned and no second job is made.
    """
    project = await load_project(session, project_id)
    try:
        job = await proposals_service.start_suggest(session, project)
    except proposals_service.GraphicProposalsError as exc:
        raise _refusal(exc) from exc
    dispatcher.nudge()
    return GraphicProposalsRun(job_id=job.id)


@router.patch(
    "/projects/{project_id}/graphic-proposals/{proposal_id}",
    response_model=GraphicProposalsState,
    responses={**_NOT_FOUND, **_INVALID},
)
async def decide_graphic_proposal(
    project_id: int,
    proposal_id: Annotated[str, Path(max_length=50)],
    body: GraphicProposalDecisionIn,
    session: SessionDep,
) -> GraphicProposalsState:
    """Keeps or drops a proposal of GLM. A kept one becomes one of the project's graphic
    suggestions.
    """
    project = await load_project(session, project_id)
    try:
        await proposals_service.decide(session, project, proposal_id, kept=body.kept)
    except proposals_service.GraphicProposalsError as exc:
        raise _refusal(exc) from exc
    return await _state(session, project)
