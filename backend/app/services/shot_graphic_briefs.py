"""The briefs of the graphic shots of a continuous explainer: starting the job that writes one,
saving its versions, and reading where each stands (EXG-004,
`Explainer_graphics_implementation_phases.md` §3.2 and §3.4).

Every version is a new `shot_graphic_brief` row for one shot and a stored row is never changed
(the artifact provenance convention, DATABASE_STRUCTURE.md Section 2.1). `content` is the brief
(`services/shot_graphic_brief_writer`, with no theme). `inputs` records what it was built from, so
whether it is out of date is worked out when it is read and never stored:

- `artifacts`: the shot plan, the Story Bible and the voice take (with the timing of its words);
- `skeleton_sha256`: a hash of the shot's own fields in the plan;
- `shot` and `words`: the shot's first and last word, its times, and its words timed from the
  shot's start (the beats' times are worked out from them);
- `context`: the first and last word of the context, its text and its hash;
- `feedback`, when the owner wrote a note;
- `edited_from`: `{id, version}` of the brief a version edited by hand was edited from (REV-007).

An overlay's version records `overlay` (its words and place) in place of the shot, and in it
`note`, the owner's note on the suggested graphic, when there is one (REV-009). The note is given
to the brief writer, and a changed note makes the brief out of date.

**When a brief can be written.** The project is a continuous explainer with graphics on, its Story
Bible exists, the scene's newest shot plan is current and usable, the scene's take is ready and
timed from what was heard, and the shot is a `graphic` shot of that plan.

**Out of date.** A brief is out of date when its shot changed in the plan (the hash), when the
sentences around it changed (the context hash), or when the take was made or timed again. Planning
a scene again therefore makes out of date only the brief of a graphic shot that really changed.
Nothing here is stored but the versions.

**Edited by hand (REV-007).** The owner may edit the newest brief as they edit a video clip's
prompt. The edit is a new version, `source` `manual` and no job, checked by the same
`check_answer` as the model's answer against the material rebuilt now, and recorded from the same
`inputs`, so it goes out of date exactly like a model version.

**Then the graphics (REV-008).** A run may ask for the graphic to be made once its brief is saved
(`then_make`, **Redo…** on the Graphics card). This is stored on the job's input as
`then_make: {note}`, and the job starts one new attempt from the saved brief
(`shot_graphics.start_new_try`), with the owner's note.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Final

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Job, Project, ShotGraphicBrief
from app.db.state_memo import memoized_state
from app.jobs import store
from app.services import (
    cut_planning_writer,
    graphic_overlays,
    graphic_theme,
    shot_graphic_brief_writer,
    shot_plans,
    story_bible,
    take_timings,
    user_feedback,
)
from app.services.take_map import NO_REPLACED, TakeMap, TakeMapError

JOB_TYPE: Final = "write_shot_graphic_brief"
DEDUPE_KEY: Final = "shot_key"
SOURCE_AI: Final = "ai"
SOURCE_MANUAL: Final = "manual"

# What a stored graphic belongs to (OVL-001): a graphic shot, or an overlay. Every reader of
# `shot_graphic_brief`, `shot_graphic` and `shot_graphic_choice` in this module and in
# `shot_graphics` reads shot rows only; overlay rows are read from OVL-004 on.
TARGET_SHOT: Final = "shot"
TARGET_OVERLAY: Final = "overlay"

# What the brief writer is told an overlay is, in place of the planner's description of a shot
# (OVL-004): an overlay has no planner, only the owner's wish.
OVERLAY_DESCRIPTION: Final = "The owner asked for a graphic over these words. Show what they say."

STORY_BIBLE_KIND: Final = "story_bible"
SHOT_PLAN_KIND: Final = "shot_plan"
SPEECH_TAKE_KIND: Final = "speech_take"

_JOB_LOOKBACK: Final = 2000

# `none`: no brief was made for this shot. `writing`: a job is waiting or running. `ready`: made,
# and nothing it was built from has changed. `failed`: no brief, and the newest job did not make
# one. `out_of_date`: made, and something it was built from has changed (see the reasons).
Status = str

NO_BIBLE_MESSAGE: Final = (
    "Write the Story Bible first: the graphic briefs follow its title and tone."
)
NO_PLAN_MESSAGE: Final = "Plan this scene's shots first: the graphic briefs are written from them."
NOT_GRAPHIC_MESSAGE: Final = "This shot is not a graphic shot."
NO_BRIEF_MESSAGE: Final = "This shot has no brief yet, so there is nothing to comment on."
BEING_WRITTEN_MESSAGE: Final = "The brief of this shot is already being written."
NO_BRIEF_TO_EDIT_MESSAGE: Final = "This graphic has no brief yet, so there is nothing to edit."
BRIEF_CHANGED_MESSAGE: Final = (
    "The brief changed while you edited it (it is now v{version}). Close the editor and open it "
    "again to edit the newest brief."
)
NO_CHANGE_MESSAGE: Final = "This is the same as brief v{version}, so nothing was saved."


class ShotGraphicBriefError(ValueError):
    """A request that cannot be done. The message is meant to be shown to the user."""


class BriefChangedError(ShotGraphicBriefError):
    """A brief edited by hand was based on a version that is no longer the newest."""


def is_graphic_shot(shot: dict[str, Any]) -> bool:
    """Whether a shot of a plan is a graphic shot (EXG-003)."""
    return shot.get("type") == cut_planning_writer.GRAPHIC


def shot_key(scene_id: str, shot_id: str) -> str:
    return f"{scene_id}/{shot_id}"


def overlay_job_key(scene_id: str, overlay_id: str) -> str:
    """The dedupe value of the brief job of an overlay (`{first}-{last}` is its id in the scene).
    The prefix keeps it from ever being the value of a shot's job."""
    return f"overlay:{scene_id}/{overlay_id}"


# --- What a brief is written from ------------------------------------------------------------


