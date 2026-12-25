"""The Shot Planning stage of a story project (PHASE-020, `Path_ahead.md` Sections 22 and 25).

Each scene whose speech has been made gets one `plan_shots` job. The job asks the model how the
audience should see the scene's events, and `save_shot_plan` stores the checked answer as a new
`shot_plan` row: one immutable row per run, numbered per scene, with the provenance of the
artifact convention (D-3). Like a scene's events, a shot plan belongs to the project alone:
nothing is written to the Character Lab and no pin moves.

The model reads the StoryBible, the scene, its definition, the definitions of the characters it
chose and of its environment, its events, its speech units with the **measured** length of their
audio, and the planning target range of the duration policy (D-8). Code checks the answer
(`services/shot_planning_writer`).

- A scene can only be planned when everything it reads is ready: its definition, its events and
  its speech plan exist and are current, and **every** speech unit has its audio made, with a
  measured length. Estimates are never used. The reason says what is missing.
- `start_run` queues the job for one scene. `start_all` queues one for every scene that is not
  planned and current already and not being planned. The jobs run side by side when the pool
  allows (`store.create_job` with `dedupe_key`).
- `state` is what the story workspace shows: for each scene its status, why it is out of date,
  its newest plan and job. **Out of date is worked out on every read** and never stored: the
  story, the scene, the StoryBible, the definition, the events or the speech plan changed, the
  audio of a unit was made again, a character or the environment the scene chose has another
  definition (its hash, not the pinned version number, as in PHASE-014), or the planning
  target range is not what the plan was made with.
- `save_shot_plan` is called by the job and flushes without committing; the job commits it
  together with finishing itself.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Final, Literal, cast

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import settings as settings_service
from app.db.models import Job, Project, SceneDiscovery, ShotPlan, SpeechUnits, StoryBible
from app.db.state_memo import memoized_state
from app.jobs import store
from app.services import (
    callout_plan,
    callout_plan_writer,
    callout_render,
    cut_planning_writer,
    discovery,
    duration_policy,
    event_extraction_writer,
    evidence_cards,
    evidence_claims,
    evidence_layout,
    evidence_review,
    evidence_rounds,
    evidence_source_lines,
    footage_decisions,
    footage_placement,
    graphic_overlays,
    graphic_suggestions,
    h3_lengths,
    provenance,
    scene_definition_writer,
    scene_definitions,
    scene_staging,
    scene_timeline,
    shot_planning_writer,
    shot_staging,
    speech_synthesis,
    split_stretches,
    story_bible,
    take_timings,
    user_feedback,
    visuals_pass,
    word_timings,
)
from app.services.projects import prompt_mode
from app.services.take_map import NO_REPLACED, ReplacedSpan, TakeMap, TakeMapError, unit_words

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = "plan_shots"
# Two presses on one scene make one job; two scenes run side by side.
DEDUPE_KEY: Final = "scene_id"

# Who wrote a plan: the model (a job), or the user's edit (PHASE-038).
SOURCE_AI: Final = "ai"
SOURCE_MANUAL: Final = "manual"
MANUAL_REPLACE_MESSAGE: Final = (
    "The newest shot plan of this scene was written by you. Planning it again adds a new "
    "version from the model, so it has to be confirmed."
)
SKIPPED_MANUAL: Final = "Written by you: use this scene's own button to replace it."
# The shots of a continuous explainer start on words of the take: a person cannot edit them as
# lengths (FLOW-005). Planning the scene again, with or without a note, still works.
CUT_PLAN_NO_EDIT: Final = (
    "The shots of a continuous explainer start on the words of the voice take, so they cannot be "
    "edited or accepted by hand. Plan the scene again, with a note if you want a change."
)
# How many of a project's newest planning jobs are read to find each scene's newest one.
_JOB_LOOKBACK: Final = 500
# The shot types that footage or a graphic overlay can hide completely (FTG-016): the presenter,
# B-roll and the planner's own graphic shots. Evidence and sound bite shots never are.
HIDEABLE_SHOT_TYPES: Final = (*cut_planning_writer.CUT_TYPES, cut_planning_writer.GRAPHIC)

STORY_BIBLE_KIND: Final = "story_bible"
SCENE_DISCOVERY_KIND: Final = "scene_discovery"
SCENE_DEFINITION_KIND: Final = "scene_definition"
SCENE_EVENTS_KIND: Final = "scene_events"
SPEECH_UNITS_KIND: Final = "speech_units"
SPEECH_AUDIO_KIND: Final = "speech_unit_audio"
# What a cut plan of a continuous explainer records in place of its units' audio (FLOW-005): the
# scene's take and the timing of its words.
SPEECH_TAKE_KIND: Final = "speech_take"
CHARACTER_DEFINITION_KIND: Final = scene_definitions.CHARACTER_DEFINITION_KIND
ENVIRONMENT_DEFINITION_KIND: Final = scene_definitions.ENVIRONMENT_DEFINITION_KIND

# `not_planned`: no shots were planned for this scene. `planned`: planned, and nothing the plan
# was built from has changed. `out_of_date`: planned, and something it was built from has
# changed (see the reasons).
Status = Literal["not_planned", "planned", "out_of_date"]

# What a unit's audio status reads as when it is listed as not ready.
_UNIT_WORDS: Final = {
    "unavailable": "no voice",
    "none": "not made",
    "in_progress": "being made",
    "failed": "failed",
    "out_of_date": "out of date",
}


class ShotPlansError(ValueError):
    """A request that cannot be done. The message is meant to be shown to the user."""


@dataclass(frozen=True)
class SceneEntry:
    """One entry of the newest list of scenes and where its shot plan stands."""

    item: dict[str, Any]
    status: Status
    # Why a planned scene is out of date, one sentence each. Empty unless `out_of_date`.
    reasons: list[str]
    # The newest plan of this scene, when it has one.
    row: ShotPlan | None
    # The newest planning job of this scene, whatever its status.
    job: Job | None
    # Whether the Plan button may be pressed, and the reason when it may not.
    can_run: bool
    blocked_reason: str | None
    # The newest plan laid out in seconds, with its problems (PHASE-021). None when the scene has
    # no plan, or the plan's speech cannot be read back, or the duration policy cannot be used.
    timeline: scene_timeline.SceneTimeline | None
    # Where the scene starts in the story, or None when a scene before it has no plan.
    story_start_s: float | None
    # 0 for a plan asked for by the user. n for the n-th automatic re-plan: the one being made
    # when a re-plan job is active, otherwise the newest plan's.
    replan_attempt: int
    # Whether generation may use this scene's shots, and why not when it may not.
    generation_ready: bool
    generation_blocked_reason: str | None
    # Where evidence shows without a shot of its own (EVD-011, EVD-012), on this scene's
    # timeline: cards over presenter and B-roll shots, the pieces that got no room for a card, and
    # source lines on graphic shots. Worked out on read from the plan and the words of the take;
    # empty unless the plan is current and the scene has claims with evidence to show.
    cards: tuple[evidence_cards.Card, ...] = ()
    unplaced_cards: tuple[evidence_cards.Unplaced, ...] = ()
    source_lines: tuple[evidence_source_lines.SourceLine, ...] = ()
    # The evidence shots of this scene drawn split with a callout (EVD-016): the callout ids that
    # land in each shot, by shot id.
    splits: dict[str, tuple[str, ...]] = field(default_factory=dict)
    # The graphic overlays of this scene (OVL-003): the words the owner suggested a graphic for,
    # placed on the scene's timeline over the shots under them, and the suggestions that got none.
    # Worked out on read from the suggestions, the take and the timeline; empty unless the plan is
    # current and the scene has suggestions.
    overlays: tuple[graphic_overlays.Overlay, ...] = ()
    unplaced_overlays: tuple[graphic_overlays.Unplaced, ...] = ()
    # The overlays of the scenes before whose words run on into this one (VIS-004), each with its
    # part here, and the suggestions whose words run on across one of this scene's cuts but are
    # drawn as two graphics, with why. A joined overlay is in `overlays` of the scene where its
    # words start, and runs on past that scene's end.
    carried_overlays: tuple[graphic_overlays.Carried, ...] = ()
    overlay_notes: tuple[graphic_overlays.CutNote, ...] = ()
    # Where an overlay and evidence share the screen (OVL-007, TRN-003): the split stretches of
    # this scene and the overlays that meet evidence but are drawn full screen over it. The cards
    # a stretch shows only in its split are no longer in `cards` (a card also shown alone stays),
    # and its evidence shots are not in `splits`.
    stretches: tuple[split_stretches.Stretch, ...] = ()
    refused_stretches: tuple[split_stretches.Refused, ...] = ()
    # The footage over this scene's shots (FTG-004): each piece the owner chose to show on a
    # footage mark, placed on the scene's timeline; the marks that got none; and the pieces left
    # out or cut short. Worked out on read from the marks, the pieces shown, the take and the
    # timeline; empty unless the plan is current and the scene has footage to show.
    footage: tuple[footage_placement.PlacedPiece, ...] = ()
    unplaced_footage: tuple[footage_placement.Unplaced, ...] = ()
    footage_notes: tuple[footage_placement.PieceNote, ...] = ()
    # The pieces placed in a scene before that are on screen in this one (VIS-005): a mark's run
    # across a scene cut is placed as one in the scene where its words start, and its pieces go on
    # past that scene's end.
    carried_footage: tuple[footage_placement.CarriedPiece, ...] = ()
    # The presenter, B-roll and graphic shots that footage, graphic overlays and split stretches
    # cover from their first frame to their last (FTG-016). Worked out on read; empty unless the
    # plan is current. Whether such a shot is left out of the H3 chain also depends on its having
    # no take yet (`shot_definitions.SceneEntry.hidden`).
    hidden_shot_ids: frozenset[str] = frozenset()

    @property
    def content(self) -> dict[str, Any] | None:
        return self.row.content if self.row is not None else None

    @property
    def needs_confirmation(self) -> bool:
        """The newest plan was written by the user: the model replaces it only when asked
        (PHASE-038).
        """
        return self.row is not None and self.row.source == SOURCE_MANUAL


@dataclass(frozen=True)
class ShotPlansState:
    """What the story workspace shows. `scenes_version` is None when no list exists."""

    scenes_version: int | None
    # The planning target range the next plan would be given, or None when the policy cannot
    # be used.
    target_min_seconds: int | None
    target_max_seconds: int | None
    # How many times a scene is planned again by itself when its timeline has a problem.
    replan_max_tries: int
    entries: list[SceneEntry]
    # Why nothing can be planned yet, or None.
    blocked_reason: str | None


@dataclass(frozen=True)
class Skipped:
    """A scene that "Plan all" did not start, and why."""

    scene_id: str
    title: str
    reason: str


@dataclass(frozen=True)
class StartAllResult:
    job_ids: list[int]
    skipped: list[Skipped]


@dataclass(frozen=True)
class _Loaded:
    """Everything a run or a read of the state needs, loaded once."""

    story: str | None
    bible: StoryBible | None
    scenes: SceneDiscovery | None
    audio: speech_synthesis.AudioState
    # The newest scene definitions, by scene id.
    definitions: dict[str, scene_definitions.SceneEntry]
    # The characters and environments that are linked and defined, by `(kind, discovery id)`.
    current: dict[tuple[str, str], scene_definitions.CurrentDefinition]
    # The newest staging of each scene (PHASE-054), by scene id.
    staging: dict[str, scene_staging.SceneEntry]
    policy: duration_policy.DurationPolicy | None
    replan_max_tries: int
    blocked_reason: str | None
    # A continuous explainer (FLOW-005): its shots are cut on the words of each scene's take, and
    # `clocks` holds the take's timed words by scene id. Empty for every other project.
    continuous: bool
    clocks: dict[str, take_timings.TakeClock]
    # The words of the story the owner suggests a graphic for (`project.graphic_suggestions`).
    # Empty unless the project has graphics on. A plan never depends on them (OVL-002): they are
    # placed as overlays on read (`graphic_suggestions.scene_suggestions`, OVL-003).
    suggestions: list[dict[str, Any]]
    # The claims the owner chose to show evidence for (EVD-009), in story order. Empty unless the
    # project has evidence on and its newest round is reviewed.
    evidence: list[evidence_review.ShownClaim]
    # Why shots cannot be planned before the evidence is gathered (EVD-009), or None.
    evidence_problem: str | None
    # The callouts that are turned on in the current callout plan (EVD-016), which decide the
    # evidence shots that are drawn split. Empty unless the project has evidence and callouts on,
    # and a callout plan that is current and not being written.
    callouts: tuple[dict[str, Any], ...] = ()
    # The sound bite clips the owner accepted and chose to show (SB-008), in story order. Empty
    # unless the project has evidence on and its newest round is reviewed.
    soundbites: list[evidence_review.ShownSoundbite] = field(default_factory=list)
    # The footage marks that have pieces to show (FTG-004), in story order. Empty unless the
    # project has footage on. A plan never depends on them: they are placed on read.
    footage: list[footage_decisions.ShownFootageMark] = field(default_factory=list)
    # The project's frame rate: footage is placed down to one frame a piece (VIS-002).
    fps: int = 24


EVIDENCE_FIRST_MESSAGE: Final = (
    "Gather the evidence first: the shots are planned with the evidence the owner chose to show."
)
# A plan goes out of date for evidence only when what one of its evidence shots shows is no
# longer shown (OVL-006). New evidence is a card.
EVIDENCE_SHOT_CHANGED_MESSAGE: Final = (
    "The evidence that a shot of this scene shows is no longer shown, or has moved."
)


# --- Loading ------------------------------------------------------------------------------


async def _load(session: AsyncSession, project: Project) -> _Loaded:
    audio = await speech_synthesis.state(session, project)
    definitions = {
        entry.item["id"]: entry
        for entry in (await scene_definitions.state(session, project)).entries
    }
    current = await scene_definitions.current_definitions(session, project)
    staging = {
        entry.item["id"]: entry for entry in (await scene_staging.state(session, project)).entries
    }
    scenes = cast(SceneDiscovery | None, await discovery.latest(session, "scenes", project.id))

    policy: duration_policy.DurationPolicy | None = None
    policy_problem: str | None = None
    try:
        policy = await duration_policy.read_duration_policy(session)
    except duration_policy.DurationPolicyError as exc:
        policy_problem = str(exc)

    evidence: list[evidence_review.ShownClaim] = []
    soundbites: list[evidence_review.ShownSoundbite] = []
    evidence_problem: str | None = None
    if evidence_claims.wanted(project):
        # The claims a reviewed round covers are shown whether or not others wait (OVL-006). A
        # scene is only held back from being planned (EV-9) while a claim waits for research; a
        # scene whose plan exists is not, because its plan never depended on that claim.
        evidence = await evidence_review.shown_claims(session, project)
        soundbites = await evidence_review.shown_soundbites(session, project)
        if not evidence_rounds.is_done(await evidence_rounds.state(session, project)):
            evidence_problem = EVIDENCE_FIRST_MESSAGE
    # VIS-009: with AI suggestions off, no scene is planned while a visuals layer waits for the
    # visuals pass, so no clip is made that the evidence, footage or graphics would change.
    if visuals_pass.waiting_layers(project):
        evidence_problem = visuals_pass.VISUALS_FIRST_MESSAGE

    callouts: tuple[dict[str, Any], ...] = ()
    if evidence_claims.wanted(project) and callout_plan.wanted(project):
        callouts = await _current_callouts(session, project)

    return _Loaded(
        story=project.script_text,
        bible=await story_bible.latest(session, project.id),
        scenes=scenes,
        audio=audio,
        definitions=definitions,
        current=current,
        staging=staging,
        policy=policy,
        replan_max_tries=await settings_service.get_int(
            session, settings_service.SHOT_REPLAN_MAX_TRIES_KEY
        ),
        blocked_reason=policy_problem or audio.blocked_reason,
        continuous=word_timings.times_takes(project),
        clocks=await take_timings.scene_clocks(session, project),
        suggestions=(
            list(project.graphic_suggestions)
            if project.graphics and isinstance(project.graphic_suggestions, list)
            else []
        ),
        evidence=evidence,
        evidence_problem=evidence_problem,
        callouts=callouts,
        soundbites=soundbites,
        footage=await footage_decisions.shown_marks(session, project),
        fps=project.fps,
    )


async def _current_callouts(session: AsyncSession, project: Project) -> tuple[dict[str, Any], ...]:
    """The callouts turned on in the callout plan a render would use: none when there is no plan,
    it is being written, blocked or out of date (the render is refused then, so no shot is split
    for it)."""
    state = await callout_plan.state(session, project)
    if (
        state.latest is None
        or state.blocked_reason is not None
        or state.out_of_date
        or (state.job is not None and state.job.status in store.ACTIVE_STATUSES)
        or not isinstance(state.latest.content, dict)
    ):
        return ()
    return tuple(callout_plan_writer.enabled_callouts(state.latest.content))


def _scene_evidence(
    loaded: _Loaded, item: dict[str, Any], words: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """The claims with evidence to show that belong to this scene (EVD-009): `[{id, text, words,
    pieces}]`, in story order. A claim belongs to the scene that holds its first word. `words` are
    the positions (from 0) in the take, and are empty for a claim whose words are not in the
    take; `pieces` are the item keys in the owner's order. Empty when there are none, or when the
    story is no longer the one the scenes were found in (the plan says it is out of date then).
    """
    story = loaded.story
    if not loaded.evidence or story is None:
        return []
    start, end = item["start"], item["end"]
    if story[start:end] != item["text"]:
        return []
    mine = [claim for claim in loaded.evidence if start <= claim.start < end]
    if not mine:
        return []
    entries = [
        {"id": claim.id, "start": claim.start, "end": claim.end, "text": claim.text}
        for claim in mine
    ]
    covered = {
        found["id"]: found["words"]
        for found in graphic_suggestions.take_suggestions(item["text"], start, words, entries)
    }
    quoted = _soundbite_words(loaded, item, words)
    found_claims: list[dict[str, Any]] = []
    for claim in mine:
        positions = covered.get(claim.id, [])
        entry: dict[str, Any] = {
            "id": claim.id,
            "text": claim.text,
            "words": positions,
            "pieces": [piece.item_key for piece in claim.pieces],
        }
        if quoted.intersection(positions):
            # Its words overlap a sound bite: it gets no evidence shot (SB-008). The key is only
            # there when it is true, so every other scene's record is as it was.
            entry["on_soundbite"] = True
        found_claims.append(entry)
    return found_claims


def _scene_soundbites(
    loaded: _Loaded, item: dict[str, Any], words: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """The sound bites of this scene (SB-008): `[{id, text, words, item_key}]`, in story order. A
    sound bite belongs to the scene that holds its first word. `words` are the positions (from 0)
    of its quote in the take, and are empty when the quote is not one unbroken run of words in
    this take (it reaches into another scene, a word is missing, or an earlier sound bite already
    has one of its words): the narrator then reads it. Empty when there are none, or when the
    story is no longer the one the scenes were found in.
    """
    story = loaded.story
    if not loaded.soundbites or story is None:
        return []
    start, end = item["start"], item["end"]
    if story[start:end] != item["text"]:
        return []
    mine = [bite for bite in loaded.soundbites if start <= bite.start < end]
    if not mine:
        return []
    entries = [
        {"id": bite.id, "start": bite.start, "end": bite.end, "text": bite.text} for bite in mine
    ]
    covered = {
        found["id"]: found["words"]
        for found in graphic_suggestions.take_suggestions(item["text"], start, words, entries)
    }
    taken: set[int] = set()
    quotes: list[dict[str, Any]] = []
    for bite in mine:
        positions = covered.get(bite.id, [])
        unbroken = (
            bool(positions)
            and bite.end <= end
            and positions == list(range(positions[0], positions[0] + len(positions)))
            and not taken.intersection(positions)
        )
        if unbroken:
            taken.update(positions)
        quotes.append(
            {
                "id": bite.id,
                "text": bite.text,
                "words": positions if unbroken else [],
                "item_key": bite.item_key,
            }
        )
    return quotes


def _soundbite_words(
    loaded: _Loaded, item: dict[str, Any], words: list[dict[str, Any]]
) -> set[int]:
    """The positions in the take of every word that a sound bite of this scene replaces."""
    return {
        position for quote in _scene_soundbites(loaded, item, words) for position in quote["words"]
    }


def _unit_problems(scene: speech_synthesis.SceneAudio) -> list[str]:
    """The units of a scene whose audio is not ready, as `su_2 (not made)`."""
    problems: list[str] = []
    for item in scene.units:
        if item.status != "ready":
            problems.append(f"{item.unit['id']} ({_UNIT_WORDS.get(item.status, item.status)})")
        elif item.audio is None or item.audio.duration_s is None:
            problems.append(f"{item.unit['id']} (length not measured)")
    return problems


def _chosen(definition: dict[str, Any]) -> list[tuple[str, str]]:
    """What a scene definition chose, as `(kind, discovery id)`: its environment, the places
    inside it (SCN-007), then its characters.
    """
    return [
        (ENVIRONMENT_DEFINITION_KIND, definition["environment_id"]),
        *(
            (ENVIRONMENT_DEFINITION_KIND, place["environment_id"])
            for place in definition.get("inner_places", [])
        ),
        *((CHARACTER_DEFINITION_KIND, character) for character in definition["characters"]),
    ]


def _take_refusal(clock: take_timings.TakeClock | None) -> str | None:
    """Why a continuous scene's shots cannot be cut on its take yet, or None: the take must be
    made, current, and timed from what Parakeet heard.
    """
    if clock is None:
        return take_timings.NOT_MADE_REASON
    if clock.blocked_reason is not None:
        return clock.blocked_reason
    if clock.audio is None or clock.audio.duration_s is None:
        return "The length of this scene's take was not measured."
    return None


def _scene_refusal(
    scene: speech_synthesis.SceneAudio,
    definition: scene_definitions.SceneEntry | None,
    current: dict[tuple[str, str], scene_definitions.CurrentDefinition],
    *,
    continuous: bool = False,
    clock: take_timings.TakeClock | None = None,
    evidence_problem: str | None = None,
) -> str | None:
    """Why this scene's shots cannot be planned now, or None. A continuous explainer is not
    judged by its units' audio, which it never makes, but by its scene's take (`clock`). With
    `evidence_problem` (evidence is on and not reviewed yet, EVD-009, or the visuals are not
    decided yet, VIS-009) it cannot be planned yet.
    """
    if definition is None or definition.row is None:
        return "Define this scene first: its shots are planned from its definition."
    if definition.status == "out_of_date":
        return "The definition of this scene is out of date. Define the scene again first."
    events = scene.scene.events
    if events.row is None:
        return "Extract this scene's events first: its shots are planned from them."
    if events.status == "out_of_date":
        return "The events of this scene are out of date. Extract them again first."
    if scene.scene.row is None:
        return "Plan this scene's speech units first: its shots carry them."
    if scene.scene.status == "out_of_date":
        return "The speech units of this scene are out of date. Plan them again first."
    if continuous:
        take_reason = _take_refusal(clock)
        if take_reason is not None:
            return take_reason
        if evidence_problem is not None:
            return evidence_problem
    else:
        problems = _unit_problems(scene)
        if problems:
            return "Make the speech of every unit first. Not ready: " + ", ".join(problems) + "."
    for kind, discovery_id in _chosen(definition.row.content):
        if (kind, discovery_id) not in current:
            what = "environment" if kind == ENVIRONMENT_DEFINITION_KIND else "character"
            return (
                f"The {what} '{discovery_id}' of this scene is not linked and defined. "
                "Define the scene again first."
            )
    return None


# --- Starting runs ------------------------------------------------------------------------


def _shown(
    kind: str, discovery_id: str, current: scene_definitions.CurrentDefinition
) -> dict[str, Any]:
    """The record of one definition the model was shown, in the artifact shape of D-3."""
    return {
        "kind": kind,
        "id": current.library_id,
        "version": current.version,
        "discovery_id": discovery_id,
        "name": current.name,
        "definition_sha256": scene_definition_writer.definition_sha256(current.definition),
    }


def _for_model(current: scene_definitions.CurrentDefinition) -> dict[str, Any]:
    return {
        "id": current.discovery_id,
        "name": current.name,
        "description": current.description,
        "definition": current.definition,
    }


@dataclass(frozen=True)
class _Prepared:
    """What a plan of one scene is made from: what a job is sent, and what a version records.
    A manual save records exactly what a job would (D-3).
    """

    item: dict[str, Any]
    definition: dict[str, Any]
    events: list[dict[str, Any]]
    # The speech units as the model sees them (id, event_id, kind, speaker_id, text, seconds).
    units: list[dict[str, Any]]
    # The same units for the timeline: id, kind and the measured length.
    infos: list[scene_timeline.UnitInfo]
    chosen_characters: list[tuple[str, str]]
    environment_key: tuple[str, str]
    inputs: dict[str, Any]
    # SCN-007: the places inside the scene's main place, as the planner reads them. Empty for
    # a scene with none.
    inner_places: list[dict[str, Any]]
    # A continuous explainer's take as the cut planning reads it: `{seconds, words, spans}`.
    # None for every other project.
    take: dict[str, Any] | None = None


def _take_units(
    scene: speech_synthesis.SceneAudio, clock: take_timings.TakeClock
) -> tuple[list[dict[str, Any]], list[scene_timeline.UnitInfo]]:
    """A continuous scene's speech units as the model sees them, each with the length it takes in
    the take (its span), and as the timeline reads them.
    """
    spans = {span.unit_id: span for span in clock.spans}
    units: list[dict[str, Any]] = []
    infos: list[scene_timeline.UnitInfo] = []
    for entry in scene.units:
        unit = entry.unit
        seconds = spans[unit["id"]].end - spans[unit["id"]].start
        units.append(
            {
                "id": unit["id"],
                "event_id": unit["event_id"],
                "kind": unit["kind"],
                "speaker_id": unit["speaker_id"],
                "text": unit["text"],
                "measured_seconds": round(seconds, 2),
            }
        )
        infos.append(scene_timeline.UnitInfo(unit["id"], unit["kind"], float(seconds)))
    return units, infos


def _take_input(clock: take_timings.TakeClock) -> dict[str, Any]:
    """The take for the job: its length, its timed words and where each unit sits in them."""
    audio = clock.audio
    assert audio is not None and audio.duration_s is not None  # the refusal made sure
    return {
        "seconds": float(audio.duration_s),
        "words": [
            {"text": word["text"], "start": word["start"], "end": word["end"]}
            for word in clock.words
        ],
        "spans": [
            {"unit_id": span.unit_id, "first_word": span.first_word, "last_word": span.last_word}
            for span in clock.spans
        ],
    }


def _prepare(project: Project, loaded: _Loaded, scene: speech_synthesis.SceneAudio) -> _Prepared:
    """What this scene's plan is made from. Raises ShotPlansError when this scene cannot be
    planned. The caller has checked that the project is not blocked.
    """
    story, bible, policy = loaded.story, loaded.bible, loaded.policy
    assert story is not None and bible is not None and policy is not None  # not blocked
    assert loaded.scenes is not None  # not blocked

    item = scene.scene.item
    definition_entry = loaded.definitions.get(item["id"])
    clock = loaded.clocks.get(item["id"])
    refusal = _scene_refusal(
        scene,
        definition_entry,
        loaded.current,
        continuous=loaded.continuous,
        clock=clock,
        evidence_problem=loaded.evidence_problem,
    )
    if refusal is not None:
        raise ShotPlansError(refusal)
    assert definition_entry is not None and definition_entry.row is not None
    events_row = scene.scene.events.row
    plan_row = scene.scene.row
    assert events_row is not None and plan_row is not None  # the refusal made sure
    definition_row = definition_entry.row
    definition = definition_row.content

    environment_key = (ENVIRONMENT_DEFINITION_KIND, definition["environment_id"])
    chosen_characters = [
        (CHARACTER_DEFINITION_KIND, character_id) for character_id in definition["characters"]
    ]
    inner_keys = [
        (ENVIRONMENT_DEFINITION_KIND, place["environment_id"])
        for place in definition.get("inner_places", [])
    ]
    chosen = [environment_key, *inner_keys, *chosen_characters]
    inner_places = [
        {
            **_for_model(loaded.current[key]),
            "relation": place["relation"],
        }
        for key, place in zip(inner_keys, definition.get("inner_places", []), strict=True)
    ]

    units: list[dict[str, Any]] = []
    infos: list[scene_timeline.UnitInfo] = []
    audio_artifacts: list[dict[str, Any]] = []
    take: dict[str, Any] | None = None
    if loaded.continuous:
        # The units have no audio of their own: the scene's take, and the timing of its words,
        # are what the plan is made from.
        assert clock is not None and clock.audio is not None  # the refusal made sure
        assert clock.timing is not None and clock.audio.duration_s is not None
        units, infos = _take_units(scene, clock)
        take = _take_input(clock)
        proved = _scene_evidence(loaded, item, take["words"])
        if proved:
            # Likewise only a scene with evidence to show has this key (EVD-009).
            take["evidence"] = proved
        quoted = _scene_soundbites(loaded, item, take["words"])
        if quoted:
            # And only a scene with a sound bite to place has this one (SB-008).
            take["soundbites"] = quoted
        audio_artifacts.append(
            {
                "kind": SPEECH_TAKE_KIND,
                "id": clock.audio.id,
                "audio_key": clock.audio.audio_key,
                "duration_s": clock.audio.duration_s,
                "timing_id": clock.timing.id,
            }
        )
    else:
        for entry in scene.units:
            audio = entry.audio
            assert audio is not None and audio.duration_s is not None  # the refusal made sure
            unit = entry.unit
            units.append(
                {
                    "id": unit["id"],
                    "event_id": unit["event_id"],
                    "kind": unit["kind"],
                    "speaker_id": unit["speaker_id"],
                    "text": unit["text"],
                    "measured_seconds": round(audio.duration_s, 2),
                }
            )
            infos.append(scene_timeline.UnitInfo(unit["id"], unit["kind"], float(audio.duration_s)))
            audio_artifacts.append(
                {
                    "kind": SPEECH_AUDIO_KIND,
                    "unit_id": unit["id"],
                    "id": audio.id,
                    "audio_key": audio.audio_key,
                    "duration_s": audio.duration_s,
                }
            )

    evidence_hash = graphic_suggestions.fingerprint(
        take["evidence"] if take is not None and "evidence" in take else []
    )
    soundbites_hash = graphic_suggestions.fingerprint(
        take["soundbites"] if take is not None and "soundbites" in take else []
    )
    inputs = {
        "project_id": project.id,
        "scene_id": item["id"],
        "story_sha256": story_bible.story_sha256(story),
        "scene_text_sha256": event_extraction_writer.scene_text_sha256(item["text"]),
        # Only a scene with evidence to show has this key (EVD-009); see `_evidence_reasons`.
        **({"evidence_sha256": evidence_hash} if evidence_hash else {}),
        # Only a scene with a sound bite to place has this one (SB-008); see `_soundbite_reasons`.
        # The clip's length is not in it: a new cut changes the timeline, never the plan.
        **({"soundbites_sha256": soundbites_hash} if soundbites_hash else {}),
        "artifacts": [
            {"kind": STORY_BIBLE_KIND, "id": bible.id, "version": bible.version},
            {
                "kind": SCENE_DISCOVERY_KIND,
                "id": loaded.scenes.id,
                "version": loaded.scenes.version,
            },
            {
                "kind": SCENE_DEFINITION_KIND,
                "id": definition_row.id,
                "version": definition_row.version,
            },
            {"kind": SCENE_EVENTS_KIND, "id": events_row.id, "version": events_row.version},
            {"kind": SPEECH_UNITS_KIND, "id": plan_row.id, "version": plan_row.version},
            *audio_artifacts,
            *(
                _shown(kind, discovery_id, loaded.current[(kind, discovery_id)])
                for kind, discovery_id in chosen
            ),
        ],
        "rules": {
            "target_min_s": policy.target_min_s,
            "target_max_s": policy.target_max_s,
        },
    }
    return _Prepared(
        item=item,
        definition=definition,
        events=events_row.content["events"],
        units=units,
        infos=infos,
        chosen_characters=chosen_characters,
        environment_key=environment_key,
        inner_places=inner_places,
        inputs=inputs,
        take=take,
    )


async def _queue(
    session: AsyncSession,
    project: Project,
    loaded: _Loaded,
    scene: speech_synthesis.SceneAudio,
    replan: dict[str, Any] | None = None,
    feedback: user_feedback.Feedback | None = None,
) -> tuple[Job, bool]:
    """Queues the job for this scene and returns `(job, created)`. `created` is False when the
    scene already has a job waiting or running, which is returned instead. Raises
    ShotPlansError when this scene cannot be planned. The caller has checked that the project
    is not blocked.

    `replan` is set for an automatic re-plan (PHASE-021): `{attempt, problems, previous_shots}`.
    The job is given all three; the plan it saves records the attempt and the problems.

    `feedback` is the user's note on the newest plan (PHASE-038). The job is given the note and
    the plan it is about; the plan it saves records the note and the version it was about.
    """
    bible, policy = loaded.bible, loaded.policy
    assert bible is not None and policy is not None  # not blocked
    prepared = _prepare(project, loaded, scene)
    item = prepared.item
    inputs = prepared.inputs

    replan_input: dict[str, Any] = {}
    if replan is not None:
        inputs["replan"] = {"attempt": replan["attempt"], "problems": replan["problems"]}
        replan_input = {"replan": replan}
    feedback_input: dict[str, Any] = {}
    if feedback is not None:
        inputs["feedback"] = feedback.for_version()
        feedback_input = {"feedback": feedback.for_job()}
    return await store.create_job(
        session,
        project_id=project.id,
        type=JOB_TYPE,
        provider="llm",
        input={
            **replan_input,
            **feedback_input,
            "story_bible_id": bible.id,
            "story_bible_version": bible.version,
            # The project's speech mode: `no_narration` adds a line to the instructions.
            "speech_mode": prompt_mode(project),
            "scene_id": item["id"],
            "scene": {
                "index": item["index"],
                "id": item["id"],
                "title": item["title"],
                "description": item["description"],
            },
            "scene_definition": prepared.definition,
            "scene_characters": [
                _for_model(loaded.current[key]) for key in prepared.chosen_characters
            ],
            "environment": _for_model(loaded.current[prepared.environment_key]),
            # Only for a scene with places inside its main place (SCN-007).
            **({"inner_places": prepared.inner_places} if prepared.inner_places else {}),
            "staging": _staging_for_planner(loaded, item["id"], prepared),
            "events": prepared.events,
            "units": prepared.units,
            "target_min_seconds": policy.target_min_s,
            "target_max_seconds": policy.target_max_s,
            # A continuous explainer's take: its presence is what makes the job cut the scene on
            # the words (FLOW-005). Left out for every other project, so its job is unchanged.
            **(
                {
                    "take": prepared.take,
                    "longest_shot_seconds": duration_policy.longest_cut_shot_s(policy),
                    # EXG-003: only for a project with graphics on, so every other job is
                    # exactly what it was.
                    **({"graphics": True} if project.graphics else {}),
                }
                if prepared.take is not None
                else {}
            ),
            # Written onto the version the job makes (D-3).
            "inputs": inputs,
        },
        dedupe_key=DEDUPE_KEY,
    )


def _staging_for_planner(
    loaded: _Loaded, scene_id: str, prepared: _Prepared
) -> dict[str, Any] | None:
    """The scene's newest staging for the planner (PHASE-054), or None when it has none. The
    plan does not depend on it: a shot is judged against the staging when it is defined.
    """
    staged = loaded.staging.get(scene_id)
    if staged is None or staged.content is None:
        return None
    names = {key[1]: loaded.current[key].name for key in prepared.chosen_characters}
    return shot_staging.planner_block(staged.content, names)


def _find_scene(loaded: _Loaded, scene_id: str) -> speech_synthesis.SceneAudio:
    for scene in loaded.audio.scenes:
        if scene.scene.item["id"] == scene_id:
            return scene
    raise ShotPlansError(f"There is no scene '{scene_id}' in the newest list of scenes.")


async def start_run(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    *,
    confirm_replace_manual: bool = False,
    feedback: str | None = None,
) -> Job:
    """Queues the job that plans one scene's shots, and commits. If that scene already has a
    job waiting or running, that job is returned and no new one is made. When the newest plan
    was written by the user, it is replaced only when `confirm_replace_manual` is true
    (PHASE-038).

    `feedback` is the user's note on the newest plan: the scene is planned again with the note
    and that plan in the request (PHASE-038). A note is never dropped silently, so a scene that is
    being planned already refuses it. Raises ShotPlansError.
    """
    loaded = await _load(session, project)
    if loaded.blocked_reason is not None:
        raise ShotPlansError(loaded.blocked_reason)
    _blocked_by_story(loaded)
    scene = _find_scene(loaded, scene_id)
    newest = (await _newest_rows(session, project.id)).get(scene_id)
    if newest is not None and newest.source == SOURCE_MANUAL and not confirm_replace_manual:
        raise ShotPlansError(MANUAL_REPLACE_MESSAGE)
    note = _feedback_on(feedback, newest) if feedback is not None else None
    job, created = await _queue(session, project, loaded, scene, feedback=note)
    if note is not None and not created:
        raise ShotPlansError("The shots of this scene are already being planned.")
    return job


def _shots_for_model(row: ShotPlan) -> list[dict[str, Any]]:
    """A plan's shots as the model is shown them again (a re-plan, or a note on the plan)."""
    return [
        {key: value for key, value in shot.items() if key != "scene_id"}
        for shot in row.content["shots"]
    ]


