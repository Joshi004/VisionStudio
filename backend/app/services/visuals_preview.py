"""The visuals preview (VIS-006, `Visuals_agent_implementation_phases.md` section 4.4).

Before anything is researched, briefed or planned, the visuals agent and the owner need to see
what the evidence claims, footage marks and graphic suggestions of a story will do on screen: one
list in story order with times, and what the app will do with words that two layers share. The
preview answers that from the app's own rules and numbers, so it never disagrees with them.

It reads either the items as stored, or a **draft**: a list for any of the three layers that
replaces the stored one for this preview only. Nothing is stored. A draft is how the agent checks
its work before the owner's checkpoint.

**Times.** Every word of the story gets a time. A scene whose shot plan is current gives its
words the times its timeline plays them at, from where the scene starts in the story, so they are
the app's own. A scene with a timed take but no current plan gives the take's times, laid after the
scene before it. Any other word takes `1 / WORDS_PER_SECOND`
(`footage_rounds.WORDS_PER_SECOND`, the footage brief's estimate). An item runs from its first
word's start to its last word's end; the app adds half of the pause on each side, so real items are
a little longer. `estimated` says when any word of an item has no take.

**Entries**, in story order: each claim (`evidence` or `soundbite`), footage mark (`footage`) and
graphic suggestion (`graphic`), and each run of words that has none (`presenter`: the shot plan
decides what shows there, the presenter or a B-roll shot). `shown_s` is how long an item is
actually on screen: footage is not shown under evidence, a sound bite or a graphic (FT-12), and a
graphic is not shown under a sound bite (SB-008).

**Warnings** are information, never a refusal (VA-1, VA-2): footage hidden under another layer, a
one-word footage or graphic part that gets nothing, graphic suggestions that touch and are stored as
one, items on screen under `BRIEF_S`, a graphic and evidence that share the screen or not
(`split_stretches.MIN_SPLIT_S`), back-to-back evidence that scrolls one page instead of cutting
(`evidence_continuity`) and what stops it, a montage faster than `FAST_PIECE_S` a piece, a sound
bite's script warnings, a claim whose reviewed round shows nothing, and GLM proposals nobody
decided on.

**What it cannot know.** Before a scene is planned, a claim is taken to show on its words, as its
own shot or a card, and footage to show wherever no other layer is. The shot planner decides the
rest: it may draw a graphic shot over a claim's words (the evidence is then a source line on it,
EVD-012, and nothing splits), and an evidence shot may reach past its claim's words. For a scene
whose plan is current, footage is also kept off the plan's drawn shots, as the app does; the
splits still assume a shot or card for each claim, so the shot plans are the truth there.

**Errors** are the hard limits (VA-3): a note or hint over 300 characters, words that are not in
the story (or not whole words, or overlap another item of the same layer), a graphic longer than
the motion service draws, words that cannot be a sound bite, too many items, and a draft for a
layer the project does not have.

The rules work on plain values (`build`); `preview` reads the project and calls them.
"""

from __future__ import annotations

import bisect
import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from typing import Any, Final

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import EvidenceItem, Project
from app.services import (
    evidence_cards,
    evidence_claims,
    evidence_continuity,
    evidence_review,
    evidence_rounds,
    footage_decisions,
    footage_marks,
    footage_rounds,
    graphic_overlays,
    graphic_proposals,
    graphic_suggestions,
    shot_plans,
    speech_synthesis,
    split_stretches,
    take_timings,
    word_timings,
)
from app.services.script_ranges import snap_to_words

WORDS_PER_SECOND: Final = footage_rounds.WORDS_PER_SECOND
# Shorter than this on screen is hard to read: a warning, never a rule (VA-1).
BRIEF_S: Final = 0.5
# A montage faster than this a piece is a flicker more than pictures: a warning.
FAST_PIECE_S: Final = 0.2
# The longest graphic the motion service draws.
GRAPHIC_MAX_S: Final = graphic_overlays.MAX_FRAMES / graphic_overlays.FPS

KIND_EVIDENCE: Final = "evidence"
KIND_SOUNDBITE: Final = "soundbite"
KIND_FOOTAGE: Final = "footage"
KIND_GRAPHIC: Final = "graphic"
KIND_PRESENTER: Final = "presenter"
# Entries that start on the same word are listed in this order.
_KIND_ORDER: Final = {
    KIND_EVIDENCE: 0,
    KIND_SOUNDBITE: 0,
    KIND_GRAPHIC: 1,
    KIND_FOOTAGE: 2,
    KIND_PRESENTER: 3,
}

# Warnings.
FOOTAGE_HIDDEN: Final = "footage_hidden"
FOOTAGE_ONE_WORD: Final = "footage_one_word"
GRAPHIC_HIDDEN: Final = "graphic_hidden"
GRAPHICS_MERGE: Final = "graphics_merge"
TOO_BRIEF: Final = "too_brief"
SPLIT_SCREEN: Final = "split_screen"
GRAPHIC_OVER_EVIDENCE: Final = "graphic_over_evidence"
SCROLL_PAIR: Final = "scroll_pair"
FAST_MONTAGE: Final = "fast_montage"
SOUNDBITE_RULE: Final = "soundbite_rule"
UNDECIDED: Final = "undecided"
NOTHING_SHOWN: Final = "nothing_shown"
# Errors.
NOTE_TOO_LONG: Final = "note_too_long"
WORDS_CHANGED: Final = "words_changed"
OVERLAP: Final = "overlap"
GRAPHIC_TOO_LONG: Final = "graphic_too_long"
NOT_A_SOUNDBITE: Final = "not_a_soundbite"
TOO_MANY: Final = "too_many"
LAYER_OFF: Final = "layer_off"

NO_STORY_MESSAGE: Final = "Save the story before previewing its visuals."

# The shots footage never covers (`evidence_cards.Slot.drawn`).
_DRAWN_TYPES: Final = (evidence_cards.GRAPHIC, evidence_cards.EVIDENCE, evidence_cards.SOUNDBITE)

_WORD = re.compile(r"\S+")
_DECIMALS: Final = 2
# The longest stretch of an item's words quoted in a message.
_QUOTE_WORDS: Final = 8


class VisualsPreviewError(ValueError):
    """The preview cannot be made. The message is meant to be shown to the user."""


# --- What the rules read ------------------------------------------------------------------


