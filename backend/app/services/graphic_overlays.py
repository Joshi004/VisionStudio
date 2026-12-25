"""Where graphic overlays go (OVL-003, `Graphic_overlays_implementation_phases.md` section 4.2).

A graphic overlay is a graphic the owner asked for (a graphic suggestion), laid full screen over
the shots under the words it covers. The shot plan is not touched: code decides, on read, from the
suggestions and the timeline of a scene whose plan is current.

Pure: no I/O, no clock. Times are seconds on the scene's timeline (`scene_timeline`), the same
numbers as `ShotSpan.start_s` and `end_s`.

**Rules** (`place_overlays`):

- One overlay for each run of words of a suggestion in a scene (`runs`). A sound bite's words are
  taken out of a suggestion (OV-5), so a suggestion it cuts into pieces gives one overlay for each.
- A run starts in the middle of the pause before its first word and ends in the middle of the pause
  after its last word (the caller works these out the way the cut planner places a cut).
- It is cut short where a sound bite shot starts and starts after one that is on screen: no
  overlay is ever drawn over a sound bite shot.
- There is no shortest overlay (VIS-003, `Visuals_agent_implementation_phases.md`): an overlay is
  on screen exactly while its words are said, so a one-word or one-number graphic flashes and
  goes. How long is the visuals agent's and the owner's choice of words. The only limit is
  physical: an overlay shorter than one frame (`FLOOR_S`) is not placed.
- It is at most `MAX_FRAMES` frames long, counted as its graphic is drawn (`clip_frames`: its
  frames plus one spare frame, like a graphic shot). A longer one is not placed: the owner splits
  it.
- Two overlays never overlap: their runs end and start in the middle of the same pause at most.
- The key of an overlay is `{scene_id}/{first}-{last}`: the first and last word in the scene's
  take, counted from 1. Never the suggestion's `g` number, which is renumbered when suggestions
  are added or removed.

**Whole across a scene cut** (`join_at_cuts`, VIS-004). A scene cut is the planner's own
boundary, not the owner's, so a suggestion's words that run on from one scene into the next are
one graphic, drawn once:

- The overlay that ends on a scene's last word joins the one of the same suggestion that starts on
  the next scene's first word, when both scenes' plans are current and neither part meets
  evidence (a split stretch, or drawn full screen over it). A suggestion over a whole scene joins
  on both sides.
- The joined overlay belongs to the scene where its words start. Its key counts its words on
  across the takes (the next scene's first word is the number after this scene's last), and
  `end_s` runs on past the scene's end on its timeline. Each later scene has a `Part` of it.
- While the scene on the other side of the cut is not planned or is out of date, the part waits
  (`WAITING_NEXT`, `WAITING_BEFORE`) instead of being drawn as a half, whose brief and graphic
  would be made again once the scenes join.
- A joined overlay longer than `MAX_FRAMES`, or one whose part meets evidence, stays two overlays,
  one in each scene, with a note (`CutNote`).
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, replace
from typing import Final

from app.services import evidence_cards, graphic_suggestions
from app.services.frame_counts import target_frames

# The most frames and the frame rate of a graphic the motion service draws (`MAX_FRAMES` in
# `motion/src/server/schema.ts`, `graphics_resolve.MAX_FRAMES`, `graphics_lab.FPS`): 180 s
# (VIS-004; it was 720 before).
MAX_FRAMES: Final = 4320
FPS: Final = 24
# The spare frame a drawn clip has (`scene_timeline._GRAPHIC_SPARE_FRAMES`).
SPARE_FRAMES: Final = 1
# An overlay is on screen for at least one frame (VIS-003), plus a little for the rounding of its
# edges to milliseconds and frames on the way to the render (as `footage_placement`).
FLOOR_S: Final = 1 / FPS + 0.002

NO_ROOM: Final = "no_room"
TOO_LONG: Final = "too_long"
SOUNDBITE: Final = "soundbite"
ONE_WORD: Final = "one_word"
# A part of a suggestion that runs on across a scene cut while the scene on the other side is not
# planned or is out of date (VIS-004).
WAITING_NEXT: Final = "waiting_next"
WAITING_BEFORE: Final = "waiting_before"
UNPLACED_TEXT: Final = {
    NO_ROOM: "There is less than one frame of room for this graphic beside a sound bite.",
    TOO_LONG: (
        f"These words take about {MAX_FRAMES // FPS // 60} minutes or more to say: split the "
        "suggestion into shorter ones."
    ),
    SOUNDBITE: graphic_suggestions.SOUNDBITE_REASON,
    ONE_WORD: (
        "Only one word of this suggestion is left beside a sound bite, so it gets no graphic."
    ),
    WAITING_NEXT: (
        "These words run on into the next scene, whose shots are not planned or are out of date. "
        "The graphic waits for that scene, so it is made once, whole."
    ),
    WAITING_BEFORE: (
        "These words start in the scene before, whose shots are not planned or are out of date. "
        "The graphic waits for that scene, so it is made once, whole."
    ),
}

# Why a suggestion's words across a scene cut are drawn as two graphics (VIS-004).
CUT_EVIDENCE: Final = "cut_evidence"
CUT_TOO_LONG: Final = "cut_too_long"
CUT_NOTE_TEXT: Final = {
    CUT_EVIDENCE: (
        "Its words run on across a scene cut, and a part meets evidence, so it is drawn as two "
        "graphics, one in each scene."
    ),
    CUT_TOO_LONG: (
        "Its words run on across a scene cut, and as one graphic it would be too long to draw, so "
        "it is drawn as one graphic in each scene."
    ),
}

_DECIMALS: Final = 3
# Float noise allowed when a length is compared with `FLOOR_S`.
_EPSILON: Final = 1e-6


@dataclass(frozen=True)
class Wanted:
    """One run of words to place: `first_word` to `last_word` of the scene's take (counted from
    1), with the natural times in the scene: the middle of the pause before the first word and of
    the pause after the last."""

    scene_id: str
    suggestion_id: str
    text: str
    first_word: int
    last_word: int
    start_s: float
    end_s: float
    # The owner's note on the suggestion (REV-009), None when there is none.
    note: str | None = None

    @property
    def overlay_id(self) -> str:
        return f"{self.first_word}-{self.last_word}"

    @property
    def key(self) -> str:
        return f"{self.scene_id}/{self.overlay_id}"


@dataclass(frozen=True)
class Part:
    """The part of a joined overlay in a later scene (VIS-004): its words `first_word` to
    `last_word` of that scene's take (counted from 1), from `start_s` (0.0) to `end_s` on that
    scene's timeline, over the shots in `shot_ids`. `offset_s` is how far into the overlay that
    scene starts, and `word_offset` how many of the overlay's words come before it."""

    scene_id: str
    first_word: int
    last_word: int
    start_s: float
    end_s: float
    shot_ids: tuple[str, ...]
    offset_s: float
    word_offset: int


