"""What is on screen over a story's frames, and where a cut between two drawn pictures animates
(TRN-001, `Shot_transitions_implementation_phases.md` sections 3 and 4.2).

**The visual track.** At every frame one full-frame picture is on top. It is the first of, in the
stacking order of stage 1 (`render_story._render`):

1. a full-screen graphic overlay;
2. a split stretch (a graphic beside its evidence, OVL-007), one picture over its whole span;
3. a piece of footage;
4. the shot.

Inside one layer the entry that comes last in its list is on top, because it is drawn last.
Evidence cards and callouts are not full frame: a card over a take counts as the take.

A picture is **artificial** (TR-2) when it is a graphic shot, a full-screen graphic overlay, an
evidence shot, a split stretch, or footage of kind `image`, `page` or `pdf`. A take (presenter or
B-roll), a sound bite, video footage and a placeholder are natural, and a cut with a natural
picture on either side stays a plain cut.

**The transitions** (TR-5), one at each change between two artificial pictures:

- graphic to graphic: `push`;
- graphic to evidence-like: `slide_up`;
- evidence-like to graphic: `slide_in`;
- evidence-like to evidence-like: `push`.

The graphic pictures are a graphic shot and a full-screen graphic overlay. Every other artificial
picture is evidence-like, a split stretch included (owner, TRN-001 planning): at its edges it brings
the proof on screen. A stretch whose graphic is alone at an edge (TRN-003) counts as a graphic at
that edge. A stretch is one picture over its whole span, alone phases included, so a change of
layout inside it is never a transition here. So is a follow-on evidence shot with the evidence shot
it continues (CNT-003): its clip starts on its lead's last picture and scrolls the same page.

A transition starts on the first frame of the incoming picture and lasts `TRANSITION_S`, at most a
third of the incoming picture, and never past the end of the shot it starts in. An incoming picture
shorter than `MIN_INCOMING_S` gets none, and neither does one whose transition would be shorter
than `MIN_TRANSITION_FRAMES` once shortened. Two pieces of footage in a row where either is
shorter than `FAST_FOOTAGE_S` (a fast montage, VIS-002) are cut plainly too.

Pure: no I/O, no clock. Frames are the story frames of the timeline entries.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, replace
from typing import Any, Final

from app.services import split_stretches

# The layers a picture comes from: a shot by its kind, an overlay, a split stretch, footage by kind.
GRAPHIC_SHOT: Final = "graphic_shot"
EVIDENCE_SHOT: Final = "evidence_shot"
TAKE: Final = "take"
SOUNDBITE: Final = "soundbite"
PLACEHOLDER: Final = "placeholder"
GRAPHIC_OVERLAY: Final = "graphic_overlay"
SPLIT: Final = "split"
FOOTAGE_VIDEO: Final = "footage_video"
FOOTAGE_IMAGE: Final = "footage_image"
FOOTAGE_PAGE: Final = "footage_page"
FOOTAGE_PDF: Final = "footage_pdf"

ARTIFICIAL: Final = frozenset(
    {GRAPHIC_SHOT, EVIDENCE_SHOT, GRAPHIC_OVERLAY, SPLIT, FOOTAGE_IMAGE, FOOTAGE_PAGE, FOOTAGE_PDF}
)
GRAPHIC_LIKE: Final = frozenset({GRAPHIC_SHOT, GRAPHIC_OVERLAY})

# The layer of a piece of footage, by its kind.
FOOTAGE_LAYERS: Final = {
    "video": FOOTAGE_VIDEO,
    "image": FOOTAGE_IMAGE,
    "page": FOOTAGE_PAGE,
    "pdf": FOOTAGE_PDF,
}

PUSH: Final = "push"
SLIDE_UP: Final = "slide_up"
SLIDE_IN: Final = "slide_in"
KINDS: Final = (PUSH, SLIDE_UP, SLIDE_IN)

# Starting values (Q-T2), to be tuned by the owner in TRN-006: 10 frames at 24 fps.
TRANSITION_S: Final = 10 / 24
# An incoming picture shorter than this (12 frames at 24 fps) is cut to plainly.
MIN_INCOMING_S: Final = 12 / 24
# A move shorter than this reads as a jump, so it is left out.
MIN_TRANSITION_FRAMES: Final = 4
# Two pieces of footage in a row where either is shorter than this (a fast montage, VIS-002)
# are cut plainly: a move on every cut would blur the rhythm.
FAST_FOOTAGE_S: Final = 1.0


@dataclass(frozen=True)
class Run:
    """One picture on top from `start_frame` up to (not including) `end_frame`."""

    start_frame: int
    end_frame: int
    layer: str
    layer_id: str
    artificial: bool

    @property
    def frames(self) -> int:
        return self.end_frame - self.start_frame


@dataclass(frozen=True)
class Transition:
    """A move of `frames` frames from story frame `frame`, the incoming picture's first frame."""

    frame: int
    kind: str
    frames: int
    from_layer: str
    to_layer: str