def _feedback_on(text: str, newest: ShotPlan | None) -> user_feedback.Feedback:
    """The user's note on the newest plan of a scene, with that plan as what it is about.
    Raises ShotPlansError when the note is not usable or the scene has no plan to talk about.
    """
    try:
        note = user_feedback.clean(text)
    except ValueError as exc:
        raise ShotPlansError(str(exc)) from exc
    if newest is None:
        raise ShotPlansError("This scene has no shot plan yet, so there is nothing to comment on.")
    return user_feedback.Feedback(
        text=note, previous=_shots_for_model(newest), base_version=newest.version
    )


def _carried_feedback(row: ShotPlan) -> user_feedback.Feedback | None:
    """The note a plan was made from, or None: its automatic re-plan carries the same note
    (PHASE-038), because it is the same plan being corrected.
    """
    stored = row.inputs.get("feedback") if isinstance(row.inputs, dict) else None
    ok, note = user_feedback.read(stored)
    return note if ok else None


async def start_replan(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    *,
    attempt: int,
    problems: list[dict[str, Any]],
    previous_shots: list[dict[str, Any]],
    feedback: user_feedback.Feedback | None = None,
) -> Job:
    """Queues the automatic re-plan of one scene (PHASE-021), and commits. `attempt` is the
    number of this re-plan (1 for the first), `problems` what the timeline checks found in the
    plan that failed, and `previous_shots` that plan's shots. `feedback` is the note the failed
    plan was made from, when it was made from one (PHASE-038). The scene must pass the same gate
    as `start_run`: if anything it is built from changed meanwhile, this raises ShotPlansError
    and nothing is queued.
    """
    loaded = await _load(session, project)
    if loaded.blocked_reason is not None:
        raise ShotPlansError(loaded.blocked_reason)
    _blocked_by_story(loaded)
    scene = _find_scene(loaded, scene_id)
    replan = {"attempt": attempt, "problems": problems, "previous_shots": previous_shots}
    job, _created = await _queue(session, project, loaded, scene, replan, feedback)
    return job


