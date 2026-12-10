"""The motion events of a traced graphic (SND-003, `Graphic_sound_implementation_phases.md` §3.2
and Appendix B.4 to B.6).

A trace (SND-002) records every element of a drawn graphic at every frame. This module turns it
into the moments that matter for sound: "the card pops in at frame 47", "the line draws from 60 to
95", "the dots keep floating (a loop)". SND-006 chooses sounds for them; nothing here makes sound.

**The steps:**

1. **Tracks** (B.3, `graphic_motion_tracks`): each element followed across frames.
2. **Detection** (B.4): per element, its entrances (pop, scale_in, grow, fade_slow, fade_slide,
   fade), exits, slides, grows while visible, pulses, draws (draw, draw_long) and counts; across
   elements, swarms of specks.
3. **Cleaning** (B.5), in order: lost and found, stood before, names, beats, loops, specks,
   children, merges, groups.

Every number is a named constant below, with the rule it comes from. They were tuned by eye on ten
graphics in the spike and are starting values, not standards: when a rule changes, `EVENTS_VERSION`
goes up and every stored trace is worked out again (`graphic_traces.refresh_events`).

**Where the spike's rules left a detail open**, this module decides it (marked *Settled here* at the
constant): the window for the full size when an element lives shorter than it, a pixel of rounding
in "settled", a stroke that arrives hidden, an exit's start, how far a speck must move to count
in a swarm, grows while text changes, and how a count's run, a pulse's return and a draw's run are
read.

Pure: no I/O, no clock, no randomness. The same trace and beats always give the same events.
"""

from __future__ import annotations

import math
import statistics
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, Final

from app.services.graphic_motion_tracks import (
    Sample,
    TraceHead,
    Track,
    Tracking,
    follow,
    has_digit,
)

# Raised whenever a rule or a number below changes: stored events of an older version are worked
# out again from their trace.
EVENTS_VERSION: Final = 1

# --- Sizes and visibility (B.4 symbols) --------------------------------------------------------

# Present: at least this opacity. Visible: at least this.
PRESENT_OPACITY: Final = 0.05
VISIBLE_OPACITY: Final = 0.5
# sig = max(area ÷ frame area, longest side ÷ D × SIG_SIDE_WEIGHT), D the frame's short side.
SIG_SIDE_WEIGHT: Final = 0.02
# Below this sig an element is a speck: it counts only in swarms (B.4, B.5 rule 6).
SPECK_SIG: Final = 0.0012

# --- Entrances (B.4) ---------------------------------------------------------------------------

# An entrance reaches visible within this many frames of its onset, or it is not one.
ENTRANCE_VISIBLE_WITHIN: Final = 30
# Full size: the median size over frames onset + FROM to onset + TO.
FULL_SIZE_FROM: Final = 18
FULL_SIZE_TO: Final = 36
# Settled here: an element present for fewer frames than FULL_SIZE_FROM takes the median of its
# last frames, at most this many.
FULL_SIZE_SHORT_FRAMES: Final = 9
# Arrive: the first frame at this share of full size (the square root of the area share).
ARRIVE_SHARE: Final = 0.9
# A pop or scale_in starts under this share of full size.
SMALL_START_SHARE: Final = 0.85
# A pop overshoots by more than this within OVERSHOOT_WITHIN frames after arriving.
OVERSHOOT_MIN: Final = 0.025
OVERSHOOT_WITHIN: Final = 8
# A grow (entrance) starts with one side under SHORT and the other over LONG of full size.
GROW_SHORT_SIDE: Final = 0.5
GROW_LONG_SIDE: Final = 0.9
# A fade_slow crosses to visible in more than CROSS seconds, or settles in more than SETTLE
# seconds while moving little.
FADE_SLOW_CROSS_S: Final = 0.6
FADE_SLOW_SETTLE_S: Final = 0.9
# Settled: at this share of the final opacity, within SIZE of full size and within POSITION × D
# of the final position.
SETTLE_OPACITY: Final = 0.95
SETTLE_SIZE: Final = 0.02
SETTLE_POSITION: Final = 0.005
# Settled here: boxes are whole pixels, so "within 2 %" allows this much rounding as well.
SETTLE_ROUNDING_PX: Final = 1
# A fade_slide moves more than this × D while fading in.
FADE_SLIDE_MOVE: Final = 0.015
# Settled here: a stroke that arrives with less than this share drawn shows nothing yet. Its
# entrance is not an event: its draw is.
HIDDEN_STROKE_REVEAL: Final = 0.1

# --- Exits (B.4) -------------------------------------------------------------------------------

# An exit was visible within this many frames before it was gone.
EXIT_VISIBLE_WITHIN: Final = 6
# Settled here: an exit's start is looked for at most this many frames back (fading or shrinking).
EXIT_LOOK_BACK: Final = 30

# --- Motion while visible (B.4) ----------------------------------------------------------------

