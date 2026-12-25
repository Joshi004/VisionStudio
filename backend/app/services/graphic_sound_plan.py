"""The sound plan of a graphic (SND-006, `Graphic_sound_implementation_phases.md` §3.4 and
Appendix B.6).

The motion events of a traced graphic (SND-003) say what moves and when. This module decides
which of them make a sound, which sound from the kit, exactly when, how loud and how long, and
records why every other one stays silent. `graphic_sound_track` turns the cues into audio.

**The steps** (B.6):

1. **Eligibility:** silent kinds, loops, small accents, short slides and small textures stay
   silent, each with its reason.
2. **Role and level:** the role an event asks for, and its level against the role's.
3. **List builds:** a tight build gets one sound; otherwise each step is softer and higher, and
   the steps after `LIST_MAX_STEPS` are silent. A build of draws or grows plays its first
   member's texture to the build's end.
4. **Density:** beat events first (SD-12), then the largest first. No accent or swish within
   `ACCENT_SPACING_S` of one already kept, one texture at a time, one count at a time.
5. **Takes:** a round robin per role that never repeats one of the last two, with a little pitch
   and level jitter, seeded (SD-5).
6. **Fit:** where each sound lands and how long it lasts (`Fit`).

**When the kit lacks a role** the plan falls back to the nearest one (`FALLBACKS`) at the wanted
role's level; a role with nothing to fall back to leaves its events silent, and the plan says so.

**Settled here** (B.6 leaves them open; each is marked at its constant): a count's tick roll is a
lane of its own, so it neither blocks nor is blocked by the accents (its ding is an accent); the
tick at the end of a draw or grow, and a count's ding, take an accent's place only when one is
free; takes are dealt in the order the cues play; the level of a fallback is the wanted role's.

**Across a video** (SND-007) `plan_many` plans several graphics placed in story time at once: one
density budget and one round robin per role over all of them, so a shot graphic and an overlay that
overlap compete as one. Each graphic still picks its own beat events, from its own beats. A
graphic is heard only while it is on screen (`GraphicMotion.window` and `hidden`), nothing sounds
in a sound bite (`blocked`), and the evidence sounds hold their accent places (`extra`). A graphic
with no motion events gets one soft tick on its first frame (SD-8). `plan_sounds` is `plan_many`
of one graphic at time 0.

Every number is a named constant: they are the spike's, tuned by eye on ten graphics, and are
starting values for SND-008 to tune. When one changes, `PLAN_VERSION` goes up, and every stored
preview says it is out of date.

Pure: no I/O, no clock. The same events, beats, kit and seed always give the same plan.
"""

from __future__ import annotations

import random
from collections import Counter, defaultdict
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field, replace
from typing import Any, Final

# Raised whenever a rule or a number below changes: stored previews then read as out of date.
PLAN_VERSION: Final = 1
# Raised whenever the way a video's graphics are planned together changes (SND-007): renders
# made before then read as out of date.
RENDER_PLAN_VERSION: Final = 1

# --- Roles and levels (B.6) --------------------------------------------------------------------

# Each role's level against the loudest (thump), from the spike's levels in dBFS (thump −14, pop
# −15, swish −17, swish_short −18, tick −19, ding −19, riser −23, draw −25, shimmer −26). Kit
# takes are level-matched (SND-004), so these are plain offsets.
ROLE_OFFSET_DB: Final[Mapping[str, float]] = {
    "thump": 0.0,
    "pop": -1.0,
    "swish": -3.0,
    "swish_short": -4.0,
    "tick": -5.0,
    "ding": -5.0,
    "riser": -9.0,
    "draw": -11.0,
    "shimmer": -12.0,
}
ROLES: Final = tuple(ROLE_OFFSET_DB)
# The nearest role when the kit has no kept take of one (SND-006 scope).
FALLBACKS: Final[Mapping[str, str]] = {
    "thump": "pop",
    "swish_short": "swish",
    "ding": "tick",
    "shimmer": "draw",
}

# --- Eligibility and role (B.6) ----------------------------------------------------------------

# Accents: a fade or fade_slide under SMALL_FADE_SIG, or any accent under SMALL_ACCENT_SIG, is
# small and silent, unless it leads a list build with at least GROUP_LEAD_SIG.
SMALL_ACCENT_SIG: Final = 0.003
SMALL_FADE_SIG: Final = 0.02
GROUP_LEAD_SIG: Final = 0.006
# A pop, fade or fade_slide this big is a thump; a fade's or fade_slide's thump is softer.
THUMP_SIG: Final = 0.06
THUMP_FADE_DB: Final = -3.0
# A scale_in's pop, and a fade's tick, are softer.
SCALE_IN_DB: Final = -4.0
FADE_TICK_DB: Final = -3.0
# An accent's sound lands this long before its sync frame.
CUE_LEAD_S: Final = 0.004