@dataclass(frozen=True)
class Claim:
    """An evidence claim that counts. `documents` is the document of its first and of its last
    piece (`kind:key`), when a reviewed round shows evidence for it; None before research.
    `shows` is false when a reviewed round covers the claim and shows nothing for it (nothing was
    found, or the owner showed no piece), so its words show the planned shots."""

    id: str
    start: int
    end: int
    text: str
    hint: str = ""
    soundbite: bool = False
    speaker: str | None = None
    undecided: bool = False
    soundbite_block: str | None = None
    soundbite_warnings: tuple[str, ...] = ()
    documents: tuple[str | None, str | None] | None = None
    shows: bool = True


@dataclass(frozen=True)
class Mark:
    """A footage mark that counts. `pieces` is how many pieces it shows (the owner's choice after
    research, or the draft's plan), or None when not known."""

    id: str
    start: int
    end: int
    text: str
    note: str = ""
    kind_hint: str = footage_marks.KIND_ANY
    undecided: bool = False
    pieces: int | None = None


@dataclass(frozen=True)
class Graphic:
    id: str
    start: int
    end: int
    text: str
    note: str = ""


@dataclass(frozen=True)
class SceneTake:
    """A scene of the story whose take is timed: its place in the story and the take's words in
    order (`{text, start, end}`, seconds). `length_s` is the scene's length, if known.

    A scene whose shot plan is current gives its words on the scene's timeline (the take map's
    times), its timeline's length, and `story_start_s`, where the scene starts in the story;
    otherwise the times are the take's own, and the scene follows the one before it."""

    start: int
    end: int
    text: str
    words: tuple[dict[str, Any], ...]
    length_s: float | None = None
    story_start_s: float | None = None


@dataclass(frozen=True)
class DrawnShot:
    """A shot of a current plan that footage never covers (a graphic, evidence or sound bite shot,
    `evidence_cards.Slot.drawn`), in seconds of the story."""

    start_s: float
    end_s: float
    type: str


@dataclass(frozen=True)
class Problem:
    code: str
    message: str
    ids: tuple[str, ...] = ()


@dataclass(frozen=True)
class Inputs:
    script: str
    claims: tuple[Claim, ...] = ()
    marks: tuple[Mark, ...] = ()
    graphics: tuple[Graphic, ...] = ()
    takes: tuple[SceneTake, ...] = ()
    # Where each scene after the first starts in the story (character positions).
    scene_starts: tuple[int, ...] = ()
    # The drawn shots of the scenes whose plan is current.
    drawn: tuple[DrawnShot, ...] = ()
    # What reading the items found (words changed, overlaps, merges, layers that are off).
    errors: tuple[Problem, ...] = ()
    warnings: tuple[Problem, ...] = ()


# --- What the preview answers -------------------------------------------------------------


@dataclass(frozen=True)
class Entry:
    kind: str
    # None for a `presenter` run.
    id: str | None
    start: int
    end: int
    text: str
    words: int
    start_s: float
    end_s: float
    shown_s: float
    estimated: bool
    # The claim's hint, the mark's or the graphic's note.
    note: str = ""
    speaker: str | None = None
    kind_hint: str | None = None
    pieces: int | None = None
    undecided: bool = False
    # The ids of the items of other layers that share words with this one.
    shares: tuple[str, ...] = ()

    @property
    def length_s(self) -> float:
        return round(self.end_s - self.start_s, _DECIMALS)


@dataclass(frozen=True)
class Totals:
    words: int
    story_s: float
    estimated: bool
    # Words of the story under each layer. A word may be under more than one.
    evidence_words: int
    soundbite_words: int
    footage_words: int
    graphic_words: int
    presenter_words: int
    # Seconds on screen: footage and graphics as `shown_s`.
    evidence_s: float
    soundbite_s: float
    footage_s: float
    graphic_s: float
    presenter_s: float


@dataclass(frozen=True)
class Preview:
    entries: tuple[Entry, ...]
    warnings: tuple[Problem, ...]
    errors: tuple[Problem, ...]
    totals: Totals
    words_per_second: float = WORDS_PER_SECOND
    # Which layers were read from the draft rather than the store.
    draft: tuple[str, ...] = ()


# --- Words and times ----------------------------------------------------------------------


@dataclass(frozen=True)
class _Time:
    start_s: float
    end_s: float
    estimated: bool


def story_words(script: str) -> list[tuple[int, int]]:
    """Each word of the story as `(start, end)` character positions, in order."""
    return [(match.start(), match.end()) for match in _WORD.finditer(script)]


def _word_range(words: Sequence[tuple[int, int]], start: int, end: int) -> tuple[int, int] | None:
    """The first and last word (positions from 0) that the range `[start, end)` touches."""
    ends = [word_end for _, word_end in words]
    first = bisect.bisect_right(ends, start)
    starts = [word_start for word_start, _ in words]
    last = bisect.bisect_left(starts, end) - 1
    if first > last or first >= len(words):
        return None
    return first, last


def _take_times(
    script: str, words: Sequence[tuple[int, int]], take: SceneTake
) -> tuple[int, int, dict[int, tuple[float, float]], float, float | None] | None:
    """The scene's first and last story word, the take's times of its words (seconds in the take),
    and the take's length. None when the scene is not the story's any more or nothing matched."""
    if script[take.start : take.end] != take.text or not take.words:
        return None
    found = _word_range(words, take.start, take.end)
    if found is None:
        return None
    first, last = found
    entries = [
        {"id": str(index), "start": words[index][0], "end": words[index][1], "text": ""}
        for index in range(first, last + 1)
    ]
    times: dict[int, tuple[float, float]] = {}
    for hit in graphic_suggestions.take_suggestions(take.text, take.start, take.words, entries):
        positions = hit["words"]
        try:
            start_s = float(take.words[min(positions)]["start"])
            end_s = float(take.words[max(positions)]["end"])
        except (KeyError, TypeError, ValueError):
            continue
        times[int(hit["id"])] = (start_s, end_s)
    if not times:
        return None
    length = max(end for _, end in times.values())
    if take.length_s is not None and take.length_s > length:
        length = take.length_s
    return first, last, times, length, take.story_start_s


