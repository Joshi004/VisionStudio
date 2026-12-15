"""Where footage goes (FTG-004, `Footage_broll_implementation_phases.md` section 4.9).

Footage is real picture laid full screen over the presenter and B-roll shots under the words of a
footage mark, while the narrator keeps talking. The shot plan is not touched: code decides, on
read, from the marks, the pieces the owner chose to show and the timeline of a scene whose plan
is current.

Pure: no I/O, no clock. Times are seconds on the scene's timeline (`scene_timeline`), the same
numbers as `ShotSpan.start_s` and `end_s`.

**Rules** (`place_footage`):

- One **run** for each unbroken stretch of a mark's words in a scene (the caller breaks a run at
  a sound bite's words, as for graphic overlays). A run goes from the middle of the pause before
  its first word to the middle of the pause after its last word (the caller works these out the
  way the cut planner places a cut).
- Footage never covers a drawn shot (graphic, evidence, sound bite), a graphic overlay or a split
  stretch (FT-12): that time is cut out of the run, and each part left is placed on its own. The
  key of a part is `{scene_id}/{first}-{last}`: its first and last word in the scene's take,
  counted from 1. A part with no word in it is dropped.
- A part with a single word, left beside something footage may not cover, gets no footage.
- There is no shortest footage (VIS-002, `Visuals_agent_implementation_phases.md`): a part is on
  screen exactly as long as its words, however short, and every piece of it is shown. What is
  marked is what plays; how short is the visuals agent's and the owner's choice. The only limit is
  physical: a piece is on screen for at least one frame (`floor_s`). A part too short for a frame
  is not placed, and a part too short for a frame per piece shows only its first pieces (the others
  get a note).
- The parts of one mark in a scene share the pieces the owner chose, in order (`_allot`): with
  fewer pieces than parts, each part shows one, going round the list; otherwise each part shows at
  least one and the rest are shared in proportion to the parts' lengths. A part never shows a
  piece twice.
- A part's time is shared out evenly, but a video gets at most its `length_s` and a still piece at
  most `STILL_MAX_S`. Time that a piece cannot use goes to the pieces that still can use it. When
  every piece is full the part ends there and the shot under it shows again.
- A boundary between two pieces moves to the middle of the nearest pause between words when one
  is within `SNAP_S` and a quarter of the even share, and every piece keeps at least half of the
  even share (and a frame) and stays within its own limits.
- The key of a placed piece is `{part key}:{item_key}`. The same words and the same piece keep the
  same key, so a clip is not drawn again when other marks change.

**Whole across a scene cut** (`place_story`, VIS-005). A scene cut is the planner's own boundary,
not the owner's, so a mark's words that run on from one scene into the next are one run:

- The run that ends on a scene's last word and the run of the same mark that starts on the next
  scene's first word are placed as one run in the scene where the words start, when both scenes'
  plans are current. The next scene's words, drawn shots, blocked spans and pauses are laid after
  the scene's end on its timeline, and the cut itself is one more pause a piece boundary may move
  to. A mark over a whole scene joins on both sides.
- So the pieces go on in order across the cut instead of starting again, and one piece may run on
  across it. Their keys count the words on across the takes (the next scene's first word is the
  number after this scene's last), in the scene where the words start.
- A placed piece that reaches into a later scene records its part there (`PieceCarry`); that
  scene's own footage stays off it, as off any graphic overlay.
- When the scene on the other side is not current, each scene's run is placed on its own.
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass, replace
from typing import Final

from app.services import evidence_cards, graphic_overlays, graphic_suggestions

# A boundary between pieces moves to a pause at most this far away, and at most this share of
# the part's even share per piece (VIS-002), so a fast montage keeps its rhythm.
SNAP_S: Final = 0.5
SNAP_REACH_SHARE: Final = 0.25
# A snap keeps every piece at least this share of the even share (VIS-002).
SNAP_FLOOR_SHARE: Final = 0.5
# Added to one frame for the floor of a piece: the edges are kept to a thousandth of a second and
# rounded to whole milliseconds and frames twice on the way to the render, and a piece of exactly
# one frame could lose it there.
FRAME_MARGIN_S: Final = 0.002
# The longest a still piece (image, page, PDF) is on screen: 720 frames at `FPS` (the backend's
# cap on a drawn clip before VIS-004 raised the graphics' cap; footage keeps it), less the spare
# frame a drawn clip has and one frame that rounding the two ends to the frame grid may add.
_STILL_MAX_FRAMES: Final = 720
STILL_MAX_S: Final = (_STILL_MAX_FRAMES - graphic_overlays.SPARE_FRAMES - 1) / (
    graphic_overlays.FPS
)

VIDEO: Final = "video"

NO_ROOM: Final = "no_room"
COVERED: Final = "covered"
SOUNDBITE: Final = "soundbite"
ONE_WORD: Final = "one_word"
UNPLACED_TEXT: Final = {
    NO_ROOM: (
        "There is less than one frame of room for this footage between a graphic, evidence or "
        "sound bite shot and the next."
    ),
    COVERED: (
        "A graphic, evidence or sound bite shot, or a graphic overlay, covers all of these words."
    ),
    SOUNDBITE: graphic_suggestions.SOUNDBITE_REASON,
    ONE_WORD: (
        "Only one word of these words is left beside a graphic, evidence or a sound bite, "
        "so it gets no footage."
    ),
}

LEFT_OUT: Final = "left_out"
CUT_SHORT: Final = "cut_short"
NOTE_TEXT: Final = {
    LEFT_OUT: (
        "There is no room for it: the words are said too fast to show every piece for even "
        "one frame."
    ),
    CUT_SHORT: "A photo, page or PDF is shown for at most 30 seconds, so it is cut short.",
}

_DECIMALS: Final = 3
# Float noise allowed when lengths and times are compared.
_EPSILON: Final = 1e-6


@dataclass(frozen=True)
class Piece:
    """A piece the owner chose to show. `length_s` is how long a video can play, None for a still
    piece."""

    item_key: str
    kind: str
    length_s: float | None

    @property
    def cap_s(self) -> float:
        return self.length_s if self.length_s is not None else STILL_MAX_S


@dataclass(frozen=True)
class WordAt:
    """A word of the scene's take: its position counted from 1 and its times in the scene."""

    number: int
    start_s: float
    end_s: float

    @property
    def middle_s(self) -> float:
        return (self.start_s + self.end_s) / 2