def _blocked_by_story(loaded: _Loaded) -> None:
    """Raises ShotPlansError when the story, the StoryBible or the list of scenes is missing.
    The scene's own refusals (a stale definition, events or speech) say the rest.
    """
    if loaded.story is None or not loaded.story.strip():
        raise ShotPlansError("Save the story first: shots are planned from the story's events.")
    if loaded.bible is None:
        raise ShotPlansError("Run the Story Bible first: shots are planned with its help.")
    if loaded.scenes is None:
        raise ShotPlansError("Find the scenes first.")


async def start_all(session: AsyncSession, project: Project) -> StartAllResult:
    """Queues a job for every scene that is not planned and current already, can be planned
    and is not being planned. Raises ShotPlansError when nothing can be planned yet.
    """
    loaded = await _load(session, project)
    if loaded.blocked_reason is not None:
        raise ShotPlansError(loaded.blocked_reason)
    _blocked_by_story(loaded)
    current = {
        entry.item["id"]: entry for entry in (await _build(session, project, loaded)).entries
    }
    job_ids: list[int] = []
    skipped: list[Skipped] = []
    for scene in loaded.audio.scenes:
        item = scene.scene.item
        entry = current[item["id"]]
        if entry.status == "planned":
            skipped.append(Skipped(item["id"], item["title"], "Already planned and up to date."))
            continue
        if entry.needs_confirmation:
            skipped.append(Skipped(item["id"], item["title"], SKIPPED_MANUAL))
            continue
        refusal = _scene_refusal(
            scene,
            loaded.definitions.get(item["id"]),
            loaded.current,
            continuous=loaded.continuous,
            clock=loaded.clocks.get(item["id"]),
            evidence_problem=loaded.evidence_problem,
        )
        if refusal is not None:
            skipped.append(Skipped(item["id"], item["title"], refusal))
            continue
        job, created = await _queue(session, project, loaded, scene)
        if created:
            job_ids.append(job.id)
        else:
            skipped.append(Skipped(item["id"], item["title"], "Already being planned."))
    return StartAllResult(job_ids=job_ids, skipped=skipped)


