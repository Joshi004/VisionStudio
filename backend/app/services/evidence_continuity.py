"""Which evidence shots continue the one before them (CNT-001,
`Evidence_continuity_implementation_phases.md` sections 3 and 4.2).

A **follow-on shot** is an evidence shot whose clip starts on exactly the picture the evidence shot
right before it (its **lead**) ends on, and scrolls the real page to its own quote. The lead's
piece is the **partner**. A shot continues its lead only when, checked in this order (the first
rule that fails is the reason):

1. `not_adjacent`: the lead ends where the shot starts;
2. `split`: neither is drawn split (EVD-016 callouts, or a member of an OVL-007 stretch);
3. `other_source`: both pieces come from one document: the same kind, and for a PDF the same
   `pdf_sha256`, for a web page the same final URL and viewport;
4. the pair can be placed in one world: both captures have a usable geometry with a context
   (`no_world`), a PDF crop is not wider or taller than its page (its `context_box` is clamped,
   `no_world`), two PDF pieces are on one page or on pages at most `PDF_MAX_PAGES_APART` apart
   (`pages_apart`, CNT-006) whose stack places them (pages of one width, `no_world`), and two
   web pieces have a strip of one page load that holds both screens, on either piece
   (`no_strip`, CNT-005);
5. `too_short`: the shot is at least `MIN_FOLLOW_S` long;
6. `no_room`: the camera path stays inside the known pixels (a test given by the caller).

Claims are never compared: two pieces of one PDF page join even when they prove two claims. In a
chain A, B, C the shot C is checked against B only. Nothing is reported for an evidence shot
whose shot before is not an evidence shot.

Pure: no I/O, no clock. Times are seconds on the scene's timeline (`ShotSpan.start_s`, `end_s`).
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Final

from app.services import evidence_clip_layout

# The shortest follow-on shot: the shortest move, a shortened sweep and the hold.
MIN_FOLLOW_S: Final = 2.5
# A lead ends where the next shot starts when the two times are this close.
ADJACENT_S: Final = 0.001
# A crop's `context_box` that reaches this close to both edges of the page on one axis may have
# been clamped by the capture tool (a crop wider or taller than its page), so it is not trusted.
CLAMP_EPS: Final = 1e-4
# Two PDF pieces join across at most this many pages: the next page or the one before (CNT-006).
PDF_MAX_PAGES_APART: Final = 1

PDF_PAGE: Final = "pdf_page"
WEB_STRIP: Final = "web_strip"
PDF_PAGES: Final = "pdf_pages"
SOURCES: Final = (PDF_PAGE, WEB_STRIP, PDF_PAGES)

NOT_ADJACENT: Final = "not_adjacent"
SPLIT: Final = "split"
OTHER_SOURCE: Final = "other_source"
NO_WORLD: Final = "no_world"
PAGES_APART: Final = "pages_apart"
NO_STRIP: Final = "no_strip"
TOO_SHORT: Final = "too_short"
NO_ROOM: Final = "no_room"
REASONS: Final = (
    NOT_ADJACENT,
    SPLIT,
    OTHER_SOURCE,
    NO_WORLD,
    PAGES_APART,
    NO_STRIP,
    TOO_SHORT,
    NO_ROOM,
)

_PDF: Final = "pdf"
_WEB: Final = "web"


@dataclass(frozen=True)
class Strip:
    """A strip of a web page (`evidence_strip`, CNT-005) seen from one piece: `box` is that
    piece's screen and `partner_box` the screen of the piece `partner_item_key`, both
    `(x, y, w, h)` as fractions of the strip. `sha256` names the strip's file."""

    partner_item_key: str
    sha256: str
    image_px: tuple[int, int]
    box: tuple[float, float, float, float]
    partner_box: tuple[float, float, float, float]


@dataclass(frozen=True)
class Piece:
    """What the decision needs of a piece of evidence (`evidence_item`): `final_url` is the
    item's `source.final_url`, and `strips` the strips stored with it (a web piece only)."""

    item_key: str
    kind: str | None
    capture: Any
    pdf_sha256: str | None
    final_url: str | None
    strips: tuple[Strip, ...] = ()


@dataclass(frozen=True)
class Shot:
    """One shot of a scene's plan, of any type, in plan order. `item_key` is set only for an
    evidence shot; `frames` is its clip's length, or None when it is not known."""

    shot_id: str
    start_s: float
    end_s: float
    frames: int | None
    item_key: str | None = None
    split: bool = False


@dataclass(frozen=True)
class Join:
    """The shot `shot_id` continues `lead_shot_id`, whose piece is `partner_item_key`. `strip_id`
    names the strip of a `web_strip` join."""

    shot_id: str
    lead_shot_id: str
    partner_item_key: str
    source: str
    strip_id: str | None = None


@dataclass(frozen=True)
class NoJoin:
    """The evidence shot `shot_id` follows an evidence shot but does not continue it, and why."""

    shot_id: str
    reason: str


# Whether the camera path from the lead's quote to the shot's quote stays inside the known pixels:
# `(lead, shot, partner, piece)`.
Room = Callable[[Shot, Shot, Piece, Piece], bool]


def _always_room(lead: Shot, shot: Shot, partner: Piece, piece: Piece) -> bool:
    return True