@dataclass(frozen=True)
class _Loaded:
    """Everything a run or a read of the state needs, loaded once."""

    project: Project
    bible: Any
    plans: shot_plans.ShotPlansState
    clocks: dict[str, take_timings.TakeClock]
    plan_by_scene: dict[str, shot_plans.SceneEntry]


async def _load(session: AsyncSession, project: Project) -> _Loaded:
    plans = await shot_plans.state(session, project)
    return _Loaded(
        project=project,
        bible=await story_bible.latest(session, project.id),
        plans=plans,
        clocks=await take_timings.scene_clocks(session, project),
        plan_by_scene={entry.item["id"]: entry for entry in plans.entries},
    )


@dataclass(frozen=True)
class _Material:
    """What the brief of one shot is written from, worked out from the plan and the take."""

    shot: dict[str, Any]
    words: list[dict[str, Any]]
    context: shot_graphic_brief_writer.Context
    skeleton_sha256: str
    context_sha256: str
    take_id: int
    timing_id: int


def _map_of(plan: shot_plans.SceneEntry) -> TakeMap:
    """The scene's time mapping, or one with no lead-in and no clip when it has no timeline."""
    return plan.timeline.take_map if plan.timeline and plan.timeline.take_map else NO_REPLACED


def _material(
    shot: dict[str, Any], clock: take_timings.TakeClock, take_map: TakeMap
) -> _Material | None:
    """The words, the context and the hashes of one graphic shot of a plan, or None when the
    shot's words are not in the take (the plan was made on another take). `clock` must be ready
    (no `blocked_reason`). `take_map` is the scene's time mapping.
    """
    assert clock.audio is not None and clock.timing is not None
    if not 1 <= int(shot["start_word"]) <= int(shot["last_word"]) <= len(clock.words):
        return None
    spans = [
        {"unit_id": span.unit_id, "first_word": span.first_word, "last_word": span.last_word}
        for span in clock.spans
    ]
    context = shot_graphic_brief_writer.context_of(
        clock.words, spans, int(shot["start_word"]), int(shot["last_word"])
    )
    return _Material(
        shot=shot,
        words=shot_graphic_brief_writer.timed_words(
            clock.words,
            int(shot["start_word"]),
            int(shot["last_word"]),
            float(shot["start_s"]),
            take_map,
        ),
        context=context,
        skeleton_sha256=shot_graphic_brief_writer.skeleton_sha256(shot),
        context_sha256=shot_graphic_brief_writer.context_sha256(context.text),
        take_id=clock.audio.id,
        timing_id=clock.timing.id,
    )


@dataclass(frozen=True)
class _OverlayMaterial:
    """What the brief of one overlay is written from (OVL-004): its words timed from its start on
    the scene's clock, the sentences around them, and the take they are read from."""

    overlay: graphic_overlays.Overlay
    words: list[dict[str, Any]]
    context: shot_graphic_brief_writer.Context
    context_sha256: str
    take_id: int
    timing_id: int
    # A joined overlay's parts in the later scenes (VIS-004), as its brief records them: each
    # scene, its words and the take and timing they are read from. Empty for any other overlay.
    parts: tuple[dict[str, Any], ...] = ()


@dataclass(frozen=True)
class _LaterTake:
    """The part of a joined overlay in a later scene (VIS-004), with that scene's take."""

    part: graphic_overlays.Part
    clock: take_timings.TakeClock
    take_map: TakeMap


def _overlay_material(
    overlay: graphic_overlays.Overlay,
    clock: take_timings.TakeClock,
    take_map: TakeMap,
    later: tuple[_LaterTake, ...] = (),
) -> _OverlayMaterial | None:
    """The words, the context and the hashes of one overlay, or None when its words are not in
    the take or its start cannot be placed in it. `clock` must be ready (no `blocked_reason`).
    The words are timed from the overlay's own start, so the clip's clock needs no shift.

    A joined overlay (VIS-004) reads its words on from the takes of the later scenes in `later`
    (each ready): a later scene's words are timed from the overlay's start by the part's
    `offset_s`, and its sentences follow the scene's own in the context.
    """
    assert clock.audio is not None and clock.timing is not None
    home_last = overlay.last_word if not later else len(clock.words)
    if not 1 <= overlay.first_word <= home_last <= len(clock.words):
        return None
    if len(later) != len(overlay.parts):
        return None
    try:
        start_take_s = take_map.to_take(overlay.start_s)
    except TakeMapError:
        return None
    words = list(clock.words)
    spans = [
        {"unit_id": span.unit_id, "first_word": span.first_word, "last_word": span.last_word}
        for span in clock.spans
    ]
    timed = shot_graphic_brief_writer.timed_words(
        clock.words, overlay.first_word, home_last, start_take_s, take_map
    )
    parts: list[dict[str, Any]] = []
    for entry in later:
        part, part_clock = entry.part, entry.clock
        assert part_clock.audio is not None and part_clock.timing is not None
        if not 1 <= part.first_word <= part.last_word <= len(part_clock.words):
            return None
        if part.word_offset != len(words):
            return None
        # The unit ids of two scenes may be the same: the later scene's are told apart.
        spans.extend(
            {
                "unit_id": f"{part.scene_id}:{span.unit_id}",
                "first_word": span.first_word + part.word_offset,
                "last_word": span.last_word + part.word_offset,
            }
            for span in part_clock.spans
        )
        words.extend(part_clock.words)
        timed.extend(
            {
                "text": str(word["text"]),
                "start": round(
                    max(0.0, part.offset_s + entry.take_map.place_s(float(word["start"]))), 3
                ),
                "end": round(
                    max(0.0, part.offset_s + entry.take_map.place_s(float(word["end"]))), 3
                ),
            }
            for word in part_clock.words[part.first_word - 1 : part.last_word]
        )
        parts.append(
            {
                "scene_id": part.scene_id,
                "first_word": part.first_word,
                "last_word": part.last_word,
                "take_id": part_clock.audio.id,
                "timing_id": part_clock.timing.id,
            }
        )
    if later and overlay.last_word != later[-1].part.word_offset + later[-1].part.last_word:
        return None
    context = shot_graphic_brief_writer.context_of(
        words, spans, overlay.first_word, overlay.last_word
    )
    return _OverlayMaterial(
        overlay=overlay,
        words=timed,
        context=context,
        context_sha256=shot_graphic_brief_writer.context_sha256(context.text),
        take_id=clock.audio.id,
        timing_id=clock.timing.id,
        parts=tuple(parts),
    )


