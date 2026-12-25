"""Following each element of a motion trace across frames (SND-003,
`Graphic_sound_implementation_phases.md` Appendix B.3).

A trace (SND-002, `services/graphic_traces.py`) says, frame by frame, where each element of a drawn
graphic is, how big, how visible, what text it holds and how much of a stroke is drawn. It does not
say which record of one frame is which record of the next: an element mounting earlier in the page
renumbers the paths of the ones after it. This module links the records into tracks, one per
element, which `graphic_motion_events` reads for motion.

**The rules**, in order, for each record of a frame:

1. **Stay put.** A record with the same tag and text as an element of the previous frame, and a box
   within `STAY_PUT_PX` of it, is that element, whatever its path now. A grid of `GRID_CELL_PX`
   cells finds the candidates. When several fit, the closest wins, then the one at the same path.
2. **The path.** A record at the path an element was last seen at is that element, unless their
   texts differ (two texts that both hold digits may differ: that is a counter), or unless, within
   `JUMP_WITHIN_FRAMES` frames, it jumps more than `JUMP_PX` **and** resizes by more than
   `JUMP_RESIZE`. Added in SND-003: a jump where one box holds the other (within `HOLDS_PX`) is not
   refused. That is a container growing or shrinking around its content as children mount, such
   as an SVG group whose box is its dots.
3. **Moved** (added in SND-003; the spike had no such rule). A record that neither stays put nor
   keeps its path is the element of the previous frame that is missing from this one, has the same
   tag, text and size (within `STAY_PUT_PX`), and is nearest, within `MOVED_MAX_SHARE` of the
   frame's short side. A bar that sweeps across a grid while dots mount before it in the page
   changes both its place and its path every few frames; without this it would end and start again
   each time.
4. Otherwise it is a new element.

Pure: no I/O, no clock, and the same frames always give the same tracks.
"""

from __future__ import annotations

import math
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Any, Final

# B.3 rule 1: the most a box may move or resize between two frames and still "stay put".
STAY_PUT_PX: Final = 2
# B.3 rule 1: the cell of the grid that finds stay-put candidates (the cell and its neighbours).
GRID_CELL_PX: Final = 5
# B.3 rule 2: a path match is refused when, within this many frames of the element's last record,
JUMP_WITHIN_FRAMES: Final = 2
# ... its centre moves more than this ...
JUMP_PX: Final = 30
# ... and one side changes by more than this share.
JUMP_RESIZE: Final = 0.25
# Rule 2: the tolerance of "one box holds the other" when a container grows around its content.
HOLDS_PX: Final = 3
# Rule 3 (moved): the farthest, as a share of the frame's short side, an element missing from this
# frame may have moved to a record of its tag, text and size.
MOVED_MAX_SHARE: Final = 0.12


@dataclass(frozen=True)
class TraceHead:
    """The head of a trace: the drawing's size, frame rate and length."""

    width: int
    height: int
    fps: int
    frames: int


@dataclass(frozen=True, slots=True)
class Sample:
    """One element at one frame, read from one trace record (Appendix B.2)."""

    path: str
    tag: str
    # The element's opacity, its parents' included.
    o: float
    x: int
    y: int
    w: int
    h: int
    # Its own text, "" when none.
    text: str
    # The share of a dashed stroke that is drawn (1 − offset ÷ dash), 0 to 1, or None when the
    # element is not a stroke drawn with a dash (Appendix B.4: one number, or two equal numbers).
    reveal: float | None
    # The 31-hash of a shape's `d` or `points`, None for other elements.
    shape: int | None
    # The length of that `d` or `points`, None for other elements.
    shape_len: int | None

    @property
    def cx(self) -> float:
        return self.x + self.w / 2

    @property
    def cy(self) -> float:
        return self.y + self.h / 2


