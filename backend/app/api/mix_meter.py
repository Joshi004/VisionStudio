"""`/api/projects/{project_id}/mix`: a rough share of the story's words for each kind of picture.

- `GET ...` answers the mix meter's slices (presenter, B-roll, footage, graphics, evidence). It
  is an estimate from the share of words, worked out on every read; nothing is stored for it
  (`services/mix_meter.py` has the rules).

The answer never returns ORM objects.
"""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.errors import ErrorResponse
from app.api.projects import load_project
from app.db.models import Project
from app.db.session import SessionDep
from app.services import (
    cut_planning_writer,
    evidence_claims,
    explainer,
    footage_marks,
    graphic_proposals,
    graphic_theme,
    mix_meter,
    projects,
    shot_plans,
)

router = APIRouter()

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "No such project."}}

NOT_FOR_PROJECT_MESSAGE = "The mix meter is only for an explainer with a continuous voice."
NO_STORY_MESSAGE = "Save the story to see the mix."


class MixMeterSliceOut(BaseModel):
    key: str
    label: str
    words: float
    percent: float


class MixMeterOut(BaseModel):
    # Why there is no mix, or None.
    blocked_reason: str | None
    total_words: int
    slices: list[MixMeterSliceOut]
    # Proposals of GLM the owner has not decided on yet. They are not in the slices.
    undecided: int
    planned_scenes: int
    scenes: int


def _empty(reason: str) -> MixMeterOut:
    return MixMeterOut(
        blocked_reason=reason,
        total_words=0,
        slices=[],
        undecided=0,
        planned_scenes=0,
        scenes=0,
    )


def _ranges(items: list[dict]) -> list[tuple[int, int]]:
    return [(int(item["start"]), int(item["end"])) for item in items]


async def _read(session: AsyncSession, project: Project) -> MixMeterOut:
    if not (explainer.is_explainer(project) and project.voice_track == projects.VOICE_CONTINUOUS):
        return _empty(NOT_FOR_PROJECT_MESSAGE)
    script = project.script_text
    if not script or not script.strip():
        return _empty(NO_STORY_MESSAGE)

    undecided = 0
    evidence: list[tuple[int, int]] = []
    claims_state = await evidence_claims.state(session, project)
    if claims_state.wanted:
        evidence = _ranges(evidence_claims.counting(claims_state.claims))
        undecided += sum(1 for claim in claims_state.claims if evidence_claims.is_undecided(claim))

    footage: list[tuple[int, int]] = []
    marks_state = await footage_marks.state(session, project)
    if marks_state.wanted:
        footage = _ranges(footage_marks.counting(marks_state.marks))
        undecided += sum(1 for mark in marks_state.marks if footage_marks.is_undecided(mark))

    proposals_state = await graphic_proposals.state(session, project)
    if proposals_state.wanted:
        undecided += sum(
            1 for item in proposals_state.proposals if graphic_proposals.is_undecided(item)
        )

    graphics: list[tuple[int, int]] = []
    if graphic_theme.wanted(project) and isinstance(project.graphic_suggestions, list):
        graphics = _ranges(project.graphic_suggestions)

    plan_words = {mix_meter.PRESENTER: 0, mix_meter.BROLL: 0, mix_meter.GRAPHICS: 0}
    planned = 0
    plans = await shot_plans.state(session, project)
    for entry in plans.entries:
        content = entry.content
        if content is None or not cut_planning_writer.is_cut_plan(content):
            continue
        planned += 1
        for key, count in mix_meter.shot_words(content.get("shots", [])).items():
            plan_words[key] += count

    mix = mix_meter.estimate(
        script,
        evidence=evidence,
        graphics=graphics,
        footage=footage,
        plan_words=plan_words,
        undecided=undecided,
        planned_scenes=planned,
        scenes=len(plans.entries),
    )
    return MixMeterOut(
        blocked_reason=None,
        total_words=mix.total_words,
        slices=[
            MixMeterSliceOut(key=item.key, label=item.label, words=item.words, percent=item.percent)
            for item in mix.slices
        ],
        undecided=mix.undecided,
        planned_scenes=mix.planned_scenes,
        scenes=mix.scenes,
    )


@router.get(
    "/projects/{project_id}/mix",
    response_model=MixMeterOut,
    responses=_NOT_FOUND,
)
async def get_mix(project_id: int, session: SessionDep) -> MixMeterOut:
    """The estimated share of the story's words for each kind of picture."""
    project = await load_project(session, project_id)
    return await _read(session, project)