def _later_takes(
    loaded: _Loaded, overlay: graphic_overlays.Overlay
) -> tuple[_LaterTake, ...] | str:
    """The takes of the later scenes a joined overlay runs on into (VIS-004), or why one cannot
    be read now. Empty for any other overlay."""
    later: list[_LaterTake] = []
    for part in overlay.parts:
        plan = loaded.plan_by_scene.get(part.scene_id)
        clock = loaded.clocks.get(part.scene_id)
        if plan is None or clock is None:
            return take_timings.NOT_MADE_REASON
        if clock.blocked_reason is not None:
            return clock.blocked_reason
        later.append(_LaterTake(part, clock, _map_of(plan)))
    return tuple(later)


def _refusal(loaded: _Loaded, scene_id: str) -> str | None:
    """Why the briefs of this scene's graphic shots cannot be written now, or None."""
    if not graphic_theme.wanted(loaded.project):
        return graphic_theme.OFF_MESSAGE
    if loaded.bible is None:
        return NO_BIBLE_MESSAGE
    plan = loaded.plan_by_scene.get(scene_id)
    if plan is None:
        return f"There is no scene '{scene_id}' in the newest list of scenes."
    if plan.row is None or not cut_planning_writer.is_cut_plan(plan.row.content):
        return NO_PLAN_MESSAGE
    if not plan.generation_ready:
        return (
            plan.generation_blocked_reason or "The shots of this scene are not ready."
        ) + " Plan the shots again first."
    clock = loaded.clocks.get(scene_id)
    if clock is None:
        return take_timings.NOT_MADE_REASON
    if clock.blocked_reason is not None:
        return clock.blocked_reason
    return None


def _overlay_refusal(loaded: _Loaded, scene_id: str) -> str | None:
    """Why the briefs of this scene's overlays cannot be written now, or None. An overlay exists
    only for a scene whose plan is current, so the plan is not asked about here."""
    if not graphic_theme.wanted(loaded.project):
        return graphic_theme.OFF_MESSAGE
    if loaded.bible is None:
        return NO_BIBLE_MESSAGE
    if scene_id not in loaded.plan_by_scene:
        return f"There is no scene '{scene_id}' in the newest list of scenes."
    clock = loaded.clocks.get(scene_id)
    if clock is None:
        return take_timings.NOT_MADE_REASON
    return clock.blocked_reason


def _find_overlay(loaded: _Loaded, scene_id: str, overlay_id: str) -> graphic_overlays.Overlay:
    plan = loaded.plan_by_scene.get(scene_id)
    if plan is None:
        raise ShotGraphicBriefError(f"There is no scene '{scene_id}' in the newest list of scenes.")
    for overlay in plan.overlays:
        if overlay.overlay_id == overlay_id:
            return overlay
    raise ShotGraphicBriefError(
        f"There is no graphic over these words ('{overlay_id}') in the scene '{scene_id}'. "
        "Its words may have changed."
    )


def _find_shot(loaded: _Loaded, scene_id: str, shot_id: str) -> dict[str, Any]:
    plan = loaded.plan_by_scene.get(scene_id)
    if plan is None:
        raise ShotGraphicBriefError(f"There is no scene '{scene_id}' in the newest list of scenes.")
    shots = plan.content["shots"] if plan.content is not None else []
    for shot in shots:
        if shot["id"] == shot_id:
            if not is_graphic_shot(shot):
                raise ShotGraphicBriefError(NOT_GRAPHIC_MESSAGE)
            return shot
    raise ShotGraphicBriefError(f"There is no shot '{shot_id}' in the scene '{scene_id}'.")


# --- Versions --------------------------------------------------------------------------------


async def newest_row(
    session: AsyncSession,
    project_id: int,
    scene_id: str,
    shot_id: str,
    target: str = TARGET_SHOT,
) -> ShotGraphicBrief | None:
    """The newest brief of one shot (or of one overlay, `target` `overlay` and `shot_id` its
    `{first}-{last}`), or None when it has none."""
    statement = (
        select(ShotGraphicBrief)
        .where(
            ShotGraphicBrief.project_id == project_id,
            ShotGraphicBrief.target == target,
            ShotGraphicBrief.scene_id == scene_id,
            ShotGraphicBrief.shot_id == shot_id,
        )
        .order_by(ShotGraphicBrief.version.desc(), ShotGraphicBrief.id.desc())
        .limit(1)
        .execution_options(populate_existing=True)
    )
    return (await session.execute(statement)).scalars().first()


async def save_version(
    session: AsyncSession,
    *,
    project_id: int,
    scene_id: str,
    shot_id: str,
    shot_plan_id: int | None,
    job_id: int | None,
    inputs: dict[str, Any],
    content: dict[str, Any],
    target: str = TARGET_SHOT,
    source: str = SOURCE_AI,
) -> ShotGraphicBrief:
    """Adds the next version of the shot's brief, made by the model (`source` `ai`, with its job)
    or edited by hand (`source` `manual`, `job_id` None). An overlay's brief has `target`
    `overlay` and no shot plan (`shot_plan_id` None). Flushes but does not commit: the job commits
    it together with finishing itself, so a job is never "succeeded" without its result.
    """
    statement = select(func.max(ShotGraphicBrief.version)).where(
        ShotGraphicBrief.project_id == project_id,
        ShotGraphicBrief.target == target,
        ShotGraphicBrief.scene_id == scene_id,
        ShotGraphicBrief.shot_id == shot_id,
    )
    highest = (await session.execute(statement)).scalar_one_or_none()
    row = ShotGraphicBrief(
        project_id=project_id,
        target=target,
        scene_id=scene_id,
        shot_id=shot_id,
        shot_plan_id=shot_plan_id,
        version=(highest or 0) + 1,
        source=source,
        job_id=job_id,
        inputs=inputs,
        content=content,
    )
    session.add(row)
    await session.flush()
    return row


