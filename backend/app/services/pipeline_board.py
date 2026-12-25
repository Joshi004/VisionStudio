"""The pipeline board: where every step of the story pipeline stands, in one read.

The answer has one row per step of `story_pipeline.STEPS`, made from what the run itself
looks at: each step's adapter `evaluate()` (`story_pipeline_targets.py`), which says for each
target (a character, a scene, a shot, or the project) whether it is done, has work going on,
is out of date, failed or cannot go on. Nothing is stored and nothing is written.

It is meant to be read in a GET request, where each stage's `state()` is computed once
(`db/state_memo.py`). Without that, evaluating all steps would compute the same stage hundreds
of times.

One status per step, the first rule that fits (`step_status`):

1. `off`: the step is switched off for the project (the music steps with music off, the
   word timings of a story or of an explainer with captions and callouts both off, and the
   callout graphics of a project whose callouts are not motion graphics).
2. `running`: a target has work going on (a job queued or running, or its follow-on work is
   about to show up).
3. `attention`: a target failed and nothing is going on for it.
3b. `owner`: a target waits for the owner's own work outside the app (EVD-003: the research, the
   import, the review) and the steps it needs are done.
4. `out_of_date`: a target's output exists and is out of date.
5. `done`: every target is done. A step with no targets is done only once the steps it needs are.
6. `waiting`: a step it needs is not done.
7. `attention`: a target cannot go on, and says why.
8. `ready`: it can be started by hand now.

The board also says where each scene stands in every step that has targets in that scene (UI/UX
revamp B-4, the Overview's scenes matrix): the same targets, counted scene by scene, with the same
rules. A target that reads several scenes (the views of a place) counts in each of them. The
newest board of each project is kept in memory (`kept`), so the Overview's request can read the
matrix at the same revision without reading every stage again.

`current` is how a request gets the board (UI/UX revamp UX-031): the kept board while the project's
revision has not changed and it is younger than `KEPT_MAX_AGE_S`, otherwise a new one. Requests for
the same project that arrive together (the board and the Overview, a second tab, the projects
list's counts) wait for one build instead of each reading every stage.
"""

from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Final, Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Job, Project
from app.jobs import store
from app.services import activity as activity_service
from app.services import (
    callout_look,
    callout_plan,
    evidence_claims,
    footage_marks,
    graphic_proposals,
    graphic_theme,
    music_bible,
    music_themes,
    sound_effects,
    story_renders,
    word_timings,
)
from app.services import story_pipeline as pipeline
from app.services.story_pipeline import STEP_KEYS, STEPS, RunOptions, Target
from app.services.story_pipeline_targets import ADAPTERS

_logger = logging.getLogger(__name__)

BoardStatus = Literal[
    "off", "running", "attention", "owner", "out_of_date", "done", "waiting", "ready"
]
BoardMode = Literal[
    "pipeline_review",
    "pipeline_paused",
    "pipeline_waiting",
    "pipeline_running",
    "manual_running",
    "idle",
]

# The steps that are switched off when the project's music is off (MD-21).
MUSIC_STEPS: Final = frozenset(
    {
        "music_bible",
        "music_themes",
        "music_plan",
        "music_cues",
        "music_generation",
        "music_placement",
    }
)

# The step that is switched off for a continuous explainer, whose Music Bible has no themes
# (EXM-002).
MUSIC_THEMES_STEP: Final = "music_themes"

# The step that is switched off for every project but an explainer (EXPLAINER-007, CAP-001).
WORD_TIMINGS_STEP: Final = "word_timings"

# The step that is switched off for every project but an explainer with callouts on
# (EXPLAINER-009).
CALLOUT_PLAN_STEP: Final = "callout_plan"

# The step that is switched off while the project's sound effects are off or not needed: any
# project but a continuous explainer, or one with neither graphics nor evidence (EXM-006). It does
# not depend on the music switch.
SOUND_EFFECTS_STEP: Final = "sound_effects"

# The steps that are switched off for every project but a continuous explainer with graphics on
# (EXG-002, EXG-004, EXG-005).
GRAPHICS_STEPS: Final = ("graphic_theme", "graphic_briefs", "graphics")