def word_times(
    script: str, words: Sequence[tuple[int, int]], takes: Sequence[SceneTake] = ()
) -> list[_Time]:
    """A time for every word: the take's when its scene has one, at the scene's place in the story
    when its plan is current and otherwise right after the scene before it; `1 / WORDS_PER_SECOND`
    each for any other word. A word of a timed scene that the take does not say (a heading, say)
    takes no time."""
    step = 1 / WORDS_PER_SECOND
    timed: dict[int, tuple[int, dict[int, tuple[float, float]], float, float | None]] = {}
    for take in takes:
        found = _take_times(script, words, take)
        if found is not None:
            first, last, times, length, story_start_s = found
            timed[first] = (last, times, length, story_start_s)
    result: list[_Time] = []
    clock = 0.0
    index = 0
    while index < len(words):
        if index in timed:
            last, times, length, story_start_s = timed[index]
            offset = previous = clock if story_start_s is None else story_start_s
            for position in range(index, last + 1):
                if position in times:
                    start_s, end_s = times[position]
                    result.append(_Time(offset + start_s, offset + end_s, False))
                    previous = offset + end_s
                else:
                    result.append(_Time(previous, previous, False))
            clock = max(offset + length, previous)
            index = last + 1
            continue
        result.append(_Time(clock, clock + step, True))
        clock += step
        index += 1
    return result


# --- Building the preview -----------------------------------------------------------------


@dataclass
class _Item:
    kind: str
    id: str
    start: int
    end: int
    text: str
    first: int
    last: int
    note: str = ""
    speaker: str | None = None
    kind_hint: str | None = None
    pieces: int | None = None
    undecided: bool = False
    # False for a claim whose reviewed round shows nothing.
    shows: bool = True
    shown: list[tuple[int, int]] = field(default_factory=list)

    @property
    def positions(self) -> range:
        return range(self.first, self.last + 1)


def _runs(positions: Iterable[int]) -> list[tuple[int, int]]:
    """Unbroken runs of word positions, as `(first, last)`."""
    found: list[tuple[int, int]] = []
    for position in sorted(set(positions)):
        if found and position == found[-1][1] + 1:
            found[-1] = (found[-1][0], position)
        else:
            found.append((position, position))
    return found


class _Clock:
    def __init__(self, times: Sequence[_Time]) -> None:
        self.times = times

    def span(self, first: int, last: int) -> float:
        return max(0.0, self.times[last].end_s - self.times[first].start_s)

    def total(self, runs: Iterable[tuple[int, int]]) -> float:
        return float(sum(self.span(first, last) for first, last in runs))

    def estimated(self, first: int, last: int) -> bool:
        return any(self.times[position].estimated for position in range(first, last + 1))


def _s(seconds: float) -> str:
    return f"{seconds:.1f} s"


def _quote(script: str, words: Sequence[tuple[int, int]], first: int, last: int) -> str:
    if last - first + 1 > _QUOTE_WORDS:
        return script[words[first][0] : words[first + _QUOTE_WORDS - 1][1]] + " …"
    return script[words[first][0] : words[last][1]]


def _names(ids: Iterable[str]) -> str:
    unique = list(dict.fromkeys(ids))
    if len(unique) <= 1:
        return "".join(unique)
    return ", ".join(unique[:-1]) + " and " + unique[-1]


def _owners(items: Sequence[_Item], positions: Iterable[int]) -> list[str]:
    wanted = set(positions)
    return [item.id for item in items if wanted.intersection(item.positions)]


def _items(inputs: Inputs, words: Sequence[tuple[int, int]]) -> list[_Item]:
    items: list[_Item] = []
    for claim in inputs.claims:
        found = _word_range(words, claim.start, claim.end)
        if found is not None:
            items.append(
                _Item(
                    KIND_SOUNDBITE if claim.soundbite else KIND_EVIDENCE,
                    claim.id,
                    claim.start,
                    claim.end,
                    claim.text,
                    found[0],
                    found[1],
                    note=claim.hint,
                    speaker=claim.speaker,
                    undecided=claim.undecided,
                    shows=claim.shows,
                )
            )
    for mark in inputs.marks:
        found = _word_range(words, mark.start, mark.end)
        if found is not None:
            items.append(
                _Item(
                    KIND_FOOTAGE,
                    mark.id,
                    mark.start,
                    mark.end,
                    mark.text,
                    found[0],
                    found[1],
                    note=mark.note,
                    kind_hint=mark.kind_hint,
                    pieces=mark.pieces,
                    undecided=mark.undecided,
                )
            )
    for graphic in inputs.graphics:
        found = _word_range(words, graphic.start, graphic.end)
        if found is not None:
            items.append(
                _Item(
                    KIND_GRAPHIC,
                    graphic.id,
                    graphic.start,
                    graphic.end,
                    graphic.text,
                    found[0],
                    found[1],
                    note=graphic.note,
                )
            )
    return items


def _graphic_problems(
    graphic: _Item,
    bites: Sequence[_Item],
    evidence: Sequence[_Item],
    clock: _Clock,
    warnings: list[Problem],
    errors: list[Problem],
) -> set[str]:
    """Where a graphic shows: not under a sound bite (SB-008), where a run of one word left beside
    a sound bite gets nothing (OVL-003), and what happens where it meets evidence (OVL-007).
    Returns the claims it draws split."""
    bite_positions = {position for bite in bites for position in bite.positions}
    under_bite = [position for position in graphic.positions if position in bite_positions]
    runs = _runs(position for position in graphic.positions if position not in bite_positions)
    if under_bite:
        runs = [run for run in runs if run[0] != run[1]]
        owners = _names(_owners(bites, under_bite))
        if runs:
            message = (
                f"{graphic.id}: {len(under_bite)} of its words are {owners}'s sound bite, where "
                "the clip plays, so the graphic shows only on the rest."
            )
        else:
            message = (
                f"{graphic.id} gets no graphic: its words are {owners}'s sound bite (or all but "
                "one of them), and the clip plays there."
            )
        warnings.append(Problem(GRAPHIC_HIDDEN, message, (graphic.id, *_owners(bites, under_bite))))
    graphic.shown = runs
    shown_s = clock.total(runs)
    if runs and shown_s < BRIEF_S:
        warnings.append(
            Problem(
                TOO_BRIEF,
                f"{graphic.id} is on screen about {_s(shown_s)}: very quick to read.",
                (graphic.id,),
            )
        )
    if shown_s > GRAPHIC_MAX_S:
        errors.append(
            Problem(
                GRAPHIC_TOO_LONG,
                f"{graphic.id} takes about {_s(shown_s)}, longer than the "
                f"{GRAPHIC_MAX_S:.0f} s a graphic can be drawn. Split it.",
                (graphic.id,),
            )
        )
    shown = {position for first, last in runs for position in range(first, last + 1)}
    split: set[str] = set()
    for claim in evidence:
        shared = [position for position in claim.positions if position in shown]
        if not shared:
            continue
        shared_s = clock.total(_runs(shared))
        if shared_s >= split_stretches.MIN_SPLIT_S:
            split.add(claim.id)
            message = (
                f"{graphic.id} and {claim.id} share the screen (a split) for about {_s(shared_s)}."
            )
            warnings.append(Problem(SPLIT_SCREEN, message, (graphic.id, claim.id)))
        else:
            message = (
                f"{graphic.id} shares about {_s(shared_s)} with {claim.id}, under the "
                f"{split_stretches.MIN_SPLIT_S:.0f} s a split needs, so the graphic covers "
                f"{claim.id}'s evidence full screen there."
            )
            warnings.append(Problem(GRAPHIC_OVER_EVIDENCE, message, (graphic.id, claim.id)))
    return split


