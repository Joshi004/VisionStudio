"""Where a graphic overlay and evidence share the screen (OVL-007,
`Graphic_overlays_implementation_phases.md` section 4.5, and TRN-003,
`Shot_transitions_implementation_phases.md` section 4.4).

A graphic overlay **meets** evidence when its span overlaps a full-screen evidence shot or an
evidence card. Members that overlap one another (an overlay over two evidence shots in a row, two
overlays over one evidence shot) join one **split stretch**, from the start of the first of them to
the end of the last.

The screen is split only while both a graphic and evidence are on (TR-1, which replaces OV-7). A
stretch is cut into **phases**: `graphic_alone`, `split` and `evidence_alone`, with the TR-7 rules
against flicker:

- an alone phase shorter than `MIN_ALONE_S` joins the split (at an end of the stretch this is the
  old behaviour; between two splits it is a short gap that stays split);
- a split phase shorter than `MIN_SPLIT_S` takes in its shorter alone neighbour;
- each change between phases (a **move**) is put on the nearest gap between words within
  `SNAP_S`, when there is one.

An overlay that shares less than `MIN_SPLIT_S` with the evidence it meets makes no stretch
(`too_short`): it covers the evidence full screen, as in OVL-005.

Each side of a stretch is a list of **segments**:

- on the graphic side, the overlays, drawn over each window of phases that shows a graphic (a run
  of `split` and `graphic_alone`): the first from the window's start, each up to where the next
  one starts, the last up to the window's end. `pieces` cuts a graphic segment by layout;
- on the evidence side, the cards drawn in the split, over each `split` phase by the same rule. A
  card shown in two split phases has two segments (`part` 1 and 2);
- and each evidence shot as one segment over its whole span (TRN-004), reaching past it only into
  split time where it is held. `pieces` cuts it by layout (`split` and `evidence_alone`), and its
  clip eases its panel between full screen and its half at each change, over `MOVE_S` on the
  alone side of the change.

While a card is alone, the card over its shot shows, so it has no segment there. A card whose
whole span is inside split phases is drawn only in the stretch (`absorbed_card_ids`).

Pure: no I/O, no clock. Times are seconds on the scene's timeline, the same numbers as
`ShotSpan.start_s` and `end_s`.

A stretch is also refused, and its overlays stay full screen over the evidence, when a graphic
segment would need more than `graphic_overlays.MAX_FRAMES` frames, or when it would touch a
sound bite shot (no overlay or evidence member ever does, so this is a guard).
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Final

from app.services import evidence_cards, graphic_overlays

KIND_OVERLAY: Final = "overlay"
KIND_SHOT: Final = "shot"
KIND_CARD: Final = "card"

LAYOUT_SPLIT: Final = "split"
LAYOUT_GRAPHIC_ALONE: Final = "graphic_alone"
LAYOUT_EVIDENCE_ALONE: Final = "evidence_alone"
LAYOUTS: Final = (LAYOUT_SPLIT, LAYOUT_GRAPHIC_ALONE, LAYOUT_EVIDENCE_ALONE)

# The TR-7 values (Q-T1 defaults, tuned in TRN-006).
MIN_ALONE_S: Final = 1.5
MIN_SPLIT_S: Final = 2.0
SNAP_S: Final = 0.3
# How long a panel takes to change between full screen and its half (TRN-004, TRN-005). The move
# is drawn in the alone phase next to the change, so a split phase is always fully split.
MOVE_S: Final = 10 / 24

TOO_LONG: Final = "too_long"
SOUNDBITE: Final = "soundbite"
TOO_SHORT: Final = "too_short"
REFUSED_TEXT: Final = {
    TOO_LONG: (
        "Shown beside the evidence, this graphic would have to be drawn for about 30 seconds or "
        "more, so it covers the evidence full screen instead."
    ),
    SOUNDBITE: "A sound bite is in the way, so this graphic covers the evidence full screen.",
    TOO_SHORT: (
        "This graphic is on screen with the evidence for under two seconds, so it covers the "
        "evidence full screen instead."
    ),
}

_DECIMALS: Final = 3
_EPSILON: Final = 1e-6


@dataclass(frozen=True)
class Phase:
    """A part of a stretch with one layout, from `start_s` to `end_s`."""

    start_s: float
    end_s: float
    layout: str


@dataclass(frozen=True)
class Move:
    """A change of layout inside a stretch, at `at_s`."""

    at_s: float
    from_layout: str
    to_layout: str


@dataclass(frozen=True)
class Segment:
    """One thing drawn in a panel of a stretch, from `draw_start_s` to `draw_end_s`. `source_id` is
    the overlay's id (`{first}-{last}`), the evidence shot's id or the card's id. `item_key` is the
    piece of an evidence segment. `pieces` is the drawn span cut by layout (graphic segments and
    evidence shot segments), and `part` counts the segments of one card, from 1."""

    kind: str
    source_id: str
    draw_start_s: float
    draw_end_s: float
    item_key: str | None = None
    claim_id: str | None = None
    piece: int | None = None
    pieces: tuple[Phase, ...] = ()
    part: int = 1

    @property
    def length_s(self) -> float:
        return round(self.draw_end_s - self.draw_start_s, _DECIMALS)


@dataclass(frozen=True)
class Stretch:
    """One split stretch of a scene: the graphic side, the evidence side, its phases and moves.
    `shot_ids` and `card_ids` are all its evidence members, drawn in the split or not."""

    scene_id: str
    start_s: float
    end_s: float
    graphics: tuple[Segment, ...]
    evidence: tuple[Segment, ...]
    phases: tuple[Phase, ...]
    moves: tuple[Move, ...]
    shot_ids: tuple[str, ...]
    card_ids: tuple[str, ...]
    absorbed_card_ids: tuple[str, ...]

    @property
    def stretch_id(self) -> str:
        return self.graphics[0].source_id

    def segment_id(self, segment: Segment) -> str:
        """The key of an evidence segment's clip within its scene."""
        suffix = f"#{segment.part}" if segment.part > 1 else ""
        return f"{self.stretch_id}:{segment.source_id}{suffix}"

    def graphic_of(self, overlay_id: str) -> Segment | None:
        return next((seg for seg in self.graphics if seg.source_id == overlay_id), None)