# Slides: under this share of D (the frame's short side) the move is silent; under TICK_S it is a
# tick, up to SHORT_S a swish_short, longer a swish.
SLIDE_SILENT_SHARE: Final = 0.08
SLIDE_TICK_S: Final = 0.15
SLIDE_SHORT_S: Final = 0.35
# A swish's tail longer than this × the move is faded early.
SWISH_TAIL_SHARE: Final = 1.5
SWISH_TAIL_FADE_S: Final = 0.06

# Draws, grows and swarms: shorter than LENGTH_SHARE × D and under SIG they are small and silent
# (not a swarm).
SMALL_TEXTURE_LENGTH_SHARE: Final = 0.12
SMALL_TEXTURE_SIG: Final = 0.01
# A swarm's shimmer runs for at most this long.
SWARM_MAX_S: Final = 3.0
# A draw or grow ends with a tick this much under the tick level.
END_TICK_DB: Final = -2.0

# Counts: ticks on the digit changes, at most this many a second and this much softer, then a
# ding on the final number. Settled here: the tick roll is a lane of its own (one count at a time).
COUNT_TICKS_PER_S: Final = 15.0
COUNT_TICK_DB: Final = -3.0

# --- List builds (B.6) -------------------------------------------------------------------------

# A build with two members closer than this gets one sound, on its first member.
LIST_ONE_SOUND_FRAMES: Final = 4
# Otherwise each later step is this much softer than the first, and this much higher per step.
LIST_STEP_DB: Final = -6.0
LIST_STEP_CENTS: Final = 40.0
# Steps from this index on (the 7th and later) are silent.
LIST_MAX_STEPS: Final = 6

# --- Density (B.6, SD-12) ----------------------------------------------------------------------

# No accent or swish within this long of one already kept.
ACCENT_SPACING_S: Final = 0.25

# --- In a video (SND-007) ----------------------------------------------------------------------

# A graphic with no motion events (not traced yet, or not a generated component) gets one tick on
# its first frame, this much softer than a tick (SD-8), so no graphic is silent by accident.
FALLBACK_TICK_DB: Final = -3.0
# An accent landing this long or less before a sound bite starts would ring into it: silent too.
BITE_MARGIN_S: Final = 0.25

# --- Takes (B.6) -------------------------------------------------------------------------------

# A take is never one of the last this many of its role.
ROUND_ROBIN_AVOID: Final = 2
# Pitch and level jitter, at most this much either way. A ding is never pitched.
PITCH_JITTER_CENTS: Final = 80.0
LEVEL_JITTER_DB: Final = 1.5
UNPITCHED_ROLES: Final = frozenset({"ding"})

# --- Fit (B.6) ---------------------------------------------------------------------------------

# Textures: a fade in and out, and a shortest length. A texture shorter than its motion loops,
# with this crossfade (applied by the track builder).
TEXTURE_FADE_IN_S: Final = 0.03
TEXTURE_FADE_OUT_S: Final = 0.08
TEXTURE_MIN_S: Final = 0.12
LOOP_CROSSFADE_S: Final = 0.05
# The loudness of a texture follows the drawing speed: FLOOR + (1 − FLOOR) × speed ÷ max speed.
ENVELOPE_FLOOR: Final = 0.3

# --- Families (SND-003) ------------------------------------------------------------------------

SILENT_DETAILS: Final[Mapping[str, str]] = {
    "exit": "Exits stay silent.",
    "pulse": "Pulses are idle motion and stay silent.",
    "fade_slow": "Slow fades stay silent.",
    "draw_long": "Long, slow drawing stays silent.",
}

Envelope = tuple[float, ...]


@dataclass(frozen=True)
class Fit:
    """Where a sound lands and how long it lasts.

    `anchor`: `peak` puts the take's loudest moment (`peak_s`) on the cue's time, `start` its
    beginning, `end` its end (a riser, trimmed from its start). `length_s`: how long the sound
    lasts, None for the whole take; a longer texture loops (`loop`). `tail_s`: the most the sound
    runs after its anchor (a swish's tail). `envelope`: gains spread evenly over the sound.
    """

    anchor: str
    length_s: float | None = None
    loop: bool = False
    fade_in_s: float = 0.0
    fade_out_s: float = 0.0
    tail_s: float | None = None
    envelope: Envelope | None = None

    def out(self) -> dict[str, Any]:
        return {
            "anchor": self.anchor,
            "length_s": self.length_s,
            "loop": self.loop,
            "fade_in_s": self.fade_in_s,
            "fade_out_s": self.fade_out_s,
            "tail_s": self.tail_s,
            "envelope": list(self.envelope) if self.envelope is not None else None,
        }