@dataclass(frozen=True)
class Overlay:
    """One placed overlay, from `start_s` to `end_s`, over the shots in `shot_ids` (never a sound
    bite shot). A joined overlay (VIS-004) runs on past its scene's end: `end_s` is on its own
    scene's timeline, `last_word` counts on across the takes, `shot_ids` are its own scene's, and
    `parts` are the later scenes it runs on into."""

    scene_id: str
    suggestion_id: str
    text: str
    first_word: int
    last_word: int
    start_s: float
    end_s: float
    shot_ids: tuple[str, ...]
    # The owner's note on the suggestion (REV-009), given to the overlay's brief writer. None
    # when there is none.
    note: str | None = None
    parts: tuple[Part, ...] = ()

    @property
    def overlay_id(self) -> str:
        return f"{self.first_word}-{self.last_word}"

    @property
    def key(self) -> str:
        return f"{self.scene_id}/{self.overlay_id}"

    @property
    def length_s(self) -> float:
        return round(self.end_s - self.start_s, _DECIMALS)

    @property
    def reaches(self) -> tuple[str, ...]:
        """The later scenes a joined overlay runs on into, in order; empty for any other."""
        return tuple(part.scene_id for part in self.parts)

    def part_in(self, scene_id: str) -> Part | None:
        return next((part for part in self.parts if part.scene_id == scene_id), None)


