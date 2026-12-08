"""The graphics of the graphic shots of a continuous explainer: both versions of each shot, the
jobs that make them, and where each stands (EXG-005,
`Explainer_graphics_implementation_phases.md` §3.5 and §3.6).

Every graphic shot gets two **versions** from one brief: a generated component
(`generated_component`) and a block scene (`remotion_blocks`). Each try at a version is a row of
`shot_graphic` (an **attempt**), and nothing is replaced. An attempt is made in two steps:

1. A paid job (`write_shot_graphic_component` or `write_shot_graphic_scene`) asks the model for
   the code or the scene and saves it as the row's `input`.
2. A local job (`render_shot_graphic`) has the motion service draw it, checks the file and stores
   the video as a project file.

**What an attempt is drawn from.** `resolve_for_shot` works out the resolved brief of a shot with
code: the shot's brief, the project's theme, the words of the take with their Parakeet times
measured from the start of the shot's clip, and the clip's exact length (the shot's frames plus
one spare frame, `ShotSpan.clip_frames`). It is recorded on the row (`inputs.resolved`) with its
hash, so an attempt is **current** when its hash is the one worked out now. A new theme changes
the hash and makes the videos out of date; they are then made again from the input they already
have, with no model call (§3.3).

**When the graphics of a shot can be made.** The project is a continuous explainer with graphics
on, its theme is current, and the shot's brief is current. Nothing here is stored but the rows.

**What a start does** (`start_shot`, the same for the pipeline and the button), for each version:
nothing while a job of it is waiting or running, nothing when its video is current, nothing when
a component failed outright; a new attempt with the input it already has when its video is out of
date; the render again when its input has no video; otherwise a new model call.

**Repairs of a component** (EXG-006, §3.7). A **chain** starts at an attempt that is not a repair
(`repair_of` empty), made by one press of Make, one **New try** or one new theme, and a chain
may spend at most the setting `graphics_component_repairs` repair asks to the model. The asks a
job made are in its attempt's `input.checks.repairs`; `repairs_used` adds them up along
`repair_of`. A failed check is repaired inside the job that wrote the component. A failed render
is repaired by a **new attempt** (`queue_repair`): a row with `repair_of` set and a write job in
repair mode that is given the code and the render error. A shot that has moved on (a new brief,
theme or size) is not repaired: the next Make starts from what is current.

**New try with a note** (REV-005, `Review_usability_implementation_phases.md` §4.5). **New try**
may carry the owner's note (`ask_again`'s `note`). It goes to the write job as `input.feedback`,
with the input of the attempt the owner was looking at (`from_attempt`, else the version's newest
attempt that has an input) as the earlier result, and on the new attempt as `inputs.feedback`
(`{text, base_version, from_attempt}`, `base_version` being that attempt's number, 0 when there
is none). A repair after a failed render carries the same note. It is not part of the resolved
brief, so a note never makes a video out of date.

**The video of a shot** (EXG-007, §3.8) is, in this order: the attempt the owner picked while it
fits (REV-006, below), else the newest current video of the version the owner chose
(`shot_graphic_choice`, which counts only while it names the shot's current brief), else the
newest component attempt with a current video, else the newest block attempt with a current video
when the component failed outright. Otherwise the shot has none. A shot is **done** when it has
one. The owner may also choose Automatic, which deletes the row.

**Earlier graphics stay** (REV-006, `Review_usability_implementation_phases.md` §4.7). The
attempts of a shot's earlier briefs are listed too (`EngineEntry.earlier`), but every rule above
and every start reads only the newest brief's (`EngineEntry.attempts`). An attempt **fits** when it
has a video, its own brief is not out of date against the shot as it is now, and its video was
drawn from what that brief resolves to now (same words, times, theme and size); for the newest
brief that is `current`. The owner may **pick** an attempt that fits (`shot_graphic_choice` with
`attempt_id`): the shot then uses it while it fits, across new briefs, and falls back to the rule
with a note (`pick_problem`) when it does not. The full-screen drawing of an overlay follows the
brief of the attempt the overlay uses.

**The full-screen drawing of an overlay** (TRN-005, `Shot_transitions_implementation_phases.md`
§4.5). An overlay that is also alone in its split stretch is drawn a second time, at the output
size, from the same source and over the same span and beats as its panel drawing: an attempt with
`inputs.variant` `full` (every other attempt has no variant). It follows the version the overlay
uses and the input of that attempt (`inputs.source_sha256`, the hash of the code, or of the
elements without their regions), so a new input makes it again. A component written for an
overlay with an alone part is written for both sizes in one call and checked at both, with the
same words on screen; its saved input lists the `shapes` that passed. A block scene keeps its
blocks and gets a second region map for the full size. Code that has only the panel shape gets a
second-shape write (a model call). When the full drawing fails for good, the overlay is drawn at
panel size only and the render shows it centred while it is alone (`panel_only`).
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field, replace
from functools import partial
from typing import Any, Final

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import settings as settings_service
from app.db.models import Job, Project, ShotGraphic, ShotGraphicBrief, ShotGraphicChoice
from app.db.state_memo import memoized_state
from app.jobs import store
from app.services import (
    evidence_clip_layout,
    evidence_layout,
    graphic_overlays,
    graphic_theme,
    graphics_lab,
    graphics_render,
    graphics_resolve,
    review_marks,
    scene_timeline,
    shot_graphic_briefs,
    shot_plans,
    split_stretches,
    take_timings,
    user_feedback,
)
from app.services.projects import LANDSCAPE, PORTRAIT
from app.services.storage import media_url
from app.services.take_map import TakeMapError

COMPONENT: Final = "generated_component"
BLOCKS: Final = "remotion_blocks"
ENGINES: Final = (COMPONENT, BLOCKS)
ENGINE_LABELS: Final = {COMPONENT: "Generated component", BLOCKS: "Building blocks"}

WRITE_JOB_TYPES: Final = {
    COMPONENT: "write_shot_graphic_component",
    BLOCKS: "write_shot_graphic_scene",
}
RENDER_JOB_TYPE: Final = "render_shot_graphic"
# One write job of a kind per shot at a time; one render job per attempt.
WRITE_DEDUPE_KEY: Final = "graphic_key"
RENDER_DEDUPE_KEY: Final = "shot_graphic_id"

FPS: Final = graphics_lab.FPS
# What the motion service draws at most (`motion/src/server/schema.ts`).
MAX_FRAMES: Final = 720
# The `timing.source` of a resolved brief made from the take's own word times.
TIMING_TAKE: Final = "take"

# Engine and shot statuses. `none`: nothing was made. `writing`: the model call is waiting or
# running. `rendering`: the video is being drawn. `ready`: a current video. `out_of_date`: a video
# that is not current. `failed`: nothing usable and nothing running. (A shot adds `working`.)
Status = str

THEME_MISSING_MESSAGE: Final = "Design the graphics look first: every graphic uses it."
THEME_OUT_OF_DATE_MESSAGE: Final = "The graphics look is out of date. Write it again first."
BRIEF_MISSING_MESSAGE: Final = "Write this shot's brief first: the graphics are made from it."
BRIEF_OUT_OF_DATE_MESSAGE: Final = "This shot's brief is out of date. Write it again first."
BRIEF_WRITING_MESSAGE: Final = "This shot's brief is being written."
NO_TIMELINE_MESSAGE: Final = (
    "This scene's shots cannot be laid out in time. Plan the shots again first."
)
BEING_MADE_MESSAGE: Final = "The graphics of this shot are already being made."
# The same four messages for an overlay (OVL-004).
OVERLAY_BRIEF_MISSING_MESSAGE: Final = (
    "Write this graphic's brief first: the graphics are made from it."
)
OVERLAY_BRIEF_OUT_OF_DATE_MESSAGE: Final = (
    "This graphic's brief is out of date. Write it again first."
)
OVERLAY_BRIEF_WRITING_MESSAGE: Final = "This graphic's brief is being written."
OVERLAY_BEING_MADE_MESSAGE: Final = "This graphic is already being made."
ENGINE_BUSY_MESSAGE: Final = "This version is already being made."
STOPPED_MESSAGE: Final = "It stopped before a video was made."
NO_VIDEO_TO_CHOOSE_MESSAGE: Final = "This version has no current video to use."

# The full-screen drawing of an overlay that is also alone in its split stretch (TRN-005).
VARIANT_FULL: Final = "full"
PANEL_ONLY_MESSAGE: Final = (
    "This graphic could not be drawn full screen, so it is drawn at the size of its panel only and "
    "shown centred while it is alone beside its evidence."
)

# Why a version is the one the video uses (`UsedVideo.because`).
USED_CHOSEN: Final = "chosen"
USED_DEFAULT: Final = "default"
USED_COMPONENT_FAILED: Final = "component_failed"
# The attempt the owner picked (REV-006), of any brief, while it fits.
USED_PICKED: Final = "picked"

NOT_AN_ATTEMPT_MESSAGE: Final = "That try is not one of this graphic's."
NO_VIDEO_TO_PICK_MESSAGE: Final = "This try has no video to use."


class ShotGraphicsError(ValueError):
    """A request that cannot be done. The message is meant to be shown to the user."""


# --- The resolved brief of a shot ------------------------------------------------------------


def resolved_sha256(resolved: dict[str, Any]) -> str:
    """A hash of a resolved brief: two attempts with the same hash are drawn from the same."""
    text = json.dumps(resolved, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def variant_of(row: ShotGraphic) -> str | None:
    """`full` for the full-screen drawing of an overlay (TRN-005), else None."""
    variant = row.inputs.get("variant") if isinstance(row.inputs, dict) else None
    return variant if variant == VARIANT_FULL else None


def source_sha256(engine: str, value: Any) -> str | None:
    """A hash of what an attempt draws that is the same at every size (TRN-005): the code of a
    component, or the elements of a block scene without their regions. None when it has none."""
    if engine == COMPONENT:
        code = graphics_render.code_of(value)
        if code is None:
            return None
        return hashlib.sha256(code.encode("utf-8")).hexdigest()
    elements = value.get("elements") if isinstance(value, dict) else None
    if not isinstance(elements, list):
        return None
    shared = [
        {key: item for key, item in element.items() if key != "region"}
        if isinstance(element, dict)
        else element
        for element in elements
    ]
    text = json.dumps(shared, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def has_shape(value: Any, width: int, height: int) -> bool:
    """Whether a component's saved input passed its checks at this size (`shapes`, TRN-005)."""
    shapes = value.get("shapes") if isinstance(value, dict) else None
    return isinstance(shapes, list) and [width, height] in shapes


