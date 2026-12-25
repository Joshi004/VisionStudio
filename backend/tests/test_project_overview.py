"""The Overview of a project (UI/UX revamp §4.8, UX-014): the scenes matrix of the pipeline board
(B-4, `pipeline_board.scene_cells` and `board_scenes`) and the parts of
`services/project_overview.py` that need no stage: recent activity, the suggestions to decide and
the run's consent problems.

Nothing is paid or remote: the rows are written straight into a test database.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.models import Job, Project
from app.services import pipeline_board, project_overview, story_pipeline
from app.services.story_pipeline import Target

pytestmark = pytest.mark.anyio

_START = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)


def _project(project_id: int) -> Project:
    return Project(
        id=project_id,
        name=f"Project {project_id}",
        orientation="landscape",
        kind="explainer",
        created_at=_START,
        gen_width=1920,
        gen_height=1088,
        out_width=1920,
        out_height=1080,
    )


def _job(project_id: int, job_type: str, status: str, minutes: int, **values: Any) -> Job:
    return Job(
        project_id=project_id,
        type=job_type,
        status=status,
        provider="local",
        input={},
        created_at=_START,
        finished_at=_START + timedelta(minutes=minutes) if status != "running" else None,
        **values,
    )


def test_a_step_is_counted_scene_by_scene() -> None:
    targets = [
        Target("a", "Scene 1 shot 1", True, group="s1"),
        Target("b", "Scene 1 shot 2", False, last_error="The server said no.", group="s1"),
        Target("c", "Scene 2 shot 1", True, stale=True, group="s2"),
        Target("d", "Scene 3 shot 1", False, active=True, group="s3"),
        # A target that reads two scenes counts in both; a story-wide one in none.
        Target("e", "The cellar", True, scenes=("s2", "s3")),
        Target("f", "The project", True),
    ]
    cells = pipeline_board.scene_cells("shot_generation", targets, needs_done=True)

    assert set(cells) == {"s1", "s2", "s3"}
    assert cells["s1"].status == "attention"
    assert (cells["s1"].done, cells["s1"].total) == (1, 2)
    assert cells["s1"].reason == "The server said no."
    assert cells["s2"].status == "out_of_date"
    assert (cells["s2"].done, cells["s2"].total) == (2, 2)
    assert cells["s3"].status == "running"


def test_a_scene_waits_while_the_steps_it_needs_are_not_done() -> None:
    cells = pipeline_board.scene_cells(
        "graphics", [Target("a", "Scene 1 graphic", False, group="s1")], needs_done=False
    )
    assert cells["s1"].status == "waiting"
    ready = pipeline_board.scene_cells(
        "graphics", [Target("a", "Scene 1 graphic", False, group="s1")], needs_done=True
    )
    assert ready["s1"].status == "ready"


def test_the_scenes_keep_story_order_and_step_order() -> None:
    first = pipeline_board.scene_cells("events", [Target("a", "", True, group="s2")], True)
    second = pipeline_board.scene_cells(
        "graphics",
        [Target("b", "", True, group="s1"), Target("c", "", False, group="s2")],
        True,
    )
    scenes = pipeline_board.board_scenes(
        [{"id": "s1", "index": 1, "title": "Opening"}, {"id": "s2", "index": 2}],
        [first, second],
    )

    assert [scene.id for scene in scenes] == ["s1", "s2"]
    assert scenes[1].title == "s2"
    assert [cell.key for cell in scenes[0].cells] == ["graphics"]
    assert [cell.key for cell in scenes[1].cells] == ["events", "graphics"]
    assert [cell.status for cell in scenes[1].cells] == ["done", "ready"]


def test_jobs_of_the_same_type_in_a_row_are_put_together() -> None:
    at = _START
    rows = [
        (9, "render_story", "succeeded", at),
        (8, "render_shot_graphic", "succeeded", at),
        (7, "render_shot_graphic", "failed", at),
        (6, "render_shot_graphic", "succeeded", at),
        (5, "render_story", "failed", at),
        (4, "define_scene", "succeeded", at),
    ]
    groups = project_overview.group_jobs(rows, limit=3)

    assert [(g.job_type, g.succeeded, g.failed, g.job_id) for g in groups] == [
        ("render_story", 1, 0, 9),
        ("render_shot_graphic", 2, 1, 8),
        ("render_story", 0, 1, 5),
    ]


async def test_recent_activity_lists_finished_and_failed_jobs_newest_first(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as session:
        session.add_all([_project(1), _project(2)])
        session.add_all(
            [
                _job(1, "define_scene", "succeeded", 1),
                _job(1, "define_scene", "failed", 2),
                _job(1, "render_story", "succeeded", 3),
                _job(1, "render_story", "running", 0),
                _job(1, "render_story", "cancelled", 4),
                _job(2, "render_story", "succeeded", 5),
            ]
        )
        await session.commit()

        groups = await project_overview.recent_activity(session, 1)

    assert [(g.job_type, g.succeeded, g.failed) for g in groups] == [
        ("render_story", 1, 0),
        ("define_scene", 1, 1),
    ]
    assert groups[0].finished_at.replace(tzinfo=UTC) == _START + timedelta(minutes=3)


def test_only_the_models_undecided_proposals_count() -> None:
    claims = [
        {"origin": "glm", "kept": None},
        {"origin": "glm", "kept": True},
        {"origin": "glm", "kept": False},
        {"origin": "owner", "kept": None},
        "not a claim",
    ]
    assert project_overview._undecided(claims, own_only=True) == 1
    assert project_overview._undecided(claims, own_only=False) == 2
    assert project_overview._undecided(None, own_only=True) == 0


def test_consent_problems_are_found_in_the_newest_run() -> None:
    output = story_pipeline.new_output()
    output["problems"] = [
        {
            "step": "voices",
            "label": "Narrator",
            "message": story_pipeline.consent_message("You chose this voice by hand."),
        },
        {"step": "graphics", "label": "Scene 2", "message": "Tried 3 times without success."},
        {"step": "nope", "label": "", "message": story_pipeline.consent_message("x")},
    ]
    run = Job(project_id=1, type="story_pipeline", status="succeeded", input={}, output=output)

    found = project_overview._consent(run)

    assert [(item.step, item.target) for item in found] == [("voices", "Narrator")]
    assert project_overview._consent(None) == []
