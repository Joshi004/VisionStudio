"""Review points with notes and previews (UI/UX revamp B-3, UX-016).

A target rejected at a review point can carry a note: the run keeps it with the target, puts it on
the target it makes again (`Target.note`), and a stage that takes feedback notes (the shot plans,
PHASE-038) gets it as one. Nothing here starts a job or calls a model.
"""

from __future__ import annotations

from typing import Any

import pytest
from fastapi import HTTPException

from app.api import story_pipeline as api
from app.services import story_pipeline, story_pipeline_targets
from app.services.story_pipeline import RunOptions, StepView, Target

pytestmark = pytest.mark.anyio

_STEP = story_pipeline.STEPS_BY_KEY["shot_plans"]


def _plan(rejected: tuple[str, ...], notes: dict[str, str] | None) -> story_pipeline.StepPlan:
    view = StepView(
        [
            Target("scene:a", "Scene 1", True, ref=("a",), group="a"),
            Target("scene:b", "Scene 2", True, ref=("b",), group="b"),
        ]
    )
    return story_pipeline.plan_step(
        _STEP, view, {}, {}, RunOptions(), rejected=rejected, notes=notes
    )


def test_a_rejected_target_is_made_again_with_its_note() -> None:
    plan = _plan(("scene:a", "scene:b"), {"scene:a": "Start on a wide shot."})
    made = {target.key: target for target in plan.creates}
    assert made["scene:a"].redo and made["scene:a"].note == "Start on a wide shot."
    assert made["scene:b"].redo and made["scene:b"].note is None


def test_a_note_without_a_rejection_changes_nothing() -> None:
    plan = _plan((), {"scene:a": "Start on a wide shot."})
    assert plan.creates == []


def test_leaving_a_review_records_the_notes_and_a_later_rejection_replaces_them() -> None:
    output = story_pipeline.new_output()
    story_pipeline._leave_review(
        output,
        "shot_plans",
        {"shot_plans": ["scene:a", "scene:b"]},
        {"shot_plans": {"scene:a": "Closer.", "scene:b": ""}},
    )
    assert output["rejected"] == {"shot_plans": ["scene:a", "scene:b"]}
    assert output["rejected_notes"] == {"shot_plans": {"scene:a": "Closer."}}

    # Rejected again without a note: the old note is not used again.
    story_pipeline._leave_review(output, "shot_plans", {"shot_plans": ["scene:a"]})
    assert output["rejected_notes"] == {}


def test_the_stored_notes_survive_a_reload_and_junk_is_dropped() -> None:
    output = story_pipeline.new_output()
    output["rejected_notes"] = {
        "shot_plans": {"scene:a": "Closer.", "scene:b": 3},
        "no_such_step": {"x": "y"},
    }
    assert story_pipeline.read_output(output)["rejected_notes"] == {
        "shot_plans": {"scene:a": "Closer."}
    }
    assert story_pipeline.read_output({"steps": {}})["rejected_notes"] == {}


def test_a_scene_answer_carries_its_notes() -> None:
    output = story_pipeline.new_output()
    output["scene_review_at"] = {"a": "shot_plans"}
    answers: list[dict[str, Any]] = [
        {
            "scene": "a",
            "rejected": {"shot_plans": ["scene:a"]},
            "notes": {"shot_plans": {"scene:a": "Fewer cuts."}},
        }
    ]
    assert story_pipeline.apply_scene_answers(output, answers)
    assert output["rejected"] == {"shot_plans": ["scene:a"]}
    assert output["rejected_notes"] == {"shot_plans": {"scene:a": "Fewer cuts."}}


def test_only_the_notes_of_rejected_targets_are_kept_with_a_scene_answer() -> None:
    assert story_pipeline._wanted_notes(
        {"shot_plans": ["scene:a"]},
        {"shot_plans": {"scene:a": "Fewer cuts.", "scene:b": "Not rejected."}},
    ) == {"shot_plans": {"scene:a": "Fewer cuts."}}


def test_the_api_cleans_notes_and_refuses_one_a_model_cannot_read() -> None:
    notes = api._notes(
        [
            api.RejectedTarget(step="shot_plans", target="scene:a", note="  Closer.\r\n"),
            api.RejectedTarget(step="shot_plans", target="scene:b", note="   "),
            api.RejectedTarget(step="shot_plans", target="scene:c"),
        ]
    )
    assert notes == {"shot_plans": {"scene:a": "Closer."}}
    with pytest.raises(HTTPException) as refused:
        api._notes([api.RejectedTarget(step="shot_plans", target="scene:a", note="a\x00b")])
    assert refused.value.status_code == 422


async def test_a_rejected_shot_plan_is_planned_again_with_the_note_as_feedback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[dict[str, Any]] = []

    async def start_run(session: Any, project: Any, scene_id: str, **options: Any) -> None:
        calls.append({"scene": scene_id, **options})

    monkeypatch.setattr(story_pipeline_targets.shot_plans, "start_run", start_run)
    targets = [
        Target("scene:a", "Scene 1", False, ref=("a",), redo=True, note="Closer."),
        Target("scene:b", "Scene 2", False, ref=("b",), note="Ignored: not rejected."),
    ]
    await story_pipeline_targets._start_shot_plans(
        None,  # type: ignore[arg-type]
        None,  # type: ignore[arg-type]
        targets,
        RunOptions(),
        deadline=float("inf"),
    )
    assert calls == [
        {"scene": "a", "confirm_replace_manual": True, "feedback": "Closer."},
        {"scene": "b", "confirm_replace_manual": False, "feedback": None},
    ]