@dataclass(frozen=True)
class Carried:
    """A joined overlay as a later scene sees it (VIS-004): the overlay, which belongs to the
    scene where its words start, and its part in this scene."""

    overlay: Overlay
    part: Part


@dataclass(frozen=True)
class CutNote:
    """A suggestion whose words run on across a scene cut but are drawn as two graphics, and
    why. `scene_id` is the scene where its words start."""

    scene_id: str
    suggestion_id: str
    text: str
    code: str

    @property
    def message(self) -> str:
        return CUT_NOTE_TEXT[self.code]


@dataclass(frozen=True)
class Unplaced:
    """Words the owner suggested a graphic for that got none, and why. `key` is None when no run
    of words was left to give a key (every word is a sound bite)."""

    scene_id: str
    suggestion_id: str
    text: str
    key: str | None
    code: str

    @property
    def message(self) -> str:
        return UNPLACED_TEXT[self.code]


@dataclass(frozen=True)
class Placement:
    overlays: tuple[Overlay, ...]
    unplaced: tuple[Unplaced, ...]


def _r(value: float) -> float:
    return round(value, _DECIMALS)


def clip_frames(start_s: float, end_s: float) -> int:
    """The frames of the graphic drawn for an overlay from `start_s` to `end_s`: its frames on the
    24 fps grid plus one spare frame, the same count a graphic shot gets
    (`scene_timeline.ShotSpan.clip_frames`). Pure."""
    return target_frames(start_s, end_s, FPS) + SPARE_FRAMES


def runs(words: list[int], soundbite_words: set[int]) -> list[tuple[int, int]]:
    """The unbroken runs of `words` (positions in the take, from 0, in order) as `(first, last)`.
    A run is broken only where a sound bite's word lies between two neighbours; a position that
    is simply missing from `words` (a word of the take the story text did not match) is bridged.
    """
    found: list[tuple[int, int]] = []
    for position in sorted(words):
        if position in soundbite_words:
            continue
        if found and not any(
            between in soundbite_words for between in range(found[-1][1] + 1, position)
        ):
            found[-1] = (found[-1][0], position)
        else:
            found.append((position, position))
    return found


def _bites(slots: list[evidence_cards.Slot]) -> list[tuple[float, float]]:
    return sorted(
        (slot.start_s, slot.end_s) for slot in slots if slot.type == evidence_cards.SOUNDBITE
    )


def _unplaced(wanted: Wanted, code: str) -> Unplaced:
    return Unplaced(wanted.scene_id, wanted.suggestion_id, wanted.text, wanted.key, code)


def place_overlays(
    wanted: list[Wanted], slots: list[evidence_cards.Slot], total_s: float
) -> Placement:
    """The overlays of one scene, in time order. Pure."""
    bites = _bites(slots)
    ordered = sorted(wanted, key=lambda run: (run.start_s, run.first_word))
    overlays: list[Overlay] = []
    unplaced: list[Unplaced] = []
    for run in ordered:
        start = run.start_s
        end = min(run.end_s, total_s)
        for bite_start, bite_end in bites:
            if bite_start <= start < bite_end:
                start = bite_end  # no overlay over a sound bite shot
        later_bites = [bite_start for bite_start, _ in bites if bite_start > start]
        if later_bites and later_bites[0] < end:
            end = later_bites[0]
        if end - start < FLOOR_S - _EPSILON:
            unplaced.append(_unplaced(run, NO_ROOM))
            continue
        start, end = _r(start), _r(end)
        if clip_frames(start, end) > MAX_FRAMES:
            unplaced.append(_unplaced(run, TOO_LONG))
            continue
        overlays.append(
            Overlay(
                scene_id=run.scene_id,
                suggestion_id=run.suggestion_id,
                text=run.text,
                first_word=run.first_word,
                last_word=run.last_word,
                start_s=start,
                end_s=end,
                shot_ids=tuple(
                    slot.shot_id
                    for slot in slots
                    if slot.type != evidence_cards.SOUNDBITE
                    and slot.start_s < end
                    and slot.end_s > start
                ),
                note=run.note,
            )
        )
    return Placement(overlays=tuple(overlays), unplaced=tuple(unplaced))