# The step that is switched off for every project whose callouts are not drawn as motion graphics
# (CMO-006).
CALLOUT_GRAPHICS_STEP: Final = "callout_graphics"

# The step that is switched off for every project but a continuous explainer with evidence on
# (EVD-002).
EVIDENCE_CLAIMS_STEP: Final = "evidence_claims"

# The steps that are switched off for every project but a continuous explainer with evidence on
# (EVD-002, EVD-003, EVD-009).
EVIDENCE_STEPS: Final = (EVIDENCE_CLAIMS_STEP, "evidence", "evidence_clips")

# The steps that are switched off for every project but a continuous explainer with footage on
# (FTG-002, FTG-005, FTG-007).
FOOTAGE_STEPS: Final = ("footage_marks", "footage", "footage_clips")

# The step that is switched off for every project but a continuous explainer with graphics on.
GRAPHIC_SUGGESTIONS_STEP: Final = "graphic_suggestions"

# The group each step is shown in.
GROUPS: Final[dict[str, str]] = {
    "story_bible": "story",
    "character_discovery": "story",
    "environment_discovery": "story",
    "scene_discovery": "story",
    "links": "story",
    "relations": "characters",
    "character_definitions": "characters",
    "character_images": "characters",
    "voices": "characters",
    "environment_definitions": "environments",
    "environment_views": "environments",
    "scene_definitions": "scenes",
    "events": "scenes",
    "resolution": "scenes",
    "scene_staging": "scenes",
    "look_state_images": "scenes",
    "speech_units": "speech",
    "speech_synthesis": "speech",
    "word_timings": "speech",
    "callout_plan": "speech",
    "evidence_claims": "story",
    "graphic_suggestions": "story",
    "footage_marks": "story",
    "evidence": "story",
    "footage": "story",
    "evidence_clips": "graphics",
    "footage_clips": "graphics",
    "graphic_theme": "graphics",
    "graphic_briefs": "graphics",
    "graphics": "graphics",
    "callout_graphics": "graphics",
    "music_bible": "music",
    "music_themes": "music",
    "music_plan": "music",
    "music_cues": "music",
    "music_generation": "music",
    "sound_effects": "music",
    "music_placement": "music",
    "shot_plans": "shots",
    "shot_definitions": "shots",
    "shot_continuity": "shots",
    "references": "shots",
    "generation_requests": "shots",
    "prompts": "shots",
    "shot_generation": "shots",
    "scene_render": "render",
    "render": "render",
}

_REASON_MAX_CHARS: Final = 300
_UNREADABLE: Final = "Could not read this step. See the backend log."


def _check_groups() -> None:
    """Every step has a group, and no group names a step that does not exist."""
    missing = [key for key in STEP_KEYS if key not in GROUPS]
    unknown = [key for key in GROUPS if key not in STEP_KEYS]
    if missing or unknown:
        raise ValueError(f"pipeline_board: steps without a group {missing}, unknown {unknown}")
    if not MUSIC_STEPS <= set(STEP_KEYS):
        raise ValueError("pipeline_board: MUSIC_STEPS names a step that does not exist")


_check_groups()


@dataclass(frozen=True)
class StepCounts:
    """What a step's targets say, counted."""

    total: int = 0
    done: int = 0
    # Targets with work going on, or about to get some.
    active: int = 0
    # Targets whose output exists and is out of date.
    stale: int = 0
    # Targets that are not done, have nothing going on, and whose newest job failed.
    failed: int = 0
    # Targets that are not done, have nothing going on, and cannot go on.
    blocked: int = 0
    # Targets that wait for the owner's own work outside the app (EVD-003).
    awaiting: int = 0
    # Targets that could be started now and have no job yet: not done, nothing going on, not
    # blocked, not failed, not waiting for another target, and nothing needs allowing first.
    not_started: int = 0
    # Why the first such target failed or cannot go on.
    reason: str | None = None


@dataclass(frozen=True)
class BoardStep:
    key: str
    label: str
    group: str
    needs: tuple[str, ...]
    status: BoardStatus
    counts: StepCounts
    # The steps it needs that are not done (and not off).
    blocked_by: tuple[str, ...]
    # Things to tell the owner that are not problems, from the step's own view (EVD-009: a claim
    # left without an evidence shot, and why).
    notes: tuple[str, ...] = ()


