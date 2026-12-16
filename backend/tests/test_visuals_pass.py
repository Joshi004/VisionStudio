"""VIS-009: with AI suggestions off, the run waits for the visuals pass until each visuals layer
(evidence, footage, graphics) is decided, by the visuals agent's apply or by the owner."""

from __future__ import annotations

from typing import Any, cast

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.models import Project
from app.services import projects, story_pipeline, story_pipeline_targets, visuals_pass

pytestmark = pytest.mark.anyio

_EVALUATORS = {
    "evidence": ("evidence_claims", story_pipeline_targets._evaluate_evidence_claims),
    "footage": ("footage_marks", story_pipeline_targets._evaluate_footage_marks),
    "graphics": ("graphic_suggestions", story_pipeline_targets._evaluate_graphic_suggestions),
}


def _project(**changes: Any) -> Project:
    values: dict[str, Any] = {
        "id": 100,
        "name": "Visuals",
        "orientation": "landscape",
        "speech_mode": "both",
        "kind": projects.KIND_EXPLAINER,
        "voice_track": projects.VOICE_CONTINUOUS,
        "gen_width": 1920,
        "gen_height": 1088,
        "out_width": 1920,
        "out_height": 1080,
        "fps": 24,
        "evidence": True,
        "footage": True,
        "graphics": True,
        "ai_suggestions": False,
        "evidence_decided": False,
        "footage_decided": False,
        "graphics_decided": False,
    }
    values.update(changes)
    return Project(**values)


def test_every_layer_that_is_on_waits_until_it_is_decided() -> None:
    assert visuals_pass.waiting_layers(_project()) == ["evidence", "footage", "graphics"]
    assert visuals_pass.waiting_layers(_project(footage_decided=True)) == ["evidence", "graphics"]
    decided = _project(evidence_decided=True, footage_decided=True, graphics_decided=True)
    assert visuals_pass.waiting_layers(decided) == []


def test_a_layer_that_is_off_or_ai_suggestions_on_does_not_wait() -> None:
    assert visuals_pass.waiting_layers(_project(evidence=False, footage=False)) == ["graphics"]
    assert visuals_pass.waiting_layers(_project(ai_suggestions=True)) == []
    assert visuals_pass.waiting_layers(_project(voice_track="per_scene")) == []
    assert visuals_pass.waiting_layers(_project(kind="story")) == []


@pytest.mark.parametrize("layer", ["evidence", "footage", "graphics"])
async def test_an_undecided_layer_waits_for_the_owner_and_makes_no_call(layer: str) -> None:
    step_key, evaluate = _EVALUATORS[layer]
    options = story_pipeline.RunOptions()
    # AI suggestions off returns before the stage is read, so no session is used.
    view = await evaluate(cast(AsyncSession, None), _project(), options)
    [target] = view.targets
    assert not target.done
    assert target.awaiting is not None and "/vision-visuals 100" in target.awaiting

    plan = story_pipeline.plan_step(story_pipeline.STEPS_BY_KEY[step_key], view, {}, {}, options)
    assert plan.creates == []
    assert plan.problems == []
    assert [problem.target_key for problem in plan.awaiting] == [target.key]


@pytest.mark.parametrize("layer", ["evidence", "footage", "graphics"])
async def test_a_decided_layer_is_done_with_a_note(layer: str) -> None:
    _step_key, evaluate = _EVALUATORS[layer]
    project = _project(**{visuals_pass.DECIDED_FIELDS[cast(Any, layer)]: True})
    view = await evaluate(cast(AsyncSession, None), project, story_pipeline.RunOptions())
    [target] = view.targets
    assert target.done
    assert view.board_notes == [visuals_pass.decided_note(cast(Any, layer))]


async def test_the_owner_decides_and_reopens_a_layer(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as session:
        project = _project()
        session.add(project)
        await session.commit()
        await projects.update_project(session, project, {"graphics_decided": True})
        assert project.graphics_decided
        assert visuals_pass.waiting_layers(project) == ["evidence", "footage"]
        await projects.update_project(session, project, {"graphics_decided": False})
        assert visuals_pass.waiting_layers(project) == ["evidence", "footage", "graphics"]
        with pytest.raises(projects.ProjectValidationError, match="true or false"):
            await projects.update_project(session, project, {"footage_decided": "yes"})


async def test_only_a_continuous_explainer_decides_its_visuals(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as session:
        project = _project(voice_track="per_scene")
        with pytest.raises(projects.ProjectValidationError, match="continuous voice"):
            await projects.update_project(session, project, {"evidence_decided": True})


@pytest.mark.parametrize(
    ("layer", "evaluate"),
    [
        ("evidence", story_pipeline_targets._evaluate_evidence),
        ("footage", story_pipeline_targets._evaluate_footage),
    ],
)
async def test_the_gathering_step_waits_too_instead_of_counting_nothing_as_done(
    layer: str, evaluate: Any
) -> None:
    view = await evaluate(cast(AsyncSession, None), _project(), story_pipeline.RunOptions())
    [target] = view.targets
    assert not target.done
    assert target.awaiting == visuals_pass.awaiting_text(_project(), cast(Any, layer))