def resolve_for_shot(
    *,
    brief: dict[str, Any],
    words: list[dict[str, Any]],
    theme: dict[str, Any],
    span: scene_timeline.ShotSpan,
    shift_s: float,
    width: int,
    height: int,
    caption: dict[str, int] | None = None,
) -> dict[str, Any]:
    """The resolved brief of one graphic shot (§3.5). Pure.

    `brief` is the stored brief (`content`) and `words` the shot's words as the brief saved them,
    `{text, start, end}` in seconds from the shot's start in the take (Parakeet's times, never
    estimated). `shift_s` moves them onto the clip's own clock: the clip starts at the shot's
    start, except for the first shot of a scene, which also holds the lead-in. `theme` is the
    video's theme (`graphic_theme` content, whose accent is already checked). The length is the
    clip's: `span.clip_frames`, the shot's frames plus one spare frame. `caption` is the band of the
    captions in the picture when it is a panel of the frame (OVL-007). Raises ShotGraphicsError.
    """
    frames = span.clip_frames
    if frames is None:
        raise ShotGraphicsError(NO_TIMELINE_MESSAGE)
    if frames > MAX_FRAMES:
        raise ShotGraphicsError(
            f"This graphic would last {frames} frames, and the motion service draws at most "
            f"{MAX_FRAMES}. Plan the shots again with a shorter graphic."
        )
    timing = {
        "source": TIMING_TAKE,
        "duration_s": round(frames / FPS, 3),
        "words": [
            {
                "text": str(word["text"]),
                "start": round(float(word["start"]) + shift_s, 3),
                "end": round(float(word["end"]) + shift_s, 3),
            }
            for word in words
        ],
    }
    try:
        return graphics_resolve.resolve(
            brief,
            timing,
            width,
            height,
            FPS,
            graphics_lab.FONTS,
            frames=frames,
            theme=theme,
            caption=caption,
        )
    except (ValueError, KeyError) as exc:
        raise ShotGraphicsError(f"The graphic cannot be worked out from this brief: {exc}") from exc


# --- What the state reads --------------------------------------------------------------------


@dataclass(frozen=True)
class AttemptEntry:
    """One attempt of one version, with its jobs."""

    row: ShotGraphic
    input_job: Job | None
    render_job: Job | None
    # `writing` or `rendering` while a job of the attempt is waiting or running, else None.
    stage: str | None
    # Its video is drawn from the resolved brief worked out now.
    current: bool
    # Why it has no video, or None.
    error: str | None
    # It may be used (REV-006): it has a video, its brief is not out of date and its video was
    # drawn from what that brief resolves to now. For the newest brief: a current video of a brief
    # that is not out of date.
    fits: bool = False
    # Why an attempt that has a video does not fit, one or more sentences, or None.
    misfit: str | None = None

    @property
    def has_video(self) -> bool:
        return self.row.media_path is not None


@dataclass(frozen=True)
class EngineEntry:
    """One version of a shot: its attempts, newest first, and where it stands."""

    key: str
    status: Status
    attempts: list[AttemptEntry]
    # The newest attempt that has a video drawn from what is current now.
    best: AttemptEntry | None
    # Nothing more will be tried for this component and it has no current video (§3.7).
    failed_outright: bool
    # Why the newest attempt has no video, when it has none.
    last_error: str | None
    # The attempts of the shot's earlier briefs (REV-006), newest brief first and newest attempt
    # first within a brief. Listed only: nothing above reads them.
    earlier: list[AttemptEntry] = field(default_factory=list)

    @property
    def label(self) -> str:
        return ENGINE_LABELS[self.key]

    @property
    def listed(self) -> list[AttemptEntry]:
        """Every attempt of the version: the newest brief's, then the earlier briefs'."""
        return [*self.attempts, *self.earlier]

    @property
    def newest(self) -> AttemptEntry | None:
        return self.attempts[0] if self.attempts else None


@dataclass(frozen=True)
class UsedVideo:
    """The attempt whose video the story render uses for a shot (§3.8), and why."""

    engine: str
    attempt: AttemptEntry
    because: str


@dataclass(frozen=True)
class ShotEntry:
    """One graphic shot of a scene's newest plan and where its graphics stand."""

    # The shot as the plan stores it.
    shot: dict[str, Any]
    status: Status
    # Why the videos are out of date, one sentence each. Empty unless `out_of_date`.
    reasons: list[str]
    # The shot's newest brief, when it has one, and its own status (`ready`, `out_of_date`, ...).
    brief: ShotGraphicBrief | None
    brief_status: str
    # The resolved brief worked out now and its hash, or None when it cannot be.
    resolved: dict[str, Any] | None
    resolved_sha256: str | None
    # The voice take of the scene and the take's time at the clip's first frame, in seconds
    # (negative inside the lead-in), for the panel.
    voice_path: str | None
    voice_offset_s: float
    engines: list[EngineEntry]
    # The shot has the video the rule picks and it is current.
    done: bool
    # The version the owner chose for the shot's current brief, or None (Automatic).
    choice: str | None
    # The video the render uses, or None when the shot has none.
    used: UsedVideo | None
    last_error: str | None
    # Why nothing can be made for this shot now (a missing theme or brief, ...), or None.
    refusal: str | None
    # `refusal`, or that a version is being made. `can_run` is whether Make may be pressed.
    can_run: bool
    blocked_reason: str | None
    # What the model is told about the shot: its words, the context, the mood of the theme. None
    # when the graphics cannot be made now.
    material: dict[str, Any] | None
    theme: Any
    # `shot`, or `overlay` for a graphic overlay (OVL-004). An overlay is read with this same
    # class: `shot` is then a stand-in (`id` is the overlay's `{first}-{last}`, `spoken_text` its
    # words, `start_s` and `end_s` its place on the scene's clock) and `overlay` is the overlay.
    target: str = shot_graphic_briefs.TARGET_SHOT
    overlay: graphic_overlays.Overlay | None = None
    # The split stretch an overlay is drawn in beside evidence (OVL-007), or None when it is full
    # screen. Its graphic is then drawn in a panel of the frame, for the stretch's segment.
    stretch: split_stretches.Stretch | None = None
    # An overlay that is also alone in its stretch (TRN-005): the resolved brief of its full-screen
    # drawing and its hash, and that drawing's attempts for the version the overlay uses and the
    # input of that attempt. `full` is None until the overlay has a video.
    full_resolved: dict[str, Any] | None = None
    full_resolved_sha256: str | None = None
    full: EngineEntry | None = None
    # The owner's reviewed mark (REV-003): what a mark would record now (None when nothing is
    # used), whether the stored mark equals it, and whether a stored mark differs from it.
    review_fingerprint: str | None = None
    reviewed: bool = False
    review_lapsed: bool = False
    # Every brief the listed attempts name and the newest brief, newest first (REV-006).
    briefs: list[ShotGraphicBrief] = field(default_factory=list)
    # The attempt the owner picked, fitting or not, and when it does not fit, why the shot is back
    # on the rule (REV-006). None when nothing is picked.
    pick: AttemptEntry | None = None
    pick_problem: str | None = None
    # The brief of the attempt the video uses when it is an earlier brief, and that brief resolved
    # now: the full-screen drawing of an overlay is made from them (`_for_used_brief`).
    used_brief: ShotGraphicBrief | None = None
    used_prepared: _Prepared | None = None
    # The newest job that writes the brief (REV-008 reads its `then_make`), or None.
    brief_job: Job | None = None

    @property
    def wants_full(self) -> bool:
        return self.full_resolved is not None

    @property
    def full_video(self) -> AttemptEntry | None:
        """The full-screen drawing the render shows while the overlay is alone, or None."""
        return self.full.best if self.full is not None else None

    @property
    def panel_only(self) -> bool:
        """The full-screen drawing failed for good: the render shows the panel centred."""
        return self.full is not None and self.full.failed_outright

    @property
    def missing(self) -> bool:
        """A start (`start_shot`, **Make the graphics**) would make something now: a version that
        has no current video, is not being made and has not failed outright, or the full-screen
        drawing of an overlay (REV-004). It does not look at `can_run`."""
        return any(_engine_wants_work(engine) for engine in self.engines) or _full_wants_work(self)

    @property
    def brief_then_make(self) -> bool:
        """The brief is being written, and its job then makes the graphics (**Redo…**, REV-008)."""
        job = self.brief_job
        return (
            job is not None
            and job.status in store.ACTIVE_STATUSES
            and isinstance(job.input, dict)
            and bool((job.input.get("then_make") or {}).get("engines"))
        )

    @property
    def then_make_error(self) -> str | None:
        """Why a version named by **Redo…** was not started after the newest brief (REV-008),
        while the newest brief is that job's and something is still missing; else None."""
        job = self.brief_job
        if (
            job is None
            or self.brief is None
            or self.brief.job_id != job.id
            or not isinstance(job.output, dict)
            or not self.missing
        ):
            return None
        error = job.output.get("then_make_error")
        return error if isinstance(error, str) and error else None


def panel_only_note(entry: ShotEntry) -> str | None:
    """What the board says about an overlay whose full-screen drawing failed for good (TRN-005):
    that it is shown at its panel's size, and why. None otherwise."""
    if entry.full is None or not entry.full.failed_outright:
        return None
    why = entry.full.last_error
    return f"{PANEL_ONLY_MESSAGE} {why}" if why else PANEL_ONLY_MESSAGE


@dataclass(frozen=True)
class SceneEntry:
    """One scene of the newest list of scenes, its graphic shots and its overlays."""

    item: dict[str, Any]
    shots: list[ShotEntry]
    blocked_reason: str | None
    overlays: list[ShotEntry] = field(default_factory=list)