def _footage_problems(
    mark: _Item,
    bites: Sequence[_Item],
    covers: Sequence[_Item],
    drawn: dict[int, str],
    clock: _Clock,
    script: str,
    words: Sequence[tuple[int, int]],
    warnings: list[Problem],
) -> None:
    """Where footage shows: not under evidence, a sound bite, a graphic (FT-12) or a drawn shot of
    a current plan (`drawn`: the shot's type by word). A part of one word left beside something
    footage may not cover gets none (`footage_placement._parts`)."""
    bite_positions = {position for bite in bites for position in bite.positions}
    cover_positions = {position for item in covers for position in item.positions}
    cover_positions |= set(drawn)
    under_bite = [position for position in mark.positions if position in bite_positions]
    hidden = [
        position
        for position in mark.positions
        if position in cover_positions and position not in bite_positions
    ]
    shown: list[tuple[int, int]] = []
    single: list[tuple[int, int]] = []
    for run in _runs(position for position in mark.positions if position not in bite_positions):
        run_words = range(run[0], run[1] + 1)
        for part in _runs(position for position in run_words if position not in cover_positions):
            one_word = part[0] == part[1]
            if one_word and (under_bite or len(run_words) > 1):
                single.append(part)
            else:
                shown.append(part)
    mark.shown = shown
    blockers = (
        _owners(bites, under_bite)
        + _owners(covers, hidden)
        + [f"a planned {drawn[position]} shot" for position in hidden if position in drawn]
    )
    if not shown:
        left = ", and the one word left beside them gets no footage" if single else ""
        warnings.append(
            Problem(
                FOOTAGE_HIDDEN,
                f"{mark.id} is never seen: its words are under {_names(blockers)}{left}.",
                (mark.id, *dict.fromkeys(blockers)),
            )
        )
        return
    if hidden or under_bite:
        count = sum(last - first + 1 for first, last in shown)
        under = len(hidden) + len(under_bite)
        warnings.append(
            Problem(
                FOOTAGE_HIDDEN,
                f"{mark.id}: {under} of its {mark.last - mark.first + 1} words "
                f"{'is' if under == 1 else 'are'} under {_names(blockers)}, so its "
                f"footage shows on {count} words, about {_s(clock.total(shown))}.",
                (mark.id, *dict.fromkeys(blockers)),
            )
        )
    for first, _ in single:
        warnings.append(
            Problem(
                FOOTAGE_ONE_WORD,
                f'{mark.id}: the one word "{_quote(script, words, first, first)}" left beside '
                f"{_names(blockers)} gets no footage.",
                (mark.id,),
            )
        )
    for first, last in shown:
        part_s = clock.span(first, last)
        if part_s < BRIEF_S:
            where = "" if len(shown) == 1 else f' (on "{_quote(script, words, first, last)}")'
            warnings.append(
                Problem(
                    TOO_BRIEF,
                    f"{mark.id} is on screen about {_s(part_s)}{where}: very quick to read.",
                    (mark.id,),
                )
            )
    if mark.pieces:
        shown_s = clock.total(shown)
        each = shown_s / mark.pieces
        if each < FAST_PIECE_S:
            warnings.append(
                Problem(
                    FAST_MONTAGE,
                    f"{mark.id} shows {mark.pieces} pieces in about {_s(shown_s)}, about "
                    f"{each:.2f} s each: faster than a picture can be seen.",
                    (mark.id,),
                )
            )


def _scroll_pairs(
    inputs: Inputs,
    evidence: Sequence[_Item],
    split_ids: set[str],
    clock: _Clock,
    warnings: list[Problem],
) -> None:
    """Back-to-back evidence (no word between) may scroll one page from the first quote to the
    second instead of cutting (CNT-001): only when both come from one document, neither is drawn
    split, both are in one scene and the second lasts `evidence_continuity.MIN_FOLLOW_S`."""
    claims = {claim.id: claim for claim in inputs.claims}
    ordered = sorted(evidence, key=lambda item: item.first)
    for lead, shot in zip(ordered, ordered[1:], strict=False):
        if shot.first != lead.last + 1:
            continue
        lead_docs = claims[lead.id].documents
        shot_docs = claims[shot.id].documents
        known = lead_docs is not None and shot_docs is not None
        same = known and lead_docs[1] is not None and lead_docs[1] == shot_docs[0]
        if known and not same:
            continue
        reasons: list[str] = []
        if any(lead.end <= cut <= shot.start for cut in inputs.scene_starts):
            reasons.append("they are in two scenes, and a scroll stays inside one")
        stopped = sorted(split_ids.intersection((lead.id, shot.id)))
        if stopped:
            reasons.append(f"a graphic draws {_names(stopped)} split")
        shot_s = clock.span(shot.first, shot.last)
        if shot_s < evidence_continuity.MIN_FOLLOW_S:
            reasons.append(
                f"{shot.id} is about {_s(shot_s)}, under the "
                f"{evidence_continuity.MIN_FOLLOW_S} s a scroll needs"
            )
        if same:
            head = f"{lead.id} and {shot.id} are back to back from one document"
        else:
            head = (
                f"{lead.id} and {shot.id} are back to back: if both are captured from one web "
                "page (or one PDF, on the same or the next page)"
            )
        if reasons:
            tail = ", it would scroll, but it cuts: " if not same else ", but it cuts: "
            message = head + tail + "; ".join(reasons) + "."
        else:
            tail = (
                ", the page scrolls from the first quote to the second instead of cutting."
                if same
                else ", the page scrolls from one quote to the other instead of cutting."
            )
            message = head + tail
        warnings.append(Problem(SCROLL_PAIR, message, (lead.id, shot.id)))