# --- Whole across a scene cut (VIS-004) -------------------------------------------------------


@dataclass(frozen=True)
class SceneCut:
    """What `join_at_cuts` reads of one scene, in story order. `current`: its plan is current, so
    its overlays are placed (and `total_s` and `word_count` are its timeline's and its take's).
    `story_start` and `story_end` are its place in the story text. `locked` are the keys of its
    overlays that meet evidence (in a split stretch, or drawn full screen over it): they are never
    joined."""

    scene_id: str
    current: bool
    total_s: float
    word_count: int
    story_start: int
    story_end: int
    overlays: tuple[Overlay, ...]
    locked: frozenset[str] = frozenset()


@dataclass(frozen=True)
class Joined:
    """One scene after the join: its own overlays (a joined one in the scene where its words
    start), the joined overlays it shows a part of, the parts that wait for a scene beside it, and
    the suggestions drawn as two graphics across one of its cuts."""

    overlays: tuple[Overlay, ...]
    carried: tuple[Carried, ...]
    waiting: tuple[Unplaced, ...]
    notes: tuple[CutNote, ...]


def _leads(
    scene: SceneCut, before: SceneCut | None, spans: dict[str, tuple[int, int]]
) -> Overlay | None:
    """The overlay on a scene's first words whose suggestion starts in the scene before."""
    if before is None:
        return None
    for overlay in scene.overlays:
        span = spans.get(overlay.suggestion_id)
        if (
            span is not None
            and overlay.first_word == 1
            and overlay.start_s <= _EPSILON
            and span[0] < scene.story_start
            and before.story_end > span[0]
        ):
            return overlay
    return None


def _tails(
    scene: SceneCut, after: SceneCut | None, spans: dict[str, tuple[int, int]]
) -> Overlay | None:
    """The overlay on a scene's last words whose suggestion runs on into the scene after."""
    if after is None:
        return None
    for overlay in scene.overlays:
        span = spans.get(overlay.suggestion_id)
        if (
            span is not None
            and overlay.last_word == scene.word_count
            and overlay.end_s >= _r(scene.total_s) - _EPSILON
            and span[1] > scene.story_end
            and after.story_start < span[1]
        ):
            return overlay
    return None


def _joined(chain: list[tuple[int, Overlay]], scenes: Sequence[SceneCut]) -> Overlay:
    """The overlay that `chain` (each scene's part, in story order) is as one."""
    first_index, first = chain[0]
    offset = scenes[first_index].total_s - first.start_s
    words = scenes[first_index].word_count
    run_on = scenes[first_index].total_s
    parts: list[Part] = []
    for index, overlay in chain[1:]:
        parts.append(
            Part(
                scene_id=overlay.scene_id,
                first_word=overlay.first_word,
                last_word=overlay.last_word,
                start_s=overlay.start_s,
                end_s=overlay.end_s,
                shot_ids=overlay.shot_ids,
                offset_s=_r(offset),
                word_offset=words,
            )
        )
        offset += scenes[index].total_s
        words += scenes[index].word_count
        run_on += scenes[index].total_s
    last_index, last = chain[-1]
    before_last = run_on - scenes[last_index].total_s
    return replace(
        first,
        text=" ".join(overlay.text for _, overlay in chain),
        last_word=parts[-1].word_offset + last.last_word,
        end_s=_r(before_last + last.end_s),
        parts=tuple(parts),
    )


