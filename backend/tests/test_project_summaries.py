"""The projects list summary (UI/UX revamp B-1, UX-011, `services/project_summaries.py`).

Nothing is paid or remote: the rows are written straight into a test database.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.models import (
    CharacterLook,
    CharacterReference,
    Job,
    LabImage,
    LibraryCharacter,
    Project,
    ProjectCastCharacter,
    StoryRender,
    Thumbnail,
)
from app.services import activity, pipeline_board, project_summaries
from app.services.pipeline_board import Board, BoardStatus, BoardStep, StepCounts

pytestmark = pytest.mark.anyio

_START = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)


def _project(project_id: int, kind: str = "explainer") -> Project:
    return Project(
        id=project_id,
        name=f"Project {project_id}",
        orientation="landscape",
        kind=kind,
        created_at=_START,
        gen_width=1920,
        gen_height=1088,
        out_width=1920,
        out_height=1080,
    )


def _job(project_id: int, status: str, **values: Any) -> Job:
    values.setdefault("created_at", _START)
    return Job(
        project_id=project_id,
        type="render_story",
        status=status,
        provider="local",
        input={},
        **values,
    )


def _render(project_id: int, number: int, seconds: float) -> StoryRender:
    return StoryRender(
        project_id=project_id,
        render_number=number,
        inputs={},
        levels={},
        path=f"{project_id}/render-{number}.mp4",
        size_bytes=1,
        sha256="0" * 64,
        duration_s=seconds,
    )


async def test_the_batched_revisions_are_the_ones_of_each_project(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as session:
        session.add_all([_project(1), _project(2), _project(3)])
        session.add_all(
            [
                _job(1, "succeeded", finished_at=_START + timedelta(hours=1)),
                _job(1, "running", phase="Rendering"),
                _job(2, "queued", phase="paused: the API changed"),
            ]
        )
        await session.commit()

        batched = await activity.snapshots(session, [1, 2, 3])
        for project_id in (1, 2, 3):
            assert batched[project_id] == await activity.snapshot(session, project_id)
        assert batched[1].running == 1
        assert batched[2].paused == 1
        assert batched[3].queued == batched[3].running == 0


async def test_the_picture_falls_back_from_thumbnail_to_render_to_presenter(
    sessions: async_sessionmaker[AsyncSession], monkeypatch: pytest.MonkeyPatch
) -> None:
    async with sessions() as session:
        session.add_all([_project(1), _project(2), _project(3), _project(4), _project(5, "story")])
        # 1: a chosen thumbnail and a render. 2: a render only (the newest one counts).
        session.add(
            Thumbnail(project_id=1, path="1/thumb.png", chosen=True, headline="", text_area="")
        )
        session.add(Thumbnail(project_id=2, path="2/not-chosen.png", headline="", text_area=""))
        session.add_all([_render(1, 1, 60.0), _render(2, 1, 30.0), _render(2, 2, 812.5)])
        # 3 and 5: a presenter with a face and a front picture. 4: nothing.
        session.add(LibraryCharacter(id=10, name="Presenter", current_look_id=20))
        session.add(CharacterLook(id=20, character_id=10, version=1, status="ready"))
        for image_id, angle in ((30, "front"), (31, "face"), (32, "profile")):
            session.add(
                LabImage(
                    id=image_id,
                    origin="result",
                    path=f"lab/{angle}.png",
                    mime="image/png",
                    width=1,
                    height=1,
                    size_bytes=1,
                    sha256="0" * 64,
                )
            )
            session.add(CharacterReference(look_id=20, angle=angle, lab_image_id=image_id))
        session.add_all(
            [
                ProjectCastCharacter(project_id=3, character_id=10),
                ProjectCastCharacter(project_id=5, character_id=10),
            ]
        )
        session.add(_job(4, "succeeded", finished_at=_START + timedelta(days=2)))
        await session.commit()

        projects = [await session.get(Project, project_id) for project_id in (1, 2, 3, 4, 5)]
        loaded = [project for project in projects if project is not None]
        just_written = await project_summaries.facts(session, loaded)
        # Without the writes of this process, only the stored times count.
        monkeypatch.setattr(project_summaries.writes, "written_at", lambda _project_id: None)
        found = await project_summaries.facts(session, loaded)

    picture = {
        key: (fact.picture.source, fact.picture.url) if fact.picture else None
        for key, fact in found.items()
    }
    # B-6: a stored picture is given as its small copy.
    assert picture[1] == ("thumbnail", "/api/media/small/1/thumb.png")
    assert picture[2] == ("render", "/api/media/poster/2/render-2.mp4")
    assert picture[3] == ("presenter", "/api/media/small/lab/face.png")
    assert picture[4] is None
    # A story has no presenter: its cast is not its picture.
    assert picture[5] is None
    assert found[2].render_seconds == 812.5
    assert found[3].render_seconds is None
    assert found[1].last_activity_at == _START
    assert found[4].last_activity_at == _START + timedelta(days=2)
    # The rows written above count as the project's last activity while the process runs.
    assert just_written[1].last_activity_at > _START + timedelta(days=2)


def _board(revision: str, statuses: list[BoardStatus], mode: Any = "idle") -> Board:
    return Board(
        revision=revision,
        mode=mode,
        run=None,
        queued=0,
        running=0,
        paused=0,
        next_keys=(),
        steps=[
            BoardStep(
                key=f"step_{index}",
                label="Step",
                group="story",
                needs=(),
                status=status,
                counts=StepCounts(),
                blocked_by=(),
            )
            for index, status in enumerate(statuses)
        ],
    )


def test_a_board_is_counted_without_the_steps_that_are_off() -> None:
    board = _board(
        "r1",
        ["done", "done", "off", "owner", "attention", "out_of_date", "running", "ready", "waiting"],
        mode="pipeline_review",
    )
    assert project_summaries.tally(board) == project_summaries.StepTally(
        done=2, total=8, needs_you=2, problems=1, out_of_date=1, running=1
    )


def test_counts_are_current_only_at_their_revision(monkeypatch: pytest.MonkeyPatch) -> None:
    queued: list[int] = []
    monkeypatch.setattr(project_summaries, "_counted", {})
    monkeypatch.setattr(project_summaries, "_enqueue", queued.append)

    # Never counted: nothing to show, and it is queued.
    assert project_summaries.steps(7, "r1") == (None, False)
    assert queued == [7]

    project_summaries.remember(7, _board("r1", ["done", "ready"]))
    tally, current = project_summaries.steps(7, "r1")
    assert current and tally is not None and tally.done == 1

    # Changed since, but counted a moment ago: the old counts, not current, not queued again yet.
    queued.clear()
    assert project_summaries.steps(7, "r2") == (tally, False)
    assert queued == []

    # Long enough ago: queued again.
    old = project_summaries._counted[7]
    project_summaries._counted[7] = project_summaries._Counted(
        old.revision, old.tally, old.at - project_summaries.MIN_RECOUNT_S
    )
    assert project_summaries.steps(7, "r2") == (tally, False)
    assert queued == [7]

    project_summaries.forget_others([8])
    assert 7 not in project_summaries._counted


def test_the_board_module_still_has_the_statuses_counted() -> None:
    # The tally reads these words; a renamed status would make it count nothing.
    assert {"done", "off", "owner", "attention", "out_of_date", "running"} <= set(
        pipeline_board.BoardStatus.__args__  # type: ignore[attr-defined]
    )