# A slide moves faster than SPEED × D a frame, for at least MIN_FRAMES frames, more than
# DISTANCE × D in all, outside its entrance.
SLIDE_SPEED: Final = 0.004
SLIDE_MIN_FRAMES: Final = 3
SLIDE_MIN_DISTANCE: Final = 0.05
# A grow (visible): one side changes by more than SIDE_CHANGE × D and more than SIDE_SHARE of
# itself, the other by less than OTHER_SHARE, over at least MIN_FRAMES frames. Settled here: not
# while the element's text changes (a counter widens as it counts).
GROW_SIDE_CHANGE: Final = 0.03
GROW_SIDE_SHARE: Final = 0.25
GROW_OTHER_SHARE: Final = 0.10
GROW_MIN_FRAMES: Final = 3
# A pulse: the size rises more than RISE and returns to within RETURN of where it started, in
# under MAX_S seconds.
PULSE_RISE: Final = 0.04
PULSE_RETURN: Final = 0.03
PULSE_MAX_S: Final = 1.2
# A draw: the drawn share of a dashed stroke rises by more than REVEAL_RISE over at least
# MIN_FRAMES rising frames; or a path's shape changes on at least SHAPE_MIN_FRAMES frames in a
# row. Longer than LONG_S seconds it is a draw_long.
DRAW_REVEAL_RISE: Final = 0.30
DRAW_MIN_FRAMES: Final = 3
DRAW_SHAPE_MIN_FRAMES: Final = 4
DRAW_LONG_S: Final = 3.5
# A count: the text changes to text with digits at least MIN_CHANGES times, at most MAX_GAP
# frames apart.
COUNT_MIN_CHANGES: Final = 3
COUNT_MAX_GAP: Final = 3
# A swarm: at least MIN_SPECKS specks appear or move at once, smoothed over SMOOTH_FRAMES frames,
# for at least MIN_FRAMES frames. Settled here: a speck moves when it moves as fast as a slide
# (SLIDE_SPEED); a slow drift of a pixel now and then is idle, not a swarm.
SWARM_MIN_SPECKS: Final = 6
SWARM_SMOOTH_FRAMES: Final = 3
SWARM_MIN_FRAMES: Final = 4

# --- Cleaning (B.5) ----------------------------------------------------------------------------

# Rule 1, lost and found: an exit followed within FRAMES by an entrance of the same label and box
# (within PX) is no event.
LOST_FOUND_FRAMES: Final = 1
LOST_FOUND_PX: Final = 6
# Rule 2, stood before: a one-frame fade where the same text stood within PX, 1 to FRAMES frames
# before, is a path change.
STOOD_BEFORE_FRAMES: Final = 2
STOOD_BEFORE_PX: Final = 10
# Rule 3, names: settled here, a text counts as inside a box with this tolerance.
NAME_INSIDE_PX: Final = 3
# Rule 4, beat: an event starting from BEFORE frames before to AFTER frames after a beat.
BEAT_BEFORE_FRAMES: Final = 3
BEAT_AFTER_FRAMES: Final = 12
# Rule 5, loops: the same kind, label and size (within SIZE_PX; SWARM_SIZE_PX and a count within
# SWARM_COUNT for a swarm), at least MIN_REPEATS times, at least MIN_GAP frames apart on average.
LOOP_MIN_REPEATS: Final = 3
LOOP_SIZE_PX: Final = 12
LOOP_SWARM_SIZE_PX: Final = 40
LOOP_SWARM_COUNT: Final = (0.8, 1.25)
LOOP_MIN_GAP_FRAMES: Final = 8
# Rule 7, children: same family, within FRAMES, inside a bigger event's box (PX tolerance).
CHILD_WITHIN_FRAMES: Final = 2
CHILD_INSIDE_PX: Final = 3
# Rule 8, merges: accents (and slides) within this many frames merge into the largest.
MERGE_WITHIN_FRAMES: Final = 2
# Rule 9, groups: entrances of one family starting at most GAP frames after the previous one, with
# a sig within RATIO × of it.
GROUP_GAP_FRAMES: Final = 10
GROUP_SIG_RATIO: Final = 3.0

# --- Families (B.6) ----------------------------------------------------------------------------

FAMILIES: Final[Mapping[str, str]] = {
    "pop": "accent",
    "scale_in": "accent",
    "fade": "accent",
    "fade_slide": "accent",
    "slide": "gesture",
    "grow": "continuous",
    "draw": "continuous",
    "count": "continuous",
    "swarm": "continuous",
    "exit": "silent",
    "pulse": "silent",
    "fade_slow": "silent",
    "draw_long": "silent",
}
KINDS: Final = tuple(FAMILIES)
# Rule 9's families: list builds are made of accents, of draws, or of grows.
_GROUP_CLASSES: Final[Mapping[str, str]] = {
    "pop": "accent",
    "scale_in": "accent",
    "fade": "accent",
    "fade_slide": "accent",
    "draw": "draw",
    "grow": "grow",
}

Box = tuple[int, int, int, int]