def _note_errors(inputs: Inputs) -> list[Problem]:
    limits = (
        (inputs.claims, "hint", evidence_claims.HINT_MAX_CHARS, "note"),
        (inputs.marks, "note", footage_marks.NOTE_MAX_CHARS, "note"),
        (inputs.graphics, "note", graphic_suggestions.MAX_NOTE_CHARS, "note"),
    )
    found: list[Problem] = []
    for items, name, limit, label in limits:
        for item in items:
            text = getattr(item, name)
            if len(text) > limit:
                found.append(
                    Problem(
                        NOTE_TOO_LONG,
                        f"The {label} of {item.id} is {len(text)} characters; at most {limit}.",
                        (item.id,),
                    )
                )
    counts = (
        (len(inputs.claims), evidence_claims.MAX_OWNER_MARKS, "evidence claims"),
        (len(inputs.marks), footage_marks.MAX_OWNER_MARKS, "footage marks"),
        (len(inputs.graphics), graphic_suggestions.MAX_SUGGESTIONS, "graphic suggestions"),
    )
    for count, limit, label in counts:
        if count > limit:
            found.append(Problem(TOO_MANY, f"{count} {label}; a project can have {limit}."))
    return found


def build(inputs: Inputs, draft: Sequence[str] = ()) -> Preview:
    """The preview of `inputs`. Pure."""
    script = inputs.script
    words = story_words(script)
    clock = _Clock(word_times(script, words, inputs.takes))
    items = _items(inputs, words)
    evidence = [item for item in items if item.kind == KIND_EVIDENCE and item.shows]
    bites = [item for item in items if item.kind == KIND_SOUNDBITE and item.shows]
    graphics = [item for item in items if item.kind == KIND_GRAPHIC]
    marks = [item for item in items if item.kind == KIND_FOOTAGE]
    warnings: list[Problem] = list(inputs.warnings)
    errors: list[Problem] = list(inputs.errors) + _note_errors(inputs)

    for claim in inputs.claims:
        if claim.soundbite and claim.soundbite_block:
            errors.append(
                Problem(NOT_A_SOUNDBITE, f"{claim.id}: {claim.soundbite_block}", (claim.id,))
            )
        for message in claim.soundbite_warnings:
            warnings.append(Problem(SOUNDBITE_RULE, f"{claim.id}: {message}", (claim.id,)))
        if not claim.shows:
            warnings.append(
                Problem(
                    NOTHING_SHOWN,
                    f"{claim.id}: its reviewed round shows nothing for it, so its words show the "
                    "planned shots, and footage or a graphic there is not hidden by it.",
                    (claim.id,),
                )
            )
    for item in evidence + bites:
        item.shown = [(item.first, item.last)]
        length = clock.span(item.first, item.last)
        if length < BRIEF_S:
            warnings.append(
                Problem(
                    TOO_BRIEF,
                    f"{item.id} is on screen about {_s(length)}: very quick to read.",
                    (item.id,),
                )
            )
    split: set[str] = set()
    for graphic in graphics:
        split |= _graphic_problems(graphic, bites, evidence, clock, warnings, errors)
    drawn: dict[int, str] = {}
    for position, time in enumerate(clock.times):
        middle = (time.start_s + time.end_s) / 2
        for shot in inputs.drawn:
            if shot.start_s <= middle < shot.end_s:
                drawn[position] = shot.type
                break
    for mark in marks:
        _footage_problems(mark, bites, evidence + graphics, drawn, clock, script, words, warnings)
    _scroll_pairs(inputs, evidence, split, clock, warnings)
    undecided = [item.id for item in items if item.undecided]
    if undecided:
        warnings.append(
            Problem(
                UNDECIDED,
                f"GLM proposed {_names(undecided)}, and nobody kept or dropped "
                f"{'it' if len(undecided) == 1 else 'them'}: the briefs wait for a decision.",
                tuple(undecided),
            )
        )

    taken = {position for item in items for position in item.positions}
    presenter = _runs(position for position in range(len(words)) if position not in taken)
    entries: list[Entry] = []
    for item in items:
        shares = tuple(
            other.id
            for other in items
            if other is not item
            and other.kind != item.kind
            and other.first <= item.last
            and item.first <= other.last
        )
        entries.append(
            Entry(
                kind=item.kind,
                id=item.id,
                start=item.start,
                end=item.end,
                text=item.text,
                words=item.last - item.first + 1,
                start_s=round(clock.times[item.first].start_s, _DECIMALS),
                end_s=round(clock.times[item.last].end_s, _DECIMALS),
                shown_s=round(clock.total(item.shown), _DECIMALS),
                estimated=clock.estimated(item.first, item.last),
                note=item.note,
                speaker=item.speaker,
                kind_hint=item.kind_hint,
                pieces=item.pieces,
                undecided=item.undecided,
                shares=shares,
            )
        )
    for first, last in presenter:
        entries.append(
            Entry(
                kind=KIND_PRESENTER,
                id=None,
                start=words[first][0],
                end=words[last][1],
                text=script[words[first][0] : words[last][1]],
                words=last - first + 1,
                start_s=round(clock.times[first].start_s, _DECIMALS),
                end_s=round(clock.times[last].end_s, _DECIMALS),
                shown_s=round(clock.span(first, last), _DECIMALS),
                estimated=clock.estimated(first, last),
            )
        )
    entries.sort(key=lambda entry: (entry.start, _KIND_ORDER[entry.kind], entry.end))

    def layer(kind: str) -> tuple[int, float]:
        chosen = [item for item in items if item.kind == kind]
        count = len({position for item in chosen for position in item.positions})
        return count, round(sum(clock.total(item.shown) for item in chosen), _DECIMALS)

    evidence_words, evidence_s = layer(KIND_EVIDENCE)
    soundbite_words, soundbite_s = layer(KIND_SOUNDBITE)
    footage_words, footage_s = layer(KIND_FOOTAGE)
    graphic_words, graphic_s = layer(KIND_GRAPHIC)
    totals = Totals(
        words=len(words),
        story_s=round(clock.times[-1].end_s, _DECIMALS) if words else 0.0,
        estimated=any(time.estimated for time in clock.times),
        evidence_words=evidence_words,
        soundbite_words=soundbite_words,
        footage_words=footage_words,
        graphic_words=graphic_words,
        presenter_words=sum(last - first + 1 for first, last in presenter),
        evidence_s=evidence_s,
        soundbite_s=soundbite_s,
        footage_s=footage_s,
        graphic_s=graphic_s,
        presenter_s=round(clock.total(presenter), _DECIMALS),
    )
    return Preview(
        entries=tuple(entries),
        warnings=tuple(warnings),
        errors=tuple(errors),
        totals=totals,
        draft=tuple(draft),
    )