def join_at_cuts(scenes: Sequence[SceneCut], spans: dict[str, tuple[int, int]]) -> list[Joined]:
    """Each scene's overlays with those whose words run on across a scene cut joined (VIS-004),
    in the order of `scenes`. `spans` are the suggestions' places in the story text, by id. Pure.
    """
    count = len(scenes)
    leads: list[Overlay | None] = [None] * count
    tails: list[Overlay | None] = [None] * count
    for index, scene in enumerate(scenes):
        if not scene.current:
            continue
        before = scenes[index - 1] if index > 0 else None
        after = scenes[index + 1] if index + 1 < count else None
        leads[index] = _leads(scene, before, spans)
        tails[index] = _tails(scene, after, spans)

    waiting: list[list[Unplaced]] = [[] for _ in scenes]
    notes: list[list[CutNote]] = [[] for _ in scenes]
    gone: set[str] = set()  # the keys of the overlays that wait or are joined into another
    # Whether the cut after scene `index` joins its tail to the next scene's lead.
    links = [False] * count
    for index in range(count - 1):
        tail, lead = tails[index], leads[index + 1]
        scene, after = scenes[index], scenes[index + 1]
        if tail is not None and not after.current and tail.key not in scene.locked:
            waiting[index].append(_unplaced_overlay(tail, WAITING_NEXT))
            gone.add(tail.key)
        if lead is not None and not scene.current and lead.key not in after.locked:
            waiting[index + 1].append(_unplaced_overlay(lead, WAITING_BEFORE))
            gone.add(lead.key)
        if tail is None or lead is None or tail.suggestion_id != lead.suggestion_id:
            continue
        if tail.key in scene.locked or lead.key in after.locked:
            notes[index].append(
                CutNote(
                    scene.scene_id, tail.suggestion_id, f"{tail.text} {lead.text}", CUT_EVIDENCE
                )
            )
            continue
        links[index] = True

    joined_into: dict[int, list[Overlay]] = {}
    carried: list[list[Carried]] = [[] for _ in scenes]
    index = 0
    while index < count - 1:
        tail = tails[index]
        if not links[index] or tail is None:
            index += 1
            continue
        chain: list[tuple[int, Overlay]] = [(index, tail)]
        cursor = index
        # The chain runs on while the lead of the next scene is also its tail (a whole scene).
        while links[cursor]:
            lead = leads[cursor + 1]
            assert lead is not None
            chain.append((cursor + 1, lead))
            cursor += 1
            if cursor >= count - 1 or tails[cursor] is not lead:
                break
        # The chain's last scene may start another chain with a tail of its own.
        index = cursor
        if any(overlay.key in gone for _, overlay in chain):
            # A part waits for a scene beside the chain: all of it waits, so nothing is drawn as a
            # half.
            for member_index, overlay in chain:
                if overlay.key not in gone:
                    code = WAITING_NEXT if member_index == chain[0][0] else WAITING_BEFORE
                    waiting[member_index].append(_unplaced_overlay(overlay, code))
                    gone.add(overlay.key)
            continue
        whole = _joined(chain, scenes)
        if clip_frames(whole.start_s, whole.end_s) > MAX_FRAMES:
            first_index, first = chain[0]
            notes[first_index].append(
                CutNote(scenes[first_index].scene_id, first.suggestion_id, whole.text, CUT_TOO_LONG)
            )
            continue
        joined_into.setdefault(chain[0][0], []).append(whole)
        gone.add(chain[0][1].key)
        for (member_index, overlay), part in zip(chain[1:], whole.parts, strict=True):
            gone.add(overlay.key)
            carried[member_index].append(Carried(whole, part))

    results: list[Joined] = []
    for index, scene in enumerate(scenes):
        own = [overlay for overlay in scene.overlays if overlay.key not in gone]
        own.extend(joined_into.get(index, []))
        own.sort(key=lambda overlay: (overlay.start_s, overlay.first_word))
        results.append(
            Joined(
                overlays=tuple(own),
                carried=tuple(carried[index]),
                waiting=tuple(waiting[index]),
                notes=tuple(notes[index]),
            )
        )
    return results


def _unplaced_overlay(overlay: Overlay, code: str) -> Unplaced:
    return Unplaced(overlay.scene_id, overlay.suggestion_id, overlay.text, overlay.key, code)