@dataclass
class Event:
    """One motion of one element (or, for a swarm, of many specks)."""

    kind: str
    start: int
    sync: int
    end: int
    box: Box
    sig: float
    tag: str
    # The element's own text, "" when none.
    text: str
    path: str
    facts: dict[str, Any] = field(default_factory=dict)
    # An entrance (B.5 rules 1, 2 and 9), its box on its first frame, and whether it was visible
    # on that frame (a "one-frame fade").
    entrance: bool = False
    first_box: Box | None = None
    one_frame: bool = False
    label: str = ""
    # Whether `label` is a text on the page (rule 3), not a `tag W×H` stand-in.
    named: bool = False
    loop: bool = False
    beat: str | None = None
    group: int | None = None
    group_index: int | None = None
    children: int = 0
    merged: int = 0

    @property
    def family(self) -> str:
        return FAMILIES[self.kind]

    def out(self) -> dict[str, Any]:
        return {
            "kind": self.kind,
            "family": self.family,
            "sync": self.sync,
            "start": self.start,
            "end": self.end,
            "box": list(self.box),
            "sig": round(self.sig, 5),
            "label": self.label,
            "path": self.path,
            "facts": self.facts,
            "loop": self.loop,
            "beat": self.beat,
            "group": self.group,
            "group_index": self.group_index,
            "children": self.children,
            "merged": self.merged,
        }


@dataclass(frozen=True)
class _Frame:
    """The drawing's measures every rule needs."""

    head: TraceHead

    @property
    def short_side(self) -> int:
        return max(1, min(self.head.width, self.head.height))

    @property
    def fps(self) -> int:
        return max(1, self.head.fps)

    def sig(self, w: float, h: float) -> float:
        area = (w * h) / max(1, self.head.width * self.head.height)
        return max(area, max(w, h) / self.short_side * SIG_SIDE_WEIGHT)

    def seconds(self, frames: int) -> float:
        return round(frames / self.fps, 3)


def _present(sample: Sample | None) -> bool:
    return sample is not None and sample.o >= PRESENT_OPACITY


def _visible(sample: Sample | None) -> bool:
    return sample is not None and sample.o >= VISIBLE_OPACITY


def _box(sample: Sample) -> Box:
    return (sample.x, sample.y, sample.w, sample.h)


def _size(sample: Sample) -> float:
    """One number for an element's size: the square root of its area, or its longer side when it
    is a line."""
    area = sample.w * sample.h
    return math.sqrt(area) if area > 0 else float(max(sample.w, sample.h))


def _event(kind: str, frame: _Frame, sample: Sample, **fields: Any) -> Event:
    box = fields.pop("box", _box(sample))
    return Event(
        kind=kind,
        box=box,
        sig=frame.sig(box[2], box[3]),
        tag=sample.tag,
        text=fields.pop("text", sample.text),
        path=sample.path,
        **fields,
    )


# --- Detection -----------------------------------------------------------------------------------


@dataclass
class _Spans:
    """The frames of a track's entrances, onset to settle: no slide, grow or pulse is read there."""

    spans: list[tuple[int, int]] = field(default_factory=list)

    def holds(self, frame: int) -> bool:
        return any(start <= frame <= end for start, end in self.spans)


def _is_onset(track: Track, index: int) -> bool:
    sample = track.samples[index]
    if index == 0:
        # At the graphic's first frame an element that is already visible was there from the
        # cut; one still fading in is arriving.
        return track.first > 0 or not _visible(sample)
    return not _present(track.samples[index - 1])


def _entrance(track: Track, i: int, j: int, frame: _Frame) -> tuple[Event | None, int]:
    """The entrance of a present run `i..j` (indices) of a track, and the index it settles at."""
    samples = track.samples
    run = [s for s in samples[i : j + 1]]
    assert all(s is not None for s in run)
    first_sample = samples[i]
    assert first_sample is not None

    limit = min(j, i + ENTRANCE_VISIBLE_WITHIN)
    cross = next((k for k in range(i, limit + 1) if _visible(samples[k])), None)
    if cross is None:
        return None, j

    lo, hi = i + FULL_SIZE_FROM, min(j, i + FULL_SIZE_TO)
    window = range(lo, hi + 1) if lo <= hi else range(max(i, j - FULL_SIZE_SHORT_FRAMES + 1), j + 1)
    full = [samples[k] for k in window]
    fw = statistics.median(s.w for s in full if s is not None)
    fh = statistics.median(s.h for s in full if s is not None)
    fx = statistics.median(s.x for s in full if s is not None)
    fy = statistics.median(s.y for s in full if s is not None)
    fo = statistics.median(s.o for s in full if s is not None)
    fcx, fcy = fx + fw / 2, fy + fh / 2

    def scale(sample: Sample) -> float:
        if fw * fh > 0:
            return math.sqrt((sample.w * sample.h) / (fw * fh))
        big = max(fw, fh)
        return max(sample.w, sample.h) / big if big > 0 else 1.0

    def settled(sample: Sample) -> bool:
        return (
            sample.o >= SETTLE_OPACITY * fo
            and abs(sample.w - fw) <= SETTLE_SIZE * fw + SETTLE_ROUNDING_PX
            and abs(sample.h - fh) <= SETTLE_SIZE * fh + SETTLE_ROUNDING_PX
            and math.hypot(sample.cx - fcx, sample.cy - fcy)
            <= SETTLE_POSITION * frame.short_side + SETTLE_ROUNDING_PX
        )

    def at(k: int) -> Sample:
        sample = samples[k]
        assert sample is not None
        return sample

    arrive = next((k for k in range(i, j + 1) if scale(at(k)) >= ARRIVE_SHARE), j)
    settle = next((k for k in range(i, j + 1) if settled(at(k))), None)
    settle_index = settle if settle is not None else j

    if first_sample.reveal is not None and first_sample.reveal < HIDDEN_STROKE_REVEAL:
        return None, settle_index

    side_w = first_sample.w / fw if fw > 0 else 1.0
    side_h = first_sample.h / fh if fh > 0 else 1.0
    start_scale = scale(first_sample)
    after = range(arrive + 1, min(j, arrive + OVERSHOOT_WITHIN) + 1)
    overshoot = max((scale(at(k)) for k in after), default=1.0) - 1
    movement = math.hypot(first_sample.cx - fcx, first_sample.cy - fcy)
    little_movement = movement <= FADE_SLIDE_MOVE * frame.short_side
    facts: dict[str, Any] = {}

    if min(side_w, side_h) < GROW_SHORT_SIDE and max(side_w, side_h) > GROW_LONG_SIDE:
        kind, sync = "grow", i
        side = "w" if side_w < side_h else "h"
        facts["side"] = side
        facts["from"] = first_sample.w if side == "w" else first_sample.h
        facts["to"] = round(fw if side == "w" else fh)
    elif start_scale < SMALL_START_SHARE:
        kind = "pop" if overshoot > OVERSHOOT_MIN else "scale_in"
        sync = max(arrive, cross)
        if kind == "pop":
            facts["overshoot"] = round(overshoot, 3)
    elif (cross - i) / frame.fps > FADE_SLOW_CROSS_S or (
        (settle_index - i) / frame.fps > FADE_SLOW_SETTLE_S and little_movement
    ):
        kind, sync = "fade_slow", cross
    elif not little_movement:
        kind, sync = "fade_slide", cross
        facts["distance"] = round(movement)
    else:
        kind, sync = "fade", cross

    end = max(sync, settle_index)
    facts["seconds"] = frame.seconds(end - i)
    box = (round(fx), round(fy), round(fw), round(fh))
    event = _event(
        kind,
        frame,
        at(sync),
        start=track.first + i,
        sync=track.first + sync,
        end=track.first + end,
        box=box,
        facts=facts,
        entrance=True,
        first_box=_box(first_sample),
        one_frame=cross == i,
    )
    return event, settle_index