@dataclass(frozen=True)
class _Span:
    start: int
    end: int
    layer: str
    layer_id: str


def _end(entry: dict[str, Any]) -> int:
    return entry["start_frame"] + entry["frames"]


def shot_layer(shot: dict[str, Any]) -> str:
    """The layer of a shot entry, from its keys. A placeholder's entry may carry `soundbite` too, so
    it is checked first."""
    if shot.get("placeholder") is not None:
        return PLACEHOLDER
    if isinstance(shot.get("graphic"), dict):
        return GRAPHIC_SHOT
    if isinstance(shot.get("evidence"), dict):
        return EVIDENCE_SHOT
    if shot.get("soundbite") is not None:
        return SOUNDBITE
    return TAKE


def _shot_keys(shots: Sequence[dict[str, Any]]) -> list[str]:
    """The picture each shot shows: its own `scene/shot`, or for a follow-on evidence shot
    (CNT-003, `evidence.follows`) the picture of its lead, so a chain of them is one picture."""
    found: dict[str, str] = {}
    keys: list[str] = []
    for shot in shots:
        key = f"{shot['scene_id']}/{shot['shot_id']}"
        evidence = shot.get("evidence")
        lead = evidence.get("follows") if isinstance(evidence, dict) else None
        if isinstance(lead, str):
            key = found.get(f"{shot['scene_id']}/{lead}", key)
        found[f"{shot['scene_id']}/{shot['shot_id']}"] = key
        keys.append(key)
    return keys


def _stretch_key(piece: dict[str, Any]) -> str:
    """The stretch a split evidence entry belongs to: its `segment_id` is `{stretch_id}:{source}`,
    and a stretch id (`{first}-{last}`) has no colon."""
    return f"{piece['scene_id']}/{piece['segment_id'].split(':', 1)[0]}"


def _split_spans(
    overlays: Sequence[dict[str, Any]],
    splits: Sequence[dict[str, Any]],
    stretches: Sequence[dict[str, Any]],
) -> list[_Span]:
    """The pieces of every split stretch, all keyed by their stretch: its whole span (TRN-003),
    the evidence side, then the graphics drawn in it. A graphic whose stretch and evidence were
    left out (a scene render) is its own."""
    spans = [
        _Span(stretch["start_frame"], _end(stretch), SPLIT, stretch["id"]) for stretch in stretches
    ]
    spans.extend(
        _Span(piece["start_frame"], _end(piece), SPLIT, _stretch_key(piece)) for piece in splits
    )
    for overlay in overlays:
        if not overlay.get("split"):
            continue
        start, end = overlay["start_frame"], _end(overlay)
        around = next(
            (
                stretch["id"]
                for stretch in stretches
                if stretch["scene_id"] == overlay["scene_id"]
                and stretch["start_frame"] < end
                and start < _end(stretch)
            ),
            None,
        )
        beside = next(
            (
                piece
                for piece in splits
                if piece["scene_id"] == overlay["scene_id"]
                and piece["start_frame"] < end
                and start < _end(piece)
            ),
            None,
        )
        if around is not None:
            key = around
        elif beside is not None:
            key = _stretch_key(beside)
        else:
            key = overlay["id"]
        spans.append(_Span(start, end, SPLIT, key))
    return spans


def _top(layers: Sequence[Sequence[_Span]], frame: int) -> _Span | None:
    for spans in layers:
        covering = [span for span in spans if span.start <= frame < span.end]
        if covering:
            return covering[-1]
    return None