@dataclass(frozen=True)
class Cue:
    """One sound: a kit take at a time, with its level against the role's, its pitch and fit.

    `role` is the role played; `wanted` the role the event asked for when the kit fell back.
    `part` says which sound of its event it is: `main`, `end_tick`, `count_tick`, `ding`, or
    `fallback` (the tick of a graphic without events, whose `event` is -1). `graphic` is the key of
    the graphic it belongs to in a video plan (`plan_many`), None in one graphic's plan.
    """

    at_s: float
    role: str
    take_id: int
    gain_db: float
    cents: float
    fit: Fit
    event: int
    part: str
    wanted: str | None = None
    graphic: int | None = None

    def out(self) -> dict[str, Any]:
        return {
            "at_s": self.at_s,
            "role": self.role,
            "wanted": self.wanted,
            "take_id": self.take_id,
            "gain_db": self.gain_db,
            "cents": self.cents,
            "event": self.event,
            "part": self.part,
            "fit": self.fit.out(),
            **({"graphic": self.graphic} if self.graphic is not None else {}),
        }


@dataclass(frozen=True)
class Decision:
    """What became of one event: its sounds, or the reason it is silent.

    `reason` is a short code (`silent_kind`, `loop`, `small`, `short_move`, `list_build`,
    `list_tail`, `no_takes`, `density`, `one_texture`, `one_count`, and in a video `off_screen`
    and `sound_bite`); `detail` says it in words.
    `beat` is the beat this event answers when it is that beat's beat event (SD-12).
    """

    event: int
    sounds: tuple[tuple[str, int, str], ...]
    reason: str | None
    detail: str | None
    beat: str | None

    def out(self) -> dict[str, Any]:
        return {
            "event": self.event,
            "sounds": [
                {"role": role, "take_id": take_id, "part": part}
                for role, take_id, part in self.sounds
            ],
            "reason": self.reason,
            "detail": self.detail,
            "beat": self.beat,
        }


@dataclass(frozen=True)
class SoundPlan:
    """The cues of one graphic, what became of each event, and how the kit was used."""

    cues: tuple[Cue, ...]
    decisions: tuple[Decision, ...]
    # Roles the kit lacked, and the role played instead.
    fallbacks: Mapping[str, str]
    # Roles some event asked for that the kit could not give, even by falling back.
    missing: tuple[str, ...]

    @property
    def audible(self) -> int:
        return sum(1 for decision in self.decisions if decision.sounds)

    def out(self) -> dict[str, Any]:
        return {
            "plan_version": PLAN_VERSION,
            "audible": self.audible,
            "cues": [cue.out() for cue in self.cues],
            "decisions": [decision.out() for decision in self.decisions],
            "fallbacks": dict(self.fallbacks),
            "missing": list(self.missing),
        }


@dataclass(frozen=True)
class GraphicMotion:
    """One graphic placed in a video, for `plan_many`.

    `key` names it in the cues (the `shot_graphic` id). `motion` is its stored `motion_events`, or
    None when it has none: it then gets one soft tick on its first frame (SD-8). `beats` are on its
    own clock, as in `plan_sounds`. `offset_s` is the story time of its first frame. Its sounds
    play only while it is on screen: inside `window` (story seconds, None for always) and outside
    every `hidden` span (covered by an overlay, or another drawing of it showing).
    """

    key: int
    motion: Mapping[str, Any] | None
    beats: Mapping[str, int] = field(default_factory=dict)
    offset_s: float = 0.0
    window: tuple[float, float] | None = None
    hidden: tuple[tuple[float, float], ...] = ()

    def visible(self, at_s: float) -> bool:
        if self.window is not None and not (self.window[0] - 1e-9 <= at_s < self.window[1] - 1e-9):
            return False
        return not any(start - 1e-9 <= at_s < end - 1e-9 for start, end in self.hidden)

    def visible_until(self, at_s: float) -> float | None:
        """When the graphic stops being visible after `at_s`, or None when it never does."""
        ends = [self.window[1]] if self.window is not None else []
        ends += [start for start, _ in self.hidden if start > at_s]
        return min(ends) if ends else None


@dataclass(frozen=True)
class GraphicDecisions:
    """What became of the events of one graphic of a video plan. A graphic without events has one
    decision, for its fallback tick, with `event` -1 (`fallback` is then true)."""

    key: int
    decisions: tuple[Decision, ...]
    fallback: bool


@dataclass(frozen=True)
class VideoPlan:
    """The cues of several graphics planned together (SND-007), each cue naming its graphic."""

    cues: tuple[Cue, ...]
    graphics: tuple[GraphicDecisions, ...]
    fallbacks: Mapping[str, str]
    missing: tuple[str, ...]

    @property
    def silent(self) -> dict[str, int]:
        """The number of silent events for each reason."""
        counts = Counter(
            decision.reason
            for graphic in self.graphics
            for decision in graphic.decisions
            if decision.reason is not None
        )
        return dict(sorted(counts.items()))

    @property
    def fallback_ticks(self) -> int:
        return sum(1 for cue in self.cues if cue.part == "fallback")