@dataclass
class Track:
    """One element across frames. `samples[i]` is the element at frame `first + i`, None where it
    is not in the trace (gone, or too faint to record)."""

    id: int
    tag: str
    first: int
    samples: list[Sample | None] = field(default_factory=list)

    @property
    def last(self) -> int:
        return self.first + len(self.samples) - 1

    def at(self, frame: int) -> Sample | None:
        index = frame - self.first
        if 0 <= index < len(self.samples):
            return self.samples[index]
        return None

    def latest(self) -> Sample:
        """The element's last record (a track always has one)."""
        sample = self.samples[-1]
        assert sample is not None
        return sample

    def add(self, frame: int, sample: Sample) -> None:
        while self.first + len(self.samples) < frame:
            self.samples.append(None)
        self.samples.append(sample)


# A text on the page at one frame, for naming elements and the "stood before" rule (B.5): the
# text, its box and its opacity.
TextSpot = tuple[str, int, int, int, int, float]


@dataclass
class Tracking:
    """Every element's track, and the texts of every frame."""

    head: TraceHead
    tracks: list[Track]
    texts: list[list[TextSpot]]


def has_digit(text: str) -> bool:
    return any(char.isdigit() for char in text)


def _number(value: Any, default: float = 0.0) -> float:
    if isinstance(value, bool) or not isinstance(value, int | float):
        return default
    return float(value)


def _reveal(record: dict[str, Any]) -> float | None:
    """The drawn share of a stroke drawn with a dash, or None. A dash draws only when it hides and
    reveals the stroke: one number, or two equal numbers. A pattern like `3 16` is decoration."""
    dashes = record.get("da")
    if not isinstance(dashes, list) or not dashes:
        return None
    if len(dashes) > 2 or (len(dashes) == 2 and dashes[0] != dashes[1]):
        return None
    dash = _number(dashes[0])
    if dash <= 0:
        return None
    offset = _number(record.get("do"))
    return min(1.0, max(0.0, 1 - offset / dash))


def sample_of(record: dict[str, Any]) -> Sample:
    """A trace record as a Sample. Missing or odd fields read as empty, never as an error."""
    text = record.get("t")
    shape = record.get("dh")
    shape_len = record.get("dl")
    return Sample(
        path=str(record.get("p", "")),
        tag=str(record.get("g", "")),
        o=_number(record.get("o"), 1.0),
        x=int(_number(record.get("x"))),
        y=int(_number(record.get("y"))),
        w=int(_number(record.get("w"))),
        h=int(_number(record.get("h"))),
        text=text if isinstance(text, str) else "",
        reveal=_reveal(record),
        shape=shape if isinstance(shape, int) and not isinstance(shape, bool) else None,
        shape_len=shape_len
        if isinstance(shape_len, int) and not isinstance(shape_len, bool)
        else None,
    )