def _entrances(track: Track, frame: _Frame) -> tuple[list[Event], _Spans]:
    events: list[Event] = []
    spans = _Spans()
    samples = track.samples
    i = 0
    while i < len(samples):
        if _present(samples[i]) and _is_onset(track, i):
            j = i
            while j + 1 < len(samples) and _present(samples[j + 1]):
                j += 1
            event, settle = _entrance(track, i, j, frame)
            spans.spans.append((track.first + i, track.first + settle))
            if event is not None:
                events.append(event)
            i = j + 1
        else:
            i += 1
    return events, spans


def _exits(track: Track, frame: _Frame) -> list[Event]:
    events: list[Event] = []
    samples = track.samples
    for i in range(1, len(samples) + 1):
        before = samples[i - 1]
        if not _present(before) or (i < len(samples) and _present(samples[i])):
            continue
        assert before is not None
        gone_at = track.first + i
        if gone_at >= frame.head.frames:
            continue  # the graphic ends; the element does not leave
        recent = samples[max(0, i - EXIT_VISIBLE_WITHIN) : i]
        if not any(_visible(s) for s in recent):
            continue
        k = i - 1
        while k - 1 >= 0 and (i - 1 - k) < EXIT_LOOK_BACK:
            earlier, later = samples[k - 1], samples[k]
            if earlier is None or later is None:
                break
            if earlier.o > later.o or earlier.w * earlier.h > later.w * later.h:
                k -= 1
            else:
                break
        events.append(
            _event(
                "exit",
                frame,
                before,
                start=track.first + k,
                sync=gone_at,
                end=gone_at,
                facts={"seconds": frame.seconds(gone_at - (track.first + k))},
            )
        )
    return events


def _slides(track: Track, frame: _Frame, spans: _Spans) -> list[Event]:
    events: list[Event] = []
    samples = track.samples
    threshold = SLIDE_SPEED * frame.short_side

    def flush(run: list[tuple[int, float]]) -> None:
        if len(run) < SLIDE_MIN_FRAMES:
            return
        travelled = sum(speed for _, speed in run)
        if travelled <= SLIDE_MIN_DISTANCE * frame.short_side:
            return
        i0, i1 = run[0][0] - 1, run[-1][0]
        fastest = max(run, key=lambda item: item[1])[0]
        a, b, at_sync = samples[i0], samples[i1], samples[fastest]
        assert a is not None and b is not None and at_sync is not None
        events.append(
            _event(
                "slide",
                frame,
                at_sync,
                start=track.first + i0,
                sync=track.first + fastest,
                end=track.first + i1,
                facts={
                    "distance": round(math.hypot(b.cx - a.cx, b.cy - a.cy)),
                    "travelled": round(travelled),
                    "seconds": frame.seconds(i1 - i0),
                    "speeds": [round(speed, 1) for _, speed in run],
                },
            )
        )

    run: list[tuple[int, float]] = []
    for i in range(1, len(samples)):
        a, b = samples[i - 1], samples[i]
        speed = 0.0
        if _visible(a) and _visible(b) and not spans.holds(track.first + i):
            assert a is not None and b is not None
            speed = math.hypot(b.cx - a.cx, b.cy - a.cy)
        if speed > threshold:
            run.append((i, speed))
        else:
            flush(run)
            run = []
    flush(run)
    return events