# --- Starting a run --------------------------------------------------------------------------


def _feedback_on(text: str, newest: ShotGraphicBrief | None) -> user_feedback.Feedback:
    """The user's note on the newest brief of a shot, with that brief as what it is about. Raises
    ShotGraphicBriefError when the note is not usable or there is no brief to talk about.
    """
    try:
        note = user_feedback.clean(text)
    except ValueError as exc:
        raise ShotGraphicBriefError(str(exc)) from exc
    if newest is None:
        raise ShotGraphicBriefError(NO_BRIEF_MESSAGE)
    return user_feedback.Feedback(
        text=note,
        previous=shot_graphic_brief_writer.previous_brief(newest.content),
        base_version=newest.version,
    )


def _start_notes(
    text: str, newest: ShotGraphicBrief | None, then_make: bool
) -> tuple[user_feedback.Feedback | None, str]:
    """The owner's note for the brief writer, and the same note, cleaned, for the graphic made
    after the brief (REV-008). A note needs a brief to talk about, except when the graphic is
    made after it: then the brief is written without it and the note goes to the graphic only.
    Raises ShotGraphicBriefError when the note is not usable.
    """
    if newest is None and then_make:
        try:
            return None, user_feedback.clean(text)
        except ValueError as exc:
            raise ShotGraphicBriefError(str(exc)) from exc
    feedback = _feedback_on(text, newest)
    return feedback, feedback.text


def _then_make_of(then_make: bool, note: str | None) -> dict[str, Any] | None:
    """What a brief job makes once its brief is saved (REV-008), as its input records it: the
    owner's note for the new graphic. None when it makes nothing after."""
    if not then_make:
        return None
    return {"note": note}


def _saved_inputs(
    loaded: _Loaded,
    scene_id: str,
    plan: shot_plans.SceneEntry,
    material: _Material,
    feedback: user_feedback.Feedback | None,
) -> dict[str, Any]:
    """What a version is built from, in the artifact shape of D-3."""
    assert plan.row is not None and loaded.bible is not None
    shot = material.shot
    inputs: dict[str, Any] = {
        "artifacts": [
            {"kind": SHOT_PLAN_KIND, "id": plan.row.id, "version": plan.row.version},
            {"kind": STORY_BIBLE_KIND, "id": loaded.bible.id, "version": loaded.bible.version},
            {
                "kind": SPEECH_TAKE_KIND,
                "id": material.take_id,
                "timing_id": material.timing_id,
            },
        ],
        "skeleton_sha256": material.skeleton_sha256,
        "shot": {
            "start_word": shot["start_word"],
            "last_word": shot["last_word"],
            "start_s": shot["start_s"],
            "end_s": shot["end_s"],
        },
        "words": material.words,
        "context": {
            "first_word": material.context.first_word,
            "last_word": material.context.last_word,
            "text": material.context.text,
            "sha256": material.context_sha256,
        },
    }
    if feedback is not None:
        inputs["feedback"] = feedback.for_version()
    return inputs


def _ready_shot(
    loaded: _Loaded, scene_id: str, shot_id: str
) -> tuple[shot_plans.SceneEntry, dict[str, Any], _Material]:
    """The plan, the shot and the material a brief of this graphic shot is written from now.
    Raises ShotGraphicBriefError when it cannot be written now."""
    refusal = _refusal(loaded, scene_id)
    if refusal is not None:
        raise ShotGraphicBriefError(refusal)
    shot = _find_shot(loaded, scene_id, shot_id)
    plan = loaded.plan_by_scene[scene_id]
    material = _material(shot, loaded.clocks[scene_id], _map_of(plan))
    if material is None:
        raise ShotGraphicBriefError(
            "The words of this shot are not in the scene's take. Plan the shots again first."
        )
    assert plan.row is not None
    return plan, shot, material


async def _queue(
    session: AsyncSession,
    loaded: _Loaded,
    scene_id: str,
    shot_id: str,
    feedback: user_feedback.Feedback | None = None,
    then_make: dict[str, Any] | None = None,
) -> tuple[Job, bool]:
    """Queues the job for this shot and returns `(job, created)`; the job already waiting or
    running is returned, with `created` False. Raises ShotGraphicBriefError.
    """
    plan, shot, material = _ready_shot(loaded, scene_id, shot_id)
    assert plan.row is not None
    job_input: dict[str, Any] = {
        DEDUPE_KEY: shot_key(scene_id, shot_id),
        "scene_id": scene_id,
        "shot_id": shot_id,
        "shot_plan_id": plan.row.id,
        "shot_words": material.context.shot,
        "before": material.context.before,
        "after": material.context.after,
        "description": shot["description"],
        "shot_seconds": round(float(shot["end_s"]) - float(shot["start_s"]), 3),
        "orientation": loaded.project.orientation,
        "bible": shot_graphic_brief_writer.bible_for_model(loaded.bible.content),
        "saved_inputs": _saved_inputs(loaded, scene_id, plan, material, feedback),
    }
    if feedback is not None:
        job_input["feedback"] = feedback.for_job()
    if then_make is not None:
        job_input["then_make"] = then_make
    return await store.create_job(
        session,
        project_id=loaded.project.id,
        type=JOB_TYPE,
        provider="llm",
        input=job_input,
        dedupe_key=DEDUPE_KEY,
    )