# --- Reading a draft (pure) ---------------------------------------------------------------


def _locate(
    script: str, entry: dict[str, Any], item_id: str, *, whole: bool
) -> tuple[int, int] | Problem:
    """Where a draft item's words are: at `start` when given, otherwise the one place the text
    occurs. With `whole`, the range must be whole words (claims and marks); a graphic is moved
    out to whole words, as `graphic_suggestions.normalise` does."""
    text = entry.get("text") or ""
    start = entry.get("start")
    if not text.strip():
        return Problem(WORDS_CHANGED, f"{item_id} has no words.", (item_id,))
    if start is None:
        places: list[int] = []
        found = script.find(text)
        while found != -1:
            places.append(found)
            found = script.find(text, found + 1)
        if not places:
            return Problem(WORDS_CHANGED, f"{item_id}: its words are not in the story.", (item_id,))
        if len(places) > 1:
            return Problem(
                WORDS_CHANGED,
                f"{item_id}: its words occur {len(places)} times in the story; give its start.",
                (item_id,),
            )
        start = places[0]
    end = entry.get("end")
    if end is None:
        end = start + len(text)
    if not 0 <= start < end <= len(script) or script[start:end] != text:
        return Problem(
            WORDS_CHANGED,
            f"{item_id}: its words are not at {start} to {end} in the story.",
            (item_id,),
        )
    snapped = snap_to_words(script, start, end)
    if whole and snapped != (start, end):
        return Problem(
            WORDS_CHANGED,
            f"{item_id} does not start and end on whole words.",
            (item_id,),
        )
    return snapped


def _overlapping(items: Sequence[Any], errors: list[Problem]) -> list[Any]:
    """The items in story order, without one that overlaps an earlier one (an error)."""
    kept: list[Any] = []
    for item in sorted(items, key=lambda value: (value.start, value.end)):
        if kept and item.start < kept[-1].end:
            errors.append(
                Problem(
                    OVERLAP,
                    f"{kept[-1].id} and {item.id} share words, and two items of one layer "
                    f"cannot: {item.id} is left out.",
                    (kept[-1].id, item.id),
                )
            )
            continue
        kept.append(item)
    return kept


def draft_claims(
    script: str, entries: Sequence[dict[str, Any]], known: dict[str, Claim]
) -> tuple[list[Claim], list[Problem]]:
    """The draft's claims, and what is wrong with them. `known` are the stored claims: one the
    draft keeps unchanged (same id and words) keeps what research found for it (its documents, and
    whether it shows anything)."""
    errors: list[Problem] = []
    claims: list[Claim] = []
    for number, entry in enumerate(entries, start=1):
        item_id = str(entry.get("id") or f"c{number}")
        place = _locate(script, entry, item_id, whole=True)
        if isinstance(place, Problem):
            errors.append(place)
            continue
        start, end = place
        soundbite = entry.get("want") == evidence_claims.WANT_SOUNDBITE
        speaker = entry.get("speaker") or None
        raw = {
            "id": item_id,
            "origin": evidence_claims.ORIGIN_OWNER,
            "start": start,
            "end": end,
            "text": script[start:end],
            "hint": entry.get("hint") or "",
            "kind_hint": evidence_claims.default_kind(script[start:end]),
            "want": evidence_claims.WANT_SOUNDBITE if soundbite else evidence_claims.WANT_EVIDENCE,
            "speaker": speaker,
            "want_by": evidence_claims.WANT_BY_OWNER,
            "reason": "",
            "kept": True,
            "words_changed": False,
        }
        ruled = evidence_claims.with_soundbite_rules(script, [raw])[0]
        stored = known.get(item_id)
        same = stored is not None and (stored.start, stored.end) == (start, end)
        claims.append(
            Claim(
                id=item_id,
                start=start,
                end=end,
                text=raw["text"],
                hint=raw["hint"],
                soundbite=soundbite,
                speaker=speaker,
                soundbite_block=ruled["soundbite_block"],
                soundbite_warnings=tuple(
                    str(warning.get("message", "")) for warning in ruled["soundbite_warnings"]
                ),
                documents=stored.documents if same and stored is not None else None,
                shows=stored.shows if same and stored is not None else True,
            )
        )
    return _overlapping(claims, errors), errors


def draft_marks(
    script: str, entries: Sequence[dict[str, Any]], known: dict[str, Mark]
) -> tuple[list[Mark], list[Problem]]:
    """The draft's footage marks, and what is wrong with them. A mark without `pieces` that the
    draft keeps unchanged (same id and words) keeps the stored count of pieces shown."""
    errors: list[Problem] = []
    marks: list[Mark] = []
    for number, entry in enumerate(entries, start=1):
        item_id = str(entry.get("id") or f"f{number}")
        place = _locate(script, entry, item_id, whole=True)
        if isinstance(place, Problem):
            errors.append(place)
            continue
        start, end = place
        pieces = entry.get("pieces")
        stored = known.get(item_id)
        if pieces is None and stored is not None and (stored.start, stored.end) == (start, end):
            pieces = stored.pieces
        marks.append(
            Mark(
                id=item_id,
                start=start,
                end=end,
                text=script[start:end],
                note=entry.get("note") or "",
                kind_hint=entry.get("kind_hint") or footage_marks.KIND_ANY,
                pieces=pieces,
            )
        )
    return _overlapping(marks, errors), errors