@dataclass(frozen=True)
class ShotGraphicsState:
    """What the board panel shows."""

    entries: list[SceneEntry]
    blocked_reason: str | None
    wanted: bool
    # The project's current theme: its id and version, and whether it is current.
    theme_version: int | None
    theme_current: bool


def _failure(job: Job | None) -> str | None:
    if job is None:
        return None
    if job.status == "failed":
        return job.error or "the job failed"
    if job.status == "cancelled":
        return "the job was cancelled"
    return None


def _attempt(row: ShotGraphic, jobs: dict[int, Job], current_sha: str | None) -> AttemptEntry:
    input_job = jobs.get(row.input_job_id) if row.input_job_id is not None else None
    render_job = jobs.get(row.render_job_id) if row.render_job_id is not None else None
    stage: str | None = None
    if input_job is not None and input_job.status in store.ACTIVE_STATUSES:
        stage = "writing"
    elif render_job is not None and render_job.status in store.ACTIVE_STATUSES:
        stage = "rendering"
    recorded = row.inputs.get("resolved_sha256") if isinstance(row.inputs, dict) else None
    error: str | None = None
    if row.media_path is None and stage is None:
        error = row.last_error or _failure(render_job) or _failure(input_job) or STOPPED_MESSAGE
    return AttemptEntry(
        row=row,
        input_job=input_job,
        render_job=render_job,
        stage=stage,
        current=current_sha is not None and recorded == current_sha,
        error=error,
    )


def _engine(
    key: str,
    rows: list[ShotGraphic],
    jobs: dict[int, Job],
    sha: str | None,
    fit: Callable[[AttemptEntry], AttemptEntry] | None = None,
) -> EngineEntry:
    """One version from its attempts. `fit` adds `fits` and `misfit` to each (REV-006); it
    changes nothing else here."""
    attempts = [
        _attempt(row, jobs, sha) for row in sorted(rows, key=lambda row: row.attempt, reverse=True)
    ]
    if fit is not None:
        attempts = [fit(attempt) for attempt in attempts]
    best = next((a for a in attempts if a.has_video and a.current), None)
    newest = attempts[0] if attempts else None
    outright = newest is not None and newest.row.failed_outright and best is None
    status: Status
    if any(a.stage is not None for a in attempts):
        status = "writing" if any(a.stage == "writing" for a in attempts) else "rendering"
    elif best is not None:
        status = "ready"
    elif outright:
        status = "failed"
    elif any(a.has_video for a in attempts):
        status = "out_of_date"
    elif newest is not None:
        status = "failed"
    else:
        status = "none"
    return EngineEntry(
        key=key,
        status=status,
        attempts=attempts,
        best=best,
        failed_outright=outright,
        last_error=newest.error if newest is not None and best is None else None,
    )


def _used(
    engines: list[EngineEntry], choice: str | None, pick: AttemptEntry | None = None
) -> UsedVideo | None:
    """The video of a shot (§3.8): the attempt the owner picked while it fits (REV-006), else the
    owner's choice if that version has a current video, else the generated component's, else the
    blocks' when the component failed outright.
    """
    if pick is not None and pick.fits:
        return UsedVideo(pick.row.engine, pick, USED_PICKED)
    component, blocks = engines
    by_key = {component.key: component, blocks.key: blocks}
    chosen = by_key[choice].best if choice in by_key else None
    if choice is not None and chosen is not None:
        return UsedVideo(choice, chosen, USED_CHOSEN)
    if component.best is not None:
        return UsedVideo(component.key, component.best, USED_DEFAULT)
    if component.failed_outright and blocks.best is not None:
        return UsedVideo(blocks.key, blocks.best, USED_COMPONENT_FAILED)
    return None


def _span_of(entry: shot_plans.SceneEntry, shot_id: str) -> scene_timeline.ShotSpan | None:
    if entry.timeline is None:
        return None
    return next((span for span in entry.timeline.shots if span.shot_id == shot_id), None)


@dataclass(frozen=True)
class _Prepared:
    resolved: dict[str, Any]
    sha256: str
    voice_path: str | None
    voice_offset_s: float
    material: dict[str, Any]
    # The full-screen drawing of an overlay that is also alone in its stretch (TRN-005).
    full_resolved: dict[str, Any] | None = None
    full_sha256: str | None = None


def _prepare(
    project: Project,
    plan: shot_plans.SceneEntry,
    shot: dict[str, Any],
    brief: ShotGraphicBrief,
    theme: Any,
    clock: take_timings.TakeClock | None,
) -> tuple[_Prepared | None, str | None]:
    """The resolved brief of a shot and what the jobs need, or why it cannot be worked out."""
    span = _span_of(plan, shot["id"])
    if span is None or plan.content is None or plan.timeline is None:
        return None, NO_TIMELINE_MESSAGE
    take_map = plan.timeline.take_map
    if take_map is None:
        return None, NO_TIMELINE_MESSAGE
    recorded = _recorded_words(brief)
    if recorded is None:
        return None, "This shot's brief did not record its words. Write it again."
    words, context = recorded
    shot_start_s = float(shot["start_s"])
    shift_s = round(take_map.shift_at(shot_start_s) + shot_start_s - span.start_s, 3)
    try:
        voice_offset_s = take_map.to_take(span.start_s)
    except TakeMapError as exc:
        return None, str(exc)
    try:
        resolved = resolve_for_shot(
            brief=brief.content,
            words=words,
            theme=theme.content["theme"],
            span=span,
            shift_s=shift_s,
            width=project.out_width,
            height=project.out_height,
        )
    except ShotGraphicsError as exc:
        return None, str(exc)
    return _prepared(resolved, words, context, theme, clock, voice_offset_s), None


def _recorded_words(brief: ShotGraphicBrief) -> tuple[list[dict[str, Any]], dict[str, Any]] | None:
    """The words and the context a brief recorded, or None when it did not."""
    inputs = brief.inputs if isinstance(brief.inputs, dict) else {}
    words = inputs.get("words")
    context = inputs.get("context")
    if not isinstance(words, list) or not words or not isinstance(context, dict):
        return None
    return words, context


def _prepared(
    resolved: dict[str, Any],
    words: list[dict[str, Any]],
    context: dict[str, Any],
    theme: Any,
    clock: take_timings.TakeClock | None,
    voice_offset_s: float,
) -> _Prepared:
    audio = clock.audio if clock is not None else None
    return _Prepared(
        resolved=resolved,
        sha256=resolved_sha256(resolved),
        voice_path=audio.path if audio is not None and audio.path else None,
        voice_offset_s=voice_offset_s,
        material={
            "line": " ".join(str(word["text"]) for word in words),
            "context": str(context.get("text") or ""),
            "mood": str(theme.content["theme"]["mood"]),
        },
    )


def graphic_panel(project: Project) -> tuple[int, int, int, int]:
    """Where the graphic of a split stretch sits on the output frame, `(x, y, width, height)`
    (OVL-007). Landscape: the right half; portrait: the top half."""
    return evidence_layout.graphic_split_panels(project.out_width, project.out_height).callout


def panel_orientation(width: int, height: int) -> str:
    """`landscape` or `portrait`, by the shape of a picture this size, the way the writers' size
    line reads it."""
    return LANDSCAPE if width >= height else PORTRAIT


def _prepare_overlay(
    project: Project,
    plan: shot_plans.SceneEntry,
    overlay: graphic_overlays.Overlay,
    brief: ShotGraphicBrief,
    theme: Any,
    clock: take_timings.TakeClock | None,
    stretch: split_stretches.Stretch | None = None,
) -> tuple[_Prepared | None, str | None]:
    """The resolved brief of an overlay and what the jobs need, or why it cannot be worked out.
    It is drawn for the overlay's own span at the output size (OVL-004): the words the brief
    recorded are timed from the overlay's start, so they need no shift, and the clip lasts
    `graphic_overlays.clip_frames`.

    An overlay in a split stretch (OVL-007) is drawn for its segment of the stretch, at the size
    of the graphic's panel. A segment may start a little before the overlay's own start (a short
    alone part of the evidence joins the split). The words keep their own times, so they are
    shifted by how much earlier the clip starts. An overlay that is also alone in its stretch is
    drawn a second time at the output size (TRN-005), over the same span with the same shift, so
    both drawings have the same frames and beats.
    """
    if plan.timeline is None or plan.timeline.take_map is None:
        return None, NO_TIMELINE_MESSAGE
    recorded = _recorded_words(brief)
    if recorded is None:
        return None, "This graphic's brief did not record its words. Write it again."
    words, context = recorded
    start_s, end_s = overlay.start_s, overlay.end_s
    width, height = project.out_width, project.out_height
    caption: dict[str, int] | None = None
    shift_s = 0.0
    segment = stretch.graphic_of(overlay.overlay_id) if stretch is not None else None
    if segment is not None:
        start_s, end_s = segment.draw_start_s, segment.draw_end_s
        shift_s = round(overlay.start_s - start_s, 3)
        panel = graphic_panel(project)
        width, height = panel[2], panel[3]
        caption = evidence_clip_layout.panel_caption(
            (project.out_width, project.out_height), panel
        ) or {"top": height, "bottom": height}
    try:
        voice_offset_s = plan.timeline.take_map.to_take(start_s)
    except TakeMapError as exc:
        return None, str(exc)
    span = scene_timeline.ShotSpan(
        shot_id=overlay.overlay_id,
        start_s=start_s,
        end_s=end_s,
        clip_frames=graphic_overlays.clip_frames(start_s, end_s),
    )
    try:
        resolved = resolve_for_shot(
            brief=brief.content,
            words=words,
            theme=theme.content["theme"],
            span=span,
            shift_s=shift_s,
            width=width,
            height=height,
            caption=caption,
        )
        full = (
            resolve_for_shot(
                brief=brief.content,
                words=words,
                theme=theme.content["theme"],
                span=span,
                shift_s=shift_s,
                width=project.out_width,
                height=project.out_height,
            )
            if segment is not None and has_alone_part(segment)
            else None
        )
    except ShotGraphicsError as exc:
        return None, str(exc)
    prepared = _prepared(resolved, words, context, theme, clock, voice_offset_s)
    if full is None:
        return prepared, None
    return replace(prepared, full_resolved=full, full_sha256=resolved_sha256(full)), None