# --- Candidates --------------------------------------------------------------------------------


@dataclass
class _Sound:
    """A sound an event asks for, before the kit and the density have their say."""

    role: str
    at_s: float
    gain_db: float
    fit: Fit
    part: str
    cents: float = 0.0


@dataclass
class _Candidate:
    """An eligible event: its main sound, the lane it competes in, and its extra sounds."""

    index: int
    sig: float
    start: int
    sync: int
    label: str
    lane: str  # "accent", "texture" or "count"
    main: _Sound
    # The time the main sound takes in its lane: a moment for an accent, a span otherwise.
    span: tuple[float, float]
    # The sync frame in story seconds: the order among events of the same size.
    sync_s: float = 0.0
    # Extra sounds that take an accent's place only when one is free (an end tick, a ding).
    extras: list[_Sound] = field(default_factory=list)
    # Extra sounds of the event's own lane (a count's ticks).
    roll: list[_Sound] = field(default_factory=list)


@dataclass(frozen=True)
class _Silence:
    reason: str
    detail: str


def _number(value: Any, default: float = 0.0) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return default
    return float(value)


def _int(value: Any, default: int = 0) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        return default
    return value


def _envelope(speeds: Any) -> Envelope | None:
    """The loudness that follows the drawing speed, or None when the speeds say nothing."""
    if not isinstance(speeds, list):
        return None
    values = [abs(_number(speed)) for speed in speeds]
    top = max(values, default=0.0)
    if len(values) < 2 or top <= 0:
        return None
    return tuple(round(ENVELOPE_FLOOR + (1 - ENVELOPE_FLOOR) * value / top, 3) for value in values)


def _round(value: float, digits: int = 4) -> float:
    return round(value + 0.0, digits)