# --- Reading the state --------------------------------------------------------------------


def _recorded(inputs: dict[str, Any], kind: str) -> dict[str, Any] | None:
    """The first artifact of this kind that `inputs` says the plan was built from."""
    for artifact in inputs.get("artifacts") or []:
        if isinstance(artifact, dict) and artifact.get("kind") == kind:
            return artifact
    return None


def _newer_than_recorded(inputs: dict[str, Any], kind: str, newest: int | None) -> bool:
    """True when the plan did not record this artifact, or a newer version exists now."""
    recorded = _recorded(inputs, kind)
    version = recorded.get("version") if recorded else None
    return not isinstance(version, int) or (newest is not None and newest > version)


def _audio_reasons(
    row: ShotPlan,
    policy: duration_policy.DurationPolicy | None,
    now: dict[str, speech_synthesis.UnitEntry],
) -> list[str]:
    """The lines whose audio was made again so that they no longer fit their shot, one sentence
    each. The plan is laid out twice, with the lengths it recorded and with the lengths now, and
    only a blocking problem the first layout did not have is a reason. A line that is not ready
    keeps its recorded length here: its own stage says it is out of date.
    """
    if policy is None or not isinstance(row.inputs, dict):
        return []
    recorded: list[scene_timeline.UnitInfo] = []
    current: list[scene_timeline.UnitInfo] = []
    for artifact in row.inputs.get("artifacts") or []:
        if not isinstance(artifact, dict) or artifact.get("kind") != SPEECH_AUDIO_KIND:
            continue
        unit_id = artifact.get("unit_id")
        seconds = artifact.get("duration_s")
        item = now.get(unit_id) if isinstance(unit_id, str) else None
        if (
            item is None
            or isinstance(seconds, bool)
            or not isinstance(seconds, int | float)
            or item.unit["kind"] not in ("narration", "dialogue")
        ):
            return []  # The plan of the units changed; its own reason says so.
        before = scene_timeline.UnitInfo(unit_id, item.unit["kind"], float(seconds))
        recorded.append(before)
        audio = item.audio
        if item.status == "ready" and audio is not None and audio.duration_s is not None:
            current.append(
                scene_timeline.UnitInfo(unit_id, item.unit["kind"], float(audio.duration_s))
            )
        else:
            current.append(before)
    shots = row.content["shots"]
    known = {
        (problem.code, problem.shot_id, problem.unit_id)
        for problem in scene_timeline.build_timeline(shots, recorded, policy).problems
    }
    return [
        f"The speech was made again and no longer fits: {problem.message}"
        for problem in scene_timeline.build_timeline(shots, current, policy).problems
        if problem.severity == "blocking"
        and (problem.code, problem.shot_id, problem.unit_id) not in known
    ]


def _take_reasons(row: ShotPlan, clock: take_timings.TakeClock | None) -> list[str]:
    """Why a cut plan no longer fits the scene's take, one sentence each: the take was made
    again, or its words were timed again. A take that is not there or not timed now says so in
    its own stage, so it gives no reason here.
    """
    if not isinstance(row.inputs, dict) or clock is None or clock.audio is None:
        return []
    recorded = _recorded(row.inputs, SPEECH_TAKE_KIND)
    if recorded is None:
        return ["These shots did not record the voice take they were planned on."]
    if recorded.get("id") != clock.audio.id:
        return ["The voice take of the scene was made again since these shots were planned."]
    if clock.timing is not None and recorded.get("timing_id") != clock.timing.id:
        return ["The words of the voice take were timed again since these shots were planned."]
    return []


def _evidence_reasons(
    row: ShotPlan, loaded: _Loaded, item: dict[str, Any], clock: take_timings.TakeClock | None
) -> list[str]:
    """Why a cut plan no longer fits the evidence its own evidence shots show (EVD-009, OVL-006):
    a piece one of them shows is no longer shown, its claim is gone, changed or is now a sound
    bite's, or the claim's words are no longer where the shot is. Evidence that was added (a
    claim, or a piece after the ones shown) is no reason: it gets a card (`evidence_cards`). A
    plan with no evidence shot never has a reason here. A take that is not ready has no words to
    place the claims on, so it gives none either.
    """
    if not isinstance(row.inputs, dict) or not isinstance(row.content, dict):
        return []
    if clock is None or not clock.words:
        return []
    evidence_shots = [
        shot
        for shot in row.content.get("shots") or []
        if isinstance(shot, dict)
        and shot.get("type") == scene_timeline.EVIDENCE_SHOT_TYPE
        and isinstance(shot.get("evidence"), dict)
    ]
    if not evidence_shots:
        return []
    now = {claim["id"]: claim for claim in _scene_evidence(loaded, item, clock.words)}
    planned_text = {
        entry["claim_id"]: entry.get("text")
        for entry in row.content.get(cut_planning_writer.EVIDENCE_KEY) or []
        if isinstance(entry, dict) and "claim_id" in entry
    }
    changed = [EVIDENCE_SHOT_CHANGED_MESSAGE]
    checked: set[str] = set()
    for shot in evidence_shots:
        about = shot["evidence"]
        claim_id = about.get("claim_id")
        claim = now.get(claim_id)
        if (
            claim is None
            or claim.get("on_soundbite")
            or not claim["words"]
            or about.get("item_key") not in claim["pieces"]
        ):
            return changed
        planned = planned_text.get(claim_id)
        if planned is not None and planned != claim["text"]:
            return changed
        if claim_id in checked:
            continue
        checked.add(claim_id)
        # The claim's first shot still touches the claim's words (words are numbered from 1).
        first_word, last_word = min(claim["words"]) + 1, max(claim["words"]) + 1
        starts, ends = shot.get("start_word"), shot.get("last_word")
        if (
            isinstance(starts, int)
            and isinstance(ends, int)
            and (starts > last_word or ends < first_word - cut_planning_writer.EVIDENCE_LEAD_WORDS)
        ):
            return changed
    return []


def _soundbite_reasons(
    row: ShotPlan, loaded: _Loaded, item: dict[str, Any], clock: take_timings.TakeClock | None
) -> list[str]:
    """Why a cut plan no longer fits the sound bites of its scene (SB-008): a clip was accepted,
    rejected or is no longer shown, or its quote moved. A new cut of a clip is not one: only the
    timeline changes. A plan made before sound bites existed records none, which is the same as a
    scene with none. A take that is not ready has no words to place the quotes on.
    """
    if not isinstance(row.inputs, dict) or clock is None or not clock.words:
        return []
    now = graphic_suggestions.fingerprint(_scene_soundbites(loaded, item, clock.words))
    if row.inputs.get("soundbites_sha256") == now:
        return []
    return ["The sound bites of this scene changed since these shots were planned."]