def has_alone_part(segment: split_stretches.Segment) -> bool:
    """Whether a graphic's segment has a part where it is alone in its stretch (TRN-005)."""
    return any(piece.layout == split_stretches.LAYOUT_GRAPHIC_ALONE for piece in segment.pieces)


def _refusal(
    theme_state: graphic_theme.GraphicThemeState,
    brief: ShotGraphicBrief | None,
    brief_status: str,
    prepare_problem: str | None,
    target: str = shot_graphic_briefs.TARGET_SHOT,
) -> str | None:
    """Why the graphics of this shot (or overlay) cannot be made now, or None."""
    overlay = target == shot_graphic_briefs.TARGET_OVERLAY
    if theme_state.latest is None:
        return THEME_MISSING_MESSAGE
    if theme_state.out_of_date:
        return THEME_OUT_OF_DATE_MESSAGE
    if brief is None:
        return OVERLAY_BRIEF_MISSING_MESSAGE if overlay else BRIEF_MISSING_MESSAGE
    if brief_status == "writing":
        return OVERLAY_BRIEF_WRITING_MESSAGE if overlay else BRIEF_WRITING_MESSAGE
    if brief_status != "ready":
        return OVERLAY_BRIEF_OUT_OF_DATE_MESSAGE if overlay else BRIEF_OUT_OF_DATE_MESSAGE
    return prepare_problem


def _stale_reason(row: ShotGraphic, theme: Any) -> str:
    """Why the video of an attempt is not drawn from what its brief resolves to now."""
    recorded = row.inputs.get("theme") if isinstance(row.inputs, dict) else None
    recorded_id = recorded.get("id") if isinstance(recorded, dict) else None
    if theme is not None and recorded_id != theme.id:
        return "The graphics look was written again since this graphic was made."
    return "The timing, the size or the colours this graphic was drawn for have changed."


def _out_of_date_reasons(engines: list[EngineEntry], theme: Any) -> list[str]:
    stale = [e.newest.row for e in engines if e.status == "out_of_date" and e.newest is not None]
    reasons: list[str] = []
    for row in stale:
        reason = _stale_reason(row, theme)
        if reason not in reasons:
            reasons.append(reason)
    return reasons


def _fitted(attempt: AttemptEntry, problem: str | None, theme: Any) -> AttemptEntry:
    """`attempt` with `fits` and `misfit` (REV-006). `problem` is why no attempt of its brief can
    fit now (the brief is out of date, or cannot be resolved), or None."""
    if not attempt.has_video:
        return attempt
    if problem is not None:
        return replace(attempt, misfit=problem)
    if attempt.current:
        return replace(attempt, fits=True)
    return replace(attempt, misfit=_stale_reason(attempt.row, theme))


@dataclass(frozen=True)
class _BriefView:
    """One brief of a shot resolved now: the brief, what it resolves to (None when it cannot be
    resolved), and why its attempts cannot fit (None when they may)."""

    brief: ShotGraphicBrief
    prepared: _Prepared | None
    problem: str | None


def _view(
    row: ShotGraphicBrief,
    brief_entry: shot_graphic_briefs.ShotEntry | shot_graphic_briefs.OverlayEntry,
    prepare: Callable[[ShotGraphicBrief], tuple[_Prepared | None, str | None]] | None,
) -> _BriefView:
    """An earlier brief of a shot as it stands now (REV-006): out of date against the shot, or
    resolved. `prepare` is None when nothing can be resolved now (no theme or no plan)."""
    reasons = shot_graphic_briefs.reasons_of(brief_entry, row)
    if reasons:
        return _BriefView(row, None, " ".join(reasons))
    if prepare is None:
        return _BriefView(row, None, NO_TIMELINE_MESSAGE)
    prepared, problem = prepare(row)
    return _BriefView(row, prepared, problem)


def _engines(
    scene_id: str,
    shot_id: str,
    grouped: dict[tuple[str, str, int, str, str | None], list[ShotGraphic]],
    jobs: dict[int, Job],
    brief: ShotGraphicBrief | None,
    sha: str | None,
    newest_problem: str | None,
    earlier: list[_BriefView],
    theme: Any,
) -> list[EngineEntry]:
    """Both versions of a shot: the newest brief's attempts, which every rule reads, with `fits`,
    and the attempts of the earlier briefs listed after them (REV-006)."""
    engines: list[EngineEntry] = []
    for key in ENGINES:
        rows = grouped.get((scene_id, shot_id, brief.id, key, None), []) if brief else []
        entry = _engine(
            key, rows, jobs, sha, lambda attempt: _fitted(attempt, newest_problem, theme)
        )
        listed = [
            _fitted(
                _attempt(row, jobs, view.prepared.sha256 if view.prepared is not None else None),
                view.problem,
                theme,
            )
            for view in earlier
            for row in sorted(
                grouped.get((scene_id, shot_id, view.brief.id, key, None), []),
                key=lambda row: row.attempt,
                reverse=True,
            )
        ]
        engines.append(replace(entry, earlier=listed))
    return engines


def _earlier_ids(
    grouped: dict[tuple[str, str, int, str, str | None], list[ShotGraphic]],
) -> dict[tuple[str, str], set[int]]:
    """The briefs each shot (or overlay) has panel attempts of, by scene and shot."""
    ids: dict[tuple[str, str], set[int]] = {}
    for scene_id, shot_id, brief_id, _engine_key, variant in grouped:
        if variant is None:
            ids.setdefault((scene_id, shot_id), set()).add(brief_id)
    return ids


def _resolve_pick(
    row: ShotGraphicChoice | None,
    engines: list[EngineEntry],
    brief: ShotGraphicBrief | None,
    versions: dict[int, int],
) -> tuple[str | None, AttemptEntry | None, str | None]:
    """The owner's choice row read (§3.8, REV-006): `(choice, pick, pick_problem)`. A version
    choice counts only while it names the newest brief. A pick is the attempt it names, and
    `pick_problem` says why the shot is back on the rule when that attempt does not fit."""
    if row is None:
        return None, None, None
    if row.attempt_id is None:
        choice = row.engine if brief is not None and row.brief_id == brief.id else None
        return choice, None, None
    pick = next((a for e in engines for a in e.listed if a.row.id == row.attempt_id), None)
    if pick is None or pick.fits:
        return None, pick, None
    why = pick.misfit or NO_VIDEO_TO_PICK_MESSAGE
    label = f"brief v{versions.get(pick.row.brief_id, '?')} · attempt {pick.row.attempt}"
    return None, pick, f"Your pick ({label}) no longer fits: {why[:1].lower()}{why[1:]}"


async def _rows_by_shot(
    session: AsyncSession, project_id: int, target: str = shot_graphic_briefs.TARGET_SHOT
) -> dict[tuple[str, str, int, str, str | None], list[ShotGraphic]]:
    """The attempts of a project's shots (or overlays), by scene, shot, brief, version and
    variant (None, or `full` for the full-screen drawing of an overlay, TRN-005)."""
    statement = (
        select(ShotGraphic)
        .where(
            ShotGraphic.project_id == project_id,
            ShotGraphic.target == target,
        )
        .order_by(ShotGraphic.id)
        .execution_options(populate_existing=True)
    )
    grouped: dict[tuple[str, str, int, str, str | None], list[ShotGraphic]] = {}
    for row in (await session.execute(statement)).scalars():
        key = (row.scene_id, row.shot_id, row.brief_id, row.engine, variant_of(row))
        grouped.setdefault(key, []).append(row)
    return grouped


async def _choices(
    session: AsyncSession, project_id: int, target: str = shot_graphic_briefs.TARGET_SHOT
) -> dict[tuple[str, str], ShotGraphicChoice]:
    statement = (
        select(ShotGraphicChoice)
        .where(
            ShotGraphicChoice.project_id == project_id,
            ShotGraphicChoice.target == target,
        )
        .execution_options(populate_existing=True)
    )
    return {
        (row.scene_id, row.shot_id): row for row in (await session.execute(statement)).scalars()
    }


async def _jobs_of(session: AsyncSession, rows: list[ShotGraphic]) -> dict[int, Job]:
    ids = {
        job_id
        for row in rows
        for job_id in (row.input_job_id, row.render_job_id)
        if job_id is not None
    }
    if not ids:
        return {}
    statement = select(Job).where(Job.id.in_(ids)).execution_options(populate_existing=True)
    return {job.id: job for job in (await session.execute(statement)).scalars()}