async def start_shot(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot_id: str,
    *,
    feedback: str | None = None,
    then_make: bool = False,
) -> Job:
    """Queues the job that writes the brief of one graphic shot, from a copy of what it is made
    from, and commits. If that shot already has a job waiting or running, that job is returned and
    no new one is made; a note or `then_make` is never dropped silently, so either is refused in
    that case.

    `feedback` is the owner's note on the newest brief: the model writes the brief again with the
    note and that brief in its request. `then_make`: the job starts a new graphic once the brief
    is saved (REV-008), written with the same note. Raises ShotGraphicBriefError when it
    cannot be written.
    """
    loaded = await _load(session, project)
    note: user_feedback.Feedback | None = None
    versions_note: str | None = None
    if feedback is not None:
        note, versions_note = _start_notes(
            feedback, await newest_row(session, project.id, scene_id, shot_id), then_make
        )
    job, created = await _queue(
        session, loaded, scene_id, shot_id, note, _then_make_of(then_make, versions_note)
    )
    if (feedback is not None or then_make) and not created:
        raise ShotGraphicBriefError(BEING_WRITTEN_MESSAGE)
    return job


def _overlay_saved_inputs(
    loaded: _Loaded,
    material: _OverlayMaterial,
    feedback: user_feedback.Feedback | None,
) -> dict[str, Any]:
    """What a version of an overlay's brief is built from. No shot plan is recorded: an overlay
    depends on the take and on its place, never on the shots (§4.3)."""
    assert loaded.bible is not None
    overlay = material.overlay
    inputs: dict[str, Any] = {
        "artifacts": [
            {"kind": STORY_BIBLE_KIND, "id": loaded.bible.id, "version": loaded.bible.version},
            {
                "kind": SPEECH_TAKE_KIND,
                "id": material.take_id,
                "timing_id": material.timing_id,
            },
        ],
        "overlay": {
            "first_word": overlay.first_word,
            "last_word": overlay.last_word,
            "start_s": overlay.start_s,
            "end_s": overlay.end_s,
            "text": overlay.text,
            # Only a joined overlay (VIS-004) has this key.
            **({"parts": list(material.parts)} if material.parts else {}),
        },
        "words": material.words,
        "context": {
            "first_word": material.context.first_word,
            "last_word": material.context.last_word,
            "text": material.context.text,
            "sha256": material.context_sha256,
        },
    }
    if overlay.note:
        inputs["overlay"]["note"] = overlay.note
    if feedback is not None:
        inputs["feedback"] = feedback.for_version()
    return inputs


def _ready_overlay(
    loaded: _Loaded, scene_id: str, overlay_id: str
) -> tuple[graphic_overlays.Overlay, _OverlayMaterial]:
    """The overlay and the material its brief is written from now. Raises ShotGraphicBriefError
    when it cannot be written now."""
    refusal = _overlay_refusal(loaded, scene_id)
    if refusal is not None:
        raise ShotGraphicBriefError(refusal)
    overlay = _find_overlay(loaded, scene_id, overlay_id)
    plan = loaded.plan_by_scene[scene_id]
    later = _later_takes(loaded, overlay)
    if isinstance(later, str):
        raise ShotGraphicBriefError(later)
    material = _overlay_material(overlay, loaded.clocks[scene_id], _map_of(plan), later)
    if material is None:
        raise ShotGraphicBriefError(
            "The words of this graphic are not in the scene's take. Check the suggestion."
        )
    return overlay, material


async def _queue_overlay(
    session: AsyncSession,
    loaded: _Loaded,
    scene_id: str,
    overlay_id: str,
    feedback: user_feedback.Feedback | None = None,
    then_make: dict[str, Any] | None = None,
) -> tuple[Job, bool]:
    """Queues the brief job of this overlay and returns `(job, created)`, like `_queue`. Raises
    ShotGraphicBriefError."""
    overlay, material = _ready_overlay(loaded, scene_id, overlay_id)
    job_input: dict[str, Any] = {
        DEDUPE_KEY: overlay_job_key(scene_id, overlay_id),
        "target": TARGET_OVERLAY,
        "scene_id": scene_id,
        "shot_id": overlay_id,
        "shot_plan_id": None,
        "shot_words": material.context.shot,
        "before": material.context.before,
        "after": material.context.after,
        "description": OVERLAY_DESCRIPTION,
        "shot_seconds": overlay.length_s,
        "orientation": loaded.project.orientation,
        "bible": shot_graphic_brief_writer.bible_for_model(loaded.bible.content),
        "saved_inputs": _overlay_saved_inputs(loaded, material, feedback),
    }
    if overlay.note:
        # The owner's note on the suggested graphic (REV-009), given to the writer as data.
        job_input["owner_note"] = overlay.note
    if feedback is not None:
        job_input["feedback"] = feedback.for_job()
    if then_make is not None:
        job_input["then_make"] = then_make
    return await store.create_job(
        session,
        project_id=loaded.project.id,
        type=JOB_TYPE,
        provider="llm",
        input=job_input,
        dedupe_key=DEDUPE_KEY,
    )


async def start_overlay(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    overlay_id: str,
    *,
    feedback: str | None = None,
    then_make: bool = False,
) -> Job:
    """Queues the job that writes the brief of one overlay, from a copy of what it is made from,
    and commits. The same rules as `start_shot`: a job already waiting or running is returned,
    and a note or `then_make` is refused in that case. Raises ShotGraphicBriefError when it cannot
    be written.
    """
    loaded = await _load(session, project)
    note: user_feedback.Feedback | None = None
    versions_note: str | None = None
    if feedback is not None:
        note, versions_note = _start_notes(
            feedback,
            await newest_row(session, project.id, scene_id, overlay_id, TARGET_OVERLAY),
            then_make,
        )
    job, created = await _queue_overlay(
        session, loaded, scene_id, overlay_id, note, _then_make_of(then_make, versions_note)
    )
    if (feedback is not None or then_make) and not created:
        raise ShotGraphicBriefError(BEING_WRITTEN_MESSAGE)
    return job


