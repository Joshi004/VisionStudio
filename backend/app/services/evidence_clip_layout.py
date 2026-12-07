"""Where the camera of an evidence clip looks, and whether the quote can be read (EVD-008,
`Evidence_layer_implementation_phases.md` §4.7).

Pure functions, no I/O. The render job (`jobs/render_evidence_clip.py`), the review screen
(readability, worked out on read) and, later, the exact-length clips of EVD-009 all use this one
module, so the motion service only draws what is decided here.

**World coordinates** are the pixels of the stored screenshot (`image`): the image is the box
`[0, 0, image_w, image_h]`. The taller context image sits around it. The capture records where the
image sits inside the context as fractions (`context_box`), so the context's own box in the world is
`[-x * image_w / w, -y * image_h / h, image_w / w, image_h / h]`. The quote's rectangles are
fractions of the image, so they are `[x * image_w, y * image_h, w * image_w, h * image_h]` here.

**The camera** is a box of the world that has the output frame's shape: what is on screen. It starts
wide (the image, grown a little when the context allows it) and ends on the quote, which is put in
the middle of the **stage**: the part of the frame inside the safe area, below the source badge and
above the caption zone. So the highlight is never in the caption zone.

**Readability.** After the zoom the quote's lines have a height in output pixels. A line must be at
least `MIN_TEXT_HEIGHT_RATIO` of the frame's shorter side (38 px at 1080), or the clip carries a
warning.

**Panel moves** (TRN-004, `Shot_transitions_implementation_phases.md`). The split clip of an
evidence shot covers the shot's whole span: full screen while the evidence is alone, in its panel
while a graphic is beside it. At each change the panel eases between the two (`PanelMove`). Every
frame of a move gets its own panel rectangle and a camera worked out for exactly that size, so the
camera always has the shape of what is shown and the quote stays in the middle of the stage. The
zoom and the sweep never run through a move.

**Follow-on clips** (CNT-002, `Evidence_continuity_implementation_phases.md` §4.3, §4.4). The clip
of an evidence shot that continues the one before it (its lead, whose piece is the partner) starts
on the lead's last picture: the partner's image, its full highlight and its end camera, placed in
this piece's world (`Placement`), over the very crop of the page the lead clip drew. The browser
rounds the size of each picture to whole pixels, so only the lead's own context crop, drawn in the
lead's own box, gives exactly the lead's last frame. The camera then travels over the page to this
piece's end camera while that picture of the lead fades out, and the quote is swept and held as
usual. Every camera of the move is worked out here, one per frame, so the motion service only draws
them. Two web pieces of one page (CNT-005) are placed through a strip of the page taken in one
load, which is then the clip's context, and the camera must stay on it. Two PDF pieces on
neighbouring pages (CNT-006) are placed through a stack of their two pages, one under the other
with a gap of the background between them, which is then the clip's context.
"""

from __future__ import annotations

import math
import statistics
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Final

from app.services import evidence_layout, graphics_resolve, split_stretches

Box = tuple[float, float, float, float]

# The median height of a line of the quote on the output frame, as a share of the shorter side.
MIN_TEXT_HEIGHT_RATIO: Final = 0.035
# Output pixels for one pixel of the screenshot, at most: a short quote is not blown up into a blur.
MAX_ZOOM: Final = 2.0
# How much the wide framing grows beyond the image, when the context has room for it.
START_GROW: Final = 1.25
# Room around the quote, in lines' heights, on every side.
QUOTE_PAD_LINES: Final = 0.5
MAX_RECTS: Final = 12

# The badge strip at the top of the safe area, and the gaps around the stage, as shares of the
# shorter side of the frame.
BADGE_HEIGHT_RATIO: Final = 0.075
STAGE_GAP_RATIO: Final = 0.02

# The parts of the clip, in seconds. The hold after the sweep is at least `MIN_HOLD_S`; when the
# clip is too short for all of them, the other three shrink together.
WIDE_S: Final = 0.6
ZOOM_S: Final = 1.4
SWEEP_S: Final = 1.2
MIN_HOLD_S: Final = 1.0
# The length of a preview from the review screen (EVD-008).
PREVIEW_S: Final = 6.0

# An evidence card (EVD-011) is the same clip drawn on a canvas the size of the card, which sits in
# the output frame at `card_box`. The picture keeps `CARD_PAD_RATIO` of the card's shorter side
# free, the corners are `CARD_RADIUS_RATIO` of the frame's shorter side, and the card fades in and
# out over `CARD_FADE_S`.
CARD_PAD_RATIO: Final = 0.03
CARD_RADIUS_RATIO: Final = 0.02
CARD_FADE_S: Final = 0.25
MIN_CARD_SIDE_PX: Final = 64
# Portrait: the card is in the callout zone (`callout_render.zone_box`): from 12 % of the height
# down to 55 % of it, or to the captions when they are higher.
PORTRAIT_CARD_TOP: Final = 0.12
PORTRAIT_CARD_BOTTOM: Final = 0.55

# The layouts of a split clip whose panel moves (TRN-004).
LAYOUT_SPLIT: Final = split_stretches.LAYOUT_SPLIT
LAYOUT_ALONE: Final = split_stretches.LAYOUT_EVIDENCE_ALONE
# A move with fewer frames than this is not drawn: the change is a plain cut (as in
# `visual_track.MIN_TRANSITION_FRAMES`).
MIN_MOVE_FRAMES: Final = 4