def draft_graphics(
    script: str, entries: Sequence[dict[str, Any]]
) -> tuple[list[Graphic], list[Problem], list[Problem]]:
    """The draft's graphic suggestions, as they would be stored: suggestions that overlap or touch
    are joined into one, with their notes joined (`graphic_suggestions._merge`); a warning says so.
    Returns the graphics, the errors and the warnings."""
    errors: list[Problem] = []
    warnings: list[Problem] = []
    placed: list[Graphic] = []
    for number, entry in enumerate(entries, start=1):
        item_id = str(entry.get("id") or f"g{number}")
        place = _locate(script, entry, item_id, whole=False)
        if isinstance(place, Problem):
            errors.append(place)
            continue
        start, end = place
        placed.append(Graphic(item_id, start, end, script[start:end], entry.get("note") or ""))
    joined: list[list[Graphic]] = []
    for graphic in sorted(placed, key=lambda value: (value.start, value.end)):
        if joined and graphic.start <= max(member.end for member in joined[-1]):
            joined[-1].append(graphic)
        else:
            joined.append([graphic])
    graphics: list[Graphic] = []
    for group in joined:
        if len(group) == 1:
            graphics.append(group[0])
            continue
        ids = [member.id for member in group]
        start = min(member.start for member in group)
        end = max(member.end for member in group)
        notes = list(dict.fromkeys(member.note for member in group if member.note))
        note = graphic_suggestions._NOTE_JOIN.join(notes)
        joined_id = "+".join(ids)
        warnings.append(
            Problem(
                GRAPHICS_MERGE,
                f"{_names(ids)} overlap or touch, so they are stored as one graphic, with their "
                "notes joined.",
                tuple(ids),
            )
        )
        graphics.append(Graphic(joined_id, start, end, script[start:end], note))
    return graphics, errors, warnings


# --- Reading the project ------------------------------------------------------------------


@dataclass(frozen=True)
class Draft:
    """Lists that replace the stored ones for one preview. None keeps the stored list."""

    evidence: list[dict[str, Any]] | None = None
    footage: list[dict[str, Any]] | None = None
    graphics: list[dict[str, Any]] | None = None


def _document(item: EvidenceItem) -> str | None:
    """One document's key for continuity (`evidence_continuity` rule 3), or None."""
    if item.kind == "pdf" and item.pdf_sha256:
        return f"pdf:{item.pdf_sha256}"
    if item.kind == "web":
        source = item.source if isinstance(item.source, dict) else {}
        final_url = source.get("final_url")
        if isinstance(final_url, str) and final_url:
            return f"web:{final_url}"
    return None


async def _documents(
    session: AsyncSession, project: Project
) -> dict[str, tuple[tuple[int, int], tuple[str | None, str | None]]]:
    """The claims that a reviewed round shows evidence for: their range, and the document of their
    first and last piece, by claim id."""
    shown = await evidence_review.shown_claims(session, project)
    ids = {piece.item_id for claim in shown for piece in (claim.pieces[0], claim.pieces[-1])}
    if not ids:
        return {}
    rows = (await session.execute(select(EvidenceItem).where(EvidenceItem.id.in_(ids)))).scalars()
    by_id = {row.id: _document(row) for row in rows}
    return {
        claim.id: (
            (claim.start, claim.end),
            (by_id.get(claim.pieces[0].item_id), by_id.get(claim.pieces[-1].item_id)),
        )
        for claim in shown
    }


async def _nothing_shown(session: AsyncSession, project: Project) -> set[str]:
    """The claims a reviewed round covers (OVL-006) with nothing to show: no piece, or no clip."""
    covered = set((await evidence_rounds.state(session, project)).covered)
    shown = {claim.id for claim in await evidence_review.shown_claims(session, project)}
    shown |= {bite.id for bite in await evidence_review.shown_soundbites(session, project)}
    return covered - shown


async def _stored_claims(
    session: AsyncSession, project: Project
) -> tuple[list[Claim], list[Problem]]:
    state = await evidence_claims.state(session, project)
    documents = await _documents(session, project)
    nothing = await _nothing_shown(session, project)
    claims: list[Claim] = []
    errors: list[Problem] = []
    for claim in state.claims:
        if not evidence_claims.is_active(claim):
            continue
        if claim["words_changed"]:
            errors.append(
                Problem(
                    WORDS_CHANGED,
                    f"{claim['id']}: its words are no longer in the story, or now overlap "
                    "another claim.",
                    (claim["id"],),
                )
            )
            continue
        found = documents.get(claim["id"])
        claims.append(
            Claim(
                id=claim["id"],
                start=claim["start"],
                end=claim["end"],
                text=claim["text"],
                hint=claim.get("hint") or "",
                soundbite=evidence_claims.is_soundbite(claim),
                speaker=claim.get("speaker"),
                undecided=evidence_claims.is_undecided(claim),
                soundbite_block=claim.get("soundbite_block"),
                soundbite_warnings=tuple(
                    str(warning.get("message", ""))
                    for warning in claim.get("soundbite_warnings") or []
                ),
                documents=(
                    found[1]
                    if found is not None and found[0] == (claim["start"], claim["end"])
                    else None
                ),
                shows=claim["id"] not in nothing,
            )
        )
    return claims, errors


async def _stored_marks(
    session: AsyncSession, project: Project
) -> tuple[list[Mark], list[Problem]]:
    state = await footage_marks.state(session, project)
    shown = {mark.id: mark for mark in await footage_decisions.shown_marks(session, project)}
    marks: list[Mark] = []
    errors: list[Problem] = []
    for mark in state.marks:
        if not footage_marks.is_active(mark):
            continue
        if mark["words_changed"]:
            errors.append(
                Problem(
                    WORDS_CHANGED,
                    f"{mark['id']}: its words are no longer in the story, or now overlap "
                    "another footage mark.",
                    (mark["id"],),
                )
            )
            continue
        pieces = shown.get(mark["id"])
        same = pieces is not None and (pieces.start, pieces.end) == (mark["start"], mark["end"])
        marks.append(
            Mark(
                id=mark["id"],
                start=mark["start"],
                end=mark["end"],
                text=mark["text"],
                note=mark.get("note") or "",
                kind_hint=mark.get("kind_hint") or footage_marks.KIND_ANY,
                undecided=footage_marks.is_undecided(mark),
                pieces=len(pieces.pieces) if same and pieces is not None else None,
            )
        )
    return marks, errors