def _clamped(capture: Any) -> bool:
    """Whether a PDF capture's `context_box` reaches both edges of the page on an axis."""
    x, y, w, h = (float(value) for value in capture["context_box"])
    return (x <= CLAMP_EPS and x + w >= 1 - CLAMP_EPS) or (
        y <= CLAMP_EPS and y + h >= 1 - CLAMP_EPS
    )


def _viewport(capture: Any) -> Any:
    return capture.get("viewport") if isinstance(capture, dict) else None


def _page(capture: Any) -> int | None:
    page = capture.get("page") if isinstance(capture, dict) else None
    return page if isinstance(page, int) and not isinstance(page, bool) and page > 0 else None


def _same_source(partner: Piece, piece: Piece) -> bool:
    if partner.kind != piece.kind:
        return False
    if piece.kind == _PDF:
        return partner.pdf_sha256 is not None and partner.pdf_sha256 == piece.pdf_sha256
    if piece.kind == _WEB:
        return (
            partner.final_url is not None
            and partner.final_url == piece.final_url
            and _viewport(partner.capture) == _viewport(piece.capture)
        )
    return True


def strip_between(partner: Piece, piece: Piece) -> Strip | None:
    """The strip that holds both pieces' screens, seen from `piece`: one stored with `piece` that
    names the partner, else one stored with the partner that names `piece` (its boxes swapped,
    so `box` is always `piece`'s screen). None when there is neither. Pure."""
    for strip in piece.strips:
        if strip.partner_item_key == partner.item_key:
            return strip
    for strip in partner.strips:
        if strip.partner_item_key == piece.item_key:
            return Strip(
                partner_item_key=partner.item_key,
                sha256=strip.sha256,
                image_px=strip.image_px,
                box=strip.partner_box,
                partner_box=strip.box,
            )
    return None


def _world(partner: Piece | None, piece: Piece | None) -> str | None:
    """Why the pair cannot be placed in one world, or None when it can."""
    if partner is None or piece is None:
        return NO_WORLD
    for one in (partner, piece):
        geometry = evidence_clip_layout.geometry_of(one.capture)
        if geometry is None or geometry.context is None:
            return NO_WORLD
    if piece.kind == _WEB:
        return None if strip_between(partner, piece) is not None else NO_STRIP
    if piece.kind != _PDF:
        return NO_WORLD
    partner_page, page = _page(partner.capture), _page(piece.capture)
    if partner_page is None or page is None or abs(partner_page - page) > PDF_MAX_PAGES_APART:
        return PAGES_APART
    if _clamped(partner.capture) or _clamped(piece.capture):
        return NO_WORLD
    if partner_page != page and (
        evidence_clip_layout.pdf_pages_placement(partner.capture, piece.capture) is None
    ):
        return NO_WORLD
    return None


def pdf_source(partner: Piece, piece: Piece) -> str:
    """How two PDF pieces that can be placed in one world share it: one page (`pdf_page`) or a
    stack of neighbouring pages (`pdf_pages`, CNT-006). Pure."""
    return PDF_PAGE if _page(partner.capture) == _page(piece.capture) else PDF_PAGES


def _reason(
    lead: Shot,
    shot: Shot,
    partner: Piece | None,
    piece: Piece | None,
    fps: int,
    room: Room,
) -> str | None:
    """The first rule the pair fails, or None when the shot continues its lead."""
    if abs(lead.end_s - shot.start_s) > ADJACENT_S:
        return NOT_ADJACENT
    if lead.split or shot.split:
        return SPLIT
    if partner is not None and piece is not None and not _same_source(partner, piece):
        return OTHER_SOURCE
    world = _world(partner, piece)
    if world is not None:
        return world
    if shot.frames is None or shot.frames < round(MIN_FOLLOW_S * fps):
        return TOO_SHORT
    assert partner is not None and piece is not None  # `_world` made sure
    if not room(lead, shot, partner, piece):
        return NO_ROOM
    return None


def decide(
    shots: Sequence[Shot],
    pieces: Mapping[str, Piece],
    fps: int,
    room: Room | None = None,
) -> list[Join | NoJoin]:
    """For each evidence shot of one scene (`shots`, every shot in plan order) whose shot before
    is also an evidence shot: the lead it continues, or the reason it does not. `pieces` are the
    usable pieces of the newest import by `item_key`. Without `room` every camera path is taken
    to fit. Pure."""
    test = room or _always_room
    found: list[Join | NoJoin] = []
    for lead, shot in zip(shots, shots[1:], strict=False):
        if lead.item_key is None or shot.item_key is None:
            continue
        partner = pieces.get(lead.item_key)
        piece = pieces.get(shot.item_key)
        reason = _reason(lead, shot, partner, piece, fps, test)
        if reason is None:
            assert partner is not None and piece is not None  # `_reason` made sure
            strip = strip_between(partner, piece) if piece.kind == _WEB else None
            if strip is not None:
                found.append(
                    Join(shot.shot_id, lead.shot_id, lead.item_key, WEB_STRIP, strip.sha256)
                )
            else:
                source = pdf_source(partner, piece)
                found.append(Join(shot.shot_id, lead.shot_id, lead.item_key, source))
        else:
            found.append(NoJoin(shot.shot_id, reason))
    return found