# --- Edited by hand (REV-007) ----------------------------------------------------------------


async def _check_manual(
    session: AsyncSession,
    project_id: int,
    scene_id: str,
    item_id: str,
    target: str,
    job_key: str,
    content: Any,
    base_version: int,
    material: _Material | _OverlayMaterial,
) -> tuple[ShotGraphicBrief, dict[str, Any]]:
    """The newest brief and the checked edit of it. Refuses while a brief job of this graphic is
    waiting or running, when there is no brief, when the newest brief is not the one edited, when
    the edit breaks a rule of the model's briefs, and when it changes nothing."""
    job = (await _newest_jobs(session, project_id)).get(job_key)
    if job is not None and job.status in store.ACTIVE_STATUSES:
        raise ShotGraphicBriefError(BEING_WRITTEN_MESSAGE)
    newest = await newest_row(session, project_id, scene_id, item_id, target)
    if newest is None:
        raise ShotGraphicBriefError(NO_BRIEF_TO_EDIT_MESSAGE)
    if newest.version != base_version:
        raise BriefChangedError(BRIEF_CHANGED_MESSAGE.format(version=newest.version))
    if not isinstance(content, dict):
        raise ShotGraphicBriefError("The brief must be an object.")
    try:
        checked = shot_graphic_brief_writer.check_answer(
            content, material.context.shot, material.context.text
        )
    except ValueError as exc:
        raise ShotGraphicBriefError(str(exc)) from exc
    if checked == newest.content:
        raise ShotGraphicBriefError(NO_CHANGE_MESSAGE.format(version=newest.version))
    return newest, checked


def _edited_from(newest: ShotGraphicBrief) -> dict[str, int]:
    return {"id": newest.id, "version": newest.version}


async def save_manual(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    shot_id: str,
    *,
    content: Any,
    base_version: int,
) -> ShotGraphicBrief:
    """Saves the owner's edit of the newest brief of a graphic shot as the next version (`source`
    `manual`, no job) and commits. `base_version` is the version the owner edited. The edit is
    checked by `check_answer` against the shot's words and the sentences around them as they are
    now, and recorded from the same `inputs` as a model version plus `edited_from`. Raises
    BriefChangedError when the newest brief is no longer `base_version`, and
    ShotGraphicBriefError for every other refusal.
    """
    loaded = await _load(session, project)
    plan, _shot, material = _ready_shot(loaded, scene_id, shot_id)
    newest, checked = await _check_manual(
        session,
        project.id,
        scene_id,
        shot_id,
        TARGET_SHOT,
        shot_key(scene_id, shot_id),
        content,
        base_version,
        material,
    )
    assert plan.row is not None
    inputs = _saved_inputs(loaded, scene_id, plan, material, None)
    inputs["edited_from"] = _edited_from(newest)
    row = await save_version(
        session,
        project_id=project.id,
        scene_id=scene_id,
        shot_id=shot_id,
        shot_plan_id=plan.row.id,
        job_id=None,
        inputs=inputs,
        content=checked,
        source=SOURCE_MANUAL,
    )
    await session.commit()
    return row


async def save_manual_overlay(
    session: AsyncSession,
    project: Project,
    scene_id: str,
    overlay_id: str,
    *,
    content: Any,
    base_version: int,
) -> ShotGraphicBrief:
    """Saves the owner's edit of the newest brief of an overlay, like `save_manual`."""
    loaded = await _load(session, project)
    _overlay, material = _ready_overlay(loaded, scene_id, overlay_id)
    newest, checked = await _check_manual(
        session,
        project.id,
        scene_id,
        overlay_id,
        TARGET_OVERLAY,
        overlay_job_key(scene_id, overlay_id),
        content,
        base_version,
        material,
    )
    inputs = _overlay_saved_inputs(loaded, material, None)
    inputs["edited_from"] = _edited_from(newest)
    row = await save_version(
        session,
        project_id=project.id,
        scene_id=scene_id,
        shot_id=overlay_id,
        shot_plan_id=None,
        job_id=None,
        inputs=inputs,
        content=checked,
        target=TARGET_OVERLAY,
        source=SOURCE_MANUAL,
    )
    await session.commit()
    return row


# --- Reading the state -----------------------------------------------------------------------


@dataclass(frozen=True)
class ShotEntry:
    """One graphic shot of a scene's newest plan and where its brief stands."""

    # The shot as the plan stores it.
    shot: dict[str, Any]
    status: Status
    # Why a written brief is out of date, one sentence each. Empty unless `out_of_date`.
    reasons: list[str]
    # The context of the shot as the take reads now, or None when the take is not ready.
    context: shot_graphic_brief_writer.Context | None
    # The newest brief of the shot, when it has one.
    row: ShotGraphicBrief | None
    # The second each beat of the newest brief starts, from the start of the shot, by beat id.
    beat_times: dict[str, float]
    # The newest job of this shot, whatever its status.
    job: Job | None
    # Why the newest job did not make a brief newer than the newest one, or None.
    last_error: str | None
    # Whether the Write button may be pressed, and the reason when it may not.
    can_run: bool
    blocked_reason: str | None
    # What the shot is made of now, or None when the take cannot be read now. Any brief of the
    # shot is out of date against it (`reasons_of`, REV-006).
    material: _Material | None = None