def _cell(sample: Sample) -> tuple[int, int]:
    return (sample.x // GRID_CELL_PX, sample.y // GRID_CELL_PX)


def _stay_put(
    sample: Sample,
    grid: dict[tuple[int, int], list[int]],
    previous: dict[int, Sample],
    claimed: dict[int, Sample],
) -> int | None:
    """The element of the previous frame this record stays put on, or None (rule 1)."""
    cx, cy = _cell(sample)
    best: tuple[int, bool, int] | None = None
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for track_id in grid.get((cx + dx, cy + dy), ()):
                if track_id in claimed:
                    continue
                before = previous[track_id]
                if before.tag != sample.tag or before.text != sample.text:
                    continue
                gap = max(
                    abs(before.x - sample.x),
                    abs(before.y - sample.y),
                    abs(before.w - sample.w),
                    abs(before.h - sample.h),
                )
                if gap > STAY_PUT_PX:
                    continue
                score = (gap, before.path != sample.path, track_id)
                if best is None or score < best:
                    best = score
    return best[2] if best is not None else None


def _same_by_path(track: Track, sample: Sample, frame: int) -> bool:
    """Whether a record at a known path is that path's element (rule 2)."""
    before = track.latest()
    if sample.text != before.text and not (has_digit(sample.text) and has_digit(before.text)):
        return False
    if frame - track.last <= JUMP_WITHIN_FRAMES:
        jump = math.hypot(sample.cx - before.cx, sample.cy - before.cy) > JUMP_PX
        resize = (
            max(
                abs(sample.w - before.w) / max(before.w, 1),
                abs(sample.h - before.h) / max(before.h, 1),
            )
            > JUMP_RESIZE
        )
        if jump and resize and not _holds(before, sample) and not _holds(sample, before):
            return False
    return True


def _holds(outer: Sample, inner: Sample) -> bool:
    """Whether `outer`'s box holds `inner`'s, within HOLDS_PX."""
    return (
        inner.x >= outer.x - HOLDS_PX
        and inner.y >= outer.y - HOLDS_PX
        and inner.x + inner.w <= outer.x + outer.w + HOLDS_PX
        and inner.y + inner.h <= outer.y + outer.h + HOLDS_PX
    )


def _moved(
    sample: Sample, missing: list[int], previous: dict[int, Sample], reach: float
) -> int | None:
    """The element of the previous frame, missing from this one, that this record is after a move
    (rule 3), or None."""
    best: tuple[float, int] | None = None
    for track_id in missing:
        before = previous[track_id]
        if before.tag != sample.tag or before.text != sample.text:
            continue
        if abs(before.w - sample.w) > STAY_PUT_PX or abs(before.h - sample.h) > STAY_PUT_PX:
            continue
        distance = math.hypot(sample.cx - before.cx, sample.cy - before.cy)
        if distance > reach:
            continue
        if best is None or (distance, track_id) < best:
            best = (distance, track_id)
    return best[1] if best is not None else None


def follow(head: TraceHead, frames: Iterable[list[dict[str, Any]]]) -> Tracking:
    """Links the records of every frame into tracks (rules 1 to 4). `frames` is read once, in
    order, one frame at a time."""
    reach = MOVED_MAX_SHARE * max(1, min(head.width, head.height))
    tracks: list[Track] = []
    texts: list[list[TextSpot]] = []
    path_owner: dict[str, int] = {}
    previous: dict[int, Sample] = {}
    grid: dict[tuple[int, int], list[int]] = {}

    for frame, records in enumerate(frames):
        samples = [sample_of(record) for record in records if isinstance(record, dict)]
        claimed: dict[int, Sample] = {}

        unmatched: list[Sample] = []
        for sample in samples:
            track_id = _stay_put(sample, grid, previous, claimed)
            if track_id is None:
                unmatched.append(sample)
            else:
                claimed[track_id] = sample

        moved: list[Sample] = []
        for sample in unmatched:
            track_id = path_owner.get(sample.path)
            if (
                track_id is not None
                and track_id not in claimed
                and _same_by_path(tracks[track_id], sample, frame)
            ):
                claimed[track_id] = sample
            else:
                moved.append(sample)

        new: list[Sample] = []
        missing = [track_id for track_id in previous if track_id not in claimed]
        for sample in moved:
            track_id = _moved(sample, missing, previous, reach) if missing else None
            if track_id is None:
                new.append(sample)
            else:
                claimed[track_id] = sample
                missing.remove(track_id)

        for sample in new:
            track = Track(id=len(tracks), tag=sample.tag, first=frame)
            tracks.append(track)
            claimed[track.id] = sample

        next_grid: dict[tuple[int, int], list[int]] = defaultdict(list)
        for track_id in sorted(claimed):
            sample = claimed[track_id]
            tracks[track_id].add(frame, sample)
            path_owner[sample.path] = track_id
            next_grid[_cell(sample)].append(track_id)
        grid = next_grid
        previous = claimed
        texts.append([(s.text, s.x, s.y, s.w, s.h, s.o) for s in samples if s.text])

    return Tracking(head=head, tracks=tracks, texts=texts)