@dataclass(frozen=True)
class Refused:
    """An overlay that meets evidence but is not drawn beside it, and why."""

    scene_id: str
    overlay_key: str
    text: str
    code: str

    @property
    def message(self) -> str:
        return REFUSED_TEXT[self.code]


@dataclass(frozen=True)
class Found:
    stretches: tuple[Stretch, ...]
    refused: tuple[Refused, ...]


@dataclass(frozen=True)
class _Member:
    kind: str
    source_id: str
    start_s: float
    end_s: float
    item_key: str | None = None
    claim_id: str | None = None
    piece: int | None = None


def _meets(first: _Member, second: _Member) -> bool:
    return first.start_s < second.end_s and second.start_s < first.end_s


def _overlap(start_s: float, end_s: float, low: float, high: float) -> float:
    return max(0.0, min(end_s, high) - max(start_s, low))


def _union_overlap(member: _Member, others: Sequence[_Member]) -> float:
    """How long `member` overlaps the union of `others`."""
    spans = sorted(
        (max(member.start_s, other.start_s), min(member.end_s, other.end_s))
        for other in others
        if _meets(member, other)
    )
    total = 0.0
    reach = member.start_s
    for low, high in spans:
        low = max(low, reach)
        if high > low:
            total += high - low
            reach = high
    return total


def _raw_phases(graphics: list[_Member], proof: list[_Member]) -> list[Phase]:
    """The layout over the stretch from who is on, neighbours of one layout joined. The members of
    a stretch overlap in a chain, so something is on at every moment of it."""
    edges = sorted({edge for m in graphics + proof for edge in (m.start_s, m.end_s)})
    phases: list[Phase] = []
    for low, high in zip(edges, edges[1:], strict=False):
        graphic = any(m.start_s <= low and m.end_s >= high for m in graphics)
        evidence = any(m.start_s <= low and m.end_s >= high for m in proof)
        if graphic and evidence:
            layout = LAYOUT_SPLIT
        elif graphic:
            layout = LAYOUT_GRAPHIC_ALONE
        else:
            layout = LAYOUT_EVIDENCE_ALONE
        phases.append(Phase(low, high, layout))
    return _joined(phases)