@dataclass(frozen=True)
class OverlayEntry:
    """One graphic overlay of a scene (OVL-003) and where its brief stands."""

    overlay: graphic_overlays.Overlay
    status: Status
    # Why a written brief is out of date, one sentence each. Empty unless `out_of_date`.
    reasons: list[str]
    # The context of the overlay as the take reads now, or None when it cannot be read.
    context: shot_graphic_brief_writer.Context | None
    row: ShotGraphicBrief | None
    # The second each beat of the newest brief starts, from the start of the overlay.
    beat_times: dict[str, float]
    job: Job | None
    last_error: str | None
    can_run: bool
    blocked_reason: str | None
    # What the overlay is made of now, or None when it cannot be read now (`reasons_of`).
    material: _OverlayMaterial | None = None


@dataclass(frozen=True)
class SceneEntry:
    """One scene of the newest list of scenes, its graphic shots and its overlays."""

    item: dict[str, Any]
    shots: list[ShotEntry]
    # Why this scene's briefs cannot be written, or None.
    blocked_reason: str | None
    overlays: list[OverlayEntry] = field(default_factory=list)


@dataclass(frozen=True)
class ShotGraphicBriefsState:
    """What the board panel shows."""

    entries: list[SceneEntry]
    # Why no brief can be written yet (or at all for this project), or None.
    blocked_reason: str | None
    # Whether the project has graphic briefs at all (a continuous explainer with graphics on).
    wanted: bool


def _recorded(inputs: Any, kind: str) -> dict[str, Any] | None:
    if not isinstance(inputs, dict):
        return None
    for artifact in inputs.get("artifacts") or []:
        if isinstance(artifact, dict) and artifact.get("kind") == kind:
            return artifact
    return None


def _out_of_date_reasons(row: ShotGraphicBrief, material: _Material | None) -> list[str]:
    """Why a brief is no longer current, one sentence each. `material` is what the shot is made
    of now, or None when the take cannot be read now (its own stage says so).
    """
    if material is None or not isinstance(row.inputs, dict):
        return []
    inputs = row.inputs
    reasons: list[str] = []
    if inputs.get("skeleton_sha256") != material.skeleton_sha256:
        reasons.append("The shot was planned again, and its words, times or description changed.")
    reasons.extend(
        _source_reasons(
            inputs,
            material.context_sha256,
            material.take_id,
            material.timing_id,
            "The sentences around the shot changed.",
        )
    )
    return reasons


def _source_reasons(
    inputs: dict[str, Any], context_sha256: str, take_id: int, timing_id: int, context_text: str
) -> list[str]:
    """The reasons a brief is out of date that a shot and an overlay share: the sentences around
    it changed, or the take was made or timed again."""
    reasons: list[str] = []
    context = inputs.get("context")
    recorded_context = context.get("sha256") if isinstance(context, dict) else None
    if recorded_context != context_sha256:
        reasons.append(context_text)
    take = _recorded(inputs, SPEECH_TAKE_KIND)
    if take is None:
        reasons.append("This brief did not record the voice take it was written on.")
    elif take.get("id") != take_id:
        reasons.append("The voice take of the scene was made again since this brief was written.")
    elif take.get("timing_id") != timing_id:
        reasons.append("The words of the voice take were timed again since this brief was written.")
    return reasons


def _overlay_out_of_date_reasons(
    row: ShotGraphicBrief, material: _OverlayMaterial | None
) -> list[str]:
    """Why the brief of an overlay is no longer current, one sentence each (§4.3). Only the
    overlay's own place, the owner's note on it (REV-009), its context and the take count: a
    re-plan changes none of them."""
    if material is None or not isinstance(row.inputs, dict):
        return []
    inputs = row.inputs
    reasons: list[str] = []
    recorded = inputs.get("overlay")
    overlay = material.overlay
    if (
        not isinstance(recorded, dict)
        or recorded.get("start_s") != overlay.start_s
        or recorded.get("end_s") != overlay.end_s
    ):
        reasons.append("The graphic now starts or ends at another time in the scene.")
    # A brief written before notes existed recorded none, which is the same as an empty note.
    recorded_note = recorded.get("note") if isinstance(recorded, dict) else None
    if (recorded_note or "") != (overlay.note or ""):
        reasons.append("Your note on this graphic changed.")
    # A brief of an overlay that was not joined recorded no parts (VIS-004).
    recorded_parts = recorded.get("parts") if isinstance(recorded, dict) else None
    if (recorded_parts or []) != list(material.parts):
        reasons.append(
            "The take of a scene this graphic runs on into was made or timed again, or its words "
            "there changed, since this brief was written."
        )
    reasons.extend(
        _source_reasons(
            inputs,
            material.context_sha256,
            material.take_id,
            material.timing_id,
            "The sentences around the graphic's words changed.",
        )
    )
    return reasons


def reasons_of(entry: ShotEntry | OverlayEntry, row: ShotGraphicBrief) -> list[str]:
    """Why `row`, any brief of the entry's shot or overlay (not only the newest), is out of date
    against what the shot or overlay is made of now, one sentence each (REV-006: an attempt of an
    earlier brief can be used only while that brief is not out of date). Empty when the take cannot
    be read now, as for the newest brief.
    """
    if isinstance(entry, OverlayEntry):
        return _overlay_out_of_date_reasons(row, entry.material)
    return _out_of_date_reasons(row, entry.material)


def beat_times(row: ShotGraphicBrief | None) -> dict[str, float]:
    """The second each beat of a brief starts, from the start of its shot, from the words it was
    written on. Empty when there is no brief or its words cannot be read.
    """
    if row is None or not isinstance(row.inputs, dict):
        return {}
    words = row.inputs.get("words")
    if not isinstance(words, list) or not words:
        return {}
    try:
        return shot_graphic_brief_writer.beat_times(row.content, words)
    except (ValueError, KeyError, TypeError):
        return {}


async def _newest_jobs(session: AsyncSession, project_id: int) -> dict[str, Job]:
    """The newest brief job of each shot of the project, by its `scene/shot` key."""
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