def _claim_times(
    loaded: _Loaded,
    item: dict[str, Any],
    clock: take_timings.TakeClock,
    take_map: TakeMap,
) -> list[evidence_cards.ClaimTime]:
    """The claims with evidence to show whose words are in this scene's take, placed on the
    scene's timeline by `take_map`, like the shots."""
    found: list[evidence_cards.ClaimTime] = []
    for claim in _scene_evidence(loaded, item, clock.words):
        positions = [position for position in claim["words"] if 0 <= position < len(clock.words)]
        if not positions or not claim["pieces"] or claim.get("on_soundbite"):
            continue
        first = clock.words[min(positions)].get("start")
        last = clock.words[max(positions)].get("end")
        if not isinstance(first, int | float) or not isinstance(last, int | float):
            continue
        try:
            first_s, last_s = take_map.to_scene(float(first)), take_map.to_scene(float(last))
        except TakeMapError:
            continue  # a word of the claim is in a sound bite's clip: no card for it (SB-008)
        found.append(
            evidence_cards.ClaimTime(
                claim_id=str(claim["id"]),
                text=str(claim["text"]),
                pieces=tuple(claim["pieces"]),
                first_s=first_s,
                last_s=last_s,
            )
        )
    return found


def _evidence_overlays(
    loaded: _Loaded,
    item: dict[str, Any],
    row: ShotPlan | None,
    timeline: scene_timeline.SceneTimeline | None,
    clock: take_timings.TakeClock | None,
) -> tuple[
    tuple[evidence_cards.Card, ...],
    tuple[evidence_cards.Unplaced, ...],
    tuple[evidence_source_lines.SourceLine, ...],
]:
    """The cards, the pieces without room for one, and the source lines of a scene with a current
    cut plan (EVD-011, EVD-012). Nothing for any other scene, and nothing without evidence."""
    nothing: tuple[Any, Any, Any] = ((), (), ())
    if not loaded.evidence or row is None or timeline is None or clock is None or not clock.words:
        return nothing
    if not cut_planning_writer.is_cut_plan(row.content):
        return nothing
    if timeline.take_map is None:
        return nothing
    claims = _claim_times(loaded, item, clock, timeline.take_map)
    if not claims:
        return nothing
    spans = {span.shot_id: span for span in timeline.shots}
    slots: list[evidence_cards.Slot] = []
    for shot in row.content["shots"]:
        span = spans.get(shot["id"])
        if span is None:
            continue
        about = shot.get("evidence")
        if shot.get("type") != scene_timeline.EVIDENCE_SHOT_TYPE or not isinstance(about, dict):
            about = {}
        slots.append(
            evidence_cards.Slot(
                shot_id=str(shot["id"]),
                type=str(shot.get("type")),
                start_s=span.start_s,
                end_s=span.end_s,
                claim_id=about.get("claim_id"),
                item_key=about.get("item_key"),
            )
        )
    placement = evidence_cards.place_cards(claims, slots, timeline.total_s)
    lines = evidence_source_lines.place_lines(
        claims, slots, {card.claim_id for card in placement.cards}
    )
    return placement.cards, placement.unplaced, lines


def _pauses(words: list[dict[str, Any]], take_map: TakeMap) -> list[float]:
    """The scene times of the gaps between the words of a take, where a cut can go. A gap in a
    sound bite's clip, or next to a word without a time, is left out."""
    pauses: list[float] = []
    for number in range(2, len(words) + 1):
        try:
            pauses.append(take_map.to_scene(cut_planning_writer.cut_time(words, number)))
        except (TakeMapError, KeyError, TypeError, ValueError):
            continue
    return pauses


def _split_stretches(
    scene_id: str,
    row: ShotPlan | None,
    timeline: scene_timeline.SceneTimeline | None,
    clock: take_timings.TakeClock | None,
    overlays: tuple[graphic_overlays.Overlay, ...],
    cards: tuple[evidence_cards.Card, ...],
) -> split_stretches.Found:
    """The places where an overlay and evidence share the screen (OVL-007): an overlay that meets
    a full-screen evidence shot or a card. Nothing without overlays or without evidence. The
    changes of layout inside a stretch go on gaps between the take's words (TRN-003)."""
    nothing = split_stretches.Found(stretches=(), refused=())
    if not overlays or row is None or timeline is None:
        return nothing
    spans = {span.shot_id: span for span in timeline.shots}
    evidence: list[evidence_cards.Slot] = []
    bites: list[evidence_cards.Slot] = []
    for shot in row.content["shots"]:
        span = spans.get(str(shot["id"]))
        if span is None:
            continue
        kind = shot.get("type")
        about = shot.get("evidence")
        if kind == scene_timeline.EVIDENCE_SHOT_TYPE and isinstance(about, dict):
            if isinstance(about.get("item_key"), str):
                evidence.append(
                    evidence_cards.Slot(
                        shot_id=str(shot["id"]),
                        type=evidence_cards.EVIDENCE,
                        start_s=span.start_s,
                        end_s=span.end_s,
                        claim_id=about.get("claim_id"),
                        item_key=about["item_key"],
                    )
                )
        elif kind == scene_timeline.SOUNDBITE_SHOT_TYPE:
            bites.append(
                evidence_cards.Slot(
                    shot_id=str(shot["id"]),
                    type=evidence_cards.SOUNDBITE,
                    start_s=span.start_s,
                    end_s=span.end_s,
                )
            )
    if not evidence and not cards:
        return nothing
    pauses = (
        _pauses(clock.words, timeline.take_map)
        if clock is not None and clock.words and timeline.take_map is not None
        else []
    )
    return split_stretches.find(scene_id, overlays, evidence, cards, bites, pauses)


def _graphic_overlays(
    loaded: _Loaded,
    item: dict[str, Any],
    row: ShotPlan | None,
    timeline: scene_timeline.SceneTimeline | None,
    clock: take_timings.TakeClock | None,
) -> tuple[tuple[graphic_overlays.Overlay, ...], tuple[graphic_overlays.Unplaced, ...]]:
    """The graphic overlays of a scene with a current cut plan, and the suggestions that got none
    (OVL-003). Each run of words of a suggestion that no sound bite replaces is placed on the
    scene's timeline by `graphic_overlays.place_overlays`, from the cut times of its words, the
    way the shots are. Nothing for any other scene, and nothing without suggestions.
    """
    if not loaded.suggestions or row is None or timeline is None or clock is None:
        return (), ()
    words = clock.words
    take_map = timeline.take_map
    if not words or take_map is None or not cut_planning_writer.is_cut_plan(row.content):
        return (), ()
    bites = _soundbite_words(loaded, item, words)
    found = graphic_suggestions.scene_suggestions(
        loaded.story, item, words, loaded.suggestions, bites
    )
    scene_id = str(item["id"])
    # The owner's note of each suggestion (REV-009), by id: every run of it carries the note.
    notes = {
        str(entry["id"]): entry["note"]
        for entry in loaded.suggestions
        if isinstance(entry.get("note"), str) and entry["note"]
    }
    wanted: list[graphic_overlays.Wanted] = []
    unplaced: list[graphic_overlays.Unplaced] = []
    for suggestion in found:
        suggestion_id, text = str(suggestion["id"]), str(suggestion["text"])
        if suggestion.get("reason"):
            unplaced.append(
                graphic_overlays.Unplaced(
                    scene_id, suggestion_id, text, None, graphic_overlays.SOUNDBITE
                )
            )
            continue
        positions = [position for position in suggestion["words"] if 0 <= position < len(words)]
        for first, last in graphic_overlays.runs(positions, bites):
            run = (first + 1, last + 1)
            run_text = " ".join(str(words[position]["text"]) for position in range(first, last + 1))
            if first == last and suggestion.get("trimmed"):
                unplaced.append(
                    graphic_overlays.Unplaced(
                        scene_id,
                        suggestion_id,
                        run_text,
                        f"{scene_id}/{run[0]}-{run[1]}",
                        graphic_overlays.ONE_WORD,
                    )
                )
                continue
            try:
                # The first shot owns the lead-in; the last one runs on to the end of the scene.
                start_s = (
                    0.0
                    if first == 0
                    else take_map.to_scene(cut_planning_writer.cut_time(words, first + 1))
                )
                end_s = (
                    timeline.total_s
                    if last == len(words) - 1
                    else take_map.to_scene(cut_planning_writer.cut_time(words, last + 2))
                )
            except (TakeMapError, KeyError, TypeError, ValueError):
                continue  # a cut time is in a sound bite's clip or a word has no time
            wanted.append(
                graphic_overlays.Wanted(
                    scene_id=scene_id,
                    suggestion_id=suggestion_id,
                    text=run_text,
                    first_word=run[0],
                    last_word=run[1],
                    start_s=start_s,
                    end_s=end_s,
                    note=notes.get(suggestion_id),
                )
            )
    types = {str(shot["id"]): str(shot.get("type")) for shot in row.content["shots"]}
    slots = [
        evidence_cards.Slot(
            shot_id=span.shot_id,
            type=types.get(span.shot_id, ""),
            start_s=span.start_s,
            end_s=span.end_s,
        )
        for span in timeline.shots
    ]
    placement = graphic_overlays.place_overlays(wanted, slots, timeline.total_s)
    return placement.overlays, tuple(unplaced) + placement.unplaced


def _footage_runs(
    loaded: _Loaded,
    item: dict[str, Any],
    row: ShotPlan | None,
    timeline: scene_timeline.SceneTimeline | None,
    clock: take_timings.TakeClock | None,
    overlays: tuple[graphic_overlays.Overlay, ...],
    stretches: tuple[split_stretches.Stretch, ...],
    carried: tuple[graphic_overlays.Carried, ...] = (),
) -> tuple[footage_placement.SceneRuns, list[footage_placement.Unplaced]]:
    """What the footage of a scene with a current cut plan (FTG-004) is placed from, and the marks
    whose words are all a sound bite's. Each run of words of a mark that no sound bite replaces is
    one `footage_placement.Wanted`, from the cut times of its words, the way the shots are. The
    runs are placed for all scenes together (`footage_placement.place_story`), so a mark's runs
    across a scene cut are one (VIS-005). A scene without footage to show is not current here.
    """
    nothing = footage_placement.SceneRuns(
        scene_id=str(item["id"]),
        current=False,
        total_s=timeline.total_s if timeline is not None else 0.0,
        word_count=len(clock.words) if clock is not None else 0,
        story_start=int(item.get("start", 0)),
        story_end=int(item.get("end", 0)),
        wanted=(),
    )
    if not loaded.footage or row is None or timeline is None or clock is None:
        return nothing, []
    words = clock.words
    take_map = timeline.take_map
    if not words or take_map is None or not cut_planning_writer.is_cut_plan(row.content):
        return nothing, []
    bites = _soundbite_words(loaded, item, words)
    marks = {mark.id: mark for mark in loaded.footage}
    entries = [
        {"id": mark.id, "start": mark.start, "end": mark.end, "text": mark.text}
        for mark in loaded.footage
    ]
    found = graphic_suggestions.scene_suggestions(loaded.story, item, words, entries, bites)
    scene_id = str(item["id"])
    wanted: list[footage_placement.Wanted] = []
    unplaced: list[footage_placement.Unplaced] = []
    for suggestion in found:
        mark = marks[str(suggestion["id"])]
        if suggestion.get("reason"):
            unplaced.append(
                footage_placement.Unplaced(
                    scene_id, mark.id, mark.text, None, footage_placement.SOUNDBITE
                )
            )
            continue
        pieces = tuple(
            footage_placement.Piece(piece.item_key, piece.kind, piece.length_s)
            for piece in mark.pieces
        )
        positions = [position for position in suggestion["words"] if 0 <= position < len(words)]
        for first, last in graphic_overlays.runs(positions, bites):
            try:
                # The first shot owns the lead-in; the last one runs on to the end of the scene.
                start_s = (
                    0.0
                    if first == 0
                    else take_map.to_scene(cut_planning_writer.cut_time(words, first + 1))
                )
                end_s = (
                    timeline.total_s
                    if last == len(words) - 1
                    else take_map.to_scene(cut_planning_writer.cut_time(words, last + 2))
                )
                run_words = tuple(
                    footage_placement.WordAt(
                        position + 1,
                        take_map.to_scene(float(words[position]["start"])),
                        take_map.to_scene(float(words[position]["end"])),
                    )
                    for position in range(first, last + 1)
                )
            except (TakeMapError, KeyError, TypeError, ValueError):
                continue  # a time is in a sound bite's clip or a word has no time
            wanted.append(
                footage_placement.Wanted(
                    scene_id=scene_id,
                    mark_id=mark.id,
                    text=mark.text,
                    pieces=pieces,
                    words=run_words,
                    start_s=start_s,
                    end_s=end_s,
                    trimmed=bool(suggestion.get("trimmed")),
                )
            )
    types = {str(shot["id"]): str(shot.get("type")) for shot in row.content["shots"]}
    slots = [
        evidence_cards.Slot(
            shot_id=span.shot_id,
            type=types.get(span.shot_id, ""),
            start_s=span.start_s,
            end_s=span.end_s,
        )
        for span in timeline.shots
    ]
    # Footage never covers a graphic overlay or a split stretch (FT-12), nor the part of an
    # overlay from the scene before (VIS-004).
    blocked = (
        [(overlay.start_s, overlay.end_s) for overlay in overlays]
        + [(stretch.start_s, stretch.end_s) for stretch in stretches]
        + [(entry.part.start_s, entry.part.end_s) for entry in carried]
    )
    return (
        footage_placement.SceneRuns(
            scene_id=scene_id,
            current=True,
            total_s=timeline.total_s,
            word_count=len(words),
            story_start=int(item.get("start", 0)),
            story_end=int(item.get("end", 0)),
            wanted=tuple(wanted),
            slots=tuple(slots),
            blocked=tuple(blocked),
            pauses=tuple(_pauses(words, take_map)),
        ),
        unplaced,
    )


