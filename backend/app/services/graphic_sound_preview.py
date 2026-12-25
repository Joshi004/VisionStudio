"""The sound preview of a graphic (SND-006, `Graphic_sound_implementation_phases.md` §3.4).

A traced graphic with motion events gets a second video, "with sounds": its events planned into
sounds from the kit (`graphic_sound_plan`), built into one effects track
(`graphic_sound_track`), and mixed onto its video through the effects lane of SND-001 (high-pass,
the dip where speech lives, and a duck under the voice). The plain video stays as it is.

- **A Graphics lab render** gets its run's voice in the preview, brought to the narration's level,
  and the effects duck under its words, as a story render will do (SND-007).
- **A project's graphic attempt** (a shot graphic or an overlay) has no voice of its own: its
  preview is the effects alone, with no duck, raised to a listening level
  (`listening_gain_db`): at the level they take under narration they would be too quiet to judge.

**When a preview is made.** The trace jobs queue it right after they store events, and the owner
can ask again (the "Make again" button), for instance after keeping or dropping kit takes. A
preview records what it was made from (`sound_plan`): the plan's and the events' versions, the
video, the kit's kept takes and the level. `preview_state` compares them with today's, so the page
can say why a preview is out of date; nothing remakes it on its own.

**The seed** (SD-5) is the project's for a project attempt, so a project always sounds the same,
and the render's own for a lab render.

The job is `jobs/preview_graphic_sounds.py`: local and free. A preview that cannot be made puts
the reason in `sounds_error` and never touches the graphic.
"""

from __future__ import annotations

import hashlib
import json
import math
import zlib
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Final

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import settings as settings_service
from app.db.models import Job, LabGraphicRender, ShotGraphic
from app.jobs import store
from app.services import graphic_sound_plan, graphic_traces, sound_kit, sound_kit_roles
from app.services.sound_kit import KitTake
from app.services.sound_kit_audio import KIT_LEVEL_LUFS
from app.services.story_render_plan import NARRATION_TARGET_LUFS

JOB_TYPE: Final = "preview_graphic_sounds"
# The job's input names its graphic with the same keys as the trace jobs, so two asks for one
# graphic make one job.
SHOT_KEY: Final = graphic_traces.SHOT_DEDUPE_KEY
LAB_KEY: Final = graphic_traces.LAB_DEDUPE_KEY
PREVIEW_EXT: Final = "mp4"
# A preview with no voice (a project's graphic) would play the effects at the level they take
# under narration, too quiet to judge alone. Its effects are raised so their loudest moment
# reaches LISTENING_PEAK_DBFS, by at most LISTENING_MAX_GAIN_DB. The preview only: a render mixes
# them under the narration (SND-007).
LISTENING_PEAK_DBFS: Final = -3.0
LISTENING_MAX_GAIN_DB: Final = 18.0

Row = ShotGraphic | LabGraphicRender


class PreviewRefused(Exception):
    """A preview asked for by hand that cannot be made. The message is for the owner."""


@dataclass(frozen=True)
class PreviewContext:
    """What a preview made now would be made from, besides the graphic: the kit and the level."""

    kit: Mapping[str, Sequence[KitTake]]
    kit_signature: str
    level_db: int

    def take_ids(self) -> dict[str, list[int]]:
        return {role: [take.id for take in takes] for role, takes in self.kit.items()}

    def takes_by_id(self) -> dict[int, KitTake]:
        return {take.id: take for takes in self.kit.values() for take in takes}


def has_events(row: Row) -> bool:
    """Whether the graphic has motion events to plan (not none, not their error)."""
    value = row.motion_events
    return (
        isinstance(value, dict) and "error" not in value and isinstance(value.get("events"), list)
    )


def check_can_preview(row: Row) -> None:
    """Raises PreviewRefused unless a preview can be made for this graphic."""
    if row.media_path is None:
        raise PreviewRefused("The graphic has no video yet.")
    if row.trace_path is None:
        raise PreviewRefused("The graphic is not traced yet, so it has no motion events.")
    if not has_events(row):
        raise PreviewRefused("The graphic's motion events are not worked out yet.")


async def queue_preview(session: AsyncSession, row: Row) -> Job | None:
    """Queues the sound preview of a graphic with events, and links it as `sounds_job_id`. No
    commit: the caller commits it with what it saves. A preview already queued for the graphic is
    the same job. None when the graphic has no events or no video."""
    if row.media_path is None or not has_events(row):
        return None
    lab = isinstance(row, LabGraphicRender)
    key = LAB_KEY if lab else SHOT_KEY
    job, _created = await store.create_job(
        session,
        project_id=None if lab else row.project_id,
        type=JOB_TYPE,
        provider="local",
        input={key: row.id},
        commit=False,
        dedupe_key=key,
    )
    row.sounds_job_id = job.id
    row.sounds_error = None
    return job


def seed_of(row: Row) -> int:
    """The plan's seed (SD-5): the project's for an attempt, the render's for a lab render."""
    name = f"lab:{row.id}" if isinstance(row, LabGraphicRender) else f"project:{row.project_id}"
    return zlib.crc32(name.encode("utf-8"))