def _joined(phases: list[Phase]) -> list[Phase]:
    joined: list[Phase] = []
    for phase in phases:
        if joined and joined[-1].layout == phase.layout:
            joined[-1] = Phase(joined[-1].start_s, phase.end_s, phase.layout)
        else:
            joined.append(phase)
    return joined


def _too_short(phases: list[Phase], index: int) -> bool:
    phase = phases[index]
    length = phase.end_s - phase.start_s
    if phase.layout != LAYOUT_SPLIT:
        return length < MIN_ALONE_S - _EPSILON
    alone_beside = any(
        0 <= other < len(phases) and phases[other].layout != LAYOUT_SPLIT
        for other in (index - 1, index + 1)
    )
    return alone_beside and length < MIN_SPLIT_S - _EPSILON


def _smoothed(phases: list[Phase]) -> list[Phase]:
    """The TR-7 minimums: one change at a time, on the shortest phase that is too short, until
    none is. Every change turns a phase into `split` next to a split, so the phases get fewer."""
    phases = list(phases)
    while True:
        short = [index for index in range(len(phases)) if _too_short(phases, index)]
        if not short:
            return phases
        index = min(short, key=lambda i: (phases[i].end_s - phases[i].start_s, phases[i].start_s))
        target = index
        if phases[index].layout == LAYOUT_SPLIT:
            beside = [
                other
                for other in (index - 1, index + 1)
                if 0 <= other < len(phases) and phases[other].layout != LAYOUT_SPLIT
            ]
            target = min(beside, key=lambda i: (phases[i].end_s - phases[i].start_s, i))
        phases[target] = Phase(phases[target].start_s, phases[target].end_s, LAYOUT_SPLIT)
        phases = _joined(phases)


def _snapped(phases: list[Phase], pauses: Sequence[float]) -> list[Phase]:
    """Each change of layout moved to the nearest gap between words within `SNAP_S`, as long as the
    changes stay in order."""
    if len(phases) < 2 or not pauses:
        return phases
    edges = [phase.start_s for phase in phases] + [phases[-1].end_s]
    for number in range(1, len(edges) - 1):
        near = [
            pause
            for pause in pauses
            if abs(pause - edges[number]) <= SNAP_S + _EPSILON
            and edges[number - 1] < pause < edges[number + 1]
        ]
        if near:
            edges[number] = min(near, key=lambda pause: (abs(pause - edges[number]), pause))
    return [
        Phase(edges[number], edges[number + 1], phase.layout) for number, phase in enumerate(phases)
    ]


def _windows(phases: list[Phase], shown: tuple[str, ...]) -> list[tuple[float, float]]:
    """The runs of neighbouring phases whose layout is in `shown`."""
    windows: list[tuple[float, float]] = []
    for phase in phases:
        if phase.layout not in shown:
            continue
        if windows and abs(windows[-1][1] - phase.start_s) < _EPSILON:
            windows[-1] = (windows[-1][0], phase.end_s)
        else:
            windows.append((phase.start_s, phase.end_s))
    return windows


def _drawn(
    members: list[_Member], start_s: float, end_s: float
) -> list[tuple[_Member, float, float]]:
    """The members of one window with where each is drawn: the first from the window's start, each
    up to the next one's start, the last up to the window's end."""
    ordered = sorted(members, key=lambda member: (member.start_s, member.source_id))
    found: list[tuple[_Member, float, float]] = []
    for number, member in enumerate(ordered):
        begin = start_s if number == 0 else max(start_s, member.start_s)
        finish = end_s if number == len(ordered) - 1 else min(end_s, ordered[number + 1].start_s)
        found.append((member, begin, max(begin, finish)))
    return found


def _segment(
    member: _Member,
    begin: float,
    finish: float,
    pieces: tuple[Phase, ...] = (),
    part: int = 1,
) -> Segment:
    return Segment(
        kind=member.kind,
        source_id=member.source_id,
        draw_start_s=round(begin, _DECIMALS),
        draw_end_s=round(finish, _DECIMALS),
        item_key=member.item_key,
        claim_id=member.claim_id,
        piece=member.piece,
        pieces=pieces,
        part=part,
    )


def _pieces(phases: list[Phase], begin: float, finish: float) -> tuple[Phase, ...]:
    return tuple(
        Phase(
            round(max(begin, phase.start_s), _DECIMALS),
            round(min(finish, phase.end_s), _DECIMALS),
            phase.layout,
        )
        for phase in phases
        if _overlap(begin, finish, phase.start_s, phase.end_s) > _EPSILON
    )