def _split_shots(
    loaded: _Loaded,
    item: dict[str, Any],
    row: ShotPlan | None,
    timeline: scene_timeline.SceneTimeline | None,
    clock: take_timings.TakeClock | None,
) -> dict[str, tuple[str, ...]]:
    """The evidence shots of a scene with a current cut plan that a callout lands in (EVD-016),
    with the callouts, by shot id. The callouts are placed with the times `callout_render` uses,
    from the words of the scene's take. Empty without callouts or evidence shots."""
    if not loaded.callouts or row is None or timeline is None or clock is None or not clock.words:
        return {}
    if not cut_planning_writer.is_cut_plan(row.content):
        return {}
    scene_id = str(item["id"])
    mine = [callout for callout in loaded.callouts if callout.get("scene_id") == scene_id]
    evidence_ids = {
        str(shot["id"])
        for shot in row.content["shots"]
        if shot.get("type") == scene_timeline.EVIDENCE_SHOT_TYPE
    }
    bite_ids = {
        str(shot["id"])
        for shot in row.content["shots"]
        if shot.get("type") == scene_timeline.SOUNDBITE_SHOT_TYPE
    }
    shots = [
        evidence_layout.ShotAt(span.shot_id, round(span.start_s * 1000), round(span.end_s * 1000))
        for span in timeline.shots
        if span.shot_id in evidence_ids
    ]
    if not mine or not shots:
        return {}
    take_map = timeline.take_map or NO_REPLACED
    spans = {span.unit_id: span for span in clock.spans}
    units: dict[str, callout_render.CalloutUnit] = {}
    for placed in timeline.units:
        span = spans.get(placed.unit_id)
        if span is None:
            continue
        units[placed.unit_id] = callout_render.CalloutUnit(
            scene_id=scene_id,
            unit_id=placed.unit_id,
            start_ms=round(placed.start_s * 1000),
            end_ms=round(placed.end_s * 1000),
            words=unit_words(clock.words, span.first_word, span.last_word, span.start, take_map),
        )
    total_ms = round(timeline.total_s * 1000)
    # A callout that starts in a sound bite's window is left out of the render (SB-008), so it
    # splits no shot here either.
    bites_ms = [
        (round(span.start_s * 1000), round(span.end_s * 1000))
        for span in timeline.shots
        if span.shot_id in bite_ids
    ]
    times: list[evidence_layout.CalloutAt] = []
    for callout in mine:
        unit = units.get(str(callout.get("unit_id")))
        if unit is None:
            continue
        start_ms, end_ms = callout_render.timing_of(callout, unit, total_ms)
        if any(first <= start_ms < last for first, last in bites_ms):
            continue
        times.append(
            evidence_layout.CalloutAt(
                callout_id=str(callout["id"]),
                kind=str(callout["type"]),
                start_ms=start_ms,
                end_ms=end_ms,
            )
        )
    return evidence_layout.split_shots(times, shots, callout_render.MIN_VISIBLE_MS)


def _out_of_date_reasons(
    row: ShotPlan,
    loaded: _Loaded,
    scene: speech_synthesis.SceneAudio,
    definition: scene_definitions.SceneEntry | None,
) -> list[str]:
    """Why a plan made for this scene is no longer current, one sentence each."""
    inputs = row.inputs
    reasons: list[str] = []
    story = loaded.story
    if story is None or not story.strip():
        reasons.append("The story is now empty.")
    elif inputs.get("story_sha256") != story_bible.story_sha256(story):
        reasons.append("The story has changed since these shots were planned.")

    newest_bible = loaded.bible.version if loaded.bible is not None else None
    if _newer_than_recorded(inputs, STORY_BIBLE_KIND, newest_bible):
        reasons.append("The Story Bible has been written again since these shots were planned.")

    if inputs.get("scene_text_sha256") != event_extraction_writer.scene_text_sha256(
        scene.scene.item["text"]
    ):
        reasons.append("The text of the scene has changed.")

    if definition is None or definition.row is None:
        reasons.append("The scene has no definition now.")
    else:
        if definition.status == "out_of_date":
            reasons.append("The definition of the scene is out of date.")
        if not provenance.same_row(_recorded(inputs, SCENE_DEFINITION_KIND), definition.row):
            reasons.append("The scene has been defined again since these shots were planned.")

    events = scene.scene.events
    if events.row is None:
        reasons.append("The scene has no events now.")
    else:
        if events.status == "out_of_date":
            reasons.append("The events of the scene are out of date.")
        if not provenance.same_row(_recorded(inputs, SCENE_EVENTS_KIND), events.row):
            reasons.append("The events of the scene were extracted again since these shots.")

    if scene.scene.row is None:
        reasons.append("The scene has no speech units now.")
    else:
        if scene.scene.status == "out_of_date":
            reasons.append("The speech units of the scene are out of date.")
        if not provenance.same_row(_recorded(inputs, SPEECH_UNITS_KIND), scene.scene.row):
            reasons.append("The speech units were planned again since these shots were planned.")

    # Making a line again does not by itself invalidate the plan: the plan holds lengths, and
    # only a line that no longer fits its shot does (PHASE-039). The shots that carry the
    # line are told by their own generation request.
    if loaded.continuous:
        # The shots start on the words of the take, so a take made or timed again is a change.
        clock = loaded.clocks.get(scene.scene.item["id"])
        reasons.extend(_take_reasons(row, clock))
        reasons.extend(_evidence_reasons(row, loaded, scene.scene.item, clock))
        reasons.extend(_soundbite_reasons(row, loaded, scene.scene.item, clock))
    else:
        now = {item.unit["id"]: item for item in scene.units}
        reasons.extend(_audio_reasons(row, loaded.policy, now))
    for artifact in inputs.get("artifacts") or []:
        if not isinstance(artifact, dict):
            continue
        kind = artifact.get("kind")
        if kind in (CHARACTER_DEFINITION_KIND, ENVIRONMENT_DEFINITION_KIND):
            discovery_id = artifact.get("discovery_id")
            name = artifact.get("name") or discovery_id
            here = loaded.current.get((kind, discovery_id))
            if here is None or here.library_id != artifact.get("id"):
                reasons.append(f"{name} is now linked to something else, or not linked.")
            elif scene_definition_writer.definition_sha256(here.definition) != artifact.get(
                "definition_sha256"
            ):
                reasons.append(f"The definition of {name} has changed since these shots.")

    policy = loaded.policy
    recorded_rules = inputs.get("rules") or {}
    if policy is not None and (
        recorded_rules.get("target_min_s") != policy.target_min_s
        or recorded_rules.get("target_max_s") != policy.target_max_s
    ):
        reasons.append("The planning target range has changed since these shots were planned.")
    return reasons


async def _newest_jobs(session: AsyncSession, project_id: int) -> dict[str, Job]:
    """The newest planning job of each scene of the project, by its id."""
    statement = (
        select(Job)
        .where(Job.project_id == project_id, Job.type == JOB_TYPE)
        .order_by(Job.id.desc())
        .limit(_JOB_LOOKBACK)
        .execution_options(populate_existing=True)
    )
    newest: dict[str, Job] = {}
    for job in (await session.execute(statement)).scalars():
        key = job.input.get(DEDUPE_KEY) if isinstance(job.input, dict) else None
        if isinstance(key, str) and key not in newest:
            newest[key] = job
    return newest


async def _newest_rows(session: AsyncSession, project_id: int) -> dict[str, ShotPlan]:
    """The newest plan of each scene of the project, by its id."""
    statement = (
        select(ShotPlan)
        .where(ShotPlan.project_id == project_id)
        .order_by(ShotPlan.version.desc(), ShotPlan.id.desc())
        .execution_options(populate_existing=True)
    )
    newest: dict[str, ShotPlan] = {}
    for row in (await session.execute(statement)).scalars():
        if row.scene_id not in newest:
            newest[row.scene_id] = row
    return newest


async def _unit_kinds(
    session: AsyncSession, rows: dict[str, ShotPlan]
) -> dict[int, dict[str, str]]:
    """The kind (`narration` or `dialogue`) of each unit of the speech plans that the newest
    shot plans were made from, by the id of the `speech_units` row and then the unit's id. The
    plan records only the id of the row, so the kinds are read from the row itself.
    """
    ids: set[int] = set()
    for row in rows.values():
        recorded = (
            _recorded(row.inputs, SPEECH_UNITS_KIND) if isinstance(row.inputs, dict) else None
        )
        if recorded is not None and isinstance(recorded.get("id"), int):
            ids.add(recorded["id"])
    if not ids:
        return {}
    statement = select(SpeechUnits).where(SpeechUnits.id.in_(ids))
    return {
        plan.id: {unit["id"]: unit["kind"] for unit in plan.content["units"]}
        for plan in (await session.execute(statement)).scalars()
    }


def _unit_infos(
    row: ShotPlan, kinds_by_plan: dict[int, dict[str, str]]
) -> list[scene_timeline.UnitInfo] | None:
    """The scene's units in plan order with their kinds and the lengths that were measured when
    the shots were planned, or None when the plan's record of them cannot be read back.
    """
    recorded = _recorded(row.inputs, SPEECH_UNITS_KIND)
    kinds = kinds_by_plan.get(recorded["id"]) if recorded and "id" in recorded else None
    if kinds is None:
        return None
    infos: list[scene_timeline.UnitInfo] = []
    for artifact in row.inputs.get("artifacts") or []:
        if not isinstance(artifact, dict) or artifact.get("kind") != SPEECH_AUDIO_KIND:
            continue
        unit_id = artifact.get("unit_id")
        seconds = artifact.get("duration_s")
        kind = kinds.get(unit_id) if isinstance(unit_id, str) else None
        if (
            kind not in ("narration", "dialogue")
            or isinstance(seconds, bool)
            or not isinstance(seconds, int | float)
        ):
            return None
        infos.append(scene_timeline.UnitInfo(unit_id, kind, float(seconds)))
    return infos