# The move of a follow-on clip (CNT-002), in seconds: `MOVE_MIN_S`, plus `MOVE_PER_SCREEN_S` for
# every screen travelled (the size of the widest camera of the move), at most `MOVE_MAX_S`.
MOVE_MIN_S: Final = 0.8
MOVE_PER_SCREEN_S: Final = 0.15
MOVE_MAX_S: Final = 1.8
# The partner's image and highlight fade out over this share of the move.
PARTNER_FADE_SHARE: Final = 0.5
# Two crops of one page map into each other only when their scales on x and y agree this closely.
PLACEMENT_SCALE_TOLERANCE: Final = 0.01
# How far a camera of the move may reach past the known pixels, in world pixels.
ROOM_TOLERANCE_PX: Final = 0.5
# The gap between two pages of a stack (CNT-006), as a share of the page's width.
PAGE_GAP_SHARE: Final = 0.02


@dataclass(frozen=True)
class Geometry:
    """What a capture says about the picture, in world coordinates."""

    image_w: int
    image_h: int
    # The quote's lines, one box each, in world pixels.
    rects: list[Box]
    # The context image's box in the world, or None when the capture has no context box.
    context: Box | None


@dataclass(frozen=True)
class Timeline:
    """The frames at which the camera starts and stops zooming and the highlight starts and stops
    sweeping. The clip holds on the quote from `sweep_end` to its last frame."""

    zoom_start: int
    zoom_end: int
    sweep_start: int
    sweep_end: int


@dataclass(frozen=True)
class PanelMove:
    """A change of a split clip's layout (TRN-004), to `to_layout`: `split` is from full screen to
    the panel, `evidence_alone` back. The panel eases over `frames` frames from `start_frame`; a
    move of no frames is a plain cut at `start_frame`."""

    start_frame: int
    frames: int
    to_layout: str

    @property
    def end_frame(self) -> int:
        return self.start_frame + self.frames


@dataclass(frozen=True)
class Shape:
    """The full-frame shape of a split clip whose evidence is also alone: the cameras and the
    badge, in the frame's pixels."""

    start: Box
    end: Box
    badge: Box


@dataclass(frozen=True)
class MoveStep:
    """One frame of a move: the panel's rectangle on the frame, the camera (in its shape), the
    badge in the rectangle's own pixels, and the opacity of the line at the panel's edge."""

    rect: Box
    camera: Box
    badge: Box
    edge_opacity: float


@dataclass(frozen=True)
class PlannedMove:
    move: PanelMove
    steps: tuple[MoveStep, ...]


@dataclass(frozen=True)
class Placement:
    """The partner of a follow-on clip in this piece's world (CNT-002): the context's box, where
    the partner's own image and its quote's lines sit, and the similarity that takes the partner's
    world into this one (a point `(x, y)` goes to `origin + scale * (x, y)`)."""

    context: Box
    partner_box: Box
    partner_rects: tuple[Box, ...]
    origin: tuple[float, float]
    scale: float
    # Every camera of the move, both end cameras included, must stay inside `context`. Set for a
    # web strip (CNT-005): past the strip a plain clip shows its own context, so this clip would
    # show background there.
    exact_room: bool = False
    # Two PDF pieces on neighbouring pages (CNT-006): the partner's page in this world, above or
    # below this piece's page (`Geometry.context`); `context` is then the stack of both.
    partner_page: Box | None = None


@dataclass(frozen=True)
class Follow:
    """The move of a follow-on clip: one camera for each of its first `len(cameras)` frames (the
    first is the lead's end camera), the partner's image and lines, the frames over which they fade
    out, and the width of the widest camera of the move. `partner_context_crop` is the lead clip's
    own context crop, in the partner's world (`partner_context` is the partner's context box
    there), or None when the lead clip sent no context; `origin` and `scale` take the partner's
    world into this one. For two pieces on neighbouring pages (CNT-006), `page_frame` is the frame
    at which the badge's page number changes from the partner's page to this one; `backdrop` is
    the lead's end camera, where the lead clip showed background wherever its pictures end, so
    the lead's picture is drawn over the background in that box; and `cover` holds the gap and
    the partner's page (from this page's edge to a gap past the partner's), which turn into the
    background from `page_frame` to the end of the move, so the clip ends on the picture a plain
    clip of this piece ends on (and a chain needs nothing special). All three are None for any
    other pair."""

    cameras: tuple[Box, ...]
    partner_box: Box
    partner_rects: tuple[Box, ...]
    fade_frames: int
    widest: float
    partner_context: Box | None
    partner_context_crop: Box | None
    origin: tuple[float, float]
    scale: float
    page_frame: int | None = None
    backdrop: Box | None = None
    cover: Box | None = None


@dataclass(frozen=True)
class ClipPlan:
    """Everything the motion service needs besides the images and the words."""

    width: int
    height: int
    fps: int
    frames: int
    geometry: Geometry
    start: Box
    end: Box
    # Output pixels for one world pixel at the end of the zoom.
    zoom: float
    stage: Box
    badge: Box
    timeline: Timeline
    # The part of the context image that is ever on screen and that the image does not cover, in
    # world coordinates, or None when the image alone covers every frame.
    context_crop: Box | None
    text_height_px: float
    min_text_height_px: float
    # An evidence card (EVD-011): `width` and `height` are the card's own size, and the corners of
    # its panel have this radius in pixels.
    card: bool = False
    card_radius: int = 0
    # A split evidence shot (EVD-016): `width` and `height` are the evidence panel's own size,
    # `panel` is where the panel sits on the output frame and `panel_edge` the side that touches
    # the callout panel. `safe` and `caption` are then the panel's own safe area and the part of
    # the caption zone that falls in it (None when none does).
    panel: tuple[int, int, int, int] | None = None
    panel_edge: str | None = None
    safe: dict[str, int] | None = None
    caption: dict[str, int] | None = None
    # A split clip whose evidence is also alone (TRN-004): the full-frame shape, the layout at the
    # first frame and the moves between the layouts. `start`, `end`, `badge` and the readability
    # above stay the panel's.
    full: Shape | None = None
    first_layout: str | None = None
    moves: tuple[PlannedMove, ...] = ()
    # A follow-on clip (CNT-002): `start` is the lead's end camera in this world, and the timeline's
    # zoom is the move.
    follow: Follow | None = None

    @property
    def readable(self) -> bool:
        return self.text_height_px >= self.min_text_height_px


