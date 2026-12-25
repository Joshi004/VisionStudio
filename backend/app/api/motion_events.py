"""The motion events of a traced graphic as the API gives them (SND-003,
`services/graphic_motion_events.py`), with its sound preview and what the sound plan decided for
each event (SND-006, `services/graphic_sound_preview.py`). Shared by a project's graphic attempts
(`api/shot_graphics.py`) and Graphics lab renders (`api/graphics_lab.py`); no routes of its own.
"""

from __future__ import annotations

from typing import Any, Literal

from fastapi import HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Job, LabGraphicRender, ShotGraphic
from app.services import graphic_motion_events, graphic_sound_preview
from app.services.storage import media_url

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
SoundRole = Literal[
    "pop", "thump", "tick", "swish_short", "swish", "draw", "shimmer", "riser", "ding"
]
SoundPart = Literal["main", "end_tick", "count_tick", "ding"]
SilenceReason = Literal[
    "silent_kind",
    "loop",
    "small",
    "short_move",
    "list_build",
    "list_tail",
    "no_takes",
    "density",
    "one_texture",
    "one_count",
]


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


class SoundOut(BaseModel):
    """One sound the plan gives an event: the role played, the kit take, and which of the event's
    sounds it is (its main sound, the tick that ends a draw, a count's tick or its ding)."""

    role: SoundRole
    take_id: int
    part: SoundPart


class SoundDecisionOut(BaseModel):
    """What the sound plan decided for one event, in the order of `MotionEventsOut.events`."""

    event: int
    # Its sounds; empty when it is silent.
    sounds: list[SoundOut]
    # Why it is silent, as a code and in words; None when it sounds.
    reason: SilenceReason | None
    detail: str | None
    # The beat this event answers, when it is that beat's beat event (SD-12).
    beat: str | None


class SoundPreviewOut(BaseModel):
    """The graphic's sound preview (SND-006): its video with the planned sounds, the job that
    makes it, and the plan it plays."""

    # The video with its sounds, from /media. None until one is made.
    url: str | None
    # The job making (or that last made) the preview, and its status.
    job_id: int | None
    job_status: str | None
    # Why the last preview could not be made, or None.
    error: str | None
    # The stored preview matches today's graphic, rules, kit and level.
    current: bool
    # Why it does not, or None.
    stale_reason: str | None
    # How many of the events sound, and how many sounds there are in all.
    audible: int | None
    cues: int | None
    # Roles the kit has no kept take of, and the role played instead (`{"shimmer": "draw"}`), and
    # roles it could not give at all.
    fallbacks: dict[str, str]
    missing: list[str]
    # The run's voice is in the preview (a Graphics lab render with a voice).
    voice: bool
    # One per event while the plan was made from these events; empty otherwise.
    decisions: list[SoundDecisionOut]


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
    sounds: SoundPreviewOut


async def sound_preview_out(
    session: AsyncSession, row: ShotGraphic | LabGraphicRender
) -> SoundPreviewOut:
    """The stored sound preview of a graphic, compared with today's kit and level."""
    now = await graphic_sound_preview.context(session)
    state = graphic_sound_preview.preview_state(row, now)
    job = await session.get(Job, row.sounds_job_id) if row.sounds_job_id is not None else None
    plan = row.sound_plan if isinstance(row.sound_plan, dict) else {}
    decisions: list[SoundDecisionOut] = []
    if plan and plan.get("events_version") == row.events_version:
        decisions = [
            SoundDecisionOut.model_validate(decision) for decision in plan.get("decisions", [])
        ]
    fallbacks = plan.get("fallbacks")
    missing = plan.get("missing")
    cues = plan.get("cues")
    audible = plan.get("audible")
    return SoundPreviewOut(
        url=media_url(row.sounds_path) if row.sounds_path is not None else None,
        job_id=row.sounds_job_id,
        job_status=job.status if job is not None else None,
        error=row.sounds_error,
        current=state.current,
        stale_reason=state.stale_reason,
        audible=audible if isinstance(audible, int) else None,
        cues=len(cues) if isinstance(cues, list) else None,
        fallbacks=fallbacks if isinstance(fallbacks, dict) else {},
        missing=missing if isinstance(missing, list) else [],
        voice=bool(plan.get("voice")),
        decisions=decisions,
    )


async def motion_events_out(
    session: AsyncSession, row: ShotGraphic | LabGraphicRender
) -> MotionEventsOut:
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
        sounds=await sound_preview_out(session, row),
    )


class SoundPreviewRun(BaseModel):
    job_id: int


async def queue_sound_preview(
    session: AsyncSession, row: ShotGraphic | LabGraphicRender
) -> SoundPreviewRun:
    """Queues a new sound preview of a graphic (the caller commits). Raises 409 when the graphic
    cannot have one yet."""
    try:
        graphic_sound_preview.check_can_preview(row)
    except graphic_sound_preview.PreviewRefused as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    job = await graphic_sound_preview.queue_preview(session, row)
    assert job is not None
    return SoundPreviewRun(job_id=job.id)