@dataclass(frozen=True)
class Wanted:
    """One run of a mark's words in a scene: the natural times (the middle of the pause before the
    first word and of the pause after the last), the words in it and the pieces to show.
    `trimmed` is true when a sound bite took words out of the mark."""

    scene_id: str
    mark_id: str
    text: str
    pieces: tuple[Piece, ...]
    words: tuple[WordAt, ...]
    start_s: float
    end_s: float
    trimmed: bool = False


@dataclass(frozen=True)
class PieceCarry:
    """The part of a placed piece in a later scene (VIS-005): from `start_s` to `end_s` on that
    scene's timeline, with `offset_s` of the piece already played when that scene starts (0 for a
    piece that starts in it)."""

    scene_id: str
    start_s: float
    end_s: float
    offset_s: float


@dataclass(frozen=True)
class PlacedPiece:
    """One piece on screen from `start_s` to `end_s`, over the shots in `shot_ids` (never a drawn
    shot). `run_key` is the key of its part, `index` its place in the part, from 0. A piece of a
    run across a scene cut (VIS-005) may run on, or lie wholly, past its scene's end on its
    timeline: `carried` are its parts in the later scenes, and `shot_ids` are its own scene's."""

    scene_id: str
    mark_id: str
    run_key: str
    item_key: str
    kind: str
    index: int
    start_s: float
    end_s: float
    shot_ids: tuple[str, ...]
    carried: tuple[PieceCarry, ...] = ()

    @property
    def reaches(self) -> tuple[str, ...]:
        """The later scenes it is on screen in, in order; empty for most pieces."""
        return tuple(carry.scene_id for carry in self.carried)

    def carry_in(self, scene_id: str) -> PieceCarry | None:
        return next((carry for carry in self.carried if carry.scene_id == scene_id), None)

    @property
    def key(self) -> str:
        return f"{self.run_key}:{self.item_key}"

    @property
    def length_s(self) -> float:
        return round(self.end_s - self.start_s, _DECIMALS)


@dataclass(frozen=True)
class Unplaced:
    """Words of a mark that got no footage, and why. `key` is None when no part was left to give
    a key."""

    scene_id: str
    mark_id: str
    text: str
    key: str | None
    code: str

    @property
    def message(self) -> str:
        return UNPLACED_TEXT[self.code]


