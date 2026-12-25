"""The mix meter: a rough share of the story's words for each kind of picture.

It is an estimate from the share of the story's words, not exact screen time. Every word of the
story goes into exactly one bucket, the first rule that matches:

1. **evidence**: the word is in an evidence claim that counts (a sound bite claim too);
2. **graphics**: the word is in a graphic the owner suggested or accepted;
3. **footage**: the word is in a footage mark that counts;
4. **left over**: every other word. These are shared between presenter, B-roll and graphics in the
   same proportion as the words of the shots of the scenes that have a cut plan. Evidence and
   sound bite shots are left out of that proportion, because the claims already count them.
   While no scene has a plan the left-over words are one slice, "not planned yet".

Everything here is pure: no database, no network. `api/mix_meter.py` reads what it needs.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from typing import Any, Final

EVIDENCE: Final = "evidence"
GRAPHICS: Final = "graphics"
FOOTAGE: Final = "footage"
PRESENTER: Final = "presenter"
BROLL: Final = "broll"
UNPLANNED: Final = "unplanned"

# The slices in the order they are shown.
ORDER: Final = (PRESENTER, BROLL, FOOTAGE, GRAPHICS, EVIDENCE, UNPLANNED)
LABELS: Final = {
    PRESENTER: "Presenter",
    BROLL: "B-roll",
    FOOTAGE: "Footage",
    GRAPHICS: "Graphics",
    EVIDENCE: "Evidence",
    UNPLANNED: "Presenter or B-roll (not planned yet)",
}

_WORD = re.compile(r"\S+")
# The types of cut plan shots, by the bucket their words go to. Evidence and soundbite shots are
# not here on purpose.
_BUCKET_OF_SHOT_TYPE: Final = {
    "presenter": PRESENTER,
    "establishing": BROLL,
    "action": BROLL,
    "insert": BROLL,
    "graphic": GRAPHICS,
}


@dataclass(frozen=True)
class Slice:
    """One part of the bar. `words` may be a fraction, because left-over words are shared."""

    key: str
    label: str
    words: float
    percent: float


@dataclass(frozen=True)
class Mix:
    total_words: int
    # Always every key of `ORDER` that has words, in that order.
    slices: tuple[Slice, ...]
    # Proposals the owner has not decided on; they are not counted.
    undecided: int
    planned_scenes: int
    scenes: int


def _word_spans(script: str) -> list[tuple[int, int]]:
    return [(match.start(), match.end()) for match in _WORD.finditer(script)]


def _covered(words: Sequence[tuple[int, int]], ranges: Iterable[tuple[int, int]]) -> set[int]:
    """The positions of the words that overlap one of the ranges."""
    found: set[int] = set()
    for start, end in ranges:
        for position, (word_start, word_end) in enumerate(words):
            if word_start < end and word_end > start:
                found.add(position)
    return found


def shot_words(shots: Iterable[dict[str, Any]]) -> dict[str, int]:
    """The number of words of the shots of a cut plan, for presenter, B-roll and graphics. Shots
    of other types (evidence, sound bite) or without word numbers are left out.
    """
    counts = {PRESENTER: 0, BROLL: 0, GRAPHICS: 0}
    for shot in shots:
        bucket = _BUCKET_OF_SHOT_TYPE.get(str(shot.get("type")))
        first, last = shot.get("start_word"), shot.get("last_word")
        if bucket is None or not isinstance(first, int) or not isinstance(last, int):
            continue
        counts[bucket] += max(0, last - first + 1)
    return counts


def estimate(
    script: str,
    *,
    evidence: Sequence[tuple[int, int]],
    graphics: Sequence[tuple[int, int]],
    footage: Sequence[tuple[int, int]],
    plan_words: dict[str, int],
    undecided: int,
    planned_scenes: int,
    scenes: int,
) -> Mix:
    """The mix of a story. `evidence`, `graphics` and `footage` are character ranges of the story;
    `plan_words` is the sum of `shot_words` over the scenes with a cut plan.
    """
    words = _word_spans(script)
    total = len(words)
    taken: set[int] = set()
    counts: dict[str, float] = {key: 0.0 for key in ORDER}
    for key, ranges in ((EVIDENCE, evidence), (GRAPHICS, graphics), (FOOTAGE, footage)):
        found = _covered(words, ranges) - taken
        counts[key] += len(found)
        taken |= found
    left = total - len(taken)
    planned_total = sum(plan_words.values())
    if left > 0:
        if planned_total <= 0:
            counts[UNPLANNED] = float(left)
        else:
            for key in (PRESENTER, BROLL, GRAPHICS):
                counts[key] += left * plan_words.get(key, 0) / planned_total
    slices = tuple(
        Slice(
            key=key,
            label=LABELS[key],
            words=round(counts[key], 1),
            percent=round(100 * counts[key] / total, 1) if total else 0.0,
        )
        for key in ORDER
        if counts[key] > 0
    )
    return Mix(
        total_words=total,
        slices=slices,
        undecided=undecided,
        planned_scenes=planned_scenes,
        scenes=scenes,
    )