def _cut_units(
    row: ShotPlan,
    kinds_by_plan: dict[int, dict[str, str]],
    clock: take_timings.TakeClock | None,
) -> list[scene_timeline.CutUnit]:
    """Where the speech units sit in the take of a cut plan, from the take's clock. Empty when
    the clock cannot be used: the take is not ready and timed, or it is not the take the plan was
    made on (the plan is then out of date and says so itself).
    """
    if clock is None or clock.blocked_reason is not None:
        return []
    if clock.audio is None or clock.timing is None or not isinstance(row.inputs, dict):
        return []
    recorded = _recorded(row.inputs, SPEECH_TAKE_KIND)
    if (
        recorded is None
        or recorded.get("id") != clock.audio.id
        or recorded.get("timing_id") != clock.timing.id
    ):
        return []
    recorded_units = _recorded(row.inputs, SPEECH_UNITS_KIND)
    kinds = (
        kinds_by_plan.get(recorded_units["id"])
        if recorded_units and "id" in recorded_units
        else None
    )
    if kinds is None:
        return []
    return [
        scene_timeline.CutUnit(
            span.unit_id,
            "dialogue" if kinds.get(span.unit_id) == "dialogue" else "narration",
            span.start,
            span.end,
        )
        for span in clock.spans
    ]


def _bite_seconds(
    soundbites: list[evidence_review.ShownSoundbite],
) -> dict[tuple[str, str], float]:
    """The length of each shown sound bite's cut, by `(claim id, item key)`: what the clip plays
    for. Its cut in seconds moved to whole frames, so the shot ends on a frame (SB-008). The
    render (SB-009) fades inside this length and never changes it."""
    return {
        (bite.id, bite.item_key): cut_planning_writer.frame_time(bite.seconds)
        for bite in soundbites
    }


def _take_map_of(content: dict[str, Any], bites: dict[tuple[str, str], float]) -> TakeMap:
    """The take map of a cut plan: its lead-in and a replaced span for each of its sound bite
    shots, as long as the clip the owner accepted now plays. A shot whose clip is not shown any
    more (or is another one) keeps the take's own length, so nothing moves: the plan says it is
    out of date."""
    spans: list[ReplacedSpan] = []
    for shot in content["shots"]:
        about = shot.get("soundbite")
        if shot.get("type") != scene_timeline.SOUNDBITE_SHOT_TYPE or not isinstance(about, dict):
            continue
        start, end = float(shot["start_s"]), float(shot["end_s"])
        seconds = bites.get((str(about.get("claim_id")), str(about.get("item_key"))))
        length = max(0.0, seconds) if seconds is not None else end - start
        spans.append(ReplacedSpan(start, end, length))
    return TakeMap(
        lead_in_s=float(content[cut_planning_writer.CUT_PLAN_KEY]["lead_in_s"]),
        replaced=tuple(spans),
    )


def _timeline_of(
    row: ShotPlan | None,
    policy: duration_policy.DurationPolicy | None,
    kinds_by_plan: dict[int, dict[str, str]],
    clock: take_timings.TakeClock | None = None,
    bites: dict[tuple[str, str], float] | None = None,
) -> scene_timeline.SceneTimeline | None:
    """The timeline of a scene's newest plan, or None when it cannot be worked out. `clock` is
    the scene's take clock, used only by a cut plan for the places of its speech units. `bites`
    are the lengths of the shown sound bite clips (`_bite_seconds`), used only by a cut plan.
    """
    if row is None or policy is None or not isinstance(row.inputs, dict):
        return None
    if cut_planning_writer.is_cut_plan(row.content):
        # The shots start on words of the take: they are laid out at their cut times (FLOW-006).
        return scene_timeline.build_cut_timeline(
            row.content["shots"],
            _cut_units(row, kinds_by_plan, clock),
            _take_map_of(row.content, bites or {}),
            policy,
        )
    infos = _unit_infos(row, kinds_by_plan)
    if infos is None:
        return None
    return scene_timeline.build_timeline(row.content["shots"], infos, policy)


def _replan_attempt(row: ShotPlan | None, job: Job | None, active: bool) -> int:
    """The number of the automatic re-plan being made, or else of the newest plan (0 for a plan
    the user asked for).
    """
    source: Any = None
    if active and job is not None and isinstance(job.input, dict):
        source = job.input.get("replan")
    elif row is not None and isinstance(row.inputs, dict):
        source = row.inputs.get("replan")
    attempt = source.get("attempt") if isinstance(source, dict) else 0
    return attempt if isinstance(attempt, int) and not isinstance(attempt, bool) else 0


def _generation_refusal(
    status: Status,
    active: bool,
    timeline: scene_timeline.SceneTimeline | None,
) -> str | None:
    """Why this scene's shots cannot go to generation yet, or None. Only a current plan whose
    timeline has no blocking problem may; flagged problems (a shot outside the planning target
    but inside the H3 bounds) are warnings.
    """
    if status == "not_planned":
        return "The shots of this scene are not planned."
    if active:
        return "The shots of this scene are being planned."
    if status == "out_of_date":
        return "The shot plan of this scene is out of date."
    if timeline is None:
        return "The timeline of this scene cannot be worked out."
    blocking = [problem for problem in timeline.problems if problem.severity == "blocking"]
    if blocking:
        more = f" (and {len(blocking) - 1} more)" if len(blocking) > 1 else ""
        return f"The timeline has a blocking problem: {blocking[0].message}{more}"
    return None


def _frames(seconds: float) -> int:
    return round(seconds * graphic_overlays.FPS)


def hidden_shot_ids(
    timeline: scene_timeline.SceneTimeline | None,
    shots: list[dict[str, Any]],
    covers: list[tuple[float, float]],
) -> frozenset[str]:
    """The ids of the presenter, B-roll and graphic shots that the covers hide completely
    (FTG-016). `covers` are the `(start_s, end_s)` of every full-screen piece of footage, graphic
    overlay and split stretch of the scene. A shot is hidden when the covers together leave no
    frame of it showing, counted on the 24 fps frame grid. Only the types in
    `HIDEABLE_SHOT_TYPES` can be hidden: an evidence or sound bite shot never is.
    """
    if timeline is None or not covers:
        return frozenset()
    types = {str(shot.get("id")): shot.get("type") for shot in shots}
    # The covers as frame ranges, joined where they touch or overlap.
    joined: list[list[int]] = []
    for start, end in sorted((_frames(start), _frames(end)) for start, end in covers):
        if end <= start:
            continue
        if joined and start <= joined[-1][1]:
            joined[-1][1] = max(joined[-1][1], end)
        else:
            joined.append([start, end])
    hidden: set[str] = set()
    for span in timeline.shots:
        if types.get(span.shot_id) not in HIDEABLE_SHOT_TYPES:
            continue
        first, last = _frames(span.start_s), _frames(span.end_s)
        if last <= first:
            continue
        if any(start <= first and last <= end for start, end in joined):
            hidden.add(span.shot_id)
    return frozenset(hidden)


@dataclass(frozen=True)
class _FirstPass:
    """What `_build` works out for a scene before the overlays are joined across scene cuts."""

    scene: speech_synthesis.SceneAudio
    story_start: float | None
    row: ShotPlan | None
    job: Job | None
    active: bool
    status: Status
    reasons: list[str]
    blocked_reason: str | None
    timeline: scene_timeline.SceneTimeline | None
    cards: tuple[evidence_cards.Card, ...]
    unplaced_cards: tuple[evidence_cards.Unplaced, ...]
    source_lines: tuple[evidence_source_lines.SourceLine, ...]
    splits: dict[str, tuple[str, ...]]
    overlays: tuple[graphic_overlays.Overlay, ...]
    unplaced_overlays: tuple[graphic_overlays.Unplaced, ...]
    found: split_stretches.Found


def _join_overlays(loaded: _Loaded, firsts: list[_FirstPass]) -> list[graphic_overlays.Joined]:
    """Each scene's overlays with those whose words run on across a scene cut joined (VIS-004,
    `graphic_overlays.join_at_cuts`). A scene counts as current when its plan is current and its
    overlays could be placed: a cut plan, a timeline and the take's words."""
    spans = {
        str(entry["id"]): (int(entry["start"]), int(entry["end"]))
        for entry in loaded.suggestions
        if isinstance(entry.get("start"), int) and isinstance(entry.get("end"), int)
    }
    cuts: list[graphic_overlays.SceneCut] = []
    for first in firsts:
        item = first.scene.scene.item
        clock = loaded.clocks.get(item["id"])
        current = (
            first.status == "planned"
            and first.row is not None
            and cut_planning_writer.is_cut_plan(first.row.content)
            and first.timeline is not None
            and clock is not None
            and bool(clock.words)
        )
        scene_id = str(item["id"])
        locked = frozenset(
            f"{scene_id}/{segment.source_id}"
            for stretch in first.found.stretches
            for segment in stretch.graphics
        ) | frozenset(refused.overlay_key for refused in first.found.refused)
        cuts.append(
            graphic_overlays.SceneCut(
                scene_id=scene_id,
                current=current,
                total_s=first.timeline.total_s if first.timeline is not None else 0.0,
                word_count=len(clock.words) if clock is not None else 0,
                story_start=int(item.get("start", 0)),
                story_end=int(item.get("end", 0)),
                overlays=first.overlays,
                locked=locked,
            )
        )
    if not spans:
        return [graphic_overlays.Joined(cut.overlays, (), (), ()) for cut in cuts]
    return graphic_overlays.join_at_cuts(cuts, spans)