@dataclass(frozen=True)
class PieceNote:
    """A piece of a mark that is left out or cut short in a scene, and why."""

    scene_id: str
    mark_id: str
    text: str
    item_key: str
    code: str

    @property
    def message(self) -> str:
        return NOTE_TEXT[self.code]


@dataclass(frozen=True)
class Placement:
    pieces: tuple[PlacedPiece, ...]
    unplaced: tuple[Unplaced, ...]
    notes: tuple[PieceNote, ...]


@dataclass(frozen=True)
class _Part:
    run: Wanted
    start_s: float
    end_s: float
    first_word: int
    last_word: int

    @property
    def key(self) -> str:
        return f"{self.run.scene_id}/{self.first_word}-{self.last_word}"


def _r(value: float) -> float:
    return round(value, _DECIMALS)


def _subtract(
    start_s: float, end_s: float, blocked: Sequence[tuple[float, float]]
) -> list[tuple[float, float]]:
    """What is left of `start_s` to `end_s` when the `blocked` spans (sorted by start) are cut
    out."""
    parts: list[tuple[float, float]] = []
    cursor = start_s
    for blocked_start, blocked_end in blocked:
        if blocked_end <= cursor:
            continue
        if blocked_start >= end_s:
            break
        if blocked_start > cursor:
            parts.append((cursor, blocked_start))
        cursor = max(cursor, blocked_end)
        if cursor >= end_s:
            break
    if cursor < end_s:
        parts.append((cursor, end_s))
    return [(first, last) for first, last in parts if last - first > _EPSILON]


def _share(length_s: float, caps: Sequence[float]) -> list[float]:
    """Shares `length_s` evenly, a piece taking at most its cap; what a capped piece cannot use is
    shared out among the others. The sum is `length_s`, or the sum of the caps when that is less."""
    shares = [0.0] * len(caps)
    open_pieces = list(range(len(caps)))
    remaining = length_s
    while open_pieces:
        even = remaining / len(open_pieces)
        full = [index for index in open_pieces if caps[index] <= even + _EPSILON]
        if not full:
            for index in open_pieces:
                shares[index] = even
            break
        for index in full:
            shares[index] = caps[index]
            remaining -= caps[index]
        open_pieces = [index for index in open_pieces if index not in full]
    return shares


def _snap(
    edges: list[float],
    caps: Sequence[float],
    floors: Sequence[float],
    pauses: Sequence[float],
    reach_s: float,
) -> None:
    """Moves each inner boundary in `edges` (the piece `k` runs from `edges[k]` to `edges[k + 1]`)
    to the nearest pause within `reach_s` that keeps both pieces between their floor and their
    cap."""
    for boundary in range(1, len(edges) - 1):
        low = max(edges[boundary - 1] + floors[boundary - 1], edges[boundary + 1] - caps[boundary])
        high = min(edges[boundary + 1] - floors[boundary], edges[boundary - 1] + caps[boundary - 1])
        options = [
            pause
            for pause in pauses
            if abs(pause - edges[boundary]) <= reach_s + _EPSILON
            and low - _EPSILON <= pause <= high + _EPSILON
        ]
        if options:
            edges[boundary] = min(options, key=lambda pause: (abs(pause - edges[boundary]), pause))


def _allot(lengths: Sequence[float], count: int) -> list[list[int]]:
    """Which of a mark's `count` pieces (their places in its list) each of its parts shows, the
    parts in time order with these `lengths` (VIS-002). With no more pieces than parts, one each,
    going round the list. Otherwise every part shows at least one and the rest are shared in
    proportion to the parts' lengths (largest remainder, ties to the earlier part), in order, so
    the pieces run through the parts as one sequence. Pure."""
    parts = len(lengths)
    if parts == 0 or count == 0:
        return [[] for _ in lengths]
    if count <= parts:
        return [[index % count] for index in range(parts)]
    total = sum(lengths)
    quotas = [count * length / total if total > 0 else count / parts for length in lengths]
    counts = [max(1, math.floor(quota + _EPSILON)) for quota in quotas]
    while sum(counts) > count:
        over = [index for index in range(parts) if counts[index] > 1]
        drop = max(over, key=lambda index: (counts[index] - quotas[index], -index))
        counts[drop] -= 1
    while sum(counts) < count:
        add = max(range(parts), key=lambda index: (quotas[index] - counts[index], -index))
        counts[add] += 1
    allotted: list[list[int]] = []
    cursor = 0
    for number in counts:
        allotted.append(list(range(cursor, cursor + number)))
        cursor += number
    return allotted