def _grows(track: Track, frame: _Frame, spans: _Spans) -> list[Event]:
    events: list[Event] = []
    samples = track.samples

    def side_of(sample: Sample, side: str) -> int:
        return sample.w if side == "w" else sample.h

    def flush(run: list[int], side: str) -> None:
        if len(run) < GROW_MIN_FRAMES:
            return
        a, b = samples[run[0] - 1], samples[run[-1]]
        assert a is not None and b is not None
        other = "h" if side == "w" else "w"
        change = side_of(b, side) - side_of(a, side)
        if abs(change) <= GROW_SIDE_CHANGE * frame.short_side:
            return
        if abs(change) <= GROW_SIDE_SHARE * max(side_of(a, side), 1):
            return
        if abs(side_of(b, other) - side_of(a, other)) > GROW_OTHER_SHARE * max(
            side_of(a, other), 1
        ):
            return
        speeds = []
        for i in run:
            before, now = samples[i - 1], samples[i]
            assert before is not None and now is not None
            speeds.append(abs(side_of(now, side) - side_of(before, side)))
        events.append(
            _event(
                "grow",
                frame,
                b,
                start=track.first + run[0] - 1,
                sync=track.first + run[0] - 1,
                end=track.first + run[-1],
                facts={
                    "side": side,
                    "from": side_of(a, side),
                    "to": side_of(b, side),
                    "seconds": frame.seconds(len(run)),
                    "speeds": speeds,
                },
            )
        )

    for side in ("w", "h"):
        run: list[int] = []
        sign = 0
        for i in range(1, len(samples)):
            a, b = samples[i - 1], samples[i]
            step = 0
            if (
                _visible(a)
                and _visible(b)
                and not spans.holds(track.first + i)
                and a is not None
                and b is not None
                and a.text == b.text
            ):
                change = side_of(b, side) - side_of(a, side)
                step = (change > 0) - (change < 0)
            if step != 0 and (sign == 0 or step == sign):
                run.append(i)
                sign = step
            else:
                flush(run, side)
                run = [i] if step != 0 else []
                sign = step
        flush(run, side)
    return events


def _pulses(track: Track, frame: _Frame, spans: _Spans) -> list[Event]:
    events: list[Event] = []
    samples = track.samples
    longest = PULSE_MAX_S * frame.fps

    segments: list[list[int]] = []
    current: list[int] = []
    for i, sample in enumerate(samples):
        if _visible(sample) and not spans.holds(track.first + i):
            current.append(i)
        else:
            if current:
                segments.append(current)
            current = []
    if current:
        segments.append(current)

    for segment in segments:
        seg_samples = [samples[i] for i in segment]
        sizes = [_size(s) for s in seg_samples if s is not None]
        k = 0
        while k < len(sizes) - 1:
            if sizes[k + 1] <= sizes[k]:
                k += 1
                continue
            a = k
            p = k
            while p + 1 < len(sizes) and sizes[p + 1] >= sizes[p]:
                p += 1
            base = sizes[a]
            peak = max(range(a, p + 1), key=lambda q: (sizes[q], -q))
            if base > 0 and sizes[peak] > base * (1 + PULSE_RISE):
                back = next(
                    (
                        q
                        for q in range(peak + 1, len(sizes))
                        if q - a <= longest and abs(sizes[q] - base) <= PULSE_RETURN * base
                    ),
                    None,
                )
                if back is not None:
                    base_sample = seg_samples[a]
                    assert base_sample is not None
                    events.append(
                        _event(
                            "pulse",
                            frame,
                            base_sample,
                            start=track.first + segment[a],
                            sync=track.first + segment[peak],
                            end=track.first + segment[back],
                            facts={
                                "rise": round(sizes[peak] / base - 1, 3),
                                "seconds": frame.seconds(segment[back] - segment[a]),
                            },
                        )
                    )
                    k = back
                    continue
            k = max(p, k + 1)
    return events