@dataclass(frozen=True)
class BoardRun:
    """The project's newest run of the pipeline, whatever its status."""

    job_id: int
    status: str
    phase: str | None
    paused_at: str | None
    review_at: str | None
    # The step a run waits on the owner's own work for, and goes on from by itself (EVD-003).
    waiting_for: str | None
    # What a run of some scenes is limited to, as "Scene 3: The cellar" (SCN-004). Empty for a
    # run of the whole story.
    scenes: tuple[str, ...] = ()


@dataclass(frozen=True)
class SceneCell:
    """Where one scene stands in one step: that step's targets in the scene, counted."""

    key: str
    status: BoardStatus
    done: int
    total: int
    # Why a target of the scene failed, cannot go on or waits for the owner, or None.
    reason: str | None = None


@dataclass(frozen=True)
class BoardScene:
    """One scene of the newest list of scenes, and its cells in story-step order. A step with no
    target in the scene (or switched off) has no cell.
    """

    id: str
    index: int | None
    title: str
    cells: tuple[SceneCell, ...]


@dataclass(frozen=True)
class NewestRender:
    """The newest full render, read while the board is made (the render step reads the same
    state), so the Overview need not read every stage again for it (UX-031).
    """

    render_number: int
    path: str
    duration_s: float | None
    created_at: datetime
    out_of_date: bool
    # Why it is out of date, one sentence each (each said once). Empty when it is current.
    reasons: tuple[str, ...]


@dataclass(frozen=True)
class Board:
    revision: str
    mode: BoardMode
    run: BoardRun | None
    queued: int
    running: int
    paused: int
    # The steps that are ready to be started by hand, in the order of the pipeline.
    next_keys: tuple[str, ...]
    steps: list[BoardStep]
    # Every scene in story order, with its cells (B-4). Empty before the scenes are found.
    scenes: tuple[BoardScene, ...] = ()
    # The newest full render (None when there is none), and whether it could be read at all.
    newest_render: NewestRender | None = None
    render_read: bool = False


# The newest board made for each project, and when it was made. Lost with the process; the revision
# changes with every restart anyway.
_KEPT: dict[int, Board] = {}
_KEPT_AT: dict[int, float] = {}

# A kept board is given again at the same revision for at most this long. Nearly everything the
# board reads changes the revision; the limit covers what does not, such as files the owner changes
# outside the app.
KEPT_MAX_AGE_S: Final = 120.0

# One build at a time per project, so requests that arrive together share it.
_LOCKS: dict[int, asyncio.Lock] = {}


def kept(project_id: int, revision: str) -> Board | None:
    """The project's newest board, if it was made at this revision."""
    board = _KEPT.get(project_id)
    return board if board is not None and board.revision == revision else None


def _now() -> float:
    return time.monotonic()


def forget(project_id: int | None = None) -> None:
    """Drops the kept board of a project, or of every project (for tests)."""
    for key in [project_id] if project_id is not None else list(_KEPT):
        _KEPT.pop(key, None)
        _KEPT_AT.pop(key, None)


async def current(session: AsyncSession, project: Project) -> Board:
    """The board at the project's revision now: the kept one while it is current and younger than
    `KEPT_MAX_AGE_S`, otherwise a new one (`build`). Read-only.
    """
    lock = _LOCKS.setdefault(project.id, asyncio.Lock())
    async with lock:
        activity = await activity_service.snapshot(session, project.id)
        board = _KEPT.get(project.id)
        made_at = _KEPT_AT.get(project.id)
        if (
            board is not None
            and made_at is not None
            and board.revision == activity.revision
            and _now() - made_at < KEPT_MAX_AGE_S
        ):
            return board
        return await build(session, project)


def _short(text: str) -> str:
    one_line = " ".join(text.split())
    if len(one_line) <= _REASON_MAX_CHARS:
        return one_line
    return f"{one_line[: _REASON_MAX_CHARS - 1]}…"