class _Planner:
    def __init__(
        self, motion: Mapping[str, Any], beats: Mapping[str, int], offset_s: float = 0.0
    ) -> None:
        events = motion.get("events")
        self.events: list[dict[str, Any]] = (
            [e for e in events if isinstance(e, dict)] if isinstance(events, list) else []
        )
        self.offset_s = offset_s
        self.fps = max(_int(motion.get("fps"), 24), 1)
        width, height = _int(motion.get("width")), _int(motion.get("height"))
        self.short_side = float(min(width, height)) if width > 0 and height > 0 else 1080.0
        self.beats = dict(beats)
        groups: dict[int, list[int]] = defaultdict(list)
        for index, event in enumerate(self.events):
            group = event.get("group")
            if isinstance(group, int) and not isinstance(group, bool):
                groups[group].append(index)
        for members in groups.values():
            members.sort(key=lambda i: (_int(self.events[i].get("group_index")), i))
        self.groups = dict(groups)

    def seconds(self, frame: float) -> float:
        return self.offset_s + frame / self.fps

    # --- Steps 1 to 3: eligibility, role and level, list builds ---------------------------------

    def candidate(self, index: int) -> _Candidate | _Silence:
        event = self.events[index]
        kind = str(event.get("kind", ""))
        family = str(event.get("family", ""))
        if family == "silent":
            return _Silence("silent_kind", SILENT_DETAILS.get(kind, "This motion stays silent."))
        if event.get("loop"):
            return _Silence("loop", "A repeat of a loop: idle motion stays silent.")
        if family == "accent":
            return self._accent(index, event, kind)
        if family == "gesture":
            return self._slide(index, event)
        if kind == "count":
            return self._count(index, event)
        if family == "continuous":
            return self._texture(index, event, kind)
        return _Silence("silent_kind", "This motion stays silent.")

    def _base(self, index: int, event: dict[str, Any], lane: str, main: _Sound) -> _Candidate:
        return _Candidate(
            index=index,
            sig=_number(event.get("sig")),
            start=_int(event.get("start")),
            sync=_int(event.get("sync")),
            label=str(event.get("label", "")),
            lane=lane,
            main=main,
            span=(main.at_s, main.at_s),
            sync_s=self.seconds(_int(event.get("sync"))),
        )

    def _group(self, event: dict[str, Any]) -> list[int]:
        group = event.get("group")
        return self.groups.get(group, []) if isinstance(group, int) else []

    def _accent(self, index: int, event: dict[str, Any], kind: str) -> _Candidate | _Silence:
        sig = _number(event.get("sig"))
        members = self._group(event)
        step = members.index(index) if index in members else None
        leads = step == 0 and sig >= GROUP_LEAD_SIG
        small = sig < SMALL_ACCENT_SIG or (kind in ("fade", "fade_slide") and sig < SMALL_FADE_SIG)
        if small and not leads:
            return _Silence("small", "Too small to be heard: it arrives with what is around it.")

        gain, cents = 0.0, 0.0
        if step is not None:
            starts = sorted(_int(self.events[i].get("start")) for i in members)
            tight = any(
                b - a < LIST_ONE_SOUND_FRAMES for a, b in zip(starts, starts[1:], strict=False)
            )
            if tight and step > 0:
                return _Silence("list_build", "A tight list build: its first step sounds for all.")
            if not tight:
                if step >= LIST_MAX_STEPS:
                    return _Silence(
                        "list_tail",
                        f"Step {step + 1} of a list build: only the first {LIST_MAX_STEPS} sound.",
                    )
                if step > 0:
                    gain, cents = LIST_STEP_DB, LIST_STEP_CENTS * step

        if sig >= THUMP_SIG and kind in ("pop", "fade", "fade_slide"):
            role = "thump"
            gain += THUMP_FADE_DB if kind != "pop" else 0.0
        elif kind in ("pop", "scale_in"):
            role = "pop"
            gain += SCALE_IN_DB if kind == "scale_in" else 0.0
        else:
            role = "tick"
            gain += FADE_TICK_DB if kind == "fade" else 0.0
        at_s = self.seconds(_int(event.get("sync"))) - CUE_LEAD_S
        main = _Sound(role, at_s, gain, Fit("peak"), "main", cents)
        return self._base(index, event, "accent", main)

    def _slide(self, index: int, event: dict[str, Any]) -> _Candidate | _Silence:
        facts = event.get("facts") if isinstance(event.get("facts"), dict) else {}
        distance = _number(facts.get("distance"))
        if distance < SLIDE_SILENT_SHARE * self.short_side:
            return _Silence("short_move", "A short move stays silent.")
        seconds = _number(facts.get("seconds"))
        at_s = self.seconds(_int(event.get("sync"))) - CUE_LEAD_S
        if seconds < SLIDE_TICK_S:
            main = _Sound("tick", at_s, 0.0, Fit("peak"), "main")
        else:
            role = "swish_short" if seconds <= SLIDE_SHORT_S else "swish"
            fit = Fit(
                "peak",
                fade_out_s=SWISH_TAIL_FADE_S,
                tail_s=_round(SWISH_TAIL_SHARE * seconds),
            )
            main = _Sound(role, at_s, 0.0, fit, "main")
        return self._base(index, event, "accent", main)

    def _count(self, index: int, event: dict[str, Any]) -> _Candidate | _Silence:
        facts = event.get("facts") if isinstance(event.get("facts"), dict) else {}
        ticks = facts.get("ticks") if isinstance(facts.get("ticks"), list) else []
        frames = sorted({_int(t) for t in ticks if isinstance(t, int) and not isinstance(t, bool)})
        sync = _int(event.get("sync"))
        ding_s = self.seconds(sync) - CUE_LEAD_S
        main = _Sound("ding", ding_s, 0.0, Fit("peak"), "ding")
        candidate = self._base(index, event, "count", main)
        # The digit changes before the final one tick, at most COUNT_TICKS_PER_S a second.
        spacing = 1.0 / COUNT_TICKS_PER_S
        last: float | None = None
        for frame in frames:
            if frame >= sync:
                break
            at_s = self.seconds(frame) - CUE_LEAD_S
            if last is not None and at_s - last < spacing - 1e-9:
                continue
            candidate.roll.append(_Sound("tick", at_s, COUNT_TICK_DB, Fit("peak"), "count_tick"))
            last = at_s
        start_s = candidate.roll[0].at_s if candidate.roll else ding_s
        candidate.span = (start_s, ding_s)
        # The ding is the count's own accent: it is placed with the roll, not after the others.
        return candidate

    def _texture(self, index: int, event: dict[str, Any], kind: str) -> _Candidate | _Silence:
        box = event.get("box") if isinstance(event.get("box"), list) else []
        longest = max((_number(v) for v in box[2:4]), default=0.0)
        sig = _number(event.get("sig"))
        if (
            kind != "swarm"
            and longest < SMALL_TEXTURE_LENGTH_SHARE * self.short_side
            and sig < SMALL_TEXTURE_SIG
        ):
            return _Silence("small", "Too small to be heard: a short line or a small grow.")
        start, end = _int(event.get("start")), _int(event.get("end"))
        members = self._group(event) if kind != "swarm" else []
        if members:
            if members.index(index) > 0:
                return _Silence("list_build", "A list build: its first member's sound runs on.")
            end = max(end, *(_int(self.events[i].get("end")) for i in members))
        facts = event.get("facts") if isinstance(event.get("facts"), dict) else {}
        envelope = _envelope(facts.get("speeds"))
        start_s, end_s = self.seconds(start), self.seconds(end)
        length = max(end_s - start_s, TEXTURE_MIN_S)
        if kind == "swarm":
            length = min(length, SWARM_MAX_S)
        fades = {"fade_in_s": TEXTURE_FADE_IN_S, "fade_out_s": TEXTURE_FADE_OUT_S}
        if kind == "grow":
            fit = Fit("end", length_s=_round(length), envelope=envelope, **fades)
            main = _Sound("riser", end_s, 0.0, fit, "main")
            span = (end_s - length, end_s)
        else:
            fit = Fit("start", length_s=_round(length), loop=True, envelope=envelope, **fades)
            main = _Sound("shimmer" if kind == "swarm" else "draw", start_s, 0.0, fit, "main")
            span = (start_s, start_s + length)
        candidate = self._base(index, event, "texture", main)
        candidate.span = span
        if kind in ("draw", "grow"):
            tick = _Sound("tick", end_s - CUE_LEAD_S, END_TICK_DB, Fit("peak"), "end_tick")
            candidate.extras.append(tick)
        return candidate

    # --- Step 4: density -------------------------------------------------------------------------

    def beat_events(self, candidates: Mapping[int, _Candidate]) -> dict[str, int]:
        """Each beat's beat event (SD-12): the eligible event whose start is nearest the beat."""
        chosen: dict[str, int] = {}
        for beat_id, frame in sorted(self.beats.items(), key=lambda item: (item[1], item[0])):
            if not candidates:
                break
            best = min(
                candidates.values(),
                key=lambda c: (abs(c.start - frame), -c.sig, c.sync, c.index),
            )
            chosen[beat_id] = best.index
        return chosen