def _parts(
    run: Wanted, total_s: float, blocked: Sequence[tuple[float, float]], unplaced: list[Unplaced]
) -> list[_Part]:
    """The parts of a run that footage may cover, each with words in it. Adds to `unplaced` why a
    run, or part of it, got none."""
    end_s = min(run.end_s, total_s)
    found: list[_Part] = []
    for start, end in _subtract(run.start_s, end_s, blocked):
        inside = [word.number for word in run.words if start <= word.middle_s < end]
        if inside:
            found.append(_Part(run, start, end, min(inside), max(inside)))
    if not found:
        unplaced.append(Unplaced(run.scene_id, run.mark_id, run.text, None, COVERED))
        return []
    kept: list[_Part] = []
    for part in found:
        words = [word for word in run.words if part.first_word <= word.number <= part.last_word]
        if len(words) == 1 and (run.trimmed or len(words) < len(run.words)):
            unplaced.append(Unplaced(run.scene_id, run.mark_id, run.text, part.key, ONE_WORD))
        else:
            kept.append(part)
    return kept


def place_footage(
    wanted: Sequence[Wanted],
    slots: Sequence[evidence_cards.Slot],
    blocked: Sequence[tuple[float, float]],
    pauses: Sequence[float],
    total_s: float,
    fps: int,
) -> Placement:
    """The footage of one scene, in time order. `slots` are the scene's shots, `blocked` the other
    spans footage may not cover (graphic overlays, split stretches), `pauses` the scene times of
    the middle of each pause between words and `fps` the project's frame rate. Pure."""
    avoid = sorted([(slot.start_s, slot.end_s) for slot in slots if slot.drawn] + list(blocked))
    floor_s = 1 / fps + FRAME_MARGIN_S
    unplaced: list[Unplaced] = []
    parts: list[_Part] = []
    for run in wanted:
        parts.extend(_parts(run, total_s, avoid, unplaced))
    parts.sort(key=lambda part: (part.start_s, part.first_word))

    # The parts of one mark share its pieces (VIS-002). A video shorter than a frame cannot be
    # shown at all.
    by_mark: dict[str, list[int]] = {}
    for number, part in enumerate(parts):
        by_mark.setdefault(part.run.mark_id, []).append(number)
    allotted: dict[int, list[Piece]] = {}
    for numbers in by_mark.values():
        pieces = [piece for piece in parts[numbers[0]].run.pieces if piece.cap_s >= floor_s]
        lengths = [parts[number].end_s - parts[number].start_s for number in numbers]
        for number, places in zip(numbers, _allot(lengths, len(pieces)), strict=True):
            allotted[number] = [pieces[place] for place in places]

    placed: list[PlacedPiece] = []
    shown: dict[str, set[str]] = {}
    cut_short: dict[str, set[str]] = {}
    for number, part in enumerate(parts):
        run = part.run
        chosen = allotted.get(number, [])
        if not chosen:
            continue
        start, end = part.start_s, part.end_s
        length = end - start
        fit = math.floor((length + _EPSILON) / floor_s)
        if fit < 1:
            unplaced.append(Unplaced(run.scene_id, run.mark_id, run.text, part.key, NO_ROOM))
            continue
        chosen = chosen[:fit]
        caps = [piece.cap_s for piece in chosen]
        shares = _share(length, caps)
        filled = sum(shares)
        if filled < length - _EPSILON:
            end = start + filled
            for piece, cap, share in zip(chosen, caps, shares, strict=True):
                if piece.length_s is None and share >= cap - _EPSILON:
                    cut_short.setdefault(run.mark_id, set()).add(piece.item_key)

        edges = [start]
        for share in shares:
            edges.append(edges[-1] + share)
        edges[-1] = end
        even = length / len(chosen)
        least = max(floor_s, SNAP_FLOOR_SHARE * even)
        floors = [min(share, least) for share in shares]
        _snap(edges, caps, floors, pauses, min(SNAP_S, SNAP_REACH_SHARE * even))
        edges = [_r(edge) for edge in edges]

        for index, piece in enumerate(chosen):
            piece_start, piece_end = edges[index], edges[index + 1]
            placed.append(
                PlacedPiece(
                    scene_id=run.scene_id,
                    mark_id=run.mark_id,
                    run_key=part.key,
                    item_key=piece.item_key,
                    kind=piece.kind,
                    index=index,
                    start_s=piece_start,
                    end_s=piece_end,
                    shot_ids=tuple(
                        slot.shot_id
                        for slot in slots
                        if not slot.drawn and slot.start_s < piece_end and slot.end_s > piece_start
                    ),
                )
            )
            shown.setdefault(run.mark_id, set()).add(piece.item_key)

    notes: list[PieceNote] = []
    seen: set[str] = set()
    for run in wanted:
        if run.mark_id in seen or run.mark_id not in shown:
            continue
        seen.add(run.mark_id)
        for piece in run.pieces:
            if piece.item_key not in shown[run.mark_id]:
                notes.append(
                    PieceNote(run.scene_id, run.mark_id, run.text, piece.item_key, LEFT_OUT)
                )
            elif piece.item_key in cut_short.get(run.mark_id, set()):
                notes.append(
                    PieceNote(run.scene_id, run.mark_id, run.text, piece.item_key, CUT_SHORT)
                )
    return Placement(pieces=tuple(placed), unplaced=tuple(unplaced), notes=tuple(notes))