def count_targets(targets: list[Target]) -> StepCounts:
    """Counts a step's targets. Pure."""
    active = stale = failed = blocked = awaiting = done = not_started = 0
    reason: str | None = None
    for target in targets:
        done += target.done
        stale += target.stale
        if target.done:
            continue
        if target.active or target.settling:
            active += 1
        elif target.awaiting is not None:
            awaiting += 1
            reason = reason or _short(target.awaiting)
        elif target.block is not None:
            blocked += 1
            reason = reason or _short(target.block)
        elif target.last_error is not None:
            failed += 1
            reason = reason or _short(target.last_error)
        elif not target.waits_for and target.consent is None:
            not_started += 1
    return StepCounts(
        total=len(targets),
        done=done,
        active=active,
        stale=stale,
        failed=failed,
        blocked=blocked,
        awaiting=awaiting,
        not_started=not_started,
        reason=reason,
    )


def step_status(counts: StepCounts, needs_done: bool, off: bool) -> BoardStatus:
    """The one status of a step. Pure. `needs_done`: every step it needs is done (or off)."""
    if off:
        return "off"
    if counts.active:
        return "running"
    if counts.failed:
        return "attention"
    if counts.awaiting and needs_done:
        return "owner"
    if counts.stale:
        return "out_of_date"
    if counts.done == counts.total and (counts.total > 0 or needs_done):
        return "done"
    if not needs_done:
        return "waiting"
    if counts.blocked:
        return "attention"
    return "ready"


def scene_cells(step_key: str, targets: list[Target], needs_done: bool) -> dict[str, SceneCell]:
    """One step's cells, by scene id: its targets grouped by the scenes they belong to, each group
    counted and given a status by the step's own rules. A story-wide target has no scene. Pure.
    """
    by_scene: dict[str, list[Target]] = {}
    for target in targets:
        for scene_id in pipeline.target_scenes(target):
            by_scene.setdefault(scene_id, []).append(target)
    cells: dict[str, SceneCell] = {}
    for scene_id, scene_targets in by_scene.items():
        counts = count_targets(scene_targets)
        cells[scene_id] = SceneCell(
            key=step_key,
            status=step_status(counts, needs_done, off=False),
            done=counts.done,
            total=counts.total,
            reason=counts.reason,
        )
    return cells


def board_scenes(
    items: list[dict[str, Any]], cells_by_step: list[dict[str, SceneCell]]
) -> tuple[BoardScene, ...]:
    """The scenes of the list in story order, each with its cells in the order of the steps.
    Pure.
    """
    scenes: list[BoardScene] = []
    for item in items:
        scene_id = item["id"]
        index = item.get("index")
        scenes.append(
            BoardScene(
                id=scene_id,
                index=index if isinstance(index, int) else None,
                title=str(item.get("title") or scene_id),
                cells=tuple(cells[scene_id] for cells in cells_by_step if scene_id in cells),
            )
        )
    return tuple(scenes)


def _mode_of(run: Job | None, run_output: dict[str, Any], busy: bool) -> BoardMode:
    if run is not None and run.status in store.ACTIVE_STATUSES:
        if run_output["review_at"] is not None:
            return "pipeline_review"
        if run_output["paused_at"] is not None:
            return "pipeline_paused"
        if run_output["waiting_for"] is not None:
            return "pipeline_waiting"
        return "pipeline_running"
    return "manual_running" if busy else "idle"


async def _read_step(
    session: AsyncSession, project: Project, step: pipeline.Step
) -> tuple[list[Target], tuple[str, ...]] | None:
    """The targets and the notes of one step, or None when its stage could not be read. One
    broken stage must not take the whole board down.
    """
    try:
        view = await ADAPTERS[step.key].evaluate(session, project, RunOptions())
    except Exception:
        _logger.exception("pipeline board: step '%s' could not be read", step.key)
        return None
    return view.targets, (*view.warnings, *view.board_notes)


async def _newest_render(
    session: AsyncSession, project: Project
) -> tuple[NewestRender | None, bool]:
    """The newest full render, from the state the render step has just read (kept for the
    request by `state_memo`). (None, False) when it could not be read.
    """
    try:
        renders = await story_renders.state(session, project)
    except Exception:
        _logger.exception("pipeline board: the renders could not be read")
        return None, False
    if not renders.renders:
        return None, True
    newest = renders.renders[0]
    row = newest.row
    return (
        NewestRender(
            render_number=row.render_number,
            path=row.path,
            duration_s=row.duration_s,
            created_at=row.created_at,
            out_of_date=newest.status == "out_of_date",
            reasons=tuple(dict.fromkeys(newest.reasons)),
        ),
        True,
    )