def _finite(value: object) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool) and math.isfinite(value)


def _numbers(value: object, length: int) -> list[float] | None:
    if isinstance(value, list) and len(value) == length and all(_finite(n) for n in value):
        return [float(n) for n in value]
    return None


def geometry_of(capture: Any) -> Geometry | None:
    """The geometry of a stored capture (`evidence_item.capture`), or None when it has no usable
    image size or no usable rectangle. Pure.
    """
    if not isinstance(capture, dict):
        return None
    size = _numbers(capture.get("image_px"), 2)
    if size is None or size[0] < 1 or size[1] < 1:
        return None
    image_w, image_h = int(size[0]), int(size[1])
    rects: list[Box] = []
    raw = capture.get("rects")
    for entry in raw if isinstance(raw, list) else []:
        values = _numbers(entry, 4)
        if values is None:
            continue
        x, y, w, h = values
        if w <= 0 or h <= 0 or x < 0 or y < 0 or x + w > 1.0001 or y + h > 1.0001:
            continue
        rects.append((x * image_w, y * image_h, w * image_w, h * image_h))
    if not rects or len(rects) > MAX_RECTS:
        return None
    context: Box | None = None
    box = _numbers(capture.get("context_box"), 4)
    if box is not None and box[2] > 0 and box[3] > 0:
        cx, cy, cw, ch = box
        context = (-cx * image_w / cw, -cy * image_h / ch, image_w / cw, image_h / ch)
    return Geometry(image_w=image_w, image_h=image_h, rects=rects, context=context)


def safe_and_caption(width: int, height: int) -> tuple[dict[str, int], dict[str, int]]:
    """The safe area and the caption zone of a frame, as every graphic gets them."""
    return graphics_resolve.safe_area(width, height), graphics_resolve.caption_zone(width, height)


def badge_box(width: int, height: int, safe: dict[str, int]) -> Box:
    """The strip for the source badge, at the top of the safe area: `[x, y, width, height]`."""
    unit = min(width, height)
    return (
        float(safe["left"]),
        float(safe["top"]),
        float(safe["right"] - safe["left"]),
        float(round(BADGE_HEIGHT_RATIO * unit)),
    )


def stage_box(width: int, height: int, safe: dict[str, int], caption: dict[str, int] | None) -> Box:
    """Where the quote ends up: inside the safe area, below the badge, above the captions. A card
    has no captions (`caption` None): the stage reaches the bottom of its safe area."""
    unit = min(width, height)
    gap = round(STAGE_GAP_RATIO * unit)
    badge = badge_box(width, height, safe)
    top = badge[1] + badge[3] + gap
    bottom = safe["bottom"] if caption is None else caption["top"] - gap
    return (
        float(safe["left"]),
        float(top),
        float(safe["right"] - safe["left"]),
        float(max(1.0, bottom - top)),
    )


def _union(boxes: list[Box]) -> Box:
    left = min(box[0] for box in boxes)
    top = min(box[1] for box in boxes)
    right = max(box[0] + box[2] for box in boxes)
    bottom = max(box[1] + box[3] for box in boxes)
    return (left, top, right - left, bottom - top)


def _median_line_height(rects: list[Box]) -> float:
    return float(statistics.median(rect[3] for rect in rects))


def end_camera(geometry: Geometry, width: float, height: float, stage: Box) -> tuple[Box, float]:
    """The camera at the end of the zoom and its zoom (output pixels per world pixel): the quote's
    lines, with a little room, fill the stage as far as the zoom limit allows, and its middle is
    the stage's middle. Pure.
    """
    pad = QUOTE_PAD_LINES * _median_line_height(geometry.rects)
    quote = _union(geometry.rects)
    quote_w, quote_h = quote[2] + 2 * pad, quote[3] + 2 * pad
    zoom = min(stage[2] / quote_w, stage[3] / quote_h, MAX_ZOOM)
    centre_x = quote[0] + quote[2] / 2
    centre_y = quote[1] + quote[3] / 2
    stage_cx = stage[0] + stage[2] / 2
    stage_cy = stage[1] + stage[3] / 2
    cam_w, cam_h = width / zoom, height / zoom
    return (centre_x - stage_cx / zoom, centre_y - stage_cy / zoom, cam_w, cam_h), zoom


def start_camera(geometry: Geometry, width: float, height: float, end: Box) -> Box:
    """The wide framing: the image, grown by `START_GROW` when the context has room, in the
    frame's shape, inside the context (or inside the image when there is no context). It is never
    narrower than the end camera, so the camera only ever moves in. Pure.
    """
    aspect = width / height
    bounds: Box = geometry.context or (0.0, 0.0, float(geometry.image_w), float(geometry.image_h))
    cover_w = max(float(geometry.image_w), geometry.image_h * aspect)
    cam_w = cover_w * START_GROW
    cam_h = cam_w / aspect
    shrink = min(1.0, bounds[2] / cam_w, bounds[3] / cam_h)
    cam_w, cam_h = cam_w * shrink, cam_h * shrink
    centre_x = geometry.image_w / 2
    centre_y = geometry.image_h / 2
    left = min(max(centre_x - cam_w / 2, bounds[0]), bounds[0] + bounds[2] - cam_w)
    top = min(max(centre_y - cam_h / 2, bounds[1]), bounds[1] + bounds[3] - cam_h)
    start = (left, top, cam_w, cam_h)
    return end if end[2] > start[2] else start