def _draws(track: Track, frame: _Frame) -> list[Event]:
    events: list[Event] = []
    samples = track.samples

    def add(run: list[int], facts: dict[str, Any]) -> None:
        i0, i1 = run[0] - 1, run[-1]
        end_sample = samples[i1]
        assert end_sample is not None
        seconds = frame.seconds(i1 - i0)
        kind = "draw_long" if seconds > DRAW_LONG_S else "draw"
        events.append(
            _event(
                kind,
                frame,
                end_sample,
                start=track.first + i0,
                sync=track.first + i0,
                end=track.first + i1,
                facts={"seconds": seconds, **facts},
            )
        )

    # A dashed stroke whose drawn share rises.
    run: list[int] = []

    def flush_reveal() -> None:
        if len(run) < DRAW_MIN_FRAMES:
            return
        a, b = samples[run[0] - 1], samples[run[-1]]
        assert a is not None and b is not None and a.reveal is not None and b.reveal is not None
        if b.reveal - a.reveal <= DRAW_REVEAL_RISE:
            return
        speeds = []
        for i in run:
            before, now = samples[i - 1], samples[i]
            assert before is not None and now is not None
            assert before.reveal is not None and now.reveal is not None
            speeds.append(round(now.reveal - before.reveal, 4))
        add(
            list(run),
            {
                "how": "dash",
                "reveal_from": round(a.reveal, 3),
                "reveal_to": round(b.reveal, 3),
                "speeds": speeds,
            },
        )

    for i in range(1, len(samples)):
        a, b = samples[i - 1], samples[i]
        if (
            a is not None
            and b is not None
            and a.reveal is not None
            and b.reveal is not None
            and b.reveal > a.reveal
        ):
            run.append(i)
        else:
            flush_reveal()
            run = []
    flush_reveal()

    # A path whose shape keeps changing (not a dashed one: its dash says how it draws).
    run = []

    def flush_shape() -> None:
        if len(run) < DRAW_SHAPE_MIN_FRAMES:
            return
        speeds = []
        for i in run:
            before, now = samples[i - 1], samples[i]
            assert before is not None and now is not None
            speeds.append(abs(now.w - before.w) + abs(now.h - before.h))
        if not any(speeds):
            speeds = [1] * len(speeds)
        add(list(run), {"how": "shape", "speeds": speeds})

    for i in range(1, len(samples)):
        a, b = samples[i - 1], samples[i]
        if (
            a is not None
            and b is not None
            and a.reveal is None
            and b.reveal is None
            and a.shape is not None
            and b.shape is not None
            and a.shape != b.shape
        ):
            run.append(i)
        else:
            flush_shape()
            run = []
    flush_shape()
    return events


def _counts(track: Track, frame: _Frame) -> list[Event]:
    events: list[Event] = []
    changes: list[tuple[int, str, str]] = []
    before: str | None = None
    for i, sample in enumerate(track.samples):
        if sample is None:
            continue
        if before is not None and sample.text != before and has_digit(sample.text):
            changes.append((i, before, sample.text))
        before = sample.text

    def flush(run: list[tuple[int, str, str]]) -> None:
        if len(run) < COUNT_MIN_CHANGES:
            return
        last = track.samples[run[-1][0]]
        assert last is not None
        events.append(
            _event(
                "count",
                frame,
                last,
                start=track.first + run[0][0],
                sync=track.first + run[-1][0],
                end=track.first + run[-1][0],
                facts={
                    "ticks": [track.first + i for i, _, _ in run],
                    "from": run[0][1],
                    "to": run[-1][2],
                    "seconds": frame.seconds(run[-1][0] - run[0][0]),
                },
            )
        )

    run: list[tuple[int, str, str]] = []
    for change in changes:
        if run and change[0] - run[-1][0] > COUNT_MAX_GAP:
            flush(run)
            run = []
        run.append(change)
    flush(run)
    return events


def _swarms(tracks: list[Track], frame: _Frame) -> list[Event]:
    """Specks that appear or move at once, across elements (B.4)."""
    total = frame.head.frames
    counts = [0] * total
    members: list[list[int]] = [[] for _ in range(total)]
    boxes: list[list[Box]] = [[] for _ in range(total)]
    threshold = SLIDE_SPEED * frame.short_side
    for track in tracks:
        samples = track.samples
        for i, sample in enumerate(samples):
            if not _present(sample):
                continue
            assert sample is not None
            if frame.sig(sample.w, sample.h) >= SPECK_SIG:
                continue
            at = track.first + i
            if at >= total:
                continue
            before = samples[i - 1] if i > 0 else None
            if _present(before):
                assert before is not None
                active = math.hypot(sample.cx - before.cx, sample.cy - before.cy) >= threshold
            else:
                active = at > 0
            if active:
                counts[at] += 1
                members[at].append(track.id)
                boxes[at].append(_box(sample))

    half = SWARM_SMOOTH_FRAMES // 2
    smoothed = [
        sum(counts[max(0, f - half) : f + half + 1]) / SWARM_SMOOTH_FRAMES for f in range(total)
    ]
    events: list[Event] = []
    f = 0
    while f < total:
        if smoothed[f] < SWARM_MIN_SPECKS:
            f += 1
            continue
        g = f
        while g + 1 < total and smoothed[g + 1] >= SWARM_MIN_SPECKS:
            g += 1
        busy = [k for k in range(f, g + 1) if counts[k] > 0]
        if g - f + 1 >= SWARM_MIN_FRAMES and busy:
            start, end = busy[0], busy[-1]
            all_boxes = [box for k in busy for box in boxes[k]]
            x0 = min(b[0] for b in all_boxes)
            y0 = min(b[1] for b in all_boxes)
            x1 = max(b[0] + b[2] for b in all_boxes)
            y1 = max(b[1] + b[3] for b in all_boxes)
            box = (x0, y0, x1 - x0, y1 - y0)
            specks = len({member for k in busy for member in members[k]})
            events.append(
                Event(
                    kind="swarm",
                    start=start,
                    sync=start,
                    end=end,
                    box=box,
                    sig=frame.sig(box[2], box[3]),
                    tag="swarm",
                    text="",
                    path="",
                    facts={
                        "count": specks,
                        "seconds": frame.seconds(end - start),
                        "speeds": [counts[k] for k in range(start, end + 1)],
                    },
                )
            )
        f = g + 1
    return events