# --- Whole across a scene cut (VIS-005) -------------------------------------------------------


@dataclass(frozen=True)
class SceneRuns:
    """What the footage of one scene is placed from, in story order (VIS-005). `current`: its plan
    is current and its runs were worked out. `blocked` are the spans footage may not cover besides
    its drawn shots (graphic overlays, split stretches, the parts of joined overlays), `pauses` the
    middles of the pauses between its words, `story_start` and `story_end` its place in the story
    text."""

    scene_id: str
    current: bool
    total_s: float
    word_count: int
    story_start: int
    story_end: int
    wanted: tuple[Wanted, ...]
    slots: tuple[evidence_cards.Slot, ...] = ()
    blocked: tuple[tuple[float, float], ...] = ()
    pauses: tuple[float, ...] = ()


@dataclass(frozen=True)
class CarriedPiece:
    """A piece placed in a scene before, as a later scene sees it (VIS-005)."""

    piece: PlacedPiece
    carry: PieceCarry


@dataclass(frozen=True)
class StoryPlacement:
    """The footage of one scene after `place_story`: its own placement (a joined run's pieces are
    in the scene where its words start) and the pieces of scenes before that are on screen in it."""

    placement: Placement
    carried: tuple[CarriedPiece, ...]


def _lead_of(
    scene: SceneRuns, before: SceneRuns | None, mark_id: str, span: tuple[int, int]
) -> Wanted | None:
    """The run of a mark on a scene's first words, when the mark starts in the scene before."""
    if before is None or not (span[0] < scene.story_start and before.story_end > span[0]):
        return None
    for run in scene.wanted:
        if (
            run.mark_id == mark_id
            and run.words
            and run.words[0].number == 1
            and run.start_s <= _EPSILON
        ):
            return run
    return None


def _tail_of(
    scene: SceneRuns, after: SceneRuns | None, mark_id: str, span: tuple[int, int]
) -> Wanted | None:
    """The run of a mark on a scene's last words, when the mark runs on into the scene after."""
    if after is None or not (span[1] > scene.story_end and after.story_start < span[1]):
        return None
    for run in scene.wanted:
        if (
            run.mark_id == mark_id
            and run.words
            and run.words[-1].number == scene.word_count
            and run.end_s >= _r(scene.total_s) - _EPSILON
        ):
            return run
    return None


def _shifted(run: Wanted, seconds: float, words: int) -> tuple[WordAt, ...]:
    """A run's words moved `seconds` later and numbered on after `words` others."""
    return tuple(
        WordAt(word.number + words, word.start_s + seconds, word.end_s + seconds)
        for word in run.words
    )