class _Lanes:
    """What is kept so far: accent moments, texture spans and count spans."""

    def __init__(self) -> None:
        self.accents: list[tuple[float, int]] = []
        self.textures: list[tuple[float, float, int]] = []
        self.counts: list[tuple[float, float, int]] = []

    def accent_clash(self, at_s: float) -> int | None:
        for kept, owner in self.accents:
            if abs(kept - at_s) < ACCENT_SPACING_S - 1e-9:
                return owner
        return None

    @staticmethod
    def span_clash(spans: list[tuple[float, float, int]], span: tuple[float, float]) -> int | None:
        for start, end, owner in spans:
            if span[0] < end and span[1] > start:
                return owner
        return None


def plan_sounds(
    motion: Mapping[str, Any],
    beats: Mapping[str, int],
    kit: Mapping[str, Sequence[int]],
    seed: int,
) -> SoundPlan:
    """The sound plan of one graphic.

    `motion` is the stored `motion_events` value (SND-003): `{fps, frames, width, height, events}`.
    `beats` maps each narration beat's id to its frame (`graphic_traces.beats_of`). `kit` maps each
    role to its kept take ids, oldest first (`sound_kit.kept_takes`). `seed` makes the plan's
    choices repeatable: the same project always sounds the same (SD-5).
    """
    cues, decisions, fallbacks, missing = _plan(
        [GraphicMotion(key=0, motion=motion, beats=beats)], kit, seed, (), (), named=False
    )
    return SoundPlan(
        cues=tuple(cues),
        decisions=decisions[0],
        fallbacks=fallbacks,
        missing=missing,
    )


def plan_many(
    graphics: Sequence[GraphicMotion],
    kit: Mapping[str, Sequence[int]],
    seed: int,
    *,
    blocked: Sequence[tuple[float, float]] = (),
    extra: Sequence[float] = (),
) -> VideoPlan:
    """The sound plan of several graphics placed in a video (SND-007, §3.4).

    One density budget and one round robin per role run over every graphic, in story time: every
    graphic's beat events first, then the rest, largest first. `blocked` are the story spans where
    nothing may sound (sound bites); `extra` the story times of the other sound effects (evidence),
    which hold their accent places and are not cues. Each cue names its graphic's key.
    """
    cues, decisions, fallbacks, missing = _plan(graphics, kit, seed, blocked, extra, named=True)
    return VideoPlan(
        cues=tuple(cues),
        graphics=tuple(
            GraphicDecisions(
                key=graphic.key,
                decisions=found,
                fallback=graphic.motion is None,
            )
            for graphic, found in zip(graphics, decisions, strict=True)
        ),
        fallbacks=fallbacks,
        missing=missing,
    )


# A candidate's identity across graphics: (its graphic's place in the list, its event index). The
# fallback tick of a graphic without events has index -1; an evidence sound's place has graphic -1.
_Key = tuple[int, int]

_OFF_SCREEN: Final = _Silence("off_screen", "Not on screen then: covered, cut, or after it ends.")
_IN_BITE: Final = _Silence("sound_bite", "Inside a sound bite: sound bites stay free of effects.")


def _fallback(graphic: GraphicMotion) -> _Candidate:
    """The soft tick on the first frame of a graphic without events (SD-8)."""
    at_s = graphic.offset_s
    main = _Sound("tick", at_s, FALLBACK_TICK_DB, Fit("peak"), "fallback")
    return _Candidate(
        index=-1,
        sig=0.0,
        start=0,
        sync=0,
        label="the first frame of a graphic without motion events",
        lane="accent",
        main=main,
        span=(at_s, at_s),
        sync_s=at_s,
    )