async def _build(session: AsyncSession, project: Project) -> ShotGraphicsState:
    if not graphic_theme.wanted(project):
        return ShotGraphicsState(
            entries=[],
            blocked_reason=graphic_theme.OFF_MESSAGE,
            wanted=False,
            theme_version=None,
            theme_current=False,
        )
    theme_state = await graphic_theme.state(session, project)
    theme = theme_state.latest
    briefs = await shot_graphic_briefs.state(session, project)
    plans = {
        entry.item["id"]: entry for entry in (await shot_plans.state(session, project)).entries
    }
    clocks = await take_timings.scene_clocks(session, project)
    grouped = await _rows_by_shot(session, project.id)
    choices = await _choices(session, project.id)
    overlay_grouped = await _rows_by_shot(session, project.id, shot_graphic_briefs.TARGET_OVERLAY)
    overlay_choices = await _choices(session, project.id, shot_graphic_briefs.TARGET_OVERLAY)
    marks = await review_marks.marks(session, project.id)
    jobs = await _jobs_of(
        session,
        [row for rows in (*grouped.values(), *overlay_grouped.values()) for row in rows],
    )
    shot_brief_ids = _earlier_ids(grouped)
    overlay_brief_ids = _earlier_ids(overlay_grouped)
    brief_rows = await _briefs_of(
        session,
        {i for ids in (*shot_brief_ids.values(), *overlay_brief_ids.values()) for i in ids},
    )

    scenes: list[SceneEntry] = []
    for scene in briefs.entries:
        scene_id = scene.item["id"]
        plan = plans.get(scene_id)
        clock = clocks.get(scene_id)
        shots: list[ShotEntry] = []
        for brief_shot in scene.shots:
            shot = brief_shot.shot
            brief = brief_shot.row
            prepare = (
                partial(_prepare, project, plan, shot, theme=theme, clock=clock)
                if theme is not None and plan is not None
                else None
            )
            prepared: _Prepared | None = None
            problem: str | None = None
            if brief is not None and prepare is not None:
                prepared, problem = prepare(brief)
            earlier = _earlier_views(
                brief,
                brief_shot,
                shot_brief_ids.get((scene_id, shot["id"]), ()),
                brief_rows,
                prepare,
            )
            engines = _engines(
                scene_id,
                shot["id"],
                grouped,
                jobs,
                brief,
                prepared.sha256 if prepared is not None else None,
                " ".join(brief_shot.reasons) or problem,
                earlier,
                theme,
            )
            choice, pick, pick_problem = _resolve_pick(
                choices.get((scene_id, shot["id"])), engines, brief, _versions(brief, earlier)
            )
            shots.append(
                _shot_entry(
                    shot,
                    brief,
                    brief_shot.status,
                    theme_state,
                    prepared,
                    problem,
                    engines,
                    theme,
                    choice,
                    mark=marks.get((review_marks.KIND_GRAPHIC_SHOT, scene_id, shot["id"])),
                    pick=pick,
                    pick_problem=pick_problem,
                    earlier=earlier,
                    brief_job=brief_shot.job,
                )
            )
        overlays: list[ShotEntry] = []
        for brief_overlay in scene.overlays:
            overlay = brief_overlay.overlay
            brief = brief_overlay.row
            stretch = _stretch_of(plan, overlay)
            prepare = (
                partial(
                    _prepare_overlay,
                    project,
                    plan,
                    overlay,
                    theme=theme,
                    clock=clock,
                    stretch=stretch,
                )
                if theme is not None and plan is not None
                else None
            )
            prepared = None
            problem = None
            if brief is not None and prepare is not None:
                prepared, problem = prepare(brief)
            earlier = _earlier_views(
                brief,
                brief_overlay,
                overlay_brief_ids.get((scene_id, overlay.overlay_id), ()),
                brief_rows,
                prepare,
            )
            engines = _engines(
                scene_id,
                overlay.overlay_id,
                overlay_grouped,
                jobs,
                brief,
                prepared.sha256 if prepared is not None else None,
                " ".join(brief_overlay.reasons) or problem,
                earlier,
                theme,
            )
            choice, pick, pick_problem = _resolve_pick(
                overlay_choices.get((scene_id, overlay.overlay_id)),
                engines,
                brief,
                _versions(brief, earlier),
            )
            used = _used(engines, choice, pick)
            # The full-screen drawing (TRN-005) follows the brief of the attempt used (REV-006).
            _used_brief, used_prepared = _used_view(used, brief, prepared, earlier)
            full = (
                _full_engine(
                    used,
                    overlay_grouped.get(
                        (
                            scene_id,
                            overlay.overlay_id,
                            used.attempt.row.brief_id,
                            used.engine,
                            VARIANT_FULL,
                        ),
                        [],
                    ),
                    jobs,
                    used_prepared.full_sha256,
                )
                if used is not None
                and brief is not None
                and used_prepared is not None
                and used_prepared.full_sha256 is not None
                else None
            )
            overlays.append(
                _shot_entry(
                    _overlay_stand_in(overlay, stretch),
                    brief,
                    brief_overlay.status,
                    theme_state,
                    prepared,
                    problem,
                    engines,
                    theme,
                    choice,
                    overlay=overlay,
                    stretch=stretch,
                    full=full,
                    mark=marks.get(
                        (review_marks.KIND_GRAPHIC_OVERLAY, scene_id, overlay.overlay_id)
                    ),
                    pick=pick,
                    pick_problem=pick_problem,
                    earlier=earlier,
                    brief_job=brief_overlay.job,
                )
            )
        scenes.append(
            SceneEntry(
                item=scene.item,
                shots=shots,
                blocked_reason=scene.blocked_reason,
                overlays=overlays,
            )
        )
    return ShotGraphicsState(
        entries=scenes,
        blocked_reason=None,
        wanted=True,
        theme_version=theme.version if theme is not None else None,
        theme_current=theme is not None and not theme_state.out_of_date,
    )


async def _briefs_of(session: AsyncSession, ids: set[int]) -> dict[int, ShotGraphicBrief]:
    """The brief rows with these ids, read once (REV-006)."""
    if not ids:
        return {}
    statement = (
        select(ShotGraphicBrief)
        .where(ShotGraphicBrief.id.in_(ids))
        .execution_options(populate_existing=True)
    )
    return {row.id: row for row in (await session.execute(statement)).scalars()}


def _earlier_views(
    brief: ShotGraphicBrief | None,
    brief_entry: shot_graphic_briefs.ShotEntry | shot_graphic_briefs.OverlayEntry,
    ids: Iterable[int],
    rows: dict[int, ShotGraphicBrief],
    prepare: Callable[[ShotGraphicBrief], tuple[_Prepared | None, str | None]] | None,
) -> list[_BriefView]:
    """The earlier briefs a shot has attempts of, newest first, each as it stands now (REV-006)."""
    found = [rows[i] for i in ids if i in rows and (brief is None or i != brief.id)]
    found.sort(key=lambda row: (row.version, row.id), reverse=True)
    return [_view(row, brief_entry, prepare) for row in found]


def _versions(brief: ShotGraphicBrief | None, earlier: list[_BriefView]) -> dict[int, int]:
    """The version of each brief of a shot, by id."""
    versions = {view.brief.id: view.brief.version for view in earlier}
    if brief is not None:
        versions[brief.id] = brief.version
    return versions


def _used_view(
    used: UsedVideo | None,
    brief: ShotGraphicBrief | None,
    prepared: _Prepared | None,
    earlier: list[_BriefView],
) -> tuple[ShotGraphicBrief | None, _Prepared | None]:
    """The brief of the attempt used and that brief resolved now: `(None, prepared)` when it is
    the newest brief (or nothing is used), else the earlier brief and its resolution (REV-006)."""
    if used is None or brief is None or used.attempt.row.brief_id == brief.id:
        return None, prepared
    view = next((v for v in earlier if v.brief.id == used.attempt.row.brief_id), None)
    if view is None:
        return None, prepared
    return view.brief, view.prepared


def _full_engine(
    used: UsedVideo, rows: list[ShotGraphic], jobs: dict[int, Job], sha: str | None
) -> EngineEntry:
    """The full-screen drawing of an overlay (TRN-005): its attempts for the version the overlay
    uses that were drawn from the input of the attempt it uses, and where they stand."""
    source = source_sha256(used.engine, used.attempt.row.input)
    mine = [
        row
        for row in rows
        if source is not None
        and isinstance(row.inputs, dict)
        and row.inputs.get("source_sha256") == source
    ]
    return _engine(used.engine, mine, jobs, sha)


def _stretch_of(
    plan: shot_plans.SceneEntry | None, overlay: graphic_overlays.Overlay
) -> split_stretches.Stretch | None:
    """The split stretch an overlay is drawn in (OVL-007), or None."""
    if plan is None:
        return None
    return next(
        (
            stretch
            for stretch in plan.stretches
            if stretch.graphic_of(overlay.overlay_id) is not None
        ),
        None,
    )


def _overlay_stand_in(
    overlay: graphic_overlays.Overlay, stretch: split_stretches.Stretch | None = None
) -> dict[str, Any]:
    """The `shot` of the entry of an overlay: the fields the panels and the jobs read from a shot,
    with the overlay's own values (times are the scene's, not the take's). An overlay in a split
    stretch has the times it is drawn for."""
    segment = stretch.graphic_of(overlay.overlay_id) if stretch is not None else None
    return {
        "id": overlay.overlay_id,
        "description": shot_graphic_briefs.OVERLAY_DESCRIPTION,
        "spoken_text": overlay.text,
        "start_s": segment.draw_start_s if segment is not None else overlay.start_s,
        "end_s": segment.draw_end_s if segment is not None else overlay.end_s,
    }