def runs(
    shots: Sequence[dict[str, Any]],
    overlays: Sequence[dict[str, Any]],
    splits: Sequence[dict[str, Any]],
    footage: Sequence[dict[str, Any]],
    stretches: Sequence[dict[str, Any]] = (),
) -> list[Run]:
    """The pictures on top over the frames the shots cover, in order. Neighbouring frames with the
    same picture are one run: an overlay over two shots, a whole split stretch with its alone
    phases (`stretches`, TRN-003), or evidence shots that continue one another (CNT-003). Two
    pieces of footage are two runs, even from one montage."""
    shot_spans = [
        _Span(shot["start_frame"], _end(shot), shot_layer(shot), key)
        for shot, key in zip(shots, _shot_keys(shots), strict=True)
    ]
    footage_spans = [
        # An unknown kind is taken as video: a plain cut is always safe.
        _Span(
            piece["start_frame"],
            _end(piece),
            FOOTAGE_LAYERS.get(piece.get("kind"), FOOTAGE_VIDEO),
            piece["id"],
        )
        for piece in footage
    ]
    overlay_spans = [
        _Span(overlay["start_frame"], _end(overlay), GRAPHIC_OVERLAY, overlay["id"])
        for overlay in overlays
        if not overlay.get("split")
    ]
    layers = (overlay_spans, _split_spans(overlays, splits, stretches), footage_spans, shot_spans)
    edges = sorted({edge for spans in layers for span in spans for edge in (span.start, span.end)})
    found: list[Run] = []
    for low, high in zip(edges, edges[1:], strict=False):
        top = _top(layers, low)
        if top is None:
            continue
        last = found[-1] if found else None
        if (
            last is not None
            and last.end_frame == low
            and (last.layer, last.layer_id) == (top.layer, top.layer_id)
        ):
            found[-1] = replace(last, end_frame=high)
        else:
            found.append(Run(low, high, top.layer, top.layer_id, top.layer in ARTIFICIAL))
    return found


def kind_between(from_layer: str, to_layer: str) -> str:
    """The move between two artificial pictures (TR-5)."""
    if from_layer in GRAPHIC_LIKE:
        return PUSH if to_layer in GRAPHIC_LIKE else SLIDE_UP
    return SLIDE_IN if to_layer in GRAPHIC_LIKE else PUSH


def stretch_edges(stretches: Sequence[dict[str, Any]]) -> dict[str, tuple[str, str]]:
    """The layout of the first and the last phase of each split stretch entry, by its id."""
    return {
        stretch["id"]: (stretch["phases"][0]["layout"], stretch["phases"][-1]["layout"])
        for stretch in stretches
        if stretch["phases"]
    }


def _edge_layer(run: Run, edges: Mapping[str, tuple[str, str]], first: bool) -> str:
    """The layer a run counts as at one of its edges: a split stretch that is graphic alone at
    that edge counts as a graphic (TRN-003)."""
    if run.layer != SPLIT or run.layer_id not in edges:
        return run.layer
    layout = edges[run.layer_id][0 if first else 1]
    return GRAPHIC_OVERLAY if layout == split_stretches.LAYOUT_GRAPHIC_ALONE else run.layer


def transitions(
    track: Sequence[Run],
    shot_spans: Sequence[tuple[int, int]],
    fps: int,
    edges: Mapping[str, tuple[str, str]] | None = None,
) -> list[Transition]:
    """A transition at each change between two artificial runs. `shot_spans` are the
    `(start_frame, end_frame)` of the shots, so a move never runs past the end of its shot.
    `edges` are the first and last layouts of the split stretches (`stretch_edges`)."""
    edges = edges or {}
    default = round(TRANSITION_S * fps)
    min_incoming = round(MIN_INCOMING_S * fps)
    fast_footage = round(FAST_FOOTAGE_S * fps)
    footage_layers = frozenset(FOOTAGE_LAYERS.values())
    found: list[Transition] = []
    for before, after in zip(track, track[1:], strict=False):
        if not (before.artificial and after.artificial) or before.end_frame != after.start_frame:
            continue
        if after.frames < min_incoming:
            continue
        if (
            before.layer in footage_layers
            and after.layer in footage_layers
            and min(before.frames, after.frames) < fast_footage
        ):
            continue
        frame = after.start_frame
        shot_end = next((end for start, end in shot_spans if start <= frame < end), frame)
        frames = min(default, after.frames // 3, shot_end - frame)
        if frames < MIN_TRANSITION_FRAMES:
            continue
        found.append(
            Transition(
                frame=frame,
                kind=kind_between(
                    _edge_layer(before, edges, first=False), _edge_layer(after, edges, first=True)
                ),
                frames=frames,
                from_layer=before.layer,
                to_layer=after.layer,
            )
        )
    return found


def entries(found: Sequence[Transition]) -> list[dict[str, Any]]:
    """The transitions as timeline entries."""
    return [
        {
            "frame": transition.frame,
            "kind": transition.kind,
            "frames": transition.frames,
            "from_layer": transition.from_layer,
            "to_layer": transition.to_layer,
        }
        for transition in found
    ]