def base_gain_db(level_db: float) -> float:
    """The gain of a level-matched kit take before its role's offset: the effects level in
    Settings, measured against the narration (−16 LUFS) as the story render does."""
    return NARRATION_TARGET_LUFS + level_db - KIT_LEVEL_LUFS


def listening_gain_db(peak: float) -> float:
    """The gain that raises a voice-less preview's effects track (sample peak `peak`, linear)
    to `LISTENING_PEAK_DBFS`, never more than `LISTENING_MAX_GAIN_DB` and never down."""
    if peak <= 0:
        return 0.0
    gain = LISTENING_PEAK_DBFS - 20 * math.log10(peak)
    return round(min(max(gain, 0.0), LISTENING_MAX_GAIN_DB), 2)


def kit_signature(kit: Mapping[str, Sequence[KitTake]]) -> str:
    """A short hash of the kept takes of every role: it changes when one is kept or dropped."""
    ids = {role: [take.id for take in kit.get(role, ())] for role in sorted(kit)}
    digest = hashlib.sha256(json.dumps(ids, sort_keys=True).encode("utf-8")).hexdigest()
    return digest[:16]


async def context(session: AsyncSession) -> PreviewContext:
    """Today's kit and effects level."""
    kit = {role: await sound_kit.kept_takes(session, role) for role in sound_kit_roles.NAMES}
    level = await settings_service.get_int(session, settings_service.SOUND_EFFECT_LEVEL_KEY)
    return PreviewContext(kit=kit, kit_signature=kit_signature(kit), level_db=level)


def plan_of(row: Row, resolved: Any, now: PreviewContext) -> graphic_sound_plan.SoundPlan:
    """The sound plan of a graphic with events, from its beats, today's kit and its seed."""
    motion = row.motion_events if isinstance(row.motion_events, dict) else {}
    return graphic_sound_plan.plan_sounds(
        motion, graphic_traces.beats_of(resolved), now.take_ids(), seed_of(row)
    )


# Raised whenever the way a preview's sounds are mixed changes: stored previews then read as out
# of date. 2: the thumps skip the high-pass (SND-007).
MIX_VERSION: Final = 2


def stored_value(
    row: Row,
    plan: graphic_sound_plan.SoundPlan,
    now: PreviewContext,
    *,
    events_version: int | None,
    video: str,
    voice: bool,
    voice_gain_db: float | None,
    effects_gain_db: float = 0.0,
) -> dict[str, Any]:
    """The `sound_plan` stored with a preview: the plan, and what it was made from."""
    return {
        **plan.out(),
        "mix_version": MIX_VERSION,
        "events_version": events_version,
        "video": video,
        "kit": now.kit_signature,
        "level_db": now.level_db,
        "base_gain_db": round(base_gain_db(now.level_db), 2),
        "seed": seed_of(row),
        "voice": voice,
        "voice_gain_db": voice_gain_db,
        "effects_gain_db": effects_gain_db,
    }


@dataclass(frozen=True)
class PreviewState:
    """Whether a graphic's stored preview is current, and if not, why."""

    current: bool
    stale_reason: str | None


def preview_state(row: Row, now: PreviewContext | None) -> PreviewState:
    """Compares the stored preview with today's graphic, rules, kit and level. Without `now`
    (the kit was not read) only the graphic and the rules are compared."""
    plan = row.sound_plan
    if not isinstance(plan, dict) or row.sounds_path is None:
        return PreviewState(current=False, stale_reason=None)
    reason: str | None = None
    if plan.get("plan_version") != graphic_sound_plan.PLAN_VERSION:
        reason = "The sound rules changed since this preview was made."
    elif plan.get("mix_version", 1) != MIX_VERSION:
        reason = "The mix of the sounds changed since this preview was made."
    elif plan.get("events_version") != row.events_version:
        reason = "The motion events were worked out again since this preview was made."
    elif plan.get("video") != row.media_path:
        reason = "The graphic was drawn again since this preview was made."
    elif now is not None and plan.get("kit") != now.kit_signature:
        reason = "The kit changed since this preview was made."
    elif now is not None and plan.get("level_db") != now.level_db:
        reason = "The sound effects level in Settings changed since this preview was made."
    return PreviewState(current=reason is None, stale_reason=reason)


def duck_spans(timing: Any, length_s: float) -> list[tuple[float, float]]:
    """The spans of the voice's words, from a lab run's timing (`{"words": [{start, end}]}`), cut
    to the graphic's length. With no usable word, the whole voice (`duration_s`) is one span."""
    if not isinstance(timing, dict):
        return []
    spans: list[tuple[float, float]] = []
    words = timing.get("words")
    for word in words if isinstance(words, list) else []:
        if not isinstance(word, dict):
            continue
        start, end = word.get("start"), word.get("end")
        if isinstance(start, (int, float)) and isinstance(end, (int, float)) and end > start:
            spans.append((max(float(start), 0.0), min(float(end), length_s)))
    if not spans:
        duration = timing.get("duration_s")
        if isinstance(duration, (int, float)) and duration > 0:
            spans.append((0.0, min(float(duration), length_s)))
    return [(start, end) for start, end in spans if end > start]