def _in_bite(start: float, end: float, blocked: Sequence[tuple[float, float]]) -> bool:
    return any(start < b_end and end + BITE_MARGIN_S > b_start for b_start, b_end in blocked)


def _screen(
    graphic: GraphicMotion,
    found: _Candidate,
    blocked: Sequence[tuple[float, float]],
) -> _Candidate | _Silence:
    """In a video: a candidate off screen or in a sound bite is silent; a texture is cut where its
    graphic stops being visible, and extra sounds off screen or in a bite are dropped."""
    if not graphic.visible(found.span[0]):
        return _OFF_SCREEN
    if _in_bite(found.span[0], found.span[1], blocked):
        return _IN_BITE
    if found.lane == "texture" and found.main.fit.anchor == "start":
        until = graphic.visible_until(found.span[0])
        if until is not None and until < found.span[1]:
            length = max(until - found.span[0], TEXTURE_MIN_S)
            found.main = replace(found.main, fit=replace(found.main.fit, length_s=_round(length)))
            found.span = (found.span[0], found.span[0] + length)

    def keeps(sound: _Sound) -> bool:
        return graphic.visible(sound.at_s) and not _in_bite(sound.at_s, sound.at_s, blocked)

    found.extras = [sound for sound in found.extras if keeps(sound)]
    found.roll = [sound for sound in found.roll if keeps(sound)]
    return found


def _plan(
    graphics: Sequence[GraphicMotion],
    kit: Mapping[str, Sequence[int]],
    seed: int,
    blocked: Sequence[tuple[float, float]],
    extra: Sequence[float],
    *,
    named: bool,
) -> tuple[list[Cue], list[tuple[Decision, ...]], dict[str, str], tuple[str, ...]]:
    # The role played for each wanted role, or None when the kit cannot give it.
    played: dict[str, str | None] = {}
    fallbacks: dict[str, str] = {}
    missing: set[str] = set()

    def resolve(role: str) -> str | None:
        if role not in played:
            if kit.get(role):
                played[role] = role
            elif (other := FALLBACKS.get(role)) is not None and kit.get(other):
                played[role] = other
            else:
                played[role] = None
        return played[role]

    def use(role: str) -> str | None:
        found = resolve(role)
        if found is None:
            missing.add(role)
        elif found != role:
            fallbacks[role] = found
        return found

    in_video = named
    labels: dict[_Key, str] = {}
    keys_of: list[list[_Key]] = []
    silences: dict[_Key, _Silence] = {}
    candidates: dict[_Key, _Candidate] = {}
    beat_events: dict[_Key, str] = {}
    for g, graphic in enumerate(graphics):
        local: dict[int, _Candidate] = {}
        planner: _Planner | None = None
        if graphic.motion is None:
            found_all: list[tuple[int, _Candidate | _Silence]] = [(-1, _fallback(graphic))]
        else:
            planner = _Planner(graphic.motion, graphic.beats, graphic.offset_s)
            found_all = [(i, planner.candidate(i)) for i in range(len(planner.events))]
        keys_of.append([(g, index) for index, _ in found_all])
        for index, found in found_all:
            key = (g, index)
            labels[key] = (
                str(planner.events[index].get("label", ""))
                if planner is not None
                else found.label
                if isinstance(found, _Candidate)
                else ""
            )
            if isinstance(found, _Candidate) and in_video:
                found = _screen(graphic, found, blocked)
            if isinstance(found, _Silence):
                silences[key] = found
            elif resolve(found.main.role) is None:
                use(found.main.role)
                silences[key] = _Silence(
                    "no_takes", f"The kit has no kept {found.main.role} takes yet."
                )
            else:
                candidates[key] = found
                local[index] = found
        if planner is not None:
            for beat, index in planner.beat_events(local).items():
                beat_events[(g, index)] = beat

    def rank(key: _Key) -> tuple[float, float, _Key]:
        return (-candidates[key].sig, candidates[key].sync_s, key)

    first = sorted(beat_events, key=rank)
    rest = sorted((key for key in candidates if key not in beat_events), key=rank)

    lanes = _Lanes()
    for n, at_s in enumerate(sorted(extra)):
        lanes.accents.append((at_s, (-1, n)))

    def near(owner: _Key) -> str:
        if owner[0] < 0:
            return f"Within {round(ACCENT_SPACING_S * 1000)} ms of an evidence sound."
        return (
            f"Within {round(ACCENT_SPACING_S * 1000)} ms of the sound of "
            f"“{labels[owner]}”, kept before it."
        )

    kept: dict[_Key, list[_Sound]] = {}
    for key in [*first, *rest]:
        candidate = candidates[key]
        sounds: list[_Sound] = []
        if candidate.lane == "accent":
            owner = lanes.accent_clash(candidate.main.at_s)
            if owner is not None:
                silences[key] = _Silence("density", near(owner))
                continue
            lanes.accents.append((candidate.main.at_s, key))
            sounds.append(candidate.main)
        elif candidate.lane == "texture":
            owner = _Lanes.span_clash(lanes.textures, candidate.span)
            if owner is not None:
                silences[key] = _Silence(
                    "one_texture", f"One texture at a time: “{labels[owner]}” plays then."
                )
                continue
            lanes.textures.append((*candidate.span, key))
            sounds.append(candidate.main)
        else:
            owner = _Lanes.span_clash(lanes.counts, candidate.span)
            if owner is not None:
                silences[key] = _Silence(
                    "one_count", f"One count at a time: “{labels[owner]}” counts then."
                )
                continue
            lanes.counts.append((*candidate.span, key))
            if use("tick") is not None:
                sounds.extend(candidate.roll)
            # The ding takes an accent's place only when one is free.
            if (
                lanes.accent_clash(candidate.main.at_s) is None
                and (not in_video or graphics[key[0]].visible(candidate.main.at_s))
                and use("ding") is not None
            ):
                lanes.accents.append((candidate.main.at_s, key))
                sounds.append(candidate.main)
            if not sounds:
                silences[key] = _Silence("no_takes", "The kit has no kept tick takes yet.")
                continue
        for extra_sound in candidate.extras:
            if lanes.accent_clash(extra_sound.at_s) is None and use(extra_sound.role) is not None:
                lanes.accents.append((extra_sound.at_s, key))
                sounds.append(extra_sound)
        use(candidate.main.role)
        kept[key] = sounds

    cues = _deal(
        kept,
        played,
        kit,
        seed,
        (lambda g: graphics[g].key) if named else (lambda g: None),
    )
    by_key: dict[_Key, list[Cue]] = defaultdict(list)
    for (g, _), cue in cues:
        by_key[(g, cue.event)].append(cue)
    decisions: list[tuple[Decision, ...]] = []
    for keys in keys_of:
        found_decisions = []
        for key in keys:
            silence = silences.get(key)
            sounds_out: tuple[tuple[str, int, str], ...] = ()
            if silence is None:
                sounds_out = tuple((cue.role, cue.take_id, cue.part) for cue in by_key[key])
            found_decisions.append(
                Decision(
                    event=key[1],
                    sounds=sounds_out,
                    reason=silence.reason if silence is not None else None,
                    detail=silence.detail if silence is not None else None,
                    beat=beat_events.get(key),
                )
            )
        decisions.append(tuple(found_decisions))
    return (
        [cue for _, cue in cues],
        decisions,
        dict(sorted(fallbacks.items())),
        tuple(sorted(missing)),
    )