def _shot_entry(
    shot: dict[str, Any],
    brief: ShotGraphicBrief | None,
    brief_status: str,
    theme_state: graphic_theme.GraphicThemeState,
    prepared: _Prepared | None,
    problem: str | None,
    engines: list[EngineEntry],
    theme: Any,
    choice: str | None,
    overlay: graphic_overlays.Overlay | None = None,
    stretch: split_stretches.Stretch | None = None,
    full: EngineEntry | None = None,
    mark: str | None = None,
    pick: AttemptEntry | None = None,
    pick_problem: str | None = None,
    earlier: list[_BriefView] | None = None,
    brief_job: Job | None = None,
) -> ShotEntry:
    earlier = earlier or []
    target = (
        shot_graphic_briefs.TARGET_OVERLAY
        if overlay is not None
        else shot_graphic_briefs.TARGET_SHOT
    )
    used = _used(engines, choice, pick)
    used_brief, used_prepared = _used_view(used, brief, prepared, earlier)
    # The full-screen drawing follows the brief of the attempt used (REV-006); its size is the
    # same for every brief.
    full_from = used_prepared if used_prepared is not None else prepared
    wants_full = prepared is not None and prepared.full_resolved is not None
    # An overlay that is also alone in its stretch also needs its full-screen drawing, or to have
    # failed it for good, in which case it is shown at panel size (TRN-005).
    full_settled = (
        not wants_full or full is not None and (full.status == "ready" or full.failed_outright)
    )
    done = used is not None and full_settled
    working = any(e.status in ("writing", "rendering") for e in engines) or (
        full is not None and full.status in ("writing", "rendering")
    )
    refusal = _refusal(theme_state, brief, brief_status, problem, target)
    reasons: list[str] = []
    errors: list[str] = []
    status: Status
    if working:
        status = "working"
    elif done:
        status = "ready"
    else:
        considered = [*engines, *([full] if full is not None else [])]
        reasons = _out_of_date_reasons(considered, theme)
        errors = [
            f"{e.label}: {e.last_error}"
            for e in engines
            if e.status == "failed" and e.last_error is not None
        ]
        if full is not None and full.status == "failed" and full.last_error is not None:
            errors.append(f"Full screen: {full.last_error}")
        if any(e.status == "out_of_date" for e in considered):
            status = "out_of_date"
        elif errors:
            status = "failed"
        else:
            status = "none"
    being_made = OVERLAY_BEING_MADE_MESSAGE if overlay is not None else BEING_MADE_MESSAGE
    blocked = refusal if refusal is not None else (being_made if working else None)
    full_video = full.best if full is not None else None
    fingerprint = review_marks.graphic_fingerprint(
        used.attempt.row.id if used is not None else None,
        full_video.row.id if full_video is not None else None,
    )
    reviewed, review_lapsed = review_marks.review_state(mark, fingerprint)
    return ShotEntry(
        shot=shot,
        status=status,
        reasons=reasons,
        brief=brief,
        brief_status=brief_status,
        resolved=prepared.resolved if prepared is not None else None,
        resolved_sha256=prepared.sha256 if prepared is not None else None,
        voice_path=prepared.voice_path if prepared is not None else None,
        voice_offset_s=prepared.voice_offset_s if prepared is not None else 0.0,
        engines=engines,
        done=done,
        choice=choice,
        used=used,
        last_error="; ".join(errors) if errors else None,
        refusal=refusal,
        can_run=blocked is None,
        blocked_reason=blocked,
        material=prepared.material if prepared is not None and refusal is None else None,
        theme=theme,
        target=target,
        overlay=overlay,
        stretch=stretch,
        full_resolved=full_from.full_resolved if full_from is not None else None,
        full_resolved_sha256=full_from.full_sha256 if full_from is not None else None,
        full=full,
        review_fingerprint=fingerprint,
        reviewed=reviewed,
        review_lapsed=review_lapsed,
        briefs=[*([brief] if brief is not None else []), *(view.brief for view in earlier)],
        pick=pick,
        pick_problem=pick_problem,
        used_brief=used_brief,
        used_prepared=used_prepared if used_brief is not None else None,
        brief_job=brief_job,
    )


@memoized_state
async def state(session: AsyncSession, project: Project) -> ShotGraphicsState:
    """The graphic shots of the newest plans with where the graphics of each stand. Worked out
    on every read; nothing here is stored but the attempts.
    """
    return await _build(session, project)


def voice_url(entry: ShotEntry) -> str | None:
    """Where the panel plays the scene's take from, or None."""
    return media_url(entry.voice_path) if entry.voice_path is not None else None


# --- Starting ---------------------------------------------------------------------------------


def graphic_key(scene_id: str, shot_id: str) -> str:
    return f"{scene_id}/{shot_id}"


def _write_key(scene_id: str, shot: ShotEntry) -> str:
    """The dedupe value of the write jobs of a shot or an overlay: one job of a kind at a time."""
    if shot.target == shot_graphic_briefs.TARGET_OVERLAY:
        return shot_graphic_briefs.overlay_job_key(scene_id, shot.shot["id"])
    return graphic_key(scene_id, shot.shot["id"])