async def _newest_rows(
    session: AsyncSession, project_id: int, target: str = TARGET_SHOT
) -> dict[str, ShotGraphicBrief]:
    """The newest brief of each shot (or overlay, by `target`) of the project, by its
    `scene/shot` key (`scene/first-last` for an overlay)."""
    statement = (
        select(ShotGraphicBrief)
        .where(ShotGraphicBrief.project_id == project_id, ShotGraphicBrief.target == target)
        .order_by(ShotGraphicBrief.version.desc(), ShotGraphicBrief.id.desc())
        .execution_options(populate_existing=True)
    )
    newest: dict[str, ShotGraphicBrief] = {}
    for row in (await session.execute(statement)).scalars():
        key = shot_key(row.scene_id, row.shot_id)
        if key not in newest:
            newest[key] = row
    return newest


def _failure(job: Job | None, row: ShotGraphicBrief | None) -> str | None:
    """Why the newest job made no brief, when it is newer than the newest brief."""
    if job is None or job.status not in ("failed", "cancelled"):
        return None
    if row is not None and row.job_id is not None and row.job_id > job.id:
        return None
    if (
        row is not None
        and row.job_id is None
        and row.created_at >= (job.finished_at or job.created_at)
    ):
        # A version edited by hand after the job failed (REV-007) is newer than the failure.
        return None
    return job.error or ("the job was cancelled" if job.status == "cancelled" else "the job failed")


def _overlay_entries(
    loaded: _Loaded,
    plan: shot_plans.SceneEntry,
    clock: take_timings.TakeClock | None,
    jobs: dict[str, Job],
    rows: dict[str, ShotGraphicBrief],
) -> list[OverlayEntry]:
    """The overlays of a scene and where the brief of each stands."""
    scene_id = plan.item["id"]
    refusal = _overlay_refusal(loaded, scene_id) if plan.overlays else None
    entries: list[OverlayEntry] = []
    for overlay in plan.overlays:
        row = rows.get(shot_key(scene_id, overlay.overlay_id))
        job = jobs.get(overlay_job_key(scene_id, overlay.overlay_id))
        active = job is not None and job.status in store.ACTIVE_STATUSES
        later = _later_takes(loaded, overlay)
        material = (
            _overlay_material(overlay, clock, _map_of(plan), later)
            if clock is not None and clock.blocked_reason is None and not isinstance(later, str)
            else None
        )
        reasons = _overlay_out_of_date_reasons(row, material) if row is not None else []
        failure = _failure(job, row)
        status: Status = "none"
        if active:
            status = "writing"
        elif row is not None:
            status = "out_of_date" if reasons else "ready"
        elif failure is not None:
            status = "failed"
        # A joined overlay also reads the takes of the scenes it runs on into (VIS-004).
        blocked = refusal or (later if isinstance(later, str) else None)
        if blocked is None and active:
            blocked = BEING_WRITTEN_MESSAGE
        entries.append(
            OverlayEntry(
                overlay=overlay,
                status=status,
                reasons=reasons,
                context=material.context if material is not None else None,
                row=row,
                beat_times=beat_times(row),
                job=job,
                last_error=failure,
                can_run=blocked is None,
                blocked_reason=blocked,
                material=material,
            )
        )
    return entries


async def _build(
    session: AsyncSession, project: Project, loaded: _Loaded
) -> ShotGraphicBriefsState:
    wanted = graphic_theme.wanted(project)
    if not wanted:
        return ShotGraphicBriefsState(
            entries=[], blocked_reason=graphic_theme.OFF_MESSAGE, wanted=False
        )
    jobs = await _newest_jobs(session, project.id)
    rows = await _newest_rows(session, project.id)
    overlay_rows = await _newest_rows(session, project.id, TARGET_OVERLAY)

    entries: list[SceneEntry] = []
    for plan in loaded.plans.entries:
        scene_id = plan.item["id"]
        refusal = _refusal(loaded, scene_id)
        clock = loaded.clocks.get(scene_id)
        shots: list[ShotEntry] = []
        for shot in plan.content["shots"] if plan.content is not None else []:
            if not is_graphic_shot(shot):
                continue
            key = shot_key(scene_id, shot["id"])
            row = rows.get(key)
            job = jobs.get(key)
            active = job is not None and job.status in store.ACTIVE_STATUSES
            if shot["id"] in plan.hidden_shot_ids and row is None and not active:
                # A graphic overlay or footage covers it completely (FTG-016) and no work was
                # done for it yet: it is not written or drawn. One that has a brief stays.
                continue
            material = (
                _material(shot, clock, _map_of(plan))
                if clock is not None and clock.blocked_reason is None
                else None
            )
            reasons = _out_of_date_reasons(row, material) if row is not None else []
            failure = _failure(job, row)
            status: Status = "none"
            if active:
                status = "writing"
            elif row is not None:
                status = "out_of_date" if reasons else "ready"
            elif failure is not None:
                status = "failed"
            blocked = refusal
            if blocked is None and active:
                blocked = BEING_WRITTEN_MESSAGE
            shots.append(
                ShotEntry(
                    shot=shot,
                    status=status,
                    reasons=reasons,
                    context=material.context if material is not None else None,
                    row=row,
                    beat_times=beat_times(row),
                    job=job,
                    last_error=failure,
                    can_run=blocked is None,
                    blocked_reason=blocked,
                    material=material,
                )
            )
        overlays = _overlay_entries(loaded, plan, clock, jobs, overlay_rows)
        entries.append(
            SceneEntry(item=plan.item, shots=shots, blocked_reason=refusal, overlays=overlays)
        )
    return ShotGraphicBriefsState(entries=entries, blocked_reason=None, wanted=True)


@memoized_state
async def state(session: AsyncSession, project: Project) -> ShotGraphicBriefsState:
    """The graphic shots of the newest plans with where each brief stands. Worked out on every
    read; nothing here is stored.
    """
    return await _build(session, project, await _load(session, project))