_PART_ORDER: Final[Mapping[str, int]] = {
    "count_tick": 0,
    "main": 1,
    "fallback": 1,
    "ding": 2,
    "end_tick": 3,
}


def _deal(
    kept: Mapping[_Key, list[_Sound]],
    played: Mapping[str, str | None],
    kit: Mapping[str, Sequence[int]],
    seed: int,
    graphic_of: Callable[[int], int | None],
) -> list[tuple[_Key, Cue]]:
    """Step 5: a take for every sound, in the order they play. Each role deals round robin from
    its takes, never one of its last ROUND_ROBIN_AVOID, with a little pitch and level jitter."""
    rng = random.Random(seed)
    ordered = sorted(
        ((sound, key) for key, sounds in kept.items() for sound in sounds),
        key=lambda item: (item[0].at_s, item[1], _PART_ORDER.get(item[0].part, 9)),
    )
    recent: dict[str, list[int]] = defaultdict(list)
    cues: list[tuple[_Key, Cue]] = []
    for sound, key in ordered:
        role = played.get(sound.role)
        takes = list(kit.get(role, ())) if role is not None else []
        if role is None or not takes:
            continue
        avoid = recent[role][-min(ROUND_ROBIN_AVOID, len(takes) - 1) :] if len(takes) > 1 else []
        choices = [take for take in takes if take not in avoid] or takes
        take_id = rng.choice(choices)
        recent[role].append(take_id)
        cents = sound.cents
        if role not in UNPITCHED_ROLES:
            cents += rng.uniform(-PITCH_JITTER_CENTS, PITCH_JITTER_CENTS)
        gain = ROLE_OFFSET_DB[sound.role] + sound.gain_db
        gain += rng.uniform(-LEVEL_JITTER_DB, LEVEL_JITTER_DB)
        cues.append(
            (
                key,
                Cue(
                    at_s=_round(max(sound.at_s, 0.0)),
                    role=role,
                    take_id=take_id,
                    gain_db=_round(gain, 2),
                    cents=_round(cents, 1),
                    fit=sound.fit,
                    event=key[1],
                    part=sound.part,
                    wanted=sound.role if role != sound.role else None,
                    graphic=graphic_of(key[0]),
                ),
            )
        )
    return cues