def detect(tracking: Tracking) -> list[Event]:
    """Every raw event of every track, and the swarms (B.4)."""
    frame = _Frame(tracking.head)
    events: list[Event] = []
    for track in tracking.tracks:
        entrances, spans = _entrances(track, frame)
        events.extend(entrances)
        events.extend(_exits(track, frame))
        events.extend(_slides(track, frame, spans))
        events.extend(_grows(track, frame, spans))
        events.extend(_pulses(track, frame, spans))
        events.extend(_draws(track, frame))
        events.extend(_counts(track, frame))
    events.extend(_swarms(tracking.tracks, frame))
    return events


# --- Cleaning ------------------------------------------------------------------------------------


def _near(a: Box, b: Box, px: float) -> bool:
    return all(abs(p - q) <= px for p, q in zip(a, b, strict=True))


def _inside(inner: Box, outer: Box, px: float) -> bool:
    return (
        inner[0] >= outer[0] - px
        and inner[1] >= outer[1] - px
        and inner[0] + inner[2] <= outer[0] + outer[2] + px
        and inner[1] + inner[3] <= outer[1] + outer[3] + px
    )


def _lost_and_found(events: list[Event]) -> list[Event]:
    """Rule 1: an element that blinks out and back in the same place is no event."""
    dropped: set[int] = set()
    entrances = [e for e in events if e.entrance]
    for gone in (e for e in events if e.kind == "exit"):
        for back in entrances:
            if id(back) in dropped:
                continue
            if abs(back.start - gone.sync) > LOST_FOUND_FRAMES:
                continue
            if back.tag != gone.tag or back.text != gone.text:
                continue
            boxes = [b for b in (back.first_box, back.box) if b is not None]
            if any(_near(gone.box, b, LOST_FOUND_PX) for b in boxes):
                dropped.update((id(gone), id(back)))
                break
    return [e for e in events if id(e) not in dropped]


def _stood_before(events: list[Event], tracking: Tracking) -> list[Event]:
    """Rule 2: a text that appears at once where the same text just stood moved paths; it did not
    arrive."""
    kept: list[Event] = []
    for event in events:
        if event.kind == "fade" and event.one_frame and event.text and event.first_box:
            x, y = event.first_box[0], event.first_box[1]
            stood = any(
                text == event.text
                and o >= PRESENT_OPACITY
                and abs(tx - x) <= STOOD_BEFORE_PX
                and abs(ty - y) <= STOOD_BEFORE_PX
                for back in range(1, STOOD_BEFORE_FRAMES + 1)
                if event.start - back >= 0
                for text, tx, ty, _w, _h, o in tracking.texts[event.start - back]
            )
            if stood:
                continue
        kept.append(event)
    return kept


def _name(events: list[Event], tracking: Tracking) -> None:
    """Rule 3: an element without its own text takes the tallest text inside its box."""
    for event in events:
        if event.kind == "swarm":
            event.label = f"swarm of {event.facts.get('count', 0)}"
            continue
        if event.kind == "count":
            event.label = str(event.facts.get("to", event.text))
            event.named = True
            continue
        if event.text:
            event.label, event.named = event.text, True
            continue
        frame = min(max(event.sync, 0), len(tracking.texts) - 1) if tracking.texts else -1
        spots = tracking.texts[frame] if frame >= 0 else []
        inside = [
            (h, text)
            for text, x, y, w, h, o in spots
            if o >= PRESENT_OPACITY and _inside((x, y, w, h), event.box, NAME_INSIDE_PX)
        ]
        if inside:
            tallest = max(inside, key=lambda item: item[0])
            event.label, event.named = tallest[1], True
        else:
            event.label = f"{event.tag} {event.box[2]}x{event.box[3]}"


def _beats(events: list[Event], beats: Mapping[str, int]) -> None:
    """Rule 4: an event that starts just before or after a narration beat belongs to it."""
    ordered = sorted(beats.items(), key=lambda item: (item[1], item[0]))
    for event in events:
        near = [
            (abs(event.start - at), at, beat_id)
            for beat_id, at in ordered
            if at - BEAT_BEFORE_FRAMES <= event.start <= at + BEAT_AFTER_FRAMES
        ]
        if near:
            event.beat = min(near)[2]


