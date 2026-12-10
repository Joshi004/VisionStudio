"""The motion events of a traced graphic as the API gives them (SND-003,
`services/graphic_motion_events.py`). Shared by a project's graphic attempts
(`api/shot_graphics.py`) and Graphics lab renders (`api/graphics_lab.py`); no routes of its own.
"""

from __future__ import annotations

from typing import Any, Literal

from fastapi import HTTPException, status
from pydantic import BaseModel

from app.db.models import LabGraphicRender, ShotGraphic
from app.services import graphic_motion_events

MotionEventKind = Literal[
    "pop",
    "scale_in",
    "fade",
    "fade_slide",
    "slide",
    "grow",
    "draw",
    "count",
    "swarm",
    "exit",
    "pulse",
    "fade_slow",
    "draw_long",
]
MotionEventFamily = Literal["accent", "gesture", "continuous", "silent"]


class MotionEventOut(BaseModel):
    """One motion of a graphic. Frames count from the graphic's own first frame."""

    kind: MotionEventKind
    family: MotionEventFamily
    # The frame a sound would land on, and where the motion starts and ends.
    sync: int
    start: int
    end: int
    # The box `[x, y, w, h]` in the graphic's pixels, and its size as a share of the frame.
    box: list[int]
    sig: float
    # The element's text, the tallest text inside it, or `tag W×H`.
    label: str
    # The element's path in the page (empty for a swarm).
    path: str
    # What the kind measured: overshoot, distance, seconds, speeds, the ticks of a count, ...
    facts: dict[str, Any]
    # A repeat of the same motion (an idle loop), not its first time.
    loop: bool
    # The narration beat it starts on, or None.
    beat: str | None
    # Its list build (1, 2, ...) and its place in it (0, 1, ...), or None.
    group: int | None
    group_index: int | None
    # How many smaller motions inside it were folded into it, and how many at the same moment
    # were merged into it.
    children: int
    merged: int


class MotionEventsOut(BaseModel):
    """The motion events of one traced drawing."""

    # The version of the rules that found them; older ones are worked out again on the next start.
    events_version: int
    current: bool
    fps: int
    frames: int
    width: int
    height: int
    events: list[MotionEventOut]


def motion_events_out(row: ShotGraphic | LabGraphicRender) -> MotionEventsOut:
    """The stored events of an attempt or render. Raises 404 when it has none yet and 409 when
    they could not be worked out."""
    value = row.motion_events
    if not isinstance(value, dict) or row.events_version is None:
        if row.trace_path is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "The graphic is not traced yet.")
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "The graphic's motion events are not worked out yet."
        )
    if "error" in value:
        raise HTTPException(status.HTTP_409_CONFLICT, str(value["error"]))
    return MotionEventsOut(
        events_version=row.events_version,
        current=row.events_version == graphic_motion_events.EVENTS_VERSION,
        fps=int(value.get("fps", 0)),
        frames=int(value.get("frames", 0)),
        width=int(value.get("width", 0)),
        height=int(value.get("height", 0)),
        events=[MotionEventOut.model_validate(event) for event in value.get("events", [])],
    )