async def _build(session: AsyncSession, project: Project, loaded: _Loaded) -> ShotPlansState:
    jobs = await _newest_jobs(session, project.id)
    rows = await _newest_rows(session, project.id)
    kinds_by_plan = await _unit_kinds(session, rows)

    # Each scene's timeline first, so that a scene's start in the story can be given.
    bites = _bite_seconds(loaded.soundbites)
    timelines = {
        scene.scene.item["id"]: _timeline_of(
            rows.get(scene.scene.item["id"]),
            loaded.policy,
            kinds_by_plan,
            loaded.clocks.get(scene.scene.item["id"]),
            bites,
        )
        for scene in loaded.audio.scenes
    }
    starts = scene_timeline.story_offsets(
        [timeline.total_s if timeline is not None else None for timeline in timelines.values()]
    )

    # Each scene's evidence and overlays first, so that the overlays whose words run on across a
    # scene cut can be joined (VIS-004) before the footage and the hidden shots are worked out.
    firsts: list[_FirstPass] = []
    for scene, story_start in zip(loaded.audio.scenes, starts, strict=True):
        item = scene.scene.item
        row = rows.get(item["id"])
        job = jobs.get(item["id"])
        active = job is not None and job.status in store.ACTIVE_STATUSES
        definition = loaded.definitions.get(item["id"])
        status: Status = "not_planned"
        reasons: list[str] = []
        if row is not None and isinstance(row.inputs, dict):
            reasons = _out_of_date_reasons(row, loaded, scene, definition)
            status = "out_of_date" if reasons else "planned"
        blocked_reason = loaded.blocked_reason or _scene_refusal(
            scene,
            definition,
            loaded.current,
            continuous=loaded.continuous,
            clock=loaded.clocks.get(item["id"]),
            evidence_problem=loaded.evidence_problem,
        )
        if blocked_reason is None and active:
            blocked_reason = "The shots are already being planned."
        timeline = timelines[item["id"]]
        cards, unplaced_cards, source_lines = (
            _evidence_overlays(loaded, item, row, timeline, loaded.clocks.get(item["id"]))
            if status == "planned"
            else ((), (), ())
        )
        splits = (
            _split_shots(loaded, item, row, timeline, loaded.clocks.get(item["id"]))
            if status == "planned"
            else {}
        )
        overlays, unplaced_overlays = (
            _graphic_overlays(loaded, item, row, timeline, loaded.clocks.get(item["id"]))
            if status == "planned"
            else ((), ())
        )
        # Where an overlay meets evidence they share the screen (OVL-007, TRN-003): a card only
        # shown in the split is drawn in it, and an evidence shot in it has no callout beside it.
        found = _split_stretches(
            str(item["id"]), row, timeline, loaded.clocks.get(item["id"]), overlays, cards
        )
        if found.stretches:
            absorbed = {
                card_id for stretch in found.stretches for card_id in stretch.absorbed_card_ids
            }
            stretched = {shot_id for stretch in found.stretches for shot_id in stretch.shot_ids}
            cards = tuple(card for card in cards if card.card_id not in absorbed)
            splits = {key: value for key, value in splits.items() if key not in stretched}
        firsts.append(
            _FirstPass(
                scene=scene,
                story_start=story_start,
                row=row,
                job=job,
                active=active,
                status=status,
                reasons=reasons,
                blocked_reason=blocked_reason,
                timeline=timeline,
                cards=cards,
                unplaced_cards=unplaced_cards,
                source_lines=source_lines,
                splits=splits,
                overlays=overlays,
                unplaced_overlays=unplaced_overlays,
                found=found,
            )
        )
    joined = _join_overlays(loaded, firsts)

    # The footage of every scene, placed together so that a mark's runs across a scene cut are one
    # (VIS-005).
    runs = [
        _footage_runs(
            loaded,
            first.scene.scene.item,
            first.row,
            first.timeline,
            loaded.clocks.get(first.scene.scene.item["id"]),
            after_join.overlays,
            first.found.stretches,
            after_join.carried,
        )
        if first.status == "planned"
        else _footage_runs(loaded, first.scene.scene.item, None, None, None, (), ())
        for first, after_join in zip(firsts, joined, strict=True)
    ]
    placed = footage_placement.place_story(
        [scene_runs for scene_runs, _ in runs],
        {mark.id: (mark.start, mark.end) for mark in loaded.footage},
        loaded.fps,
    )

    entries: list[SceneEntry] = []
    for first, after_join, (_, sound_bites), story_footage in zip(
        firsts, joined, runs, placed, strict=True
    ):
        item = first.scene.scene.item
        row, timeline, status = first.row, first.timeline, first.status
        overlays = after_join.overlays
        carried = after_join.carried
        found = first.found
        footage = footage_placement.Placement(
            pieces=story_footage.placement.pieces,
            unplaced=tuple(sound_bites) + story_footage.placement.unplaced,
            notes=story_footage.placement.notes,
        )
        carried_footage = story_footage.carried
        hidden = (
            hidden_shot_ids(
                timeline,
                row.content["shots"],
                [
                    *((piece.start_s, piece.end_s) for piece in footage.pieces),
                    *((entry.carry.start_s, entry.carry.end_s) for entry in carried_footage),
                    *((overlay.start_s, overlay.end_s) for overlay in overlays),
                    *((entry.part.start_s, entry.part.end_s) for entry in carried),
                    *((stretch.start_s, stretch.end_s) for stretch in found.stretches),
                ],
            )
            if status == "planned"
            and row is not None
            and cut_planning_writer.is_cut_plan(row.content)
            else frozenset()
        )
        generation_blocked = _generation_refusal(status, first.active, timeline)
        entries.append(
            SceneEntry(
                item=item,
                status=status,
                reasons=first.reasons,
                row=row,
                job=first.job,
                can_run=first.blocked_reason is None,
                blocked_reason=first.blocked_reason,
                timeline=timeline,
                story_start_s=first.story_start,
                replan_attempt=_replan_attempt(row, first.job, first.active),
                generation_ready=generation_blocked is None,
                generation_blocked_reason=generation_blocked,
                cards=first.cards,
                unplaced_cards=first.unplaced_cards,
                source_lines=first.source_lines,
                splits=first.splits,
                overlays=overlays,
                unplaced_overlays=first.unplaced_overlays + after_join.waiting,
                stretches=found.stretches,
                refused_stretches=found.refused,
                footage=footage.pieces,
                unplaced_footage=footage.unplaced,
                footage_notes=footage.notes,
                hidden_shot_ids=hidden,
                carried_overlays=carried,
                overlay_notes=after_join.notes,
                carried_footage=carried_footage,
            )
        )
    policy = loaded.policy
    return ShotPlansState(
        scenes_version=loaded.audio.scenes_version,
        target_min_seconds=policy.target_min_s if policy is not None else None,
        target_max_seconds=policy.target_max_s if policy is not None else None,
        replan_max_tries=loaded.replan_max_tries,
        entries=entries,
        blocked_reason=loaded.blocked_reason,
    )


@memoized_state
async def state(session: AsyncSession, project: Project) -> ShotPlansState:
    """The newest list of scenes with where each scene's shot plan stands. Worked out on every
    read; nothing here is stored.
    """
    return await _build(session, project, await _load(session, project))


# --- Checking a saved plan and re-planning it (PHASE-021) ---------------------------------


async def timeline_of(session: AsyncSession, row: ShotPlan) -> scene_timeline.SceneTimeline | None:
    """The timeline of one stored plan under the duration policy as it is now, or None when it
    cannot be worked out (the policy is unusable, or the plan's record of its speech is
    incomplete). The same rules as the state uses.
    """
    try:
        policy = await duration_policy.read_duration_policy(session)
    except duration_policy.DurationPolicyError:
        return None
    kinds = await _unit_kinds(session, {row.scene_id: row})
    # A sound bite shot's length is its clip's, so the plan job's timeline needs the clips (SB-008).
    project = await session.get(Project, row.project_id)
    soundbites: list[evidence_review.ShownSoundbite] = []
    if project is not None and evidence_claims.wanted(project):
        soundbites = await evidence_review.shown_soundbites(session, project)
    return _timeline_of(row, policy, kinds, None, _bite_seconds(soundbites))


async def queue_replan(
    session: AsyncSession, project_id: int, plan_id: int, problems: list[dict[str, Any]]
) -> Job | None:
    """Queues the automatic re-plan of the scene whose plan `plan_id` has these timeline
    problems, and commits. Returns the job, or None when no re-plan is made: the tries are used
    up (`shot_replan_max_tries`), a newer plan exists already, or the scene can no longer be
    planned (something it is built from changed; the user presses Plan).
    """
    project = await session.get(Project, project_id)
    row = await session.get(ShotPlan, plan_id)
    if project is None or row is None or not problems:
        return None
    attempt = _replan_attempt(row, None, False)
    max_tries = await settings_service.get_int(session, settings_service.SHOT_REPLAN_MAX_TRIES_KEY)
    if attempt >= max_tries:
        _logger.info(
            "scene '%s' of project %d: %d problems remain, the %d re-plans are used",
            row.scene_id,
            project_id,
            len(problems),
            max_tries,
        )
        return None
    newest = (await _newest_rows(session, project_id)).get(row.scene_id)
    if newest is None or newest.id != row.id:
        return None
    try:
        return await start_replan(
            session,
            project,
            row.scene_id,
            attempt=attempt + 1,
            problems=problems,
            previous_shots=_shots_for_model(row),
            feedback=_carried_feedback(row),
        )
    except ShotPlansError as exc:
        _logger.info(
            "scene '%s' of project %d: not planned again by itself: %s",
            row.scene_id,
            project_id,
            exc,
        )
        return None


# --- Saving the plan ----------------------------------------------------------------------


async def save_shot_plan(
    session: AsyncSession,
    *,
    project_id: int,
    scene_id: str,
    content: dict[str, Any],
    job_id: int | None,
    inputs: dict[str, Any],
    source: str = SOURCE_AI,
) -> ShotPlan:
    """Adds the scene's next version. Flushes but does not commit: the job commits it together
    with finishing itself, so a job is never "succeeded" without its result.

    `inputs` is what the job was started with and is stored as it is. `job_id` is None and
    `source` is `manual` for a plan the user edited (`save_manual`).
    """
    statement = select(func.max(ShotPlan.version)).where(
        ShotPlan.project_id == project_id, ShotPlan.scene_id == scene_id
    )
    highest = (await session.execute(statement)).scalar_one_or_none()
    row = ShotPlan(
        project_id=project_id,
        scene_id=scene_id,
        version=(highest or 0) + 1,
        source=source,
        job_id=job_id,
        inputs=inputs,
        content=content,
    )
    session.add(row)
    await session.flush()
    _logger.info(
        "job %s: shot plan of scene '%s' of project %d saved, version %d (%s)",
        job_id,
        scene_id,
        project_id,
        row.version,
        source,
    )
    return row


async def accept_as_is(session: AsyncSession, project: Project, scene_id: str) -> ShotPlan:
    """Keeps the scene's newest plan as it is and records that it was made from what is
    current now (PHASE-039). The shots are checked again like an edit, so a plan that no longer
    fits the events or speech is refused with the reason. Raises ShotPlansError.
    """
    newest = (await _newest_rows(session, project.id)).get(scene_id)
    if newest is None:
        raise ShotPlansError(f"Scene '{scene_id}' has no shot plan to accept.")
    return await save_manual(session, project, scene_id, newest.content["shots"], accepting=newest)


async def save_manual(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shots: list[dict[str, Any]],
    *,
    accepting: ShotPlan | None = None,
) -> ShotPlan:
    """Stores the user's edit of a scene's shots as its next plan (`source` is `manual`), and
    commits (PHASE-038). Each shot is `{source_event_ids, speech_unit_ids, type,
    target_duration, continues_previous, description}`, in order.

    The edit keeps the number of shots (splitting and merging are not part of it): the ids
    `shot_1`, `shot_2`, ... are set by position, so the shots keep theirs. The shots are checked
    the way the model's answer is (`shot_planning_writer.check_answer`), and then the timeline
    checks run (PHASE-021): a **blocking** problem refuses the save and nothing is written; a
    shot outside the planning target range is only a warning, as it is after a model plan.
    Each shot's length is moved onto a length H3 makes (`h3_lengths`), as for a model plan, so the
    stored length can differ from the one typed. The version records exactly what a job would
    (D-3). Nothing is planned again by itself afterwards. With `accepting` (PHASE-039) it also
    records which version the user accepted as it is. Raises ShotPlansError.
    """
    loaded = await _load(session, project)
    if loaded.continuous:
        raise ShotPlansError(CUT_PLAN_NO_EDIT)
    if loaded.blocked_reason is not None:
        raise ShotPlansError(loaded.blocked_reason)
    _blocked_by_story(loaded)
    scene = _find_scene(loaded, scene_id)
    job = (await _newest_jobs(session, project.id)).get(scene_id)
    if job is not None and job.status in store.ACTIVE_STATUSES:
        raise ShotPlansError("The shots are already being planned.")
    newest = (await _newest_rows(session, project.id)).get(scene_id)
    if newest is None:
        raise ShotPlansError("Plan this scene's shots first: an edit changes a plan that exists.")
    if len(shots) != len(newest.content["shots"]):
        raise ShotPlansError(
            f"An edit keeps the number of shots: this scene has {len(newest.content['shots'])}. "
            "To change the number of shots, plan the scene again."
        )

    prepared = _prepare(project, loaded, scene)
    try:
        content = shot_planning_writer.check_answer(
            {"shots": shots},
            scene_id,
            prepared.events,
            prepared.units,
            speech_mode=prompt_mode(project),
            inner_place_ids=[place["id"] for place in prepared.inner_places],
            main_place_id=prepared.environment_key[1],
        )
    except ValueError as exc:
        raise ShotPlansError(str(exc)) from exc

    policy = loaded.policy
    assert policy is not None  # a blocked project was refused above
    # The lengths go onto the lengths H3 makes (D-9), as for a plan the model made; the blocking
    # checks below then judge the lengths that will be stored.
    content = {
        **content,
        "shots": h3_lengths.fit_shots(content["shots"], prepared.infos, policy).shots,
    }
    timeline = scene_timeline.build_timeline(content["shots"], prepared.infos, policy)
    blocking = [problem.message for problem in timeline.problems if problem.severity == "blocking"]
    if blocking:
        raise ShotPlansError(
            "The timeline of these shots has "
            + ("a blocking problem: " if len(blocking) == 1 else "blocking problems: ")
            + " ".join(blocking)
        )

    row = await save_shot_plan(
        session,
        project_id=project.id,
        scene_id=scene_id,
        content=content,
        job_id=None,
        inputs=prepared.inputs,
        source=SOURCE_MANUAL,
    )
    if accepting is not None:
        row.inputs = provenance.accepted_inputs(row.inputs, accepting, row.content)
    await session.commit()
    return row