def place_story(
    scenes: Sequence[SceneRuns], spans: dict[str, tuple[int, int]], fps: int
) -> list[StoryPlacement]:
    """The footage of every scene, in the order of `scenes`, with the runs of a mark across a
    scene cut placed as one (VIS-005). `spans` are the marks' places in the story text, by id. A
    scene that is not current gets nothing. Pure."""
    count = len(scenes)
    # The cuts a mark's runs join across: the run on the last words of scene `index` (`tails`) and
    # the one on the first words of the next (`leads`, keyed by the next scene).
    tails: dict[tuple[int, str], Wanted] = {}
    leads: dict[tuple[int, str], Wanted] = {}
    for index in range(count - 1):
        scene, after = scenes[index], scenes[index + 1]
        if not scene.current or not after.current:
            continue
        for mark_id, span in spans.items():
            tail = _tail_of(scene, after, mark_id, span)
            lead = _lead_of(after, scene, mark_id, span) if tail is not None else None
            if tail is not None and lead is not None:
                tails[(index, mark_id)] = tail
                leads[(index + 1, mark_id)] = lead

    # Each chain becomes one run in the scene where its words start, on that scene's timeline. It
    # runs on through a scene only while that scene's lead is also its tail (a whole scene).
    combined: dict[int, list[Wanted]] = {
        index: list(scene.wanted) for index, scene in enumerate(scenes)
    }
    reach: dict[int, int] = {}  # the last scene the joined runs of a scene reach into
    for (index, mark_id), head in sorted(tails.items(), key=lambda item: item[0]):
        if leads.get((index, mark_id)) is head:
            continue  # the middle of a chain that starts in a scene before
        words = list(head.words)
        end_s = head.end_s
        trimmed = head.trimmed
        seconds = scenes[index].total_s
        word_count = scenes[index].word_count
        cursor = index + 1
        while True:
            lead = leads[(cursor, mark_id)]
            words.extend(_shifted(lead, seconds, word_count))
            end_s = seconds + lead.end_s
            trimmed = trimmed or lead.trimmed
            combined[cursor] = [run for run in combined[cursor] if run is not lead]
            reach[index] = max(reach.get(index, index), cursor)
            if tails.get((cursor, mark_id)) is not lead:
                break
            seconds += scenes[cursor].total_s
            word_count += scenes[cursor].word_count
            cursor += 1
        combined[index] = [
            replace(run, words=tuple(words), end_s=_r(end_s), trimmed=trimmed)
            if run is head
            else run
            for run in combined[index]
        ]

    carried: list[list[CarriedPiece]] = [[] for _ in scenes]
    results: list[StoryPlacement] = []
    for index, scene in enumerate(scenes):
        if not scene.current:
            results.append(StoryPlacement(Placement((), (), ()), tuple(carried[index])))
            continue
        blocked = list(scene.blocked) + [
            (entry.carry.start_s, entry.carry.end_s) for entry in carried[index]
        ]
        pauses = list(scene.pauses)
        total_s = scene.total_s
        last = reach.get(index, index)
        # The scenes a joined run reaches into, laid after this one on its timeline.
        starts: list[tuple[int, float]] = []
        offset = scene.total_s
        for later in range(index + 1, last + 1):
            other = scenes[later]
            starts.append((later, offset))
            pauses.append(offset)  # the cut: a natural place for a piece boundary
            pauses.extend(pause + offset for pause in other.pauses)
            blocked.extend((low + offset, high + offset) for low, high in other.blocked)
            blocked.extend(
                (slot.start_s + offset, slot.end_s + offset) for slot in other.slots if slot.drawn
            )
            offset += other.total_s
            total_s = offset
        placement = place_footage(
            combined[index], scene.slots, blocked, sorted(pauses), total_s, fps
        )
        pieces: list[PlacedPiece] = []
        for piece in placement.pieces:
            carries: list[PieceCarry] = []
            for later, begins in starts:
                ends = begins + scenes[later].total_s
                if piece.end_s <= begins + _EPSILON or piece.start_s >= ends - _EPSILON:
                    continue
                carry = PieceCarry(
                    scene_id=scenes[later].scene_id,
                    start_s=_r(max(0.0, piece.start_s - begins)),
                    end_s=_r(min(piece.end_s, ends) - begins),
                    offset_s=_r(max(0.0, begins - piece.start_s)),
                )
                carries.append(carry)
            placed = replace(piece, carried=tuple(carries)) if carries else piece
            pieces.append(placed)
            for carry in placed.carried:
                carried[next(i for i, _ in starts if scenes[i].scene_id == carry.scene_id)].append(
                    CarriedPiece(placed, carry)
                )
        results.append(
            StoryPlacement(
                Placement(tuple(pieces), placement.unplaced, placement.notes),
                tuple(carried[index]),
            )
        )
    return results