def _graphic_segments(graphics: list[_Member], phases: list[Phase]) -> tuple[Segment, ...]:
    """Each overlay in the window of graphic phases it overlaps most."""
    windows = _windows(phases, (LAYOUT_SPLIT, LAYOUT_GRAPHIC_ALONE))
    by_window: dict[int, list[_Member]] = {}
    for member in graphics:
        best = max(
            range(len(windows)),
            key=lambda i: _overlap(member.start_s, member.end_s, *windows[i]),
        )
        by_window.setdefault(best, []).append(member)
    found: list[Segment] = []
    for number, (low, high) in enumerate(windows):
        for member, begin, finish in _drawn(by_window.get(number, []), low, high):
            found.append(_segment(member, begin, finish, _pieces(phases, begin, finish)))
    return tuple(found)


def _evidence_segments(proof: list[_Member], phases: list[Phase]) -> tuple[Segment, ...]:
    """The evidence drawn in the stretch. A card is drawn in each split phase it is in; one that
    only grazes a phase (the slack of a snapped move) is left out of it, unless nothing else is
    on. An evidence shot is one segment (TRN-004): its own span and the split time it is held
    for, kept inside the run of evidence phases it is in, kept out of every card's span and
    drawing (a card that meets the shot shows as before) and cut by layout."""
    parts: dict[str, int] = {}
    found: list[Segment] = []
    held: dict[str, list[tuple[float, float]]] = {}
    cards = [(member.start_s, member.end_s) for member in proof if member.kind == KIND_CARD]
    for phase in phases:
        if phase.layout != LAYOUT_SPLIT:
            continue
        touching = [
            member
            for member in proof
            if _overlap(member.start_s, member.end_s, phase.start_s, phase.end_s) > _EPSILON
        ]
        # A shot is never left out as grazing: its segment covers its whole span anyway.
        inside = [
            member
            for member in touching
            if member.kind == KIND_SHOT
            or _overlap(member.start_s, member.end_s, phase.start_s, phase.end_s) > SNAP_S
        ]
        for member, begin, finish in _drawn(inside or touching, phase.start_s, phase.end_s):
            if member.kind == KIND_SHOT:
                held.setdefault(member.source_id, []).append((begin, finish))
                continue
            parts[member.source_id] = parts.get(member.source_id, 0) + 1
            found.append(_segment(member, begin, finish, (), parts[member.source_id]))
            cards.append((begin, finish))

    windows = _windows(phases, (LAYOUT_SPLIT, LAYOUT_EVIDENCE_ALONE))
    for member in proof:
        spans = held.get(member.source_id)
        if member.kind != KIND_SHOT or not spans:
            continue
        begin = min(member.start_s, *(low for low, _ in spans))
        finish = max(member.end_s, *(high for _, high in spans))
        # A snapped edge may put the shot's first or last moments in a graphic-alone phase, where
        # the graphic's plate covers it: the segment stays out of it.
        low, high = max(windows, key=lambda window: _overlap(begin, finish, *window))
        begin, finish = max(begin, low), min(finish, high)
        for card_start, card_end in sorted(cards):
            if card_start <= begin + _EPSILON < card_end:
                begin = card_end
            elif begin < card_start < finish:
                finish = card_start
        if finish - begin > _EPSILON:
            found.append(_segment(member, begin, finish, _pieces(phases, begin, finish)))
    return tuple(sorted(found, key=lambda segment: (segment.draw_start_s, segment.source_id)))


def _absorbed(proof: list[_Member], phases: list[Phase]) -> tuple[str, ...]:
    """The cards whose whole span is inside split phases."""
    found: list[str] = []
    for member in proof:
        if member.kind != KIND_CARD:
            continue
        inside = sum(
            _overlap(member.start_s, member.end_s, phase.start_s, phase.end_s)
            for phase in phases
            if phase.layout == LAYOUT_SPLIT
        )
        if inside >= member.end_s - member.start_s - _EPSILON:
            found.append(member.source_id)
    return tuple(found)