def _attempt_inputs(
    shot: ShotEntry,
    rerender_of: int | None = None,
    full_of: ShotGraphic | None = None,
    feedback: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """The `inputs` of a new attempt. With `full_of`, the attempt is the full-screen drawing of an
    overlay (TRN-005) drawn from the input of that attempt of its panel drawing. `feedback` is the
    owner's note it is written with (REV-005), as the job has it: the earlier result is left out
    here."""
    assert shot.resolved is not None and shot.brief is not None and shot.theme is not None
    inputs: dict[str, Any] = {
        "resolved": shot.resolved,
        "resolved_sha256": shot.resolved_sha256,
        "brief": {"id": shot.brief.id, "version": shot.brief.version},
        "theme": {"id": shot.theme.id, "version": shot.theme.version},
    }
    if full_of is not None:
        assert shot.full_resolved is not None
        inputs.update(
            resolved=shot.full_resolved,
            resolved_sha256=shot.full_resolved_sha256,
            **_full_keys(full_of),
        )
    if rerender_of is not None:
        inputs["rerender_of"] = rerender_of
    if feedback is not None:
        inputs["feedback"] = {key: value for key, value in feedback.items() if key != "previous"}
    return inputs


def _full_keys(panel: ShotGraphic, value: Any = None) -> dict[str, Any]:
    """The keys that make an attempt the full-screen drawing of `panel`'s overlay (TRN-005): its
    variant, the attempt it was made from and the hash of the shared input (`value`, else the
    input `panel` holds)."""
    return {
        "variant": VARIANT_FULL,
        "shape_of": panel.id,
        "source_sha256": source_sha256(panel.engine, panel.input if value is None else value),
    }


async def queue_render(session: AsyncSession, row: ShotGraphic) -> Job:
    """Queues the job that draws the video of an attempt from the input it holds and links it as
    the attempt's `render_job_id`. No commit: the caller commits it together with the row. Two
    presses on one attempt make one job.
    """
    job, _created = await store.create_job(
        session,
        project_id=row.project_id,
        type=RENDER_JOB_TYPE,
        provider="local",
        input={RENDER_DEDUPE_KEY: row.id},
        commit=False,
        dedupe_key=RENDER_DEDUPE_KEY,
    )
    row.render_job_id = job.id
    row.last_error = None
    return job


async def _next_attempt(session: AsyncSession, brief_id: int, engine: str) -> int:
    statement = select(func.max(ShotGraphic.attempt)).where(
        ShotGraphic.brief_id == brief_id, ShotGraphic.engine == engine
    )
    return ((await session.execute(statement)).scalar_one_or_none() or 0) + 1


async def _new_row(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot: ShotEntry,
    engine: str,
    *,
    input: Any = None,
    rerender_of: int | None = None,
    repair_of: int | None = None,
    full_of: ShotGraphic | None = None,
    feedback: dict[str, Any] | None = None,
) -> ShotGraphic:
    assert shot.brief is not None
    row = ShotGraphic(
        project_id=project.id,
        target=shot.target,
        scene_id=scene_id,
        shot_id=shot.shot["id"],
        brief_id=shot.brief.id,
        engine=engine,
        attempt=await _next_attempt(session, shot.brief.id, engine),
        repair_of=repair_of,
        input=input,
        inputs=_attempt_inputs(shot, rerender_of, full_of, feedback),
    )
    session.add(row)
    await session.flush()
    return row


async def _write(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot: ShotEntry,
    engine: str,
    *,
    repair_of: int | None = None,
    repair: dict[str, Any] | None = None,
    full_of: ShotGraphic | None = None,
    feedback: dict[str, Any] | None = None,
) -> Job | None:
    """A new attempt that asks the model for the code or the scene. None when a job of this kind
    is already waiting or running for the shot. `repair_of` and `repair` make it the repair of a
    component whose render failed (see `queue_repair`). `feedback` is the owner's note with the
    earlier result (REV-005, `_feedback_for`), written on the job's input and, without the earlier
    result, on the attempt; it is never given with `full_of`.

    An overlay that is also alone in its stretch is written for both sizes (TRN-005): the job is
    given the full-screen resolved brief too. With `full_of`, the attempt is the full-screen
    drawing of that panel attempt, and the job only adds the full shape to its input: a
    second-shape write of a component, or a region map for a block scene.
    """
    assert shot.material is not None and shot.brief is not None and shot.resolved is not None
    assert feedback is None or full_of is None
    row = await _new_row(
        session,
        project,
        scene_id,
        shot,
        engine,
        repair_of=repair_of,
        full_of=full_of,
        feedback=feedback,
    )
    job_input: dict[str, Any] = {
        WRITE_DEDUPE_KEY: _write_key(scene_id, shot),
        RENDER_DEDUPE_KEY: row.id,
        "scene_id": scene_id,
        "shot_id": shot.shot["id"],
        "line": shot.material["line"],
        "context": shot.material["context"],
        "mood": shot.material["mood"],
        "orientation": (
            panel_orientation(shot.resolved["width"], shot.resolved["height"])
            if shot.stretch is not None
            else project.orientation
        ),
        "brief": shot.brief.content,
        "resolved": shot.resolved,
    }
    if repair is not None:
        job_input["repair"] = repair
    if feedback is not None:
        job_input["feedback"] = feedback
    if shot.full_resolved is not None:
        job_input["full_resolved"] = shot.full_resolved
    if full_of is not None:
        if engine == COMPONENT:
            job_input["second_shape"] = {
                "of": full_of.id,
                "code": graphics_render.code_of(full_of.input),
            }
        else:
            scene = full_of.input if isinstance(full_of.input, dict) else {}
            job_input["region_map"] = {
                "of": full_of.id,
                "scene": {key: value for key, value in scene.items() if key != "layout"},
            }
    job, created = await store.create_job(
        session,
        project_id=project.id,
        type=WRITE_JOB_TYPES[engine],
        provider="llm",
        input=job_input,
        commit=False,
        dedupe_key=WRITE_DEDUPE_KEY,
    )
    if not created:
        await session.delete(row)
        await session.flush()
        return None
    row.input_job_id = job.id
    return job


async def _again_from(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot: ShotEntry,
    engine: str,
    source: ShotGraphic,
    full_of: ShotGraphic | None = None,
) -> Job:
    """A new attempt that has the input of `source` and no model call: its render checks the
    input again and draws it from what is current now. With `full_of`, it is a full-screen
    drawing of that panel attempt (TRN-005).
    """
    row = await _new_row(
        session,
        project,
        scene_id,
        shot,
        engine,
        input=source.input,
        rerender_of=source.id,
        full_of=full_of,
    )
    return await queue_render(session, row)


async def _new_attempt_like(
    session: AsyncSession, model: ShotGraphic, *, input: Any, inputs: dict[str, Any]
) -> ShotGraphic:
    """A new attempt of the same shot, brief and version as `model`, with this input."""
    row = ShotGraphic(
        project_id=model.project_id,
        target=model.target,
        scene_id=model.scene_id,
        shot_id=model.shot_id,
        brief_id=model.brief_id,
        engine=model.engine,
        attempt=await _next_attempt(session, model.brief_id, model.engine),
        input=input,
        inputs=inputs,
    )
    session.add(row)
    await session.flush()
    return row


async def add_full_attempt(
    session: AsyncSession,
    panel: ShotGraphic,
    full_resolved: dict[str, Any],
    *,
    input: Any,
    recheck: bool = False,
    error: str | None = None,
) -> ShotGraphic:
    """The full-screen drawing of an overlay (TRN-005), made by the job that wrote `panel`'s
    input: an attempt with that input drawn at the output size. `recheck` has its render check
    the input in the browser first (it could not be checked at that size). With `error` it is
    the full-screen drawing that failed for good: it has no input, and the overlay is drawn at
    panel size only. No commit, and no render is queued here.
    """
    recorded = panel.inputs if isinstance(panel.inputs, dict) else {}
    inputs = {key: value for key, value in recorded.items() if key != "rerender_of"}
    inputs.update(
        resolved=full_resolved,
        resolved_sha256=resolved_sha256(full_resolved),
        **_full_keys(panel),
    )
    if recheck:
        inputs["rerender_of"] = panel.id
    row = await _new_attempt_like(
        session, panel, input=input if error is None else None, inputs=inputs
    )
    if error is not None:
        row.last_error = error[: store.ERROR_MAX_CHARS]
        row.failed_outright = True
    return row


async def add_second_shape_panel(
    session: AsyncSession, full: ShotGraphic, input: Any
) -> ShotGraphic | None:
    """After a second-shape write (TRN-005): the panel attempt with the new code, made from the
    panel attempt the write started from (`inputs.shape_of` of `full`), and `full` moved onto
    it. None when that attempt is gone. No commit, and no render is queued here.
    """
    recorded = full.inputs if isinstance(full.inputs, dict) else {}
    of = recorded.get("shape_of")
    source = await session.get(ShotGraphic, of) if isinstance(of, int) else None
    if source is None:
        return None
    source_inputs = source.inputs if isinstance(source.inputs, dict) else {}
    panel = await _new_attempt_like(
        session,
        source,
        input=input,
        inputs={key: value for key, value in source_inputs.items() if key != "rerender_of"},
    )
    full.input = input
    full.inputs = {**recorded, **_full_keys(panel)}
    return panel


async def repair_limit(session: AsyncSession) -> int:
    """How many repair asks one chain of attempts may spend (the setting, 0 to 3)."""
    return await settings_service.get_int(session, settings_service.GRAPHICS_COMPONENT_REPAIRS_KEY)


async def repairs_used(session: AsyncSession, row: ShotGraphic) -> int:
    """The repair asks spent by the chain `row` belongs to, up to and including `row`: the asks
    recorded on each attempt (`input.checks.repairs`) along `repair_of`. An attempt that no model
    call wrote (the new-theme attempts, which copy an earlier input) has spent none, whatever
    input it holds.
    """
    used = 0
    seen: set[int] = set()
    current: ShotGraphic | None = row
    while current is not None and current.id not in seen:
        seen.add(current.id)
        if current.input_job_id is not None and isinstance(current.input, dict):
            checks = current.input.get("checks")
            count = checks.get("repairs") if isinstance(checks, dict) else None
            if isinstance(count, int) and not isinstance(count, bool):
                used += count
        current = (
            await session.get(ShotGraphic, current.repair_of)
            if current.repair_of is not None
            else None
        )
    return used


async def queue_repair(
    session: AsyncSession,
    project: Project,
    row: ShotGraphic,
    errors: list[str],
    repairs_before: int,
) -> Job | None:
    """The repair of a component whose render failed: a new attempt of the component, with
    `repair_of` set to `row`, and a write job that is given the code and the errors. No commit:
    the caller commits it with the failure it records.

    None when nothing can be repaired now: the attempt has no code, or the shot has moved on (it
    has a refusal, or its brief, theme or size are no longer the ones `row` was drawn from, so
    the next Make starts from what is current), or a write job of the shot is already waiting.
    The caller has checked the budget.
    """
    code = graphics_render.code_of(row.input)
    if code is None or row.engine != COMPONENT:
        return None
    try:
        shot = _find(await _build(session, project), row.scene_id, row.shot_id, row.target)
    except ShotGraphicsError:
        return None
    recorded = row.inputs.get("resolved_sha256") if isinstance(row.inputs, dict) else None
    if (
        shot.refusal is not None
        or shot.brief is None
        or shot.brief.id != row.brief_id
        or recorded is None
        or shot.resolved_sha256 != recorded
    ):
        return None
    repair = {
        "of": row.id,
        "code": code,
        "errors": errors,
        "stage": "render",
        "repairs_before": repairs_before,
    }
    return await _write(
        session,
        project,
        row.scene_id,
        shot,
        COMPONENT,
        repair_of=row.id,
        repair=repair,
        feedback=await _feedback_of(session, row),
    )


async def _feedback_of(session: AsyncSession, row: ShotGraphic) -> dict[str, Any] | None:
    """The owner's note `row` was written with (REV-005), as its write job had it (with the
    earlier result), so that its repair keeps it. Falls back to the note recorded on the attempt
    when the job is gone; None when it was written without one.
    """
    job = await session.get(Job, row.input_job_id) if row.input_job_id is not None else None
    stored = job.input.get("feedback") if job is not None and isinstance(job.input, dict) else None
    if stored is None and isinstance(row.inputs, dict):
        stored = row.inputs.get("feedback")
    ok, note = user_feedback.read(stored)
    if not ok or note is None or not isinstance(stored, dict):
        return None
    return {**note.for_job(), "from_attempt": stored.get("from_attempt")}


def _engine_wants_work(engine: EngineEntry) -> bool:
    """A start makes something for this version: it is not being made, has no current video and
    has not failed outright."""
    return engine.status not in ("writing", "rendering", "ready") and not engine.failed_outright


def _full_wants_work(shot: ShotEntry) -> bool:
    """A start makes something for the full-screen drawing of an overlay that is also alone in its
    stretch (TRN-005): the attempt it uses has a current video, and the drawing is not being made,
    is not current and has not failed for good."""
    if shot.used is None or shot.full is None or shot.full_resolved is None:
        return False
    used = next(engine for engine in shot.engines if engine.key == shot.used.engine)
    if shot.used.because == USED_PICKED:
        # A pick (REV-006): it fits, and no attempt of its brief's version is being made.
        brief_id = shot.used.attempt.row.brief_id
        settled = not any(a.stage is not None for a in used.listed if a.row.brief_id == brief_id)
    else:
        settled = used.status == "ready"
    full = shot.full
    return (
        settled
        and full.status not in ("writing", "rendering", "ready")
        and not full.failed_outright
    )


def _for_used_brief(shot: ShotEntry) -> ShotEntry:
    """`shot` as the brief of the attempt it uses sees it (REV-006): when that is an earlier brief,
    its brief, resolution and material, so a new attempt of the full-screen drawing is made from
    and recorded against that brief. Otherwise `shot` itself."""
    view = shot.used_prepared
    if shot.used_brief is None or view is None:
        return shot
    return replace(
        shot,
        brief=shot.used_brief,
        resolved=view.resolved,
        resolved_sha256=view.sha256,
        material=view.material if shot.material is not None else None,
    )


async def _start_engine(
    session: AsyncSession, project: Project, scene_id: str, shot: ShotEntry, engine: EngineEntry
) -> Job | None:
    if not _engine_wants_work(engine):
        return None
    source = next((a for a in engine.attempts if a.row.input is not None), None)
    if source is None:
        return await _write(session, project, scene_id, shot, engine.key)
    if not source.current:
        return await _again_from(session, project, scene_id, shot, engine.key, source.row)
    if source.has_video:
        return None
    return await queue_render(session, source.row)


async def _start_full(
    session: AsyncSession, project: Project, scene_id: str, shot: ShotEntry
) -> Job | None:
    """Makes what is missing of the full-screen drawing of an overlay that is also alone in its
    stretch (TRN-005), once the attempt it uses has a current video and no newer attempt of that
    version is being made: nothing while it is being made, is current or failed for good; a new
    attempt with the input it has when it is out of date; the render again when its input has no
    video; else a copy of the panel's input when that was written and checked for the full size
    too; else a second-shape write (a model call) or, for a block scene, a region map.
    """
    if not _full_wants_work(shot):
        return None
    shot = _for_used_brief(shot)
    assert shot.used is not None and shot.full is not None and shot.full_resolved is not None
    full = shot.full
    panel = shot.used.attempt.row
    source = next((a for a in full.attempts if a.row.input is not None), None)
    if source is not None:
        if not source.current:
            return await _again_from(
                session, project, scene_id, shot, full.key, source.row, full_of=panel
            )
        if source.has_video:
            return None
        return await queue_render(session, source.row)
    width, height = int(shot.full_resolved["width"]), int(shot.full_resolved["height"])
    if full.key == COMPONENT and has_shape(panel.input, width, height):
        return await _again_from(session, project, scene_id, shot, full.key, panel, full_of=panel)
    return await _write(session, project, scene_id, shot, full.key, full_of=panel)


def _find(
    state_: ShotGraphicsState,
    scene_id: str,
    shot_id: str,
    target: str = shot_graphic_briefs.TARGET_SHOT,
) -> ShotEntry:
    """The entry of a graphic shot, or of an overlay (`target` `overlay`, `shot_id` its
    `{first}-{last}`)."""
    for scene in state_.entries:
        if scene.item["id"] != scene_id:
            continue
        for shot in scene.overlays if target == shot_graphic_briefs.TARGET_OVERLAY else scene.shots:
            if shot.shot["id"] == shot_id:
                return shot
    if target == shot_graphic_briefs.TARGET_OVERLAY:
        raise ShotGraphicsError(
            f"There is no graphic over these words ('{shot_id}') in the scene '{scene_id}'. "
            "Its words may have changed."
        )
    raise ShotGraphicsError(f"There is no graphic shot '{shot_id}' in the scene '{scene_id}'.")


async def start_shot(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot_id: str,
    *,
    keep_pick: bool = False,
) -> list[Job]:
    """Makes what is missing for one graphic shot (see the module note): the jobs it queued, in
    one transaction, committed. A shot that has everything makes none. Raises ShotGraphicsError
    when the graphics cannot be made now.

    `keep_pick` (the pipeline, REV-006): a shot that uses the attempt the owner picked gets only
    what that pick still needs, never the newest brief's versions. Without it (**Make the
    graphics**) the newest brief's versions are made as usual, and the pick stays.
    """
    shot = _find(await _build(session, project), scene_id, shot_id)
    return await _start(session, project, scene_id, shot, keep_pick=keep_pick)


async def start_overlay(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    overlay_id: str,
    *,
    keep_pick: bool = False,
) -> list[Job]:
    """`start_shot` for an overlay: makes what is missing for its graphics, in the same order and
    with the same rules (OVL-004). Commits. Raises ShotGraphicsError."""
    overlay = _find(
        await _build(session, project), scene_id, overlay_id, shot_graphic_briefs.TARGET_OVERLAY
    )
    return await _start(session, project, scene_id, overlay, keep_pick=keep_pick)


async def _start(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot: ShotEntry,
    *,
    keep_pick: bool = False,
) -> list[Job]:
    if not shot.can_run:
        raise ShotGraphicsError(shot.blocked_reason or BEING_MADE_MESSAGE)
    jobs: list[Job] = []
    picked = shot.used is not None and shot.used.because == USED_PICKED
    for engine in shot.engines if not (keep_pick and picked) else []:
        job = await _start_engine(session, project, scene_id, shot, engine)
        if job is not None:
            jobs.append(job)
    full = await _start_full(session, project, scene_id, shot)
    if full is not None:
        jobs.append(full)
    await session.commit()
    return jobs


async def ask_again(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot_id: str,
    engine: str,
    target: str = shot_graphic_briefs.TARGET_SHOT,
    *,
    note: str | None = None,
    from_attempt: int | None = None,
) -> Job:
    """A paid model call for one version, as a new attempt with the same brief. Commits. Raises
    ShotGraphicsError when it cannot be asked now. `target` `overlay` asks for an overlay, whose
    `shot_id` is its `{first}-{last}`. `note` is the owner's note (REV-005), about the attempt
    `from_attempt` (else the version's newest attempt that has an input); without a note,
    `from_attempt` is ignored.
    """
    if engine not in ENGINES:
        raise ShotGraphicsError(f"'{engine}' is not one of the versions of a graphic.")
    shot = _find(await _build(session, project), scene_id, shot_id, target)
    if shot.refusal is not None:
        raise ShotGraphicsError(shot.refusal)
    entry = next(e for e in shot.engines if e.key == engine)
    if entry.status in ("writing", "rendering"):
        raise ShotGraphicsError(ENGINE_BUSY_MESSAGE)
    feedback = _feedback_for(entry, note, from_attempt) if note is not None else None
    job = await _write(session, project, scene_id, shot, engine, feedback=feedback)
    if job is None:
        raise ShotGraphicsError(ENGINE_BUSY_MESSAGE)
    await session.commit()
    return job


async def start_versions(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot_id: str,
    engines: Sequence[str],
    *,
    note: str | None = None,
    target: str = shot_graphic_briefs.TARGET_SHOT,
) -> tuple[list[Job], list[str]]:
    """One new attempt of each named version from the newest brief, as **New try** makes one (a
    paid model call each), with the owner's note when there is one. Used right after a new brief
    is saved (REV-007, REV-008): each version is asked on its own, so one that cannot be asked now
    does not stop the other. Returns the jobs started and, per version that could not be asked,
    a sentence for the user ("Building blocks: This version is already being made.").
    """
    jobs: list[Job] = []
    problems: list[str] = []
    for engine in dict.fromkeys(engines):
        try:
            jobs.append(
                await ask_again(session, project, scene_id, shot_id, engine, target, note=note)
            )
        except ShotGraphicsError as exc:
            # `ask_again` refuses before it writes anything, and a deduped write removes its own
            # row, so there is nothing to roll back (a rollback would expire `project`).
            problems.append(f"{ENGINE_LABELS.get(engine, engine)}: {exc}")
    return jobs, problems


def _feedback_for(engine: EngineEntry, note: str, from_attempt: int | None) -> dict[str, Any]:
    """The owner's note for a new attempt of `engine` (REV-005), as the write job is given it:
    the note, the earlier result it is about (the code of a component, the elements of a block
    scene) and which attempt that was. The earlier result is the input of `from_attempt`, else of
    the newest attempt that has one; None when there is none. Raises ShotGraphicsError when the
    note cannot be used or `from_attempt` is not an attempt of this version.
    """
    try:
        text = user_feedback.clean(note)
    except ValueError as exc:
        raise ShotGraphicsError(str(exc)) from exc
    if from_attempt is not None:
        # Any try the card lists, of any brief (REV-006): the note is about the one looked at.
        source = next((a.row for a in engine.listed if a.row.id == from_attempt), None)
        if source is None:
            raise ShotGraphicsError("That try is not one of this version's.")
    else:
        source = next((a.row for a in engine.attempts if a.row.input is not None), None)
    previous: Any = None
    if source is not None and engine.key == COMPONENT:
        previous = graphics_render.code_of(source.input)
    elif source is not None and isinstance(source.input, dict):
        elements = source.input.get("elements")
        previous = {"elements": elements} if isinstance(elements, list) else None
    feedback = user_feedback.Feedback(
        text=text,
        previous=previous,
        base_version=source.attempt if source is not None and previous is not None else 0,
    )
    return {
        **feedback.for_job(),
        "from_attempt": source.id if source is not None and previous is not None else None,
    }


async def set_choice(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot_id: str,
    engine: str | None,
    target: str = shot_graphic_briefs.TARGET_SHOT,
    *,
    attempt_id: int | None = None,
) -> tuple[str | None, int | None]:
    """The owner's choice of what a graphic shot uses (§3.8). One row per shot:

    - `engine`: the version, as before. A version needs a current video, and the row names the
      shot's current brief, so a new brief puts the shot back on the rule.
    - `attempt_id` (REV-006): a pick of that attempt, of any brief of the shot. It must fit, and
      the row then names its brief and version and holds across new briefs while it fits.
    - neither: Automatic. The row is deleted and the shot is back on the rule.

    Commits. Returns `(engine, attempt_id)` as stored. Raises ShotGraphicsError when it cannot be
    set. `target` `overlay` sets the choice of an overlay, whose `shot_id` is its `{first}-{last}`.
    """
    if engine is not None and attempt_id is not None:
        raise ShotGraphicsError("Choose a version or a try, not both.")
    if engine is not None and engine not in ENGINES:
        raise ShotGraphicsError(f"'{engine}' is not one of the versions of a graphic.")
    shot = _find(await _build(session, project), scene_id, shot_id, target)
    existing = (
        await session.execute(
            select(ShotGraphicChoice).where(
                ShotGraphicChoice.project_id == project.id,
                ShotGraphicChoice.target == target,
                ShotGraphicChoice.scene_id == scene_id,
                ShotGraphicChoice.shot_id == shot_id,
            )
        )
    ).scalar_one_or_none()
    if engine is None and attempt_id is None:
        if existing is not None:
            await session.execute(
                delete(ShotGraphicChoice).where(ShotGraphicChoice.id == existing.id)
            )
        await session.commit()
        return None, None
    if attempt_id is not None:
        picked = next((a for e in shot.engines for a in e.listed if a.row.id == attempt_id), None)
        if picked is None:
            raise ShotGraphicsError(NOT_AN_ATTEMPT_MESSAGE)
        if not picked.has_video:
            raise ShotGraphicsError(NO_VIDEO_TO_PICK_MESSAGE)
        if not picked.fits:
            raise ShotGraphicsError(f"This try no longer fits. {picked.misfit or ''}".strip())
        brief_id, engine_key = picked.row.brief_id, picked.row.engine
    else:
        assert engine is not None
        if shot.brief is None:
            raise ShotGraphicsError(BRIEF_MISSING_MESSAGE)
        if next(e for e in shot.engines if e.key == engine).best is None:
            raise ShotGraphicsError(NO_VIDEO_TO_CHOOSE_MESSAGE)
        brief_id, engine_key = shot.brief.id, engine
    if existing is None:
        session.add(
            ShotGraphicChoice(
                project_id=project.id,
                target=target,
                scene_id=scene_id,
                shot_id=shot_id,
                brief_id=brief_id,
                engine=engine_key,
                attempt_id=attempt_id,
            )
        )
    else:
        existing.brief_id = brief_id
        existing.engine = engine_key
        existing.attempt_id = attempt_id
    await session.commit()
    return (None, attempt_id) if attempt_id is not None else (engine_key, None)


async def set_reviewed(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot_id: str,
    reviewed: bool,
    target: str = shot_graphic_briefs.TARGET_SHOT,
) -> tuple[bool, bool]:
    """The owner's reviewed mark on a graphic (REV-003). Marking records what the video uses now
    (`ShotEntry.review_fingerprint`), worked out here and never sent; unmarking deletes the mark.
    A graphic with no video used cannot be marked. Commits. Returns `(reviewed, review_lapsed)`
    after the change. Raises ShotGraphicsError when it cannot be set. `target` `overlay` marks an
    overlay, whose `shot_id` is its `{first}-{last}`.
    """
    shot = _find(await _build(session, project), scene_id, shot_id, target)
    kind = (
        review_marks.KIND_GRAPHIC_OVERLAY
        if target == shot_graphic_briefs.TARGET_OVERLAY
        else review_marks.KIND_GRAPHIC_SHOT
    )
    if reviewed and shot.review_fingerprint is None:
        raise ShotGraphicsError(review_marks.NOTHING_USED_MESSAGE)
    await review_marks.set_mark(
        session,
        project.id,
        kind,
        scene_id,
        shot_id,
        shot.review_fingerprint if reviewed else None,
    )
    await session.commit()
    return reviewed, False