def timeline(frames: int, fps: int, *, hold: bool = True) -> Timeline:
    """The parts of a clip of `frames` frames (see the module's constants). The wide framing, the
    zoom and the sweep shrink together when the clip leaves less than `MIN_HOLD_S` of hold.
    Without `hold` (a part of a clip that more frames follow) they only have to fit. Pure.
    """
    wide, zoom, sweep = WIDE_S * fps, ZOOM_S * fps, SWEEP_S * fps
    available = max(1.0, frames - (MIN_HOLD_S * fps if hold else 0.0))
    scale = min(1.0, available / (wide + zoom + sweep))
    zoom_start = round(wide * scale)
    zoom_end = zoom_start + max(1, round(zoom * scale))
    sweep_start = zoom_end
    sweep_end = sweep_start + max(1, round(sweep * scale))
    return Timeline(zoom_start, zoom_end, sweep_start, min(sweep_end, frames - 1))


def _even(value: float) -> int:
    return max(MIN_CARD_SIDE_PX, round(value / 2) * 2)


def card_box(width: int, height: int) -> tuple[int, int, int, int]:
    """Where an evidence card sits on the output frame, `(x, y, width, height)` in pixels with
    even sizes (EVD-011). Landscape: the right half of the safe area, from its top down to the
    captions (the presenter is expected on the left, as for callouts). Portrait: the full width of
    the safe area, in the callout zone. Pure.
    """
    safe, caption = safe_and_caption(width, height)
    gap = round(STAGE_GAP_RATIO * min(width, height))
    bottom = caption["top"] - gap
    if width > height:
        left = safe["left"] + (safe["right"] - safe["left"]) // 2
        top = safe["top"]
        right = safe["right"]
    else:
        left = safe["left"]
        top = round(PORTRAIT_CARD_TOP * height)
        bottom = min(bottom, round(PORTRAIT_CARD_BOTTOM * height))
        right = safe["right"]
    card_w = min(_even(right - left), width // 2 * 2)
    card_h = min(_even(bottom - top), height // 2 * 2)
    x = max(0, min(left, width - card_w))
    y = max(0, min(top, height - card_h))
    return x, y, card_w, card_h


def split_panel(width: int, height: int) -> tuple[int, int, int, int]:
    """Where the evidence panel of a split shot sits on the output frame (EVD-016)."""
    return evidence_layout.panels(width, height).evidence


def panel_caption(
    frame: tuple[int, int], panel: tuple[int, int, int, int]
) -> dict[str, int] | None:
    """The part of the frame's caption zone that falls in the panel, in the panel's own pixels, or
    None when the captions are not over the panel."""
    zone = graphics_resolve.caption_zone(frame[0], frame[1])
    top, bottom = zone["top"] - panel[1], zone["bottom"] - panel[1]
    if bottom <= 0 or top >= panel[3]:
        return None
    return {"top": max(0, top), "bottom": min(panel[3], bottom)}


def card_fade_frames(fps: int) -> int:
    return round(CARD_FADE_S * fps)


def card_safe(width: int, height: int) -> dict[str, int]:
    """The safe area of a card's own canvas: the picture and the badge stay inside it."""
    pad = round(CARD_PAD_RATIO * min(width, height))
    return {"left": pad, "top": pad, "right": width - pad, "bottom": height - pad}


# --- A split clip whose panel moves (TRN-004) ----------------------------------------------


def panel_moves(edges: Sequence[tuple[int, str]], frames: int, fps: int) -> tuple[PanelMove, ...]:
    """The moves of a split clip of `frames` frames whose layout changes at `edges`, each
    `(frame, to_layout)` in clip frames and in order. A move into the split ends at its change and
    a move out of it starts at it, so it is drawn in the alone part. An alone part between two
    changes shares its frames between their moves. A move that gets fewer than `MIN_MOVE_FRAMES`
    is a plain cut. Pure."""
    wanted = round(split_stretches.MOVE_S * fps)
    bounds = [0, *(frame for frame, _ in edges), frames]
    found: list[PanelMove] = []
    for number, (frame, to_layout) in enumerate(edges):
        if to_layout == LAYOUT_SPLIT:
            low, high = bounds[number], frame
            shared = number > 0
        else:
            low, high = frame, bounds[number + 2]
            shared = number + 1 < len(edges)
        room = (high - low) // 2 if shared else high - low
        length = min(wanted, room)
        if length < MIN_MOVE_FRAMES:
            found.append(PanelMove(frame, 0, to_layout))
        elif to_layout == LAYOUT_SPLIT:
            found.append(PanelMove(frame - length, length, to_layout))
        else:
            found.append(PanelMove(frame, length, to_layout))
    return tuple(found)


def _check_moves(moves: Sequence[PanelMove], frames: int) -> str:
    """The layout at the first frame of a clip with these moves. Raises ValueError when they are
    not in order, overlap, leave the clip or do not change the layout each time."""
    first = LAYOUT_ALONE if moves[0].to_layout == LAYOUT_SPLIT else LAYOUT_SPLIT
    layout, reach = first, 0
    for move in moves:
        if move.to_layout not in (LAYOUT_SPLIT, LAYOUT_ALONE) or move.to_layout == layout:
            raise ValueError("Each move of a split clip must change its layout.")
        if move.frames < 0 or move.start_frame < reach or move.end_frame > frames:
            raise ValueError("The moves of a split clip must be in order and inside it.")
        layout, reach = move.to_layout, max(reach, move.end_frame)
    return first


def _still_windows(frames: int, moves: Sequence[PanelMove]) -> list[tuple[int, int]]:
    """The parts of the clip between its moves, `(first frame, end frame)`. A cut splits them
    too."""
    windows: list[tuple[int, int]] = []
    low = 0
    for move in moves:
        if move.start_frame > low:
            windows.append((low, move.start_frame))
        low = max(low, move.end_frame)
    if frames > low:
        windows.append((low, frames))
    return windows


def placed_timeline(frames: int, fps: int, moves: Sequence[PanelMove]) -> Timeline:
    """The timeline of a split clip with moves: the wide framing, the zoom and the sweep in the
    first part between moves that fits them at full speed (the last part also needs the hold),
    else in the longest part, shrunk to fit. So neither runs through a move. Pure."""
    windows = _still_windows(frames, moves)
    if not windows:
        raise ValueError("A split clip needs frames that are not in a move.")
    last = len(windows) - 1
    needed = (WIDE_S + ZOOM_S + SWEEP_S) * fps

    def fits(number: int) -> bool:
        low, high = windows[number]
        return high - low >= needed + (MIN_HOLD_S * fps if number == last else 0.0)

    chosen = next((number for number in range(len(windows)) if fits(number)), None)
    if chosen is None:
        chosen = max(range(len(windows)), key=lambda i: (windows[i][1] - windows[i][0], -i))
    low, high = windows[chosen]
    part = timeline(high - low, fps, hold=chosen == last)
    return Timeline(
        part.zoom_start + low, part.zoom_end + low, part.sweep_start + low, part.sweep_end + low
    )


def _ease(t: float) -> float:
    """The cubic ease in and out of `motion/src/shared/camera.tsx`."""
    return 4 * t * t * t if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2


def _lerp(low: Box, high: Box, t: float) -> Box:
    return (
        low[0] + (high[0] - low[0]) * t,
        low[1] + (high[1] - low[1]) * t,
        low[2] + (high[2] - low[2]) * t,
        low[3] + (high[3] - low[3]) * t,
    )


def _same_aspect(camera: Box, rect: Box) -> bool:
    return abs(camera[2] * rect[3] - camera[3] * rect[2]) <= 1e-6 * camera[2] * rect[3]


def _context_crop(geometry: Geometry, cameras: Sequence[Box]) -> Box | None:
    """The part of the context that the cameras ever show, or None when there is no context or
    the image alone covers every camera."""
    if geometry.context is None:
        return None
    ctx = geometry.context
    wanted = _union(list(cameras))
    left, top = max(wanted[0], ctx[0]), max(wanted[1], ctx[1])
    right = min(wanted[0] + wanted[2], ctx[0] + ctx[2])
    bottom = min(wanted[1] + wanted[3], ctx[1] + ctx[3])
    inside = (0.0, 0.0, float(geometry.image_w), float(geometry.image_h))
    covered = (
        left >= inside[0] - 0.5
        and top >= inside[1] - 0.5
        and right <= inside[0] + inside[2] + 0.5
        and bottom <= inside[1] + inside[3] + 0.5
    )
    if right > left and bottom > top and not covered:
        return (left, top, right - left, bottom - top)
    return None


def _steps(
    move: PanelMove,
    geometry: Geometry,
    line: Timeline,
    rects: tuple[Box, Box],
    stages: tuple[Box, Box],
    badges: tuple[Box, Box],
) -> tuple[MoveStep, ...]:
    """Each frame of a move. `rects`, `stages` and `badges` are the full frame's and the panel's;
    the stages and badges are in the rectangle's own pixels. Like a transition, the first frame is
    already a step in and the frame after the move is the finished layout."""
    steps: list[MoveStep] = []
    for number in range(move.frames):
        frame = move.start_frame + number
        eased = _ease((number + 1) / (move.frames + 1))
        share = eased if move.to_layout == LAYOUT_SPLIT else 1.0 - eased
        rect = _lerp(rects[0], rects[1], share)
        end, _ = end_camera(geometry, rect[2], rect[3], _lerp(stages[0], stages[1], share))
        if frame >= line.zoom_end:
            camera = end
        elif frame < line.zoom_start:
            camera = start_camera(geometry, rect[2], rect[3], end)
        else:
            raise AssertionError("The zoom of a split clip runs through a move.")
        if not _same_aspect(camera, rect):
            raise AssertionError("A camera of a move does not have its panel's shape.")
        steps.append(MoveStep(rect, camera, _lerp(badges[0], badges[1], share), round(share, 4)))
    return tuple(steps)


def plan(
    geometry: Geometry,
    width: int,
    height: int,
    fps: int,
    frames: int,
    *,
    card: bool = False,
    frame: tuple[int, int] | None = None,
    panel: tuple[int, int, int, int] | None = None,
    panel_edge: str | None = None,
    moves: Sequence[PanelMove] = (),
) -> ClipPlan:
    """The camera, the stage, the timeline and the readability of a clip of this size. For a card
    (`card`), `width` and `height` are the card's own size and `frame` is the output frame it is
    laid on: the text is judged against the frame's shorter side, and there are no captions in the
    card. For a split shot (`panel`, with `frame`), `width` and `height` are the evidence panel's
    size and the picture is drawn only inside the panel, above the captions that fall in it.
    With `moves` (TRN-004) the clip is also full screen while its evidence is alone, and its panel
    eases between the two. Pure; raises ValueError for moves that do not fit the clip."""
    if panel is not None and frame is not None:
        safe, caption = card_safe(width, height), panel_caption(frame, panel)
    elif card:
        safe, caption = card_safe(width, height), None
    else:
        safe, caption = safe_and_caption(width, height)
    stage = stage_box(width, height, safe, caption)
    end, zoom = end_camera(geometry, width, height, stage)
    start = start_camera(geometry, width, height, end)
    badge = badge_box(width, height, safe)

    line = timeline(frames, fps)
    full: Shape | None = None
    first_layout: str | None = None
    planned: tuple[PlannedMove, ...] = ()
    cameras: list[Box] = [start, end]
    if moves:
        if panel is None or frame is None:
            raise ValueError("Only a split clip can move its panel.")
        first_layout = _check_moves(moves, frames)
        line = placed_timeline(frames, fps, moves)
        full_safe, full_caption = safe_and_caption(frame[0], frame[1])
        full_stage = stage_box(frame[0], frame[1], full_safe, full_caption)
        full_end, _ = end_camera(geometry, frame[0], frame[1], full_stage)
        full = Shape(
            start=start_camera(geometry, frame[0], frame[1], full_end),
            end=full_end,
            badge=badge_box(frame[0], frame[1], full_safe),
        )
        rects: tuple[Box, Box] = (
            (0.0, 0.0, float(frame[0]), float(frame[1])),
            (float(panel[0]), float(panel[1]), float(panel[2]), float(panel[3])),
        )
        planned = tuple(
            PlannedMove(
                move,
                _steps(move, geometry, line, rects, (full_stage, stage), (full.badge, badge)),
            )
            for move in moves
        )
        cameras += [full.start, full.end]
        cameras += [step.camera for planned_move in planned for step in planned_move.steps]

    crop = _context_crop(geometry, cameras)

    return ClipPlan(
        width=width,
        height=height,
        fps=fps,
        frames=frames,
        geometry=geometry,
        start=start,
        end=end,
        zoom=zoom,
        stage=stage,
        badge=badge,
        timeline=line,
        context_crop=crop,
        text_height_px=round(_median_line_height(geometry.rects) * zoom, 1),
        min_text_height_px=round(MIN_TEXT_HEIGHT_RATIO * min(frame or (width, height)), 1),
        card=card,
        card_radius=round(CARD_RADIUS_RATIO * min(frame or (width, height))) if card else 0,
        panel=panel,
        panel_edge=panel_edge,
        safe=safe if panel is not None else None,
        caption=caption if panel is not None else None,
        full=full,
        first_layout=first_layout,
        moves=planned,
    )


# --- A follow-on clip (CNT-002) ---------------------------------------------------------------


def _page_box(capture: Any) -> Box | None:
    box = _numbers(capture.get("context_box"), 4) if isinstance(capture, dict) else None
    if box is None or box[2] <= 0 or box[3] <= 0:
        return None
    return (box[0], box[1], box[2], box[3])


def placed(box: Box, origin: tuple[float, float], scale: float) -> Box:
    """A box of the partner's world in this world (see `Placement`). Pure."""
    return (origin[0] + box[0] * scale, origin[1] + box[1] * scale, box[2] * scale, box[3] * scale)


def _shared_placement(
    geometry: Geometry,
    partner: Geometry,
    box: Box,
    partner_box: Box,
    context: Box,
    *,
    exact_room: bool = False,
) -> Placement | None:
    """The partner placed in this world, when this image sits at `box` and the partner's at
    `partner_box`, both as fractions of one shared surface (a PDF page, a web strip) whose box in
    this world is `context`. None when the two boxes do not scale alike on x and y. Pure."""
    # A partner pixel is `partner_box[2] / partner.image_w` of the surface's width, and a pixel
    # of this world is `box[2] / geometry.image_w` of it; the same on y.
    scale_x = (partner_box[2] / partner.image_w) / (box[2] / geometry.image_w)
    scale_y = (partner_box[3] / partner.image_h) / (box[3] / geometry.image_h)
    if abs(scale_x - scale_y) > PLACEMENT_SCALE_TOLERANCE * max(scale_x, scale_y):
        return None
    # One scale for both axes, so the partner's image, its lines and its camera keep their shapes.
    scale = math.sqrt(scale_x * scale_y)
    origin = (
        (partner_box[0] - box[0]) / box[2] * geometry.image_w,
        (partner_box[1] - box[1]) / box[3] * geometry.image_h,
    )
    partner_image: Box = (0.0, 0.0, float(partner.image_w), float(partner.image_h))
    return Placement(
        context=context,
        partner_box=placed(partner_image, origin, scale),
        partner_rects=tuple(placed(rect, origin, scale) for rect in partner.rects),
        origin=origin,
        scale=scale,
        exact_room=exact_room,
    )


def pdf_page_placement(partner_capture: Any, capture: Any) -> Placement | None:
    """The partner's crop placed in this crop's world, for two crops of one PDF page: both
    `context_box` values are fractions of that page, and the context is the page. None when a
    capture has no usable geometry or page box, or when the two boxes do not scale alike on x and
    y (so they are not true crops of one page). Pure."""
    geometry = geometry_of(capture)
    partner = geometry_of(partner_capture)
    page_box, partner_page_box = _page_box(capture), _page_box(partner_capture)
    if geometry is None or partner is None or geometry.context is None:
        return None
    if page_box is None or partner_page_box is None:
        return None
    return _shared_placement(geometry, partner, page_box, partner_page_box, geometry.context)


def web_strip_placement(
    partner_capture: Any, capture: Any, box: Box, partner_box: Box
) -> Placement | None:
    """The partner's screen placed in this screen's world, for two web pieces of one strip
    (CNT-005): this screen is at `box` and the partner's at `partner_box`, both as fractions of
    the strip, and the context is the strip. Every camera must stay on the strip
    (`Placement.exact_room`). None when a capture has no usable geometry, a box is empty, or the
    two screens do not scale alike on x and y. Pure."""
    geometry = geometry_of(capture)
    partner = geometry_of(partner_capture)
    if geometry is None or partner is None:
        return None
    if min(box[2], box[3], partner_box[2], partner_box[3]) <= 0:
        return None
    x, y, w, h = box
    strip: Box = (
        -x * geometry.image_w / w,
        -y * geometry.image_h / h,
        geometry.image_w / w,
        geometry.image_h / h,
    )
    return _shared_placement(geometry, partner, box, partner_box, strip, exact_room=True)


def _render_scale(capture: Any) -> float | None:
    value = capture.get("render_scale") if isinstance(capture, dict) else None
    return float(value) if _finite(value) and float(value) > 0 else None


def _page_number(capture: Any) -> int | None:
    page = capture.get("page") if isinstance(capture, dict) else None
    return page if isinstance(page, int) and not isinstance(page, bool) and page > 0 else None


def pdf_pages_placement(partner_capture: Any, capture: Any) -> Placement | None:
    """The partner's crop placed in this crop's world, for two crops of neighbouring pages of one
    PDF (CNT-006). Each `context_box` is a fraction of its own page, whose box in its own world is
    the geometry's context. The pages have one width, so the partner's page is scaled to this
    page's width and stacked right above it (an earlier page) or below it (a later page), with
    a gap of `PAGE_GAP_SHARE` of the width; the context is the stack. None when a capture has no
    usable geometry, page box, page number or render scale, when both are on one page, or when
    the scale from the widths and the one from the render scales differ by more than
    `PLACEMENT_SCALE_TOLERANCE` (pages of different widths). Pure."""
    geometry = geometry_of(capture)
    partner = geometry_of(partner_capture)
    if geometry is None or partner is None or geometry.context is None or partner.context is None:
        return None
    page, partner_page_number = _page_number(capture), _page_number(partner_capture)
    render_scale, partner_render_scale = _render_scale(capture), _render_scale(partner_capture)
    if (
        page is None
        or partner_page_number is None
        or page == partner_page_number
        or render_scale is None
        or partner_render_scale is None
    ):
        return None
    ctx, partner_ctx = geometry.context, partner.context
    scale = ctx[2] / partner_ctx[2]
    expected = render_scale / partner_render_scale
    if abs(scale - expected) > PLACEMENT_SCALE_TOLERANCE * max(scale, expected):
        return None
    height = partner_ctx[3] * scale
    gap = PAGE_GAP_SHARE * ctx[2]
    top = ctx[1] - gap - height if partner_page_number < page else ctx[1] + ctx[3] + gap
    partner_page: Box = (ctx[0], top, ctx[2], height)
    origin = (ctx[0] - partner_ctx[0] * scale, top - partner_ctx[1] * scale)
    partner_image: Box = (0.0, 0.0, float(partner.image_w), float(partner.image_h))
    return Placement(
        context=_union([ctx, partner_page]),
        partner_box=placed(partner_image, origin, scale),
        partner_rects=tuple(placed(rect, origin, scale) for rect in partner.rects),
        origin=origin,
        scale=scale,
        partner_page=partner_page,
    )


def _centre(box: Box) -> tuple[float, float]:
    return (box[0] + box[2] / 2, box[1] + box[3] / 2)


def _inside(box: Box, bounds: Box) -> bool:
    return (
        box[0] >= bounds[0] - ROOM_TOLERANCE_PX
        and box[1] >= bounds[1] - ROOM_TOLERANCE_PX
        and box[0] + box[2] <= bounds[0] + bounds[2] + ROOM_TOLERANCE_PX
        and box[1] + box[3] <= bounds[1] + bounds[3] + ROOM_TOLERANCE_PX
    )


def _shift_inside(box: Box, bounds: Box) -> Box:
    """The box moved the shortest way into `bounds`, or the box itself when it is inside already
    (within the tolerance). A box larger than `bounds` stays partly outside it."""
    if _inside(box, bounds):
        return box
    x = min(max(box[0], bounds[0]), bounds[0] + bounds[2] - box[2])
    y = min(max(box[1], bounds[1]), bounds[1] + bounds[3] - box[3])
    return (x, y, box[2], box[3])


def _move_width(t: float, start_w: float, end_w: float, top_w: float | None) -> float:
    """The camera's width at `t` of the move: from `start_w` to `end_w` evenly in log space, pulled
    toward `top_w` in the middle (fully at `t` 0.5). It never passes the widest of the three."""
    line = math.log(start_w) + (math.log(end_w) - math.log(start_w)) * t
    if top_w is None:
        return math.exp(line)
    pull = 4 * t * (1 - t)
    return math.exp(line * (1 - pull) + math.log(top_w) * pull)


def _page_cover(geometry: Geometry, placement: Placement) -> Box | None:
    """For a page stack: the box from this page's edge, over the gap and the partner's page, to
    one gap past it (the stack's partner rows are whole pixels, so its far edge may differ by a
    fraction of one). None for any other placement."""
    page, partner_page = geometry.context, placement.partner_page
    if page is None or partner_page is None:
        return None
    extra = PAGE_GAP_SHARE * page[2]
    if partner_page[1] < page[1]:
        top, bottom = partner_page[1] - extra, page[1]
    else:
        top, bottom = page[1] + page[3], partner_page[1] + partner_page[3] + extra
    return (page[0], top, page[2], bottom - top)


def follow_plan(
    geometry: Geometry,
    partner: Geometry,
    placement: Placement,
    width: int,
    height: int,
    fps: int,
    frames: int,
) -> ClipPlan | None:
    """The full-screen clip of `frames` frames that continues the partner's clip: it starts on the
    partner's end camera (placed in this world), travels over the page to this quote's end camera,
    sweeps the quote and holds. The partner fades out over the first part of the move. A camera
    in the middle of the move that would leave the page is moved the shortest way back onto it.
    None when an end camera leaves the page, or a middle camera is larger than it (the page's
    box or the page stack's, grown to hold both end cameras, or the strip's box alone for
    `Placement.exact_room`):
    the `no_room` of `evidence_continuity`.
    The plan's geometry has the placement's context. Pure; raises ValueError for a clip too short
    to sweep."""
    safe, caption = safe_and_caption(width, height)
    stage = stage_box(width, height, safe, caption)
    end, zoom = end_camera(geometry, width, height, stage)
    partner_end, _ = end_camera(partner, width, height, stage)
    start = placed(partner_end, placement.origin, placement.scale)
    aspect = width / height

    ctx = placement.context
    fit_w = min(ctx[2], ctx[3] * aspect)
    (start_x, start_y), (end_x, end_y) = _centre(start), _centre(end)
    dx, dy = end_x - start_x, end_y - start_y
    need_w = min(fit_w, max(abs(dx), abs(dy) * aspect))
    top_w = need_w if need_w > max(start[2], end[2]) else None
    widest = max(start[2], end[2], top_w or 0.0)
    screens = max(abs(dx) / widest, abs(dy) / (widest / aspect))

    move_full = fps * min(MOVE_MAX_S, MOVE_MIN_S + MOVE_PER_SCREEN_S * screens)
    sweep_full = SWEEP_S * fps
    available = max(1.0, frames - MIN_HOLD_S * fps)
    shrink = min(1.0, available / (move_full + sweep_full))
    move_frames = max(1, round(move_full * shrink))
    sweep_end = min(move_frames + max(1, round(sweep_full * shrink)), frames - 1)
    if sweep_end <= move_frames:
        raise ValueError(f"A follow-on clip of {frames} frames is too short to sweep its quote.")

    room = ctx if placement.exact_room else _union([ctx, start, end])
    cameras: list[Box] = [start]
    for number in range(1, move_frames):
        t = _ease(number / move_frames)
        cam_w = _move_width(t, start[2], end[2], top_w)
        cam_h = cam_w / aspect
        centre_x, centre_y = start_x + dx * t, start_y + dy * t
        camera = (centre_x - cam_w / 2, centre_y - cam_h / 2, cam_w, cam_h)
        cameras.append(_shift_inside(camera, room))

    if not all(_inside(camera, room) for camera in [*cameras, end]):
        return None

    # The clip draws the placement's context (the page, a web strip or a page stack) in this world.
    world = Geometry(geometry.image_w, geometry.image_h, geometry.rects, ctx)
    return ClipPlan(
        width=width,
        height=height,
        fps=fps,
        frames=frames,
        geometry=world,
        start=start,
        end=end,
        zoom=zoom,
        stage=stage,
        badge=badge_box(width, height, safe),
        timeline=Timeline(0, move_frames, move_frames, sweep_end),
        context_crop=_context_crop(world, [*cameras, end]),
        text_height_px=round(_median_line_height(geometry.rects) * zoom, 1),
        min_text_height_px=round(MIN_TEXT_HEIGHT_RATIO * min(width, height), 1),
        follow=Follow(
            cameras=tuple(cameras),
            partner_box=placement.partner_box,
            partner_rects=placement.partner_rects,
            fade_frames=max(1, round(move_frames * PARTNER_FADE_SHARE)),
            widest=max(camera[2] for camera in [*cameras, end]),
            partner_context=partner.context,
            # The lead is a full-screen clip of this size: its crop is the one `plan` gives it.
            partner_context_crop=_context_crop(
                partner, [start_camera(partner, width, height, partner_end), partner_end]
            ),
            origin=placement.origin,
            scale=placement.scale,
            page_frame=(
                max(1, round(move_frames / 2)) if placement.partner_page is not None else None
            ),
            backdrop=start if placement.partner_page is not None else None,
            cover=_page_cover(geometry, placement),
        ),
    )


def readability(capture: Any, width: int, height: int) -> dict[str, Any] | None:
    """`{text_height_px, min_px, ok}` for a stored capture shown on a frame of this size, or None
    when the capture has no usable geometry. It needs no render. Pure.
    """
    geometry = geometry_of(capture)
    if geometry is None:
        return None
    safe, caption = safe_and_caption(width, height)
    stage = stage_box(width, height, safe, caption)
    _, zoom = end_camera(geometry, width, height, stage)
    text_height = round(_median_line_height(geometry.rects) * zoom, 1)
    minimum = round(MIN_TEXT_HEIGHT_RATIO * min(width, height), 1)
    return {"text_height_px": text_height, "min_px": minimum, "ok": text_height >= minimum}


def context_crop_pixels(
    crop: Box, context: Box, context_size: tuple[int, int]
) -> tuple[int, int, int, int]:
    """The pixels of the context image (`left, top, right, bottom`) that a crop box of the world
    covers, rounded outwards and kept inside the image. Pure.
    """
    scale_x = context_size[0] / context[2]
    scale_y = context_size[1] / context[3]
    left = max(0, math.floor((crop[0] - context[0]) * scale_x))
    top = max(0, math.floor((crop[1] - context[1]) * scale_y))
    right = min(context_size[0], math.ceil((crop[0] + crop[2] - context[0]) * scale_x))
    bottom = min(context_size[1], math.ceil((crop[1] + crop[3] - context[1]) * scale_y))
    return left, top, max(right, left + 1), max(bottom, top + 1)


def world_box_of_pixels(
    pixels: tuple[int, int, int, int], context: Box, context_size: tuple[int, int]
) -> Box:
    """The world box that a pixel box of the context image covers: the inverse of
    `context_crop_pixels`, so the crop is drawn exactly where it was cut from. Pure.
    """
    unit_x = context[2] / context_size[0]
    unit_y = context[3] / context_size[1]
    return (
        context[0] + pixels[0] * unit_x,
        context[1] + pixels[1] * unit_y,
        (pixels[2] - pixels[0]) * unit_x,
        (pixels[3] - pixels[1]) * unit_y,
    )