def find(
    scene_id: str,
    overlays: tuple[graphic_overlays.Overlay, ...],
    evidence_shots: list[evidence_cards.Slot],
    cards: tuple[evidence_cards.Card, ...],
    bites: list[evidence_cards.Slot],
    pauses: Sequence[float] = (),
) -> Found:
    """The split stretches of a scene and the overlays that meet evidence but got none.
    `evidence_shots` are the scene's full-screen evidence shots (`item_key` set), `bites` its sound
    bite shots and `pauses` the scene times of the gaps between its words."""
    texts = {overlay.overlay_id: overlay for overlay in overlays}
    proof = [
        _Member(
            KIND_SHOT, slot.shot_id, slot.start_s, slot.end_s, slot.item_key, slot.claim_id, None
        )
        for slot in evidence_shots
    ] + [
        _Member(
            KIND_CARD,
            card.card_id,
            card.start_s,
            card.end_s,
            card.item_key,
            card.claim_id,
            card.piece,
        )
        for card in cards
    ]
    refused: list[Refused] = []
    graphics: list[_Member] = []
    for overlay in overlays:
        member = _Member(KIND_OVERLAY, overlay.overlay_id, overlay.start_s, overlay.end_s)
        shared = _union_overlap(member, proof)
        if 0 < shared < MIN_SPLIT_S - _EPSILON:
            refused.append(Refused(scene_id, overlay.key, overlay.text, TOO_SHORT))
            continue
        graphics.append(member)

    members = graphics + proof
    parent = list(range(len(members)))

    def root(index: int) -> int:
        while parent[index] != index:
            parent[index] = parent[parent[index]]
            index = parent[index]
        return index

    for low, mine in enumerate(graphics):
        for offset, theirs in enumerate(proof):
            if _meets(mine, theirs):
                parent[root(low)] = root(len(graphics) + offset)

    groups: dict[int, list[int]] = {}
    for index in range(len(members)):
        groups.setdefault(root(index), []).append(index)

    stretches: list[Stretch] = []
    for indexes in groups.values():
        side_graphics = [members[i] for i in indexes if i < len(graphics)]
        side_proof = [members[i] for i in indexes if i >= len(graphics)]
        if not side_graphics or not side_proof:
            continue
        start = min(member.start_s for member in side_graphics + side_proof)
        end = max(member.end_s for member in side_graphics + side_proof)
        phases = _snapped(_smoothed(_raw_phases(side_graphics, side_proof)), pauses)
        graphic_segments = _graphic_segments(side_graphics, phases)
        code = _refusal(graphic_segments, start, end, bites)
        if code is not None:
            refused.extend(
                Refused(scene_id, texts[seg.source_id].key, texts[seg.source_id].text, code)
                for seg in graphic_segments
            )
            continue
        rounded = tuple(
            Phase(round(p.start_s, _DECIMALS), round(p.end_s, _DECIMALS), p.layout) for p in phases
        )
        ordered_proof = sorted(side_proof, key=lambda member: (member.start_s, member.source_id))
        stretches.append(
            Stretch(
                scene_id=scene_id,
                start_s=round(start, _DECIMALS),
                end_s=round(end, _DECIMALS),
                graphics=graphic_segments,
                evidence=_evidence_segments(side_proof, phases),
                phases=rounded,
                moves=tuple(
                    Move(after.start_s, before.layout, after.layout)
                    for before, after in zip(rounded, rounded[1:], strict=False)
                ),
                shot_ids=tuple(m.source_id for m in ordered_proof if m.kind == KIND_SHOT),
                card_ids=tuple(m.source_id for m in ordered_proof if m.kind == KIND_CARD),
                absorbed_card_ids=_absorbed(side_proof, phases),
            )
        )
    stretches.sort(key=lambda found: found.start_s)
    return Found(stretches=tuple(stretches), refused=tuple(refused))


def _refusal(
    graphic_segments: tuple[Segment, ...],
    start_s: float,
    end_s: float,
    bites: list[evidence_cards.Slot],
) -> str | None:
    if any(bite.start_s < end_s and bite.end_s > start_s for bite in bites):
        return SOUNDBITE
    for segment in graphic_segments:
        frames = graphic_overlays.clip_frames(segment.draw_start_s, segment.draw_end_s)
        if frames > graphic_overlays.MAX_FRAMES:
            return TOO_LONG
    return None