async def build(session: AsyncSession, project: Project) -> Board:
    """Where every step stands. Read-only."""
    # The revision is read first: a change while the board is being made gives the next poll
    # a new revision, so nothing is missed.
    activity = await activity_service.snapshot(session, project.id)
    music_off = not project.music_enabled

    statuses: dict[str, BoardStatus] = {}
    steps: list[BoardStep] = []
    cells_by_step: list[dict[str, SceneCell]] = []
    explainer = music_bible.explainer_music(project)
    for listed in STEPS:  # the order of STEPS puts every step after the steps it needs
        # A continuous explainer's music steps wait for fewer steps (EXM-003).
        step = pipeline.for_project(listed, explainer=explainer)
        off = (
            (music_off and step.key in MUSIC_STEPS)
            or (step.key == MUSIC_THEMES_STEP and not music_themes.wanted(project))
            or (step.key == SOUND_EFFECTS_STEP and not sound_effects.wanted(project))
            or (step.key == WORD_TIMINGS_STEP and not word_timings.wanted(project))
            or (step.key == CALLOUT_PLAN_STEP and not callout_plan.wanted(project))
            or (step.key in GRAPHICS_STEPS and not graphic_theme.wanted(project))
            or (step.key == CALLOUT_GRAPHICS_STEP and not callout_look.wanted(project))
            or (step.key in EVIDENCE_STEPS and not evidence_claims.wanted(project))
            or (step.key in FOOTAGE_STEPS and not footage_marks.wanted(project))
            or (step.key == GRAPHIC_SUGGESTIONS_STEP and not graphic_proposals.wanted(project))
        )
        needs_done = all(statuses[key] in ("done", "off") for key in step.needs)
        counts = StepCounts()
        notes: tuple[str, ...] = ()
        status: BoardStatus
        if off:
            status = step_status(counts, needs_done, off)
        elif (read := await _read_step(session, project, step)) is None:
            status = "attention"
            counts = StepCounts(reason=_UNREADABLE)
        else:
            targets, notes = read
            counts = count_targets(targets)
            status = step_status(counts, needs_done, off)
            cells_by_step.append(scene_cells(step.key, targets, needs_done))
        statuses[step.key] = status
        steps.append(
            BoardStep(
                key=step.key,
                label=step.label,
                group=GROUPS[step.key],
                needs=step.needs,
                status=status,
                counts=counts,
                blocked_by=tuple(key for key in step.needs if statuses[key] not in ("done", "off")),
                notes=notes,
            )
        )

    run = await store.latest_job(session, project.id, pipeline.JOB_TYPE)
    run_output = pipeline.read_output(run.output) if run is not None else pipeline.new_output()
    active = run is not None and run.status in store.ACTIVE_STATUSES
    run_scenes = (
        pipeline.RunOptions.from_input(run.input).scenes if run is not None else frozenset()
    )
    items = await pipeline.scene_items(session, project.id)
    newest_render, render_read = await _newest_render(session, project)
    scene_labels = tuple(pipeline.scene_label(item) for item in items if item["id"] in run_scenes)
    board = Board(
        revision=activity.revision,
        mode=_mode_of(run, run_output, activity.queued + activity.running + activity.paused > 0),
        run=(
            BoardRun(
                job_id=run.id,
                status=run.status,
                phase=run.phase,
                # A run that has ended is not waiting for anybody.
                paused_at=run_output["paused_at"] if active else None,
                review_at=run_output["review_at"] if active else None,
                waiting_for=run_output["waiting_for"] if active else None,
                scenes=scene_labels,
            )
            if run is not None
            else None
        ),
        queued=activity.queued,
        running=activity.running,
        paused=activity.paused,
        next_keys=tuple(step.key for step in steps if step.status == "ready"),
        steps=steps,
        scenes=board_scenes(items, cells_by_step),
        newest_render=newest_render,
        render_read=render_read,
    )
    _KEPT[project.id] = board
    _KEPT_AT[project.id] = _now()
    return board