def _stored_graphics(script: str, project: Project) -> tuple[list[Graphic], list[Problem]]:
    stored = project.graphic_suggestions if isinstance(project.graphic_suggestions, list) else []
    graphics: list[Graphic] = []
    errors: list[Problem] = []
    for entry in stored:
        start, end, text = int(entry["start"]), int(entry["end"]), str(entry["text"])
        if script[start:end] != text:
            errors.append(
                Problem(
                    WORDS_CHANGED,
                    f"{entry['id']}: its words are no longer in the story.",
                    (entry["id"],),
                )
            )
            continue
        note = entry.get("note")
        graphics.append(
            Graphic(str(entry["id"]), start, end, text, note if isinstance(note, str) else "")
        )
    return graphics, errors


async def _timing(
    session: AsyncSession, project: Project, script: str
) -> tuple[tuple[SceneTake, ...], tuple[int, ...], tuple[DrawnShot, ...]]:
    """The timed takes of the story's scenes, where each scene after the first starts, and the
    drawn shots of the scenes whose plan is current."""
    audio = await speech_synthesis.state(session, project)
    items = [scene.scene.item for scene in audio.scenes]
    items = [
        item
        for item in items
        if isinstance(item.get("start"), int)
        and isinstance(item.get("end"), int)
        and script[item["start"] : item["end"]] == item.get("text")
    ]
    starts = tuple(sorted(int(item["start"]) for item in items)[1:])
    if not word_timings.times_takes(project):
        return (), starts, ()
    clocks = await take_timings.scene_clocks(session, project)
    if not clocks:
        return (), starts, ()
    plans = {
        str(entry.item["id"]): entry for entry in (await shot_plans.state(session, project)).entries
    }
    takes: list[SceneTake] = []
    drawn: list[DrawnShot] = []
    for item in items:
        clock = clocks.get(str(item["id"]))
        if clock is None or clock.blocked_reason is not None or not clock.words:
            continue
        plan = plans.get(str(item["id"]))
        timeline = plan.timeline if plan is not None else None
        if (
            plan is not None
            and plan.status == "planned"
            and plan.story_start_s is not None
            and timeline is not None
            and timeline.take_map is not None
        ):
            # The words where the scene's timeline plays them (the lead-in and sound bites move
            # them), as the overlays and footage are placed.
            take_map = timeline.take_map
            story_start_s = plan.story_start_s
            shots = (plan.content or {}).get("shots") or []
            types = {str(shot.get("id")): str(shot.get("type")) for shot in shots}
            for span in timeline.shots:
                kind = types.get(span.shot_id, "")
                if kind in _DRAWN_TYPES:
                    drawn.append(
                        DrawnShot(story_start_s + span.start_s, story_start_s + span.end_s, kind)
                    )
            words = tuple(
                {
                    **word,
                    "start": take_map.place_s(word["start"]),
                    "end": take_map.place_s(word["end"]),
                }
                for word in clock.words
                if isinstance(word.get("start"), int | float)
                and isinstance(word.get("end"), int | float)
            )
            takes.append(
                SceneTake(
                    start=int(item["start"]),
                    end=int(item["end"]),
                    text=str(item["text"]),
                    words=words,
                    length_s=timeline.total_s,
                    story_start_s=plan.story_start_s,
                )
            )
            continue
        length = clock.audio.duration_s if clock.audio is not None else None
        takes.append(
            SceneTake(
                start=int(item["start"]),
                end=int(item["end"]),
                text=str(item["text"]),
                words=tuple(clock.words),
                length_s=float(length) if isinstance(length, int | float) else None,
            )
        )
    return tuple(takes), starts, tuple(drawn)


def _layer_off(name: str) -> Problem:
    return Problem(LAYER_OFF, f"This project has no {name}, so the draft's {name} are left out.")


async def preview(session: AsyncSession, project: Project, draft: Draft | None = None) -> Preview:
    """The preview of the project's visuals, or of `draft` over them. Raises VisualsPreviewError
    when the story is not saved."""
    script = project.script_text or ""
    if not script.strip():
        raise VisualsPreviewError(NO_STORY_MESSAGE)
    draft = draft or Draft()
    errors: list[Problem] = []
    warnings: list[Problem] = []
    used: list[str] = []

    claims: list[Claim] = []
    if evidence_claims.wanted(project):
        stored_claims, problems = await _stored_claims(session, project)
        if draft.evidence is None:
            claims = stored_claims
            errors += problems
        else:
            known = {claim.id: claim for claim in stored_claims}
            claims, problems = draft_claims(script, draft.evidence, known)
            errors += problems
    elif draft.evidence:
        errors.append(_layer_off("evidence claims"))
    if draft.evidence is not None:
        used.append(KIND_EVIDENCE)

    marks: list[Mark] = []
    if footage_marks.wanted(project):
        stored_marks, problems = await _stored_marks(session, project)
        if draft.footage is None:
            marks = stored_marks
            errors += problems
        else:
            known_marks = {mark.id: mark for mark in stored_marks if mark.pieces is not None}
            marks, problems = draft_marks(script, draft.footage, known_marks)
            errors += problems
    elif draft.footage:
        errors.append(_layer_off("footage marks"))
    if draft.footage is not None:
        used.append(KIND_FOOTAGE)

    graphics: list[Graphic] = []
    if graphic_proposals.wanted(project):
        if draft.graphics is None:
            graphics, problems = _stored_graphics(script, project)
            errors += problems
        else:
            graphics, problems, merged = draft_graphics(script, draft.graphics)
            errors += problems
            warnings += merged
    elif draft.graphics:
        errors.append(_layer_off("graphic suggestions"))
    if draft.graphics is not None:
        used.append(KIND_GRAPHIC)

    takes, starts, drawn = await _timing(session, project, script)
    return build(
        Inputs(
            script=script,
            claims=tuple(claims),
            marks=tuple(marks),
            graphics=tuple(graphics),
            takes=takes,
            scene_starts=starts,
            drawn=drawn,
            errors=tuple(errors),
            warnings=tuple(warnings),
        ),
        draft=used,
    )