def _loops(events: list[Event]) -> None:
    """Rule 5: the same motion of the same thing, over and over, is a loop after its first time,
    unless a repeat lands on a beat."""
    keyed: dict[tuple[str, str], list[Event]] = {}
    for event in sorted(events, key=lambda e: (e.start, e.sync, -e.sig)):
        label = "" if event.kind == "swarm" else (event.label if event.named else event.tag)
        keyed.setdefault((event.kind, label), []).append(event)
    for (kind, _label), members in keyed.items():
        size_px = LOOP_SWARM_SIZE_PX if kind == "swarm" else LOOP_SIZE_PX
        clusters: list[list[Event]] = []
        for event in members:
            for cluster in clusters:
                head = cluster[0]
                if abs(event.box[2] - head.box[2]) > size_px:
                    continue
                if abs(event.box[3] - head.box[3]) > size_px:
                    continue
                if kind == "swarm":
                    ratio = event.facts.get("count", 0) / max(1, head.facts.get("count", 0))
                    if not LOOP_SWARM_COUNT[0] <= ratio <= LOOP_SWARM_COUNT[1]:
                        continue
                cluster.append(event)
                break
            else:
                clusters.append([event])
        for cluster in clusters:
            if len(cluster) < LOOP_MIN_REPEATS:
                continue
            gaps = [b.start - a.start for a, b in zip(cluster, cluster[1:], strict=False)]
            if sum(gaps) / len(gaps) < LOOP_MIN_GAP_FRAMES:
                continue  # closer than that it is a list build
            for repeat in cluster[1:]:
                if repeat.beat is None:
                    repeat.loop = True


def _children(events: list[Event]) -> tuple[list[Event], int]:
    """Rule 7: what moves with its container, inside it, at the same time, is part of it."""
    kept: list[Event] = []
    folded = 0
    for event in sorted(events, key=lambda e: (-e.sig, e.sync, e.start, e.kind, e.path)):
        parents = [
            parent
            for parent in kept
            if parent.family == event.family
            and abs(parent.sync - event.sync) <= CHILD_WITHIN_FRAMES
            and _inside(event.box, parent.box, CHILD_INSIDE_PX)
        ]
        if parents:
            parent = min(parents, key=lambda p: p.sig)
            parent.children += 1 + event.children
            if not parent.named and event.named:
                parent.label, parent.named = event.label, True
            folded += 1
        else:
            kept.append(event)
    return kept, folded


def _merges(events: list[Event]) -> tuple[list[Event], int]:
    """Rule 8: accents a frame or two apart are one moment; so are slides."""
    merged = 0
    kept: list[Event] = []
    for family in ("accent", "gesture"):
        survivors: list[Event] = []
        for event in sorted(
            (e for e in events if e.family == family),
            key=lambda e: (-e.sig, e.sync, e.start, e.kind, e.path),
        ):
            target = next(
                (s for s in survivors if abs(s.sync - event.sync) <= MERGE_WITHIN_FRAMES), None
            )
            if target is None:
                survivors.append(event)
            else:
                target.merged += 1 + event.merged
                target.children += event.children
                merged += 1
        kept.extend(survivors)
    kept.extend(e for e in events if e.family not in ("accent", "gesture"))
    return kept, merged


def _groups(events: list[Event]) -> None:
    """Rule 9: entrances of one family arriving one after another make a list build."""
    chains: list[list[Event]] = []
    for group_class in ("accent", "draw", "grow"):
        members = sorted(
            (e for e in events if _GROUP_CLASSES.get(e.kind) == group_class and not e.loop),
            key=lambda e: (e.start, -e.sig, e.path),
        )
        chain: list[Event] = []
        for event in members:
            if chain:
                before = chain[-1]
                ratio = max(event.sig, before.sig) / max(min(event.sig, before.sig), 1e-9)
                if event.start - before.start <= GROUP_GAP_FRAMES and ratio <= GROUP_SIG_RATIO:
                    chain.append(event)
                    continue
                if len(chain) > 1:
                    chains.append(chain)
            chain = [event]
        if len(chain) > 1:
            chains.append(chain)
    for number, chain in enumerate(sorted(chains, key=lambda c: (c[0].start, c[0].path)), 1):
        for index, event in enumerate(chain):
            event.group, event.group_index = number, index


def clean(
    raw: list[Event], tracking: Tracking, beats: Mapping[str, int]
) -> tuple[list[Event], dict[str, int]]:
    """Rules 1 to 9 of B.5, in order. Returns the events and how many each rule dropped."""
    dropped: dict[str, int] = {}
    events = _lost_and_found(raw)
    dropped["lost_and_found"] = len(raw) - len(events)
    count = len(events)
    events = _stood_before(events, tracking)
    dropped["stood_before"] = count - len(events)
    _name(events, tracking)
    _beats(events, beats)
    _loops(events)
    count = len(events)
    events = [e for e in events if e.kind == "swarm" or e.sig >= SPECK_SIG]
    dropped["specks"] = count - len(events)
    events, dropped["children"] = _children(events)
    events, dropped["merged"] = _merges(events)
    _groups(events)
    events.sort(key=lambda e: (e.sync, -e.sig, e.kind, e.label, e.path))
    return events, dropped


def find_events(
    head: TraceHead, frames: Iterable[list[dict[str, Any]]], beats: Mapping[str, int]
) -> dict[str, Any]:
    """The motion events of one trace: the value stored as an attempt's `motion_events`.

    `frames` is read once, one frame at a time. `beats` maps each narration beat's id to its
    frame on the graphic's own clock (the resolved brief's `beats[id].frame`).
    """
    tracking = follow(head, frames)
    raw = detect(tracking)
    events, dropped = clean(raw, tracking, beats)
    return {
        "fps": head.fps,
        "frames": head.frames,
        "width": head.width,
        "height": head.height,
        "events": [event.out() for event in events],
        "stats": {"tracks": len(tracking.tracks), "raw_events": len(raw), "dropped": dropped},
    }
