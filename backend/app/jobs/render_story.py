"""The `render_story` job: the story's finished video (PHASE-028, `Path_ahead.md` Section 33).

It is a local job: everything happens in `start`, in FFmpeg child processes (never in the event
loop), and there is no provider job id. It is its own pool (one render at a time), and every
FFmpeg run is at low priority (`ffmpeg.run_tool`).

It renders the **timeline stored on the job** (`job.input.timeline`, frozen when Render was
pressed by `services/story_renders.start_render`) and nothing else, so what happens to the shots
afterwards does not matter, and a restart renders the same timeline again from the start
(`start_again`). The pure rules are in `services/story_render_plan.py` and the commands in
`services/render_commands.py`.

The steps, which are also the phases the page shows:

1. *checking the clips*: every clip, narration speech and music file is read with ffprobe, and
   each clip must have the frames its shot needs, so a bad file is named before any FFmpeg run is
   spent;
2. *measuring the sound levels*: each clip's sound over the part its shot uses, so every shot can
   be brought to the same loudness (a cut then does not jump);
3. *placing the narration*: one WAV of the whole story's length with every narration speech at its
   own place, and its loudness measured. For a continuous explainer (FLOW-008) this is *placing
   the voice*: each scene's take at its place, cut around the presenter shots that use their
   clip's own voice (`build_voice`), and the sound of a presenter clip is dropped, or, for those
   shots, brought to the take's loudness and faded at both ends;
4. *placing the music layers* (MUSIC-012, only with music): the score, the ambience beds and the
   sounds (hits and point sounds), each one WAV of the whole story's length, with every placed
   sound at its own sample, its fades, its ducks under the voice, its dips and its swells;
   *placing the sound effects* (EXM-007, only for a project with them): the graphic and evidence
   sounds, each at its own sample with a short fade at both ends, as one more layer that nothing
   ducks and that nothing dips under;
5. *trimming shot i of n* (stage 1): each clip becomes a MOV with exactly its frame count, at the
   output size, with its sound at 48 kHz stereo, at its gain and lowered where narration plays
   (and under an ambience bed, when that setting is on);
   *drawing the transitions* (TRN-002, only for a timeline with them): each shot that holds a
   transition is written again from its trimmed MOV, with the picture before the move held as a
   still and the move laid over the shot's picture; its sound is copied as it is;
6. *mixing the sound* (stage 2): the shots' sound, the narration and the music layers become one
   float WAV, the pre-master;
7. *measuring the mix*: the first pass of `loudnorm` over the pre-master (MD-19);
   *drawing the callouts* (CMO-005, only for a project whose callouts are motion graphics): the
   motion service draws each callout as a transparent clip at its real zone and length
   (`jobs/callout_draw.py`); stage 1 lays each clip over the shots it shows in;
8. *writing the captions and callouts* (EXPLAINER-008 and 010, only for an explainer with either):
   the frozen caption groups and the callouts drawn as boxes become one ASS file
   (`services/caption_ass.py`);
   *joining the shots and encoding the video* (stage 3): the MOVs are joined, the captions and
   callouts are burned into the picture with the bundled font, the pre-master is brought to the
   target loudness and true-peak ceiling by the second pass of `loudnorm`, and the final H.264
   and AAC file is written;
9. *checking the video*: size, frame count, fps and length are compared with the timeline;
10. *measuring the finished sound*: the loudness and true peak of the file, recorded on the render
    (a miss of the target is a note, not a failure);
11. *saving the video*: the file is stored, and the `story_render` row and the finished job are
    saved in one transaction.

Every temporary file is removed afterwards, whatever happens (a crash is covered by the clean-up
of the temp folder at start). Logs hold the job id and the step, never a path's content.

The helpers below that the music preview (`jobs/preview_music_mix.py`) also uses are public, so
the preview makes its sound with the same functions as the render.
"""

from __future__ import annotations

import asyncio
import logging
import time
from collections.abc import Sequence
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Any, Final

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import SessionLocal
from app.jobs import phase_writer, phases, store
from app.jobs.handlers import JobHandler
from app.services import (
    callout_render,
    caption_ass,
    caption_plan,
    ffmpeg,
    font_metrics,
    graphic_sound_plan,
    graphic_sound_track,
    placeholder_frame,
    render_commands,
    split_stretches,
    story_render_plan,
    story_renders,
    visual_track,
)
from app.services.storage import Storage, StorageError, get_storage

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = story_renders.JOB_TYPE

NARRATION_TIMEOUT_S: Final = 600.0
LANE_TIMEOUT_S: Final = 900.0
TRIM_TIMEOUT_S: Final = 300.0
PREMASTER_TIMEOUT_S: Final = 1800.0
JOIN_TIMEOUT_S: Final = 3600.0
# How much of FFmpeg's own error text a failed job shows.
ERROR_TAIL_CHARS: Final = 500

# The fonts the captions are drawn with, bundled with the app (EXPLAINER-008), so a render looks
# the same on any machine.
FONTS_DIR: Final = font_metrics.FONTS_DIR
VIDEO_SETTINGS: Final = "libx264 crf 18 preset medium yuv420p"
AUDIO_SETTINGS: Final = "aac 192k 48000 Hz stereo"
_CHANGED_MESSAGE: Final = (
    "This render's timeline is not one this version understands. Render again."
)
SAMPLES_PER_MS: Final = render_commands.SAMPLE_RATE // 1000
# The order the lanes are made in (and listed in the render's record).
LANES: Final = (
    story_render_plan.LANE_BED,
    story_render_plan.LANE_SCORE,
    story_render_plan.LANE_SOUNDS,
)
_SHAPES: Final = ("linear", "equal_power")
# A finished sound this far from the target loudness (in LU) is noted on the render.
LOUDNESS_TOLERANCE_LU: Final = 1.0
# ... and this far above the ceiling (in dB) too. Meters read a true peak to about a tenth.
TRUE_PEAK_TOLERANCE_DB: Final = 0.1


class RenderFailed(Exception):
    """A failure with a message meant for the user. It fails the job."""


@dataclass(frozen=True)
class VoiceWindow:
    """The part of a scene's take under a shot that uses its clip's own voice, in the take's own
    seconds.
    """

    start_s: float
    end_s: float


@dataclass(frozen=True)
class Placeholder:
    """What a scene render (SCN-003) draws for a shot that has no clip yet."""

    reason: str
    position: int
    shot_count: int
    description: str | None
    seconds: float
    # The shot is covered whole by footage and overlays and was not made (FTG-016).
    hidden: bool = False


@dataclass(frozen=True)
class BiteShot:
    """A sound bite shot's clip (SB-009): the clip plays its own sound, brought to the level the
    narrator's take has over `take_window`, the stretch of the take it replaced (None outside a
    continuous explainer). `music_drop` is the owner's choice for the music under it."""

    clip_id: int
    music_drop: bool
    take_window: VoiceWindow | None


@dataclass(frozen=True)
class Shot:
    scene_id: str
    scene_index: int
    shot_id: str
    frames: int
    # None for a graphic shot (EXG-007), which has `graphic_id` instead, and for an evidence shot
    # (EVD-009), which has `evidence_clip_id`.
    take_id: int | None
    take_number: int | None
    path: str
    source_frames: int
    duck: tuple[tuple[float, float], ...]
    bed_duck: tuple[tuple[float, float], ...]
    # Only in a continuous explainer: `take` (the sound of the clip is dropped) or `clip` (the
    # clip's own sound is the voice) for a presenter shot, None for any other shot.
    voice: str | None = None
    voice_window: VoiceWindow | None = None
    graphic_id: int | None = None
    # Only in a scene render: the shot has no clip, so `path` is empty and a frame is drawn.
    placeholder: Placeholder | None = None
    # SCN-013: a longer fade of the clip's own sound at the edge of a scene (the first shot fades
    # in, the last fades out). None: the usual fade.
    fade_in_s: float | None = None
    fade_out_s: float | None = None
    evidence_clip_id: int | None = None
    # A sound bite shot with its clip (SB-009): no take either, and the clip has sound.
    soundbite: BiteShot | None = None
    # REV-001: an explainer's take whose clip is shorter than the shot; its last frame is held.
    hold_short: bool = False

    @property
    def is_drawn(self) -> bool:
        """A graphic, an evidence or a sound bite shot: a video made by code, no take."""
        return (
            self.graphic_id is not None
            or self.evidence_clip_id is not None
            or self.soundbite is not None
        )

    @property
    def label(self) -> str:
        return f"{self.shot_id} of scene {self.scene_index}"


@dataclass(frozen=True)
class Narration:
    unit_id: str
    path: str
    start_ms: int
    seconds: float


@dataclass(frozen=True)
class VoicePiece:
    """A part of a voice take that is heard: where it starts in the story (samples at 48 kHz),
    the part of the take it plays, and the fades at its ends.
    """

    in_sample: int
    start_sample: int
    length_samples: int
    fade_in_samples: int
    fade_out_samples: int


@dataclass(frozen=True)
class VoiceTake:
    scene_id: str
    audio_id: int
    path: str
    seconds: float
    pieces: tuple[VoicePiece, ...]


@dataclass(frozen=True)
class VoiceLevel:
    """What was done to a voice take: its loudness, and the gain that brings it to its target."""

    lufs: float | None
    gain_db: float


@dataclass(frozen=True)
class VoiceMatch:
    """What a shot on its clip's own voice is matched to: the loudness of the take over the same
    span (None when it could not be measured) and the gain the take has in the mix.
    """

    take_span_lufs: float | None
    take_gain_db: float


@dataclass(frozen=True)
class MusicSound:
    """A placed music sound, as `story_render_plan` recorded it."""

    item_id: str
    cue_id: str
    lane: str
    path: str
    start_sample: int
    in_sample: int
    length_samples: int
    gain_db: float
    fade_in_samples: int
    fade_in_shape: str
    fade_out_samples: int
    fade_out_shape: str
    duck: tuple[tuple[float, float], ...]
    duck_db: float | None
    dips: tuple[tuple[float, float], ...]
    bumps: tuple[tuple[float, float], ...]
    # Only a sound that a sound bite touches has them (SB-009).
    bite_ducks: tuple[render_commands.BiteDuck, ...] = ()
    # Only a continuous explainer's sound whose cue has a post has them (EXM-005).
    rises: tuple[render_commands.Rise, ...] = ()


@dataclass(frozen=True)
class Music:
    placement_id: int
    placement_version: int
    ambience: bool
    total_samples: int
    sounds: list[MusicSound]
    left_out: int


@dataclass(frozen=True)
class SoundEffect:
    """A placed sound effect (EXM-007), as `story_render_plan` recorded it."""

    effect_id: str
    role: str
    path: str
    start_sample: int
    in_sample: int
    length_samples: int
    gain_db: float
    fade_in_samples: int
    fade_in_shape: str
    fade_out_samples: int
    fade_out_shape: str


@dataclass(frozen=True)
class SoundCue:
    """A planned graphic sound (SND-007), as `story_render_plan` recorded it: the plan's cue, with
    its time in render seconds, and the kit take's file and loudest moment."""

    effect_id: str
    cue: graphic_sound_plan.Cue
    path: str
    peak_s: float


@dataclass(frozen=True)
class SoundEffects:
    """The `sound_effects` key of a timeline: every placed sound, and how many moments were left
    out. A timeline made without sound effects has no such key."""

    level_db: float
    takes: dict[str, int | None]
    entries: tuple[SoundEffect, ...]
    skipped: int
    # The graphics' planned sounds (SND-007), and the gain that brings a kit take to the effects'
    # level. A timeline frozen before SND-007 has none.
    cues: tuple[SoundCue, ...] = ()
    base_gain_db: float = 0.0
    fallback_ticks: int = 0
    missing_roles: tuple[str, ...] = ()
    # The lane in the mix (SND-001): lowered by `duck_db` inside each window (render seconds),
    # with ramps of `duck_ramp_s`, and filtered by a high-pass and a dip where speech lives. A
    # timeline frozen before SND-001 has none of them, and its lane is mixed as it was.
    duck: tuple[tuple[float, float], ...] = ()
    duck_db: float = 0.0
    duck_ramp_s: float = 0.0
    highpass_hz: float | None = None
    presence_hz: float | None = None
    presence_width_oct: float | None = None
    presence_db: float | None = None


@dataclass(frozen=True)
class EvidenceCard:
    """An evidence card (EVD-011) laid over the shots it spans: its clip (ProRes 4444 with
    alpha), the story frame it starts at, and where it sits in the picture.
    """

    card_id: str
    path: str
    start_frame: int
    frames: int
    clip_frames: int
    x: int
    y: int


@dataclass(frozen=True)
class OverlayPiece:
    """A part of a graphic overlay in a split stretch with one layout (TRN-003): from story frame
    `start_frame` for `frames` frames, laid at `(x, y)`, over a full-frame `plate` of that colour
    when it has one."""

    start_frame: int
    frames: int
    layout: str
    x: int
    y: int
    plate: str | None = None
    # `full` for a piece that shows the full-screen drawing (TRN-005).
    variant: str | None = None


@dataclass(frozen=True)
class OverlayShapeMove:
    """A change of shape of a graphic overlay (TRN-005): from story frame `frame` for `frames`
    frames, inside a split piece, `to` its panel or to the full frame."""

    frame: int
    frames: int
    to: str


@dataclass(frozen=True)
class GraphicOverlay:
    """A graphic overlay (OVL-005) laid full screen over the shots it spans: its video (H.264,
    no alpha), the story frame it starts at and where it sits in the picture (0, 0, or its panel
    in a split stretch). `pieces`, when there are any, cover its frames and each says where that
    part is laid (TRN-003). `full_path` is its full-screen drawing, for the same frames, and
    `moves` its changes of shape (TRN-005).
    """

    overlay_id: str
    text: str
    path: str
    start_frame: int
    frames: int
    clip_frames: int
    x: int
    y: int
    pieces: tuple[OverlayPiece, ...] = ()
    full_path: str | None = None
    full_clip_frames: int = 0
    moves: tuple[OverlayShapeMove, ...] = ()
    # The clip frame laid on `start_frame`: 0, except for the part of a joined overlay in a scene
    # rendered without the scene where its words start (VIS-004).
    clip_offset: int = 0


@dataclass(frozen=True)
class FootageOverlay:
    """A piece of footage (FTG-006) laid full screen over the shots it spans, under the callouts
    and the cards: its video (H.264, no alpha, no sound), the story frame it starts at, where it
    sits (always 0, 0) and the line that names its source, if any. `start_ms` and `end_ms` are the
    span of the credit line. `kind` is `video`, `image`, `page` or `pdf` (TRN-001)."""

    footage_id: str
    path: str
    start_frame: int
    frames: int
    clip_frames: int
    x: int
    y: int
    start_ms: int
    end_ms: int
    credit: str | None = None
    kind: str | None = None
    # The clip frame laid on `start_frame`: 0, except for the part of a piece of a scene before in
    # a render of a later scene alone (VIS-005).
    clip_offset: int = 0


@dataclass(frozen=True)
class SplitEvidence:
    """The evidence beside a graphic overlay (OVL-007): its clip (H.264, no alpha, the whole frame
    with the evidence in its half), the story frame it starts at and where it sits (0, 0). It is
    laid under the graphic overlays, which cover its empty half.
    """

    segment_id: str
    path: str
    start_frame: int
    frames: int
    clip_frames: int
    x: int
    y: int


@dataclass(frozen=True)
class Transition:
    """A cut between two drawn pictures that animates (TRN-001): the move `kind`, from story frame
    `frame` (the incoming picture's first) for `frames` frames, and the layers on both sides."""

    frame: int
    kind: str
    frames: int
    from_layer: str
    to_layer: str


@dataclass(frozen=True)
class Timeline:
    fps: int
    width: int
    height: int
    total_frames: int
    shots: list[Shot]
    narration: list[Narration]
    voice: list[VoiceTake] | None
    music: Music | None
    captions: caption_plan.CaptionTrack | None
    callouts: callout_render.CalloutTrack | None
    shot_target_lufs: float
    narration_target_lufs: float
    max_boost_db: float
    voice_fade_s: float
    duck_db: float
    duck_ramp_s: float
    music_duck_ramp_s: float
    dip_db: float
    dip_ramp_s: float
    swell_db: float
    swell_ramp_s: float
    bed_shot_duck_db: float
    bed_shot_ramp_s: float
    master_lufs: float
    master_true_peak_db: float
    master_lra: float
    # The project's `callout_style` the timeline was made with (CMO-005); a version 5 timeline
    # has none and its callouts are boxes.
    callout_style: str = callout_render.STYLE_BOXES
    # Evidence cards and source lines (EVD-011, EVD-012); a timeline made before has none.
    cards: tuple[EvidenceCard, ...] = ()
    source_lines: tuple[caption_ass.SourceLineEvent, ...] = ()
    # The graphic overlays (OVL-005); a timeline without any has none.
    graphic_overlays: tuple[GraphicOverlay, ...] = ()
    # The footage laid first over the shots (FTG-006); a timeline without any has none.
    footage_overlays: tuple[FootageOverlay, ...] = ()
    # The evidence drawn beside those overlays (OVL-007); a timeline without any has none.
    split_evidence: tuple[SplitEvidence, ...] = ()
    # Where a cut between two drawn pictures animates (TRN-001); a timeline without any has none.
    transitions: tuple[Transition, ...] = ()
    # The sound bite values (SB-009). A timeline without a bite does not record them, and one
    # that is older than the phase has none either: they read as the plan's own values.
    bite_max_boost_db: float = story_render_plan.BITE_MAX_BOOST_DB
    bite_clip_fade_s: float = story_render_plan.BITE_CLIP_FADE_S
    # The sound effects (EXM-007), or None for a timeline made without them.
    sound_effects: SoundEffects | None = None

    @property
    def total_samples(self) -> int:
        return render_commands.sample_count(self.total_frames, self.fps)


def _whole(value: object) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def _number(value: object) -> float | None:
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return float(value)


def _optional_number(values: dict[str, Any], key: str, default: float) -> float:
    """A constant a timeline may not have: `default` when it is missing, and a refusal when it is
    there and is not a positive number."""
    if key not in values:
        return default
    value = _number(values[key])
    if value is None or value <= 0:
        raise RenderFailed(_CHANGED_MESSAGE)
    return value


def _parse_fade(entry: dict[str, Any], key: str) -> float | None:
    """A shot's longer fade at a scene's edge (SCN-013), or None when the timeline has none (a
    timeline made before the phase). A value that is there must be a positive number.
    """
    raw = entry.get(key)
    if raw is None:
        return None
    value = _number(raw)
    if value is None or value <= 0:
        raise RenderFailed(_CHANGED_MESSAGE)
    return value


def _windows(value: object) -> tuple[tuple[float, float], ...] | None:
    if not isinstance(value, list):
        return None
    windows: list[tuple[float, float]] = []
    for pair in value:
        if not isinstance(pair, list) or len(pair) != 2:
            return None
        start, end = _number(pair[0]), _number(pair[1])
        if start is None or end is None:
            return None
        windows.append((start, end))
    return tuple(windows)


def _fade(value: object) -> tuple[int, str]:
    if not isinstance(value, dict):
        raise RenderFailed(_CHANGED_MESSAGE)
    samples, shape = _whole(value.get("samples")), value.get("shape")
    if samples is None or samples < 0 or shape not in _SHAPES:
        raise RenderFailed(_CHANGED_MESSAGE)
    return samples, str(shape)


def _parse_sound(entry: object) -> MusicSound:
    if not isinstance(entry, dict):
        raise RenderFailed(_CHANGED_MESSAGE)
    start, source_in = _whole(entry.get("start_sample")), _whole(entry.get("in_sample"))
    length, gain = _whole(entry.get("length_samples")), _number(entry.get("gain_db"))
    duck, dips, bumps = (
        _windows(entry.get("duck")),
        _windows(entry.get("dips")),
        _windows(entry.get("bumps")),
    )
    duck_db = entry.get("duck_db")
    item_id, cue_id, lane, path = (
        entry.get("item_id"),
        entry.get("cue_id"),
        entry.get("lane"),
        entry.get("path"),
    )
    if (
        start is None
        or start < 0
        or source_in is None
        or source_in < 0
        or length is None
        or length < 1
        or gain is None
        or duck is None
        or dips is None
        or bumps is None
        or (duck_db is not None and _number(duck_db) is None)
        or not isinstance(item_id, str)
        or not isinstance(cue_id, str)
        or lane not in LANES
        or not isinstance(path, str)
    ):
        raise RenderFailed(_CHANGED_MESSAGE)
    fade_in, fade_out = _fade(entry.get("fade_in")), _fade(entry.get("fade_out"))
    bite_ducks = _parse_bite_ducks(entry.get("bite_ducks"))
    rises = _parse_rises(entry.get("rises"))
    return MusicSound(
        item_id=item_id,
        cue_id=cue_id,
        lane=str(lane),
        path=path,
        start_sample=start,
        in_sample=source_in,
        length_samples=length,
        gain_db=gain,
        fade_in_samples=fade_in[0],
        fade_in_shape=fade_in[1],
        fade_out_samples=fade_out[0],
        fade_out_shape=fade_out[1],
        duck=duck,
        duck_db=_number(duck_db),
        dips=dips,
        bumps=bumps,
        bite_ducks=bite_ducks,
        rises=rises,
    )


def _parse_rises(raw: object) -> tuple[render_commands.Rise, ...]:
    """The rises of a continuous explainer's music sound, or none when the key is missing."""
    if raw is None:
        return ()
    if not isinstance(raw, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    rises: list[render_commands.Rise] = []
    for entry in raw:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        windows = _windows(entry.get("windows"))
        gain, ramp = _number(entry.get("db")), _number(entry.get("ramp_s"))
        if windows is None or gain is None or gain <= 0 or ramp is None or ramp <= 0:
            raise RenderFailed(_CHANGED_MESSAGE)
        rises.append(render_commands.Rise(windows, gain, ramp))
    return tuple(rises)


def _parse_bite_ducks(raw: object) -> tuple[render_commands.BiteDuck, ...]:
    """The ducks a sound bite makes under a music sound, or none when the key is missing."""
    if raw is None:
        return ()
    if not isinstance(raw, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    ducks: list[render_commands.BiteDuck] = []
    for entry in raw:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        windows = _windows(entry.get("windows"))
        depth, attack, release = (
            _number(entry.get("db")),
            _number(entry.get("attack_s")),
            _number(entry.get("release_s")),
        )
        if (
            windows is None
            or depth is None
            or depth >= 0
            or attack is None
            or attack <= 0
            or release is None
            or release <= 0
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        ducks.append(render_commands.BiteDuck(windows, depth, attack, release))
    return tuple(ducks)


def _parse_music(raw: object) -> Music | None:
    if raw is None:
        return None
    if not isinstance(raw, dict):
        raise RenderFailed(_CHANGED_MESSAGE)
    placement_id, version = _whole(raw.get("placement_id")), _whole(raw.get("placement_version"))
    total, sounds = _whole(raw.get("total_samples")), raw.get("sounds")
    ambience, left_out = raw.get("ambience"), raw.get("left_out")
    if (
        placement_id is None
        or version is None
        or total is None
        or total < 1
        or not isinstance(sounds, list)
        or not isinstance(ambience, bool)
        or not isinstance(left_out, list)
    ):
        raise RenderFailed(_CHANGED_MESSAGE)
    return Music(
        placement_id=placement_id,
        placement_version=version,
        ambience=ambience,
        total_samples=total,
        sounds=[_parse_sound(entry) for entry in sounds],
        left_out=len(left_out),
    )


def _recorded_value(values: dict[str, Any], key: str) -> float | None:
    """A constant a timeline may not have (one made before the phase that added it): None when it
    is missing, and a refusal when it is there and is not a number."""
    if key not in values:
        return None
    value = _number(values[key])
    if value is None:
        raise RenderFailed(_CHANGED_MESSAGE)
    return value


def _parse_sound_effects(
    raw: object, total_samples: int, constants: dict[str, Any] | None = None
) -> SoundEffects | None:
    """The sound effects of a timeline, or None when it has none (the key is missing). A key that
    is there must be well formed, and every sound must start inside the video. The lane's duck
    and filters (SND-001) are read when the timeline has them: from the key (`duck`, `duck_db`,
    `duck_ramp_s`) and from `constants`.
    """
    if raw is None:
        return None
    if not isinstance(raw, dict):
        raise RenderFailed(_CHANGED_MESSAGE)
    level, entries, skipped = _number(raw.get("level_db")), raw.get("entries"), raw.get("skipped")
    takes = raw.get("takes")
    if (
        level is None
        or not isinstance(entries, list)
        or not isinstance(skipped, list)
        or not isinstance(takes, dict)
        or any(take is not None and _whole(take) is None for take in takes.values())
    ):
        raise RenderFailed(_CHANGED_MESSAGE)
    parsed: list[SoundEffect] = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        effect_id, role, path = entry.get("id"), entry.get("role"), entry.get("path")
        start, source_in = _whole(entry.get("start_sample")), _whole(entry.get("in_sample"))
        length, gain = _whole(entry.get("length_samples")), _number(entry.get("gain_db"))
        if (
            not isinstance(effect_id, str)
            or not isinstance(role, str)
            or not isinstance(path, str)
            or start is None
            or not 0 <= start < total_samples
            or source_in is None
            or source_in < 0
            or length is None
            or length < 1
            or gain is None
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        fade_in, fade_out = _fade(entry.get("fade_in")), _fade(entry.get("fade_out"))
        parsed.append(
            SoundEffect(
                effect_id=effect_id,
                role=role,
                path=path,
                start_sample=start,
                in_sample=source_in,
                length_samples=length,
                gain_db=gain,
                fade_in_samples=fade_in[0],
                fade_in_shape=fade_in[1],
                fade_out_samples=fade_out[0],
                fade_out_shape=fade_out[1],
            )
        )
    cues, graphic = _parse_cues(raw.get("cues", []), total_samples), raw.get("graphic")
    if graphic is not None and not isinstance(graphic, dict):
        raise RenderFailed(_CHANGED_MESSAGE)
    graphic = graphic or {}
    base_gain = _number(graphic.get("base_gain_db", 0.0))
    fallback_ticks = _whole(graphic.get("fallback_ticks", 0))
    missing = graphic.get("missing_roles", [])
    if (
        (cues and "base_gain_db" not in graphic)
        or base_gain is None
        or fallback_ticks is None
        or not isinstance(missing, list)
    ):
        raise RenderFailed(_CHANGED_MESSAGE)
    duck = _windows(raw.get("duck", []))
    duck_db = _recorded_value(raw, "duck_db")
    duck_ramp = _recorded_value(raw, "duck_ramp_s")
    if duck is None or (
        duck and (duck_db is None or duck_db >= 0 or not duck_ramp or duck_ramp <= 0)
    ):
        raise RenderFailed(_CHANGED_MESSAGE)
    recorded = constants or {}
    return SoundEffects(
        level_db=level,
        takes={str(role): take for role, take in takes.items()},
        entries=tuple(parsed),
        skipped=len(skipped),
        cues=cues,
        base_gain_db=base_gain,
        fallback_ticks=fallback_ticks,
        missing_roles=tuple(str(role) for role in missing),
        duck=duck,
        duck_db=duck_db or 0.0,
        duck_ramp_s=duck_ramp or 0.0,
        highpass_hz=_recorded_value(recorded, "sound_effect_highpass_hz"),
        presence_hz=_recorded_value(recorded, "sound_effect_presence_hz"),
        presence_width_oct=_recorded_value(recorded, "sound_effect_presence_width_oct"),
        presence_db=_recorded_value(recorded, "sound_effect_presence_db"),
    )


_FIT_ANCHORS: Final = frozenset({"peak", "start", "end"})


def _parse_fit(raw: object) -> graphic_sound_plan.Fit:
    """A cue's fit (SND-007), strictly: every field as `graphic_sound_plan.Fit.out` writes it."""
    if not isinstance(raw, dict) or raw.get("anchor") not in _FIT_ANCHORS:
        raise RenderFailed(_CHANGED_MESSAGE)

    def optional(key: str) -> float | None:
        value = raw.get(key)
        if value is None:
            return None
        number = _number(value)
        if number is None or number < 0:
            raise RenderFailed(_CHANGED_MESSAGE)
        return number

    fade_in, fade_out = optional("fade_in_s"), optional("fade_out_s")
    envelope = raw.get("envelope")
    if envelope is not None and (
        not isinstance(envelope, list) or any(_number(gain) is None for gain in envelope)
    ):
        raise RenderFailed(_CHANGED_MESSAGE)
    loop = raw.get("loop", False)
    if not isinstance(loop, bool):
        raise RenderFailed(_CHANGED_MESSAGE)
    return graphic_sound_plan.Fit(
        anchor=str(raw["anchor"]),
        length_s=optional("length_s"),
        loop=loop,
        fade_in_s=fade_in or 0.0,
        fade_out_s=fade_out or 0.0,
        tail_s=optional("tail_s"),
        envelope=tuple(float(gain) for gain in envelope) if envelope is not None else None,
    )


def _parse_cues(raw: object, total_samples: int) -> tuple[SoundCue, ...]:
    """The graphics' planned sounds of a timeline (SND-007): each must be well formed and land
    inside the video."""
    if not isinstance(raw, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    cues: list[SoundCue] = []
    for entry in raw:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        effect_id, role, path = entry.get("id"), entry.get("role"), entry.get("path")
        take_id, at_sample = _whole(entry.get("take_id")), _whole(entry.get("at_sample"))
        event, part = _whole(entry.get("event", -1)), entry.get("part")
        peak, gain, cents = (
            _number(entry.get("peak_s")),
            _number(entry.get("gain_db")),
            _number(entry.get("cents")),
        )
        if (
            not isinstance(effect_id, str)
            or not isinstance(role, str)
            or not isinstance(path, str)
            or not isinstance(part, str)
            or take_id is None
            or at_sample is None
            or not 0 <= at_sample < total_samples
            or peak is None
            or peak < 0
            or gain is None
            or cents is None
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        cues.append(
            SoundCue(
                effect_id=effect_id,
                cue=graphic_sound_plan.Cue(
                    at_s=at_sample / render_commands.SAMPLE_RATE,
                    role=role,
                    take_id=take_id,
                    gain_db=gain,
                    cents=cents,
                    fit=_parse_fit(entry.get("fit")),
                    event=event if event is not None else -1,
                    part=part,
                ),
                path=path,
                peak_s=peak,
            )
        )
    return tuple(cues)


def _parse_captions(
    raw: dict[str, Any], width: int, height: int
) -> caption_plan.CaptionTrack | None:
    """The captions of the timeline, or None for a render without. The key must be there (a
    timeline of version 3 always has it), and the style must be made for this output size.
    """
    if "captions" not in raw:
        raise RenderFailed(_CHANGED_MESSAGE)
    try:
        track = caption_plan.parse_track(raw["captions"])
    except caption_plan.CaptionError as exc:
        raise RenderFailed(_CHANGED_MESSAGE) from exc
    if track is not None and (track.style.play_res_x, track.style.play_res_y) != (width, height):
        raise RenderFailed(_CHANGED_MESSAGE)
    return track


def _parse_callouts(
    raw: dict[str, Any], width: int, height: int
) -> callout_render.CalloutTrack | None:
    """The callouts of the timeline, or None for a render without. The key must be there (a
    timeline of version 4 always has it), and the style must be made for this output size.
    """
    if "callouts" not in raw:
        raise RenderFailed(_CHANGED_MESSAGE)
    try:
        track = callout_render.parse_track(raw["callouts"])
    except callout_render.CalloutError as exc:
        raise RenderFailed(_CHANGED_MESSAGE) from exc
    if track is not None and (track.style.play_res_x, track.style.play_res_y) != (width, height):
        raise RenderFailed(_CHANGED_MESSAGE)
    return track


# What a shot's `voice` may be (see `Shot`).
_SHOT_VOICES: Final = (None, story_render_plan.VOICE_TAKE, story_render_plan.VOICE_CLIP)

_CONSTANT_KEYS: Final = (
    "shot_target_lufs",
    "narration_target_lufs",
    "max_boost_db",
    "voice_fade_s",
    "duck_db",
    "duck_ramp_s",
    "music_duck_ramp_s",
    "dip_db",
    "dip_ramp_s",
    "swell_db",
    "swell_ramp_s",
    "bed_shot_duck_db",
    "bed_shot_ramp_s",
)


def _parse_cards(raw: dict[str, Any], total_frames: int) -> tuple[EvidenceCard, ...]:
    """The evidence cards of the timeline: none when the key is missing."""
    entries = raw.get("evidence_cards", [])
    if not isinstance(entries, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    cards: list[EvidenceCard] = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        card_id, path = entry.get("id"), entry.get("path")
        numbers = [
            _whole(entry.get(key)) for key in ("start_frame", "frames", "clip_frames", "x", "y")
        ]
        if (
            not isinstance(card_id, str)
            or not isinstance(path, str)
            or any(value is None for value in numbers)
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        start, frames, clip_frames, x, y = (value or 0 for value in numbers)
        if start < 0 or frames < 1 or clip_frames < frames - 1 or start + frames > total_frames:
            raise RenderFailed(_CHANGED_MESSAGE)
        cards.append(EvidenceCard(card_id, path, start, frames, clip_frames, x, y))
    return tuple(cards)


def _parse_graphic_overlays(raw: dict[str, Any], total_frames: int) -> tuple[GraphicOverlay, ...]:
    """The graphic overlays of the timeline: none when the key is missing."""
    entries = raw.get("graphic_overlays", [])
    if not isinstance(entries, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    overlays: list[GraphicOverlay] = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        overlay_id, text, path = entry.get("id"), entry.get("text"), entry.get("path")
        numbers = [
            _whole(entry.get(key))
            for key in ("start_frame", "frames", "source_frames", "clip_frames", "x", "y")
        ]
        if (
            not isinstance(overlay_id, str)
            or not isinstance(text, str)
            or not isinstance(path, str)
            or any(value is None for value in numbers)
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        start, frames, source_frames, clip_frames, x, y = (value or 0 for value in numbers)
        # Only the part of a joined overlay laid without its start has an offset (VIS-004); its
        # `source_frames` count the frames before it too.
        clip_offset = _whole(entry.get("clip_offset", 0))
        # One source frame short is allowed, as for a shot (the render repeats the last frame).
        if (
            start < 0
            or frames < 1
            or clip_frames < source_frames - 1
            or start + frames > total_frames
            or clip_offset is None
            or clip_offset < 0
            or (clip_offset > 0 and "pieces" in entry)
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        pieces = _parse_overlay_pieces(entry.get("pieces", []), start, frames)
        full_path, full_clip_frames = _parse_overlay_full(entry.get("full"), source_frames)
        if full_path is None and any(
            piece.variant == story_render_plan.VARIANT_FULL for piece in pieces
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        moves = _parse_overlay_moves(entry.get("moves", []), pieces)
        overlays.append(
            GraphicOverlay(
                overlay_id,
                text,
                path,
                start,
                frames,
                clip_frames,
                x,
                y,
                pieces,
                full_path,
                full_clip_frames,
                moves,
                clip_offset,
            )
        )
    return tuple(overlays)


def _parse_overlay_full(raw: object, source_frames: int) -> tuple[str | None, int]:
    """The full-screen drawing of a graphic overlay (TRN-005), as its path and frames: none when
    the key is missing. It is drawn for the overlay's frames, so it needs as many."""
    if raw is None:
        return None, 0
    if not isinstance(raw, dict):
        raise RenderFailed(_CHANGED_MESSAGE)
    path, clip_frames = raw.get("path"), _whole(raw.get("clip_frames"))
    if not isinstance(path, str) or clip_frames is None or clip_frames < source_frames - 1:
        raise RenderFailed(_CHANGED_MESSAGE)
    return path, clip_frames


def _parse_overlay_moves(
    raw: object, pieces: tuple[OverlayPiece, ...]
) -> tuple[OverlayShapeMove, ...]:
    """The changes of shape of a graphic overlay (TRN-005): none when the key is missing. Each
    lies inside one split piece, at its start when it goes to the panel and at its end when it
    goes to the full frame, and the piece beside it there is the graphic alone."""
    if not isinstance(raw, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    moves: list[OverlayShapeMove] = []
    for entry in raw:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        frame, frames, to = _whole(entry.get("frame")), _whole(entry.get("frames")), entry.get("to")
        if frame is None or frames is None or frames < 1:
            raise RenderFailed(_CHANGED_MESSAGE)
        if not any(_move_fits(frame, frames, to, pieces, index) for index in range(len(pieces))):
            raise RenderFailed(_CHANGED_MESSAGE)
        moves.append(OverlayShapeMove(frame, frames, str(to)))
    return tuple(moves)


def _move_fits(
    frame: int, frames: int, to: object, pieces: tuple[OverlayPiece, ...], index: int
) -> bool:
    """Whether a change of shape lies at the right end of the split piece `pieces[index]`."""
    piece = pieces[index]
    if piece.layout != split_stretches.LAYOUT_SPLIT or frames > piece.frames:
        return False
    alone = split_stretches.LAYOUT_GRAPHIC_ALONE
    if to == story_render_plan.MOVE_TO_PANEL:
        return frame == piece.start_frame and index > 0 and pieces[index - 1].layout == alone
    if to == story_render_plan.MOVE_TO_FULL:
        return (
            frame + frames == piece.start_frame + piece.frames
            and index + 1 < len(pieces)
            and pieces[index + 1].layout == alone
        )
    return False


def _parse_overlay_pieces(raw: object, start: int, frames: int) -> tuple[OverlayPiece, ...]:
    """The pieces of a graphic overlay (TRN-003): none when the key is missing. They must follow
    one another and cover the overlay's frames exactly, and a plate must be a `#RRGGBB` colour,
    because it goes into the filter graph."""
    if not isinstance(raw, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    pieces: list[OverlayPiece] = []
    reach = start
    for entry in raw:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        numbers = [_whole(entry.get(key)) for key in ("start_frame", "frames", "x", "y")]
        layout, plate, variant = entry.get("layout"), entry.get("plate"), entry.get("variant")
        if (
            any(value is None for value in numbers)
            or layout not in split_stretches.LAYOUTS
            or (
                plate is not None
                and not (isinstance(plate, str) and render_commands.is_plate_colour(plate))
            )
            or variant not in (None, story_render_plan.VARIANT_FULL)
            or (
                variant is not None
                and (plate is not None or layout == split_stretches.LAYOUT_SPLIT)
            )
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        piece_start, piece_frames, x, y = (value or 0 for value in numbers)
        if piece_start != reach or piece_frames < 1 or x < 0 or y < 0:
            raise RenderFailed(_CHANGED_MESSAGE)
        pieces.append(OverlayPiece(piece_start, piece_frames, layout, x, y, plate, variant))
        reach = piece_start + piece_frames
    if pieces and reach != start + frames:
        raise RenderFailed(_CHANGED_MESSAGE)
    return tuple(pieces)


def _parse_footage_overlays(raw: dict[str, Any], total_frames: int) -> tuple[FootageOverlay, ...]:
    """The footage of the timeline: none when the key is missing."""
    entries = raw.get("footage_overlays", [])
    if not isinstance(entries, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    found: list[FootageOverlay] = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        footage_id, path, credit = entry.get("id"), entry.get("path"), entry.get("credit")
        kind = entry.get("kind")
        numbers = [
            _whole(entry.get(key))
            for key in (
                "start_frame",
                "frames",
                "source_frames",
                "clip_frames",
                "x",
                "y",
                "start_ms",
                "end_ms",
            )
        ]
        if (
            not isinstance(footage_id, str)
            or not isinstance(path, str)
            or (credit is not None and not isinstance(credit, str))
            or (kind is not None and kind not in visual_track.FOOTAGE_LAYERS)
            or any(value is None for value in numbers)
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        start, frames, source_frames, clip_frames, x, y, start_ms, end_ms = (
            value or 0 for value in numbers
        )
        # Only the part of a piece of a scene before has an offset (VIS-005); its `source_frames`
        # count the frames before it too.
        clip_offset = _whole(entry.get("clip_offset", 0))
        # One source frame short is allowed, as for a shot (the render repeats the last frame).
        if (
            start < 0
            or frames < 1
            or clip_frames < source_frames - 1
            or start + frames > total_frames
            or end_ms <= start_ms
            or clip_offset is None
            or clip_offset < 0
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        found.append(
            FootageOverlay(
                footage_id,
                path,
                start,
                frames,
                clip_frames,
                x,
                y,
                start_ms,
                end_ms,
                credit,
                kind,
                clip_offset,
            )
        )
    return tuple(found)


def _parse_split_evidence(raw: dict[str, Any], total_frames: int) -> tuple[SplitEvidence, ...]:
    """The evidence beside graphic overlays in the timeline: none when the key is missing."""
    entries = raw.get("split_evidence", [])
    if not isinstance(entries, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    found: list[SplitEvidence] = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        segment_id, path = entry.get("segment_id"), entry.get("path")
        numbers = [
            _whole(entry.get(key))
            for key in ("start_frame", "frames", "source_frames", "clip_frames", "x", "y")
        ]
        if (
            not isinstance(segment_id, str)
            or not isinstance(path, str)
            or any(value is None for value in numbers)
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        start, frames, source_frames, clip_frames, x, y = (value or 0 for value in numbers)
        # One source frame short is allowed, as for a shot (the render repeats the last frame).
        if (
            start < 0
            or frames < 1
            or clip_frames < source_frames - 1
            or start + frames > total_frames
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        found.append(SplitEvidence(segment_id, path, start, frames, clip_frames, x, y))
    return tuple(found)


def _parse_transitions(raw: dict[str, Any], total_frames: int) -> tuple[Transition, ...]:
    """The transitions of the timeline (TRN-001): none when the key is missing."""
    entries = raw.get("transitions", [])
    if not isinstance(entries, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    found: list[Transition] = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        frame, frames = _whole(entry.get("frame")), _whole(entry.get("frames"))
        kind, from_layer, to_layer = (
            entry.get("kind"),
            entry.get("from_layer"),
            entry.get("to_layer"),
        )
        if (
            frame is None
            or frames is None
            or kind not in visual_track.KINDS
            or not isinstance(from_layer, str)
            or not isinstance(to_layer, str)
            or frame < 0
            or frames < 1
            or frame + frames > total_frames
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        found.append(Transition(frame, kind, frames, from_layer, to_layer))
    return tuple(found)


def _parse_source_lines(raw: dict[str, Any]) -> tuple[caption_ass.SourceLineEvent, ...]:
    """The source lines of the timeline: none when the key is missing."""
    entries = raw.get("source_lines", [])
    if not isinstance(entries, list):
        raise RenderFailed(_CHANGED_MESSAGE)
    lines: list[caption_ass.SourceLineEvent] = []
    for entry in entries:
        start = _whole(entry.get("start_ms")) if isinstance(entry, dict) else None
        end = _whole(entry.get("end_ms")) if isinstance(entry, dict) else None
        text = entry.get("text") if isinstance(entry, dict) else None
        if start is None or end is None or end <= start or not isinstance(text, str):
            raise RenderFailed(_CHANGED_MESSAGE)
        lines.append(caption_ass.SourceLineEvent(start, end, text))
    return tuple(lines)


def _parse_voice(raw: object) -> list[VoiceTake] | None:
    """The voice takes of the timeline, or None for a render without. Their pieces must lie
    inside the take.
    """
    if raw is None:
        return None
    entries = raw.get("takes") if isinstance(raw, dict) else None
    if not isinstance(entries, list) or not entries:
        raise RenderFailed(_CHANGED_MESSAGE)
    takes: list[VoiceTake] = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        scene_id, path, audio_id = (
            entry.get("scene_id"),
            entry.get("path"),
            _whole(entry.get("audio_id")),
        )
        seconds, pieces = _number(entry.get("seconds")), entry.get("pieces")
        if (
            not isinstance(scene_id, str)
            or not isinstance(path, str)
            or audio_id is None
            or seconds is None
            or seconds <= 0
            or not isinstance(pieces, list)
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        parsed: list[VoicePiece] = []
        for piece in pieces:
            if not isinstance(piece, dict):
                raise RenderFailed(_CHANGED_MESSAGE)
            numbers = [
                _whole(piece.get(key))
                for key in (
                    "in_sample",
                    "start_sample",
                    "length_samples",
                    "fade_in_samples",
                    "fade_out_samples",
                )
            ]
            if any(value is None or value < 0 for value in numbers) or not numbers[2]:
                raise RenderFailed(_CHANGED_MESSAGE)
            in_sample, start, length, fade_in, fade_out = (value or 0 for value in numbers)
            if fade_in > length or fade_out > length:
                raise RenderFailed(_CHANGED_MESSAGE)
            parsed.append(VoicePiece(in_sample, start, length, fade_in, fade_out))
        takes.append(VoiceTake(scene_id, audio_id, path, seconds, tuple(parsed)))
    return takes


def _parse_voice_window(raw: object) -> VoiceWindow | None:
    if raw is None:
        return None
    start = _number(raw.get("start_s")) if isinstance(raw, dict) else None
    end = _number(raw.get("end_s")) if isinstance(raw, dict) else None
    if start is None or end is None or start < 0 or end <= start:
        raise RenderFailed(_CHANGED_MESSAGE)
    return VoiceWindow(start, end)


def _parse_placeholder(raw: object) -> Placeholder | None:
    if raw is None:
        return None
    if not isinstance(raw, dict):
        raise RenderFailed(_CHANGED_MESSAGE)
    reason, position, count = raw.get("reason"), _whole(raw.get("position")), raw.get("shot_count")
    description, seconds = raw.get("description"), _number(raw.get("seconds"))
    if (
        not isinstance(reason, str)
        or position is None
        or position < 1
        or not isinstance(count, int)
        or isinstance(count, bool)
        or count < position
        or not (description is None or isinstance(description, str))
        or seconds is None
        or seconds <= 0
    ):
        raise RenderFailed(_CHANGED_MESSAGE)
    return Placeholder(reason, position, count, description, seconds, raw.get("hidden") is True)


def _parse_bite(raw: object) -> BiteShot | None:
    """A sound bite shot's clip, or None for a shot that has no `soundbite` entry or one without a
    clip (a placeholder's)."""
    if not isinstance(raw, dict) or "clip_id" not in raw:
        return None
    clip_id, drop = _whole(raw.get("clip_id")), raw.get("music_drop", False)
    window = raw.get("take_window")
    parsed = _parse_voice_window(window) if window is not None else None
    if clip_id is None or not isinstance(drop, bool) or (window is not None and parsed is None):
        raise RenderFailed(_CHANGED_MESSAGE)
    return BiteShot(clip_id, drop, parsed)


def parse_timeline(recorded: object) -> Timeline:
    """Reads `job.input` (or a `{"timeline": ...}` made in memory) back into a timeline. Raises
    `RenderFailed` for anything the handler does not understand, instead of rendering something
    half right.
    """
    raw = recorded.get("timeline") if isinstance(recorded, dict) else None
    if (
        not isinstance(raw, dict)
        or raw.get("version") not in story_render_plan.READABLE_TIMELINE_VERSIONS
    ):
        raise RenderFailed(_CHANGED_MESSAGE)

    fps, width, height = _whole(raw.get("fps")), _whole(raw.get("width")), _whole(raw.get("height"))
    total = _whole(raw.get("total_frames"))
    entries, speeches, constants = raw.get("shots"), raw.get("narration"), raw.get("constants")
    master = raw.get("master")
    if (
        fps is None
        or fps < 1
        or width is None
        or width < 2
        or height is None
        or height < 2
        or total is None
        or not isinstance(entries, list)
        or not entries
        or not isinstance(speeches, list)
        or not isinstance(constants, dict)
        or not isinstance(master, dict)
    ):
        raise RenderFailed(_CHANGED_MESSAGE)

    shots: list[Shot] = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        frames, take_id = _whole(entry.get("frames")), _whole(entry.get("take_id"))
        source_frames, number = _whole(entry.get("source_frames")), _whole(entry.get("take_number"))
        index = _whole(entry.get("scene_index"))
        duck, bed_duck = _windows(entry.get("duck")), _windows(entry.get("bed_duck"))
        voice_of_shot, window = entry.get("voice"), _parse_voice_window(entry.get("voice_window"))
        fade_in, fade_out = (
            _parse_fade(entry, "sound_fade_in_s"),
            _parse_fade(entry, "sound_fade_out_s"),
        )
        scene_id, shot_id, path = entry.get("scene_id"), entry.get("shot_id"), entry.get("path")
        # A placeholder (a scene render) has neither take, graphic nor file.
        placeholder = _parse_placeholder(entry.get("placeholder"))
        if placeholder is not None:
            if (
                take_id is not None
                or number is not None
                or entry.get("graphic") is not None
                or entry.get("evidence") is not None
                or path is not None
            ):
                raise RenderFailed(_CHANGED_MESSAGE)
            path = ""
        # A graphic shot (EXG-007) has the id of its graphic in place of a take; any other shot
        # needs its take.
        graphic = entry.get("graphic")
        graphic_id = _whole(graphic.get("id")) if isinstance(graphic, dict) else None
        if graphic is not None and graphic_id is None:
            raise RenderFailed(_CHANGED_MESSAGE)
        if graphic_id is not None and (take_id is not None or number is not None):
            raise RenderFailed(_CHANGED_MESSAGE)
        # An evidence shot (EVD-009) has the id of its clip in the same place.
        evidence = entry.get("evidence")
        evidence_id = _whole(evidence.get("clip_id")) if isinstance(evidence, dict) else None
        if evidence is not None and evidence_id is None:
            raise RenderFailed(_CHANGED_MESSAGE)
        if evidence_id is not None and (
            take_id is not None or number is not None or graphic_id is not None
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        # A sound bite shot with its clip (SB-009): the `soundbite` entry has the clip's id. A
        # placeholder's entry has the same key without one.
        bite = None if placeholder is not None else _parse_bite(entry.get("soundbite"))
        if bite is not None and (
            take_id is not None
            or number is not None
            or graphic_id is not None
            or evidence_id is not None
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        drawn = graphic_id is not None or evidence_id is not None or bite is not None
        if (
            frames is None
            or frames < 1
            or (placeholder is None and take_id is None and not drawn)
            or source_frames is None
            or source_frames < 1
            or (placeholder is None and number is None and not drawn)
            or index is None
            or duck is None
            or bed_duck is None
            or voice_of_shot not in _SHOT_VOICES
            or not isinstance(scene_id, str)
            or not isinstance(shot_id, str)
            or not isinstance(path, str)
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        shots.append(
            Shot(
                scene_id,
                index,
                shot_id,
                frames,
                take_id,
                number,
                path,
                source_frames,
                duck,
                bed_duck,
                voice_of_shot,
                window,
                graphic_id,
                placeholder,
                fade_in,
                fade_out,
                evidence_clip_id=evidence_id,
                soundbite=bite,
                hold_short=entry.get("hold_short") is True and not drawn,
            )
        )
    if sum(shot.frames for shot in shots) != total:
        raise RenderFailed(_CHANGED_MESSAGE)

    narration: list[Narration] = []
    for speech in speeches:
        if not isinstance(speech, dict):
            raise RenderFailed(_CHANGED_MESSAGE)
        start_ms, seconds = _whole(speech.get("start_ms")), _number(speech.get("seconds"))
        unit_id, path = speech.get("unit_id"), speech.get("path")
        if (
            start_ms is None
            or start_ms < 0
            or seconds is None
            or seconds <= 0
            or not isinstance(unit_id, str)
            or not isinstance(path, str)
        ):
            raise RenderFailed(_CHANGED_MESSAGE)
        narration.append(Narration(unit_id, path, start_ms, seconds))
    narration.sort(key=lambda speech: speech.start_ms)
    voice = _parse_voice(raw.get("voice"))
    # The voice is the narration of a continuous explainer: a timeline has one or the other, and
    # only a continuous one has shots on a voice.
    if voice is None and any(shot.voice is not None for shot in shots):
        raise RenderFailed(_CHANGED_MESSAGE)
    if voice is not None and narration:
        raise RenderFailed(_CHANGED_MESSAGE)

    values = {key: _number(constants.get(key)) for key in _CONSTANT_KEYS}
    goals = {key: _number(master.get(key)) for key in ("target_lufs", "true_peak_db", "lra")}
    if any(value is None for value in (*values.values(), *goals.values())):
        raise RenderFailed(_CHANGED_MESSAGE)
    duck_db, ramp = values["duck_db"], values["duck_ramp_s"]
    assert duck_db is not None and ramp is not None  # checked just above
    if duck_db >= 0 or ramp <= 0:
        raise RenderFailed(_CHANGED_MESSAGE)
    music = _parse_music(raw.get("music"))
    if music is not None and music.total_samples != render_commands.sample_count(total, fps):
        raise RenderFailed(_CHANGED_MESSAGE)
    captions = _parse_captions(raw, width, height)
    callouts = _parse_callouts(raw, width, height)
    recorded_callouts = raw.get("callouts")
    callout_style = (
        recorded_callouts.get("callout_style", callout_render.STYLE_BOXES)
        if isinstance(recorded_callouts, dict)
        else callout_render.STYLE_BOXES
    )
    if callout_style not in (callout_render.STYLE_BOXES, callout_render.STYLE_MOTION):
        raise RenderFailed(_CHANGED_MESSAGE)

    def known(key: str) -> float:
        return values[key] or 0.0

    return Timeline(
        fps=fps,
        width=width,
        height=height,
        total_frames=total,
        shots=shots,
        narration=narration,
        voice=voice,
        music=music,
        captions=captions,
        callouts=callouts,
        callout_style=callout_style,
        cards=_parse_cards(raw, total),
        graphic_overlays=_parse_graphic_overlays(raw, total),
        footage_overlays=_parse_footage_overlays(raw, total),
        split_evidence=_parse_split_evidence(raw, total),
        transitions=_parse_transitions(raw, total),
        sound_effects=_parse_sound_effects(
            raw.get("sound_effects"), render_commands.sample_count(total, fps), constants
        ),
        source_lines=_parse_source_lines(raw),
        shot_target_lufs=known("shot_target_lufs"),
        narration_target_lufs=known("narration_target_lufs"),
        max_boost_db=known("max_boost_db"),
        voice_fade_s=known("voice_fade_s"),
        duck_db=duck_db,
        duck_ramp_s=ramp,
        music_duck_ramp_s=known("music_duck_ramp_s"),
        dip_db=known("dip_db"),
        dip_ramp_s=known("dip_ramp_s"),
        swell_db=known("swell_db"),
        swell_ramp_s=known("swell_ramp_s"),
        bed_shot_duck_db=known("bed_shot_duck_db"),
        bed_shot_ramp_s=known("bed_shot_ramp_s"),
        bite_max_boost_db=_optional_number(
            constants, "bite_max_boost_db", story_render_plan.BITE_MAX_BOOST_DB
        ),
        bite_clip_fade_s=_optional_number(
            constants, "bite_clip_fade_s", story_render_plan.BITE_CLIP_FADE_S
        ),
        master_lufs=goals["target_lufs"] or 0.0,
        master_true_peak_db=goals["true_peak_db"] or 0.0,
        master_lra=goals["lra"] or 0.0,
    )


@dataclass(frozen=True)
class Source:
    path: Path
    probe: ffmpeg.VideoProbe


@dataclass(frozen=True)
class _ShotSound:
    """What was done to a shot's sound, for the render's record. `loudness_lufs` is None when it
    was not measured (no sound, or too quiet or short to measure).
    """

    label: str
    loudness_lufs: float | None
    gain_db: float | None


class RenderStoryHandler(JobHandler):
    job_type = JOB_TYPE
    provider = "local"
    restart_rule = "start_again"
    # Only a scene render (`jobs/render_scene.py`) has placeholders; a story render refuses a
    # timeline that has one.
    allows_placeholders = False

    async def start(self, job_id: int) -> None:
        storage = get_storage()
        temp_paths: list[Path] = []
        try:
            await self._render(job_id, storage, temp_paths)
        except RenderFailed as exc:
            async with SessionLocal() as session:
                await store.fail_job(session, job_id, str(exc))
        finally:
            for path in temp_paths:
                storage.discard(path)

    # --- the render ---------------------------------------------------------------

    async def _render(self, job_id: int, storage: Storage, temp_paths: list[Path]) -> None:
        async with SessionLocal() as session:
            job = await store.get_job(session, job_id)
            await session.commit()
        if job is None or job.status != "running" or job.project_id is None:
            return
        timeline = parse_timeline(job.input)
        if not self.allows_placeholders and any(
            shot.placeholder is not None and not shot.placeholder.hidden for shot in timeline.shots
        ):
            raise RenderFailed(_CHANGED_MESSAGE)

        await self._phase(job_id, phases.CHECKING_RENDER_CLIPS)
        sources = [
            None if shot.placeholder is not None else await probe_shot(storage, shot)
            for shot in timeline.shots
        ]
        speeches = [(speech, *await probe_speech(storage, speech)) for speech in timeline.narration]
        take_files = [(take, *await probe_take(storage, take)) for take in timeline.voice or []]
        music_files = (
            [(sound, *await probe_music(storage, sound)) for sound in timeline.music.sounds]
            if timeline.music is not None
            else []
        )

        effect_files = (
            [
                (effect, *await probe_sound_effect(storage, effect))
                for effect in timeline.sound_effects.entries
            ]
            if timeline.sound_effects is not None
            else []
        )

        # Motion callouts (CMO-005): drawn now, laid over the shots in stage 1. A render of boxes
        # has no such step. (Imported here: the module needs this one for `RenderFailed`.)
        shot_overlays: list[list[render_commands.Overlay]] = [[] for _ in timeline.shots]
        drawn: Any = None
        if timeline.callouts is not None and any(e.motion for e in timeline.callouts.entries):
            from app.jobs import callout_draw  # noqa: PLC0415

            await self._phase(job_id, phases.DRAWING_CALLOUTS)
            drawn = await callout_draw.draw_callouts(
                job_id, job.project_id, timeline.callouts, timeline.fps, storage, temp_paths
            )
            shot_overlays = drawn.overlays_by_shot([shot.frames for shot in timeline.shots])

        # Footage (FTG-006): full-screen videos laid first, so the callouts, the cards and the
        # graphics below are all on top of them. The shots under them are not changed.
        if timeline.footage_overlays:
            footage_files = [
                (piece, await probe_footage(storage, piece)) for piece in timeline.footage_overlays
            ]
            on_footage = card_overlays(footage_files, [shot.frames for shot in timeline.shots])
            shot_overlays = [
                [*footage_on, *already_on]
                for footage_on, already_on in zip(on_footage, shot_overlays, strict=True)
            ]

        # Evidence cards (EVD-011): the same kind of clip, laid over the shots they span.
        if timeline.cards:
            card_files = [(card, await probe_card(storage, card)) for card in timeline.cards]
            on_cards = card_overlays(card_files, [shot.frames for shot in timeline.shots])
            shot_overlays = [
                [*callouts_on, *cards_on]
                for callouts_on, cards_on in zip(shot_overlays, on_cards, strict=True)
            ]

        # The evidence beside a graphic (OVL-007): a full-frame video whose other half the graphic
        # overlays below cover.
        if timeline.split_evidence:
            split_files = [
                (piece, await probe_split_evidence(storage, piece))
                for piece in timeline.split_evidence
            ]
            on_splits = card_overlays(split_files, [shot.frames for shot in timeline.shots])
            shot_overlays = [
                [*already_on, *splits_on]
                for already_on, splits_on in zip(shot_overlays, on_splits, strict=True)
            ]

        # Graphic overlays (OVL-005): full-screen videos laid last, so they are on top of the
        # callouts and the cards. The shots under them are not changed.
        if timeline.graphic_overlays:
            overlay_files = [
                (overlay, await probe_graphic_overlay(storage, overlay))
                for overlay in timeline.graphic_overlays
            ]
            # A graphic alone in a split stretch is laid full screen (TRN-005) or centred over its
            # plate (TRN-003), and changes shape inside the split.
            on_overlays = card_overlays(
                graphic_overlay_pieces(overlay_files, timeline.width, timeline.height),
                [shot.frames for shot in timeline.shots],
            )
            shot_overlays = [
                [*already_on, *overlays_on]
                for already_on, overlays_on in zip(shot_overlays, on_overlays, strict=True)
            ]

        await self._phase(job_id, phases.MEASURING_LEVELS)
        shot_lufs = [
            # The sound of a presenter clip on the take's voice is dropped: not measured.
            None
            if source is None or shot.voice == story_render_plan.VOICE_TAKE
            else await measure_shot(shot, source, timeline.fps)
            for shot, source in zip(timeline.shots, sources, strict=True)
        ]

        # The narration layer, placed on the story's timeline. A continuous explainer has the
        # scenes' takes instead (FLOW-008).
        narration_path: Path | None = None
        narration_lufs: float | None = None
        narration_gain = 0.0
        voice_levels: dict[str, VoiceLevel] = {}
        if timeline.voice is None:
            await self._phase(job_id, phases.PLACING_NARRATION)
            narration_path, narration_lufs, narration_gain = await build_narration(
                storage, timeline, speeches, temp_paths
            )
        else:
            await self._phase(job_id, phases.PLACING_VOICE)
            narration_path, voice_levels = await build_voice(
                storage, timeline, take_files, temp_paths
            )
        matches = await voice_matches(
            timeline, take_files, voice_levels, range(len(timeline.shots))
        )

        # The music layers (MUSIC-012).
        lanes: list[tuple[str, Path]] = []
        if music_files:
            await self._phase(job_id, phases.PLACING_MUSIC_LAYERS)
            lanes = await build_lanes(storage, timeline, music_files, temp_paths)
        # The sound effects (EXM-007): one more layer, mixed in as it is. Since SND-007 the
        # graphics' planned sounds are built into a track of it, and the thumps into a second
        # layer that skips the high-pass.
        effects_lanes: list[Path] = []
        if effect_files or (timeline.sound_effects is not None and timeline.sound_effects.cues):
            await self._phase(job_id, phases.PLACING_SOUND_EFFECTS)
            effects_lanes = await build_sound_effects_lanes(
                storage, timeline, effect_files, temp_paths
            )

        # Stage 1: each clip, trimmed to its shot, at its gain, ducked under the narration.
        started = time.monotonic()
        trimmed: list[Path] = []
        sounds: list[_ShotSound] = []
        for number, shot in enumerate(timeline.shots, start=1):
            await self._phase(job_id, phases.trimming_shot(number, len(timeline.shots)))
            source = sources[number - 1]
            audio = (
                None
                if source is None
                else clip_audio(
                    timeline, shot, source, shot_lufs[number - 1], matches.get(number - 1)
                )
            )
            sounds.append(
                _ShotSound(
                    label=_sound_label(shot, audio)
                    + (
                        " (boost capped)"
                        if bite_boost_capped(
                            timeline, shot, shot_lufs[number - 1], matches.get(number - 1)
                        )
                        else ""
                    ),
                    loudness_lufs=shot_lufs[number - 1],
                    gain_db=None if audio is None else audio.gain_db,
                )
            )
            dest = storage.new_temp_path("mov")
            temp_paths.append(dest)
            if source is None or shot.placeholder is not None:
                assert shot.placeholder is not None  # only a placeholder has no source
                picture = storage.new_temp_path("png")
                temp_paths.append(picture)
                await asyncio.to_thread(
                    placeholder_frame.draw,
                    picture,
                    timeline.width,
                    timeline.height,
                    title=_placeholder_title(shot),
                    reason=shot.placeholder.reason,
                    description=shot.placeholder.description,
                    seconds=shot.placeholder.seconds,
                )
                await run_ffmpeg(
                    render_commands.placeholder_args(
                        picture,
                        dest,
                        frames=shot.frames,
                        fps=timeline.fps,
                        width=timeline.width,
                        height=timeline.height,
                        overlays=shot_overlays[number - 1],
                    ),
                    TRIM_TIMEOUT_S,
                    f"drawing the placeholder of shot {shot.label}",
                )
            else:
                await run_ffmpeg(
                    render_commands.trim_args(
                        source.path,
                        dest,
                        frames=shot.frames,
                        fps=timeline.fps,
                        width=timeline.width,
                        height=timeline.height,
                        audio=audio,
                        overlays=shot_overlays[number - 1],
                        # REV-001: enough copies of the last frame to fill the shot.
                        hold_frames=shot.frames if shot.hold_short else 1,
                    ),
                    TRIM_TIMEOUT_S,
                    f"trimming the clip of shot {shot.label}",
                )
            trimmed.append(dest)

        # Transitions (TRN-002): a shot that holds one is written again from its trimmed file.
        # Every held still comes from a first-pass file, never from one already written again.
        if timeline.transitions:
            await self._phase(job_id, phases.DRAWING_TRANSITIONS)
            first_pass = list(trimmed)
            placed = shot_transitions(
                timeline.transitions, [shot.frames for shot in timeline.shots]
            )
            for index, moves in enumerate(placed):
                if not moves:
                    continue
                shot = timeline.shots[index]
                steps: list[render_commands.TransitionStep] = []
                for move in moves:
                    held = storage.new_temp_path("png")
                    temp_paths.append(held)
                    problem = await ffmpeg.extract_frame(
                        first_pass[move.held_shot], move.held_frame, held, timeout_s=TRIM_TIMEOUT_S
                    )
                    if problem is not None:
                        _logger.warning("job %d: held frame of a transition: %s", job_id, problem)
                        raise RenderFailed(
                            f"The frame before a transition in shot {shot.label} could not be "
                            "taken."
                        )
                    steps.append(
                        render_commands.TransitionStep(
                            held=held, kind=move.kind, at_frame=move.at_frame, frames=move.frames
                        )
                    )
                dest = storage.new_temp_path("mov")
                temp_paths.append(dest)
                await run_ffmpeg(
                    render_commands.transition_args(
                        first_pass[index],
                        dest,
                        steps=steps,
                        frames=shot.frames,
                        fps=timeline.fps,
                        width=timeline.width,
                        height=timeline.height,
                    ),
                    TRIM_TIMEOUT_S,
                    f"drawing the transitions of shot {shot.label}",
                )
                trimmed[index] = dest
        trim_seconds = time.monotonic() - started

        # Stage 2: the sound of the shots, the narration and the music, mixed.
        await self._phase(job_id, phases.MIXING_SOUND)
        listing = storage.new_temp_path("txt")
        temp_paths.append(listing)
        await asyncio.to_thread(write_new_file, listing, render_commands.concat_list(trimmed))
        premaster = await mix_sound(
            storage,
            listing,
            narration_path,
            narration_gain,
            [*(path for _, path in lanes), *effects_lanes],
            temp_paths,
        )
        await self._phase(job_id, phases.MEASURING_MIX)
        norm, measured = await measure_master(timeline, premaster)

        # The captions and callouts of an explainer, as one ASS file the final encode burns in.
        # A caption track that is not burned (CAP-001) stays in the timeline only.
        captions: tuple[Path, Path] | None = None
        has_captions = (
            timeline.captions is not None
            and timeline.captions.burned
            and bool(timeline.captions.groups)
        )
        # Only the callouts drawn as boxes are burned in: a motion callout is already in the
        # picture (and is a box again only when neither of its versions could be drawn).
        box_track = timeline.callouts
        if box_track is not None and drawn is not None:
            box_track = replace(
                box_track,
                entries=tuple(
                    entry
                    for entry in box_track.entries
                    if entry.motion is None or entry.id in drawn.boxed
                ),
            )
        has_callouts = box_track is not None and bool(box_track.entries)
        source_lines = _with_footage_credits(timeline)
        if has_captions or has_callouts or source_lines:
            await self._phase(job_id, phases.WRITING_CAPTIONS)
            captions = await write_subtitles(
                storage,
                timeline.captions if has_captions else None,
                box_track if has_callouts else None,
                temp_paths,
                source_lines=source_lines,
                play_res=(timeline.width, timeline.height),
            )

        # Stage 3: join the picture, bring the sound to its target, encode.
        await self._phase(job_id, phases.JOINING_STORY)
        started = time.monotonic()
        final = storage.new_temp_path("mp4")
        temp_paths.append(final)
        try:
            encode = render_commands.final_encode_args(
                listing, premaster, final, fps=timeline.fps, norm=norm, captions=captions
            )
        except ValueError as exc:
            raise RenderFailed("The captions or callouts could not be added to the video.") from exc
        await run_ffmpeg(encode, JOIN_TIMEOUT_S, "joining the shots and encoding the video")
        join_seconds = time.monotonic() - started

        await self._phase(job_id, phases.CHECKING_STORY_VIDEO)
        probe = await _check_final(final, timeline)

        await self._phase(job_id, phases.MEASURING_FINAL_SOUND)
        scan = await ffmpeg.scan_loudness(final)
        master = _master_record(timeline, measured, norm is not None, scan)

        await self._phase(job_id, phases.SAVING_STORY_VIDEO)
        await self._save(
            job_id,
            job.project_id,
            job.input,
            storage,
            final,
            probe,
            timeline,
            sounds,
            (narration_lufs, narration_gain if timeline.narration else None),
            _voice_record(timeline, voice_levels),
            _music_record(timeline, lanes),
            master,
            (trim_seconds, join_seconds),
            drawn,
        )

    async def _save(
        self,
        job_id: int,
        project_id: int,
        recorded: Any,
        storage: Storage,
        final: Path,
        probe: ffmpeg.VideoProbe,
        timeline: Timeline,
        sounds: list[_ShotSound],
        narration: tuple[float | None, float | None],
        voice: list[dict[str, Any]] | None,
        music: dict[str, Any] | None,
        master: dict[str, Any],
        seconds: tuple[float, float],
        drawn: Any = None,
    ) -> None:
        """Stores the video and finishes the job. `drawn` is what the callout step made (a
        `callout_draw.DrawnCallouts`), or None for a render with no motion callouts.
        """
        temp = await storage.describe_temp(final)
        stored = await storage.save(temp, project_id, "mp4")
        audio = probe.audio
        audio_out = (
            {
                "codec": audio.codec_name,
                "sample_rate": audio.sample_rate,
                "channels": audio.channels,
                "duration_s": audio.duration_s,
            }
            if audio is not None
            else None
        )
        levels: dict[str, Any] = {
            "shots": [
                {
                    "scene_id": shot.scene_id,
                    "shot_id": shot.shot_id,
                    "take_id": shot.take_id,
                    **({"graphic_id": shot.graphic_id} if shot.graphic_id is not None else {}),
                    **(
                        {"evidence_clip_id": shot.evidence_clip_id}
                        if shot.evidence_clip_id is not None
                        else {}
                    ),
                    **(
                        {"soundbite_clip_id": shot.soundbite.clip_id}
                        if shot.soundbite is not None
                        else {}
                    ),
                    **({"placeholder": True} if shot.placeholder is not None else {}),
                    "sound": sound.label,
                    "loudness_lufs": _tenth(sound.loudness_lufs),
                    "gain_db": _tenth(sound.gain_db),
                }
                for shot, sound in zip(timeline.shots, sounds, strict=True)
            ],
            "narration": (
                {
                    "units": len(timeline.narration),
                    "loudness_lufs": _tenth(narration[0]),
                    "gain_db": _tenth(narration[1]),
                }
                if timeline.narration
                else None
            ),
            "voice": voice,
            "music": music,
            **(
                {"sound_effects": _sound_effects_record(timeline.sound_effects)}
                if timeline.sound_effects is not None
                else {}
            ),
            "master": master,
            **({"callouts": drawn.levels()} if drawn is not None else {}),
        }
        output: dict[str, Any] = {
            "final": {
                "frame_count": probe.frame_count,
                "fps": probe.fps,
                "width": probe.width,
                "height": probe.height,
                "duration_s": probe.duration_s,
                "size_bytes": temp.size_bytes,
                "audio": audio_out,
            },
            "levels": levels,
            "captions": (
                {
                    "layout": timeline.captions.style.layout,
                    "burned": timeline.captions.burned,
                    "groups": len(timeline.captions.groups),
                    "words": sum(len(group.words) for group in timeline.captions.groups),
                }
                if timeline.captions is not None
                else None
            ),
            "callouts": (
                {
                    "count": len(timeline.callouts.entries),
                    "by_type": _count_by_type(timeline.callouts),
                    **(
                        {
                            "callout_style": timeline.callout_style,
                            **(drawn.summary(len(timeline.callouts.entries)) if drawn else {}),
                        }
                        if timeline.callout_style == callout_render.STYLE_MOTION
                        else {}
                    ),
                }
                if timeline.callouts is not None
                else None
            ),
            "ffmpeg_version": await ffmpeg.tool_version("ffmpeg"),
            "video": VIDEO_SETTINGS,
            "audio": AUDIO_SETTINGS,
            "seconds": {"trim": round(seconds[0], 1), "join": round(seconds[1], 1)},
            **self._extra_output(recorded, timeline),
        }

        # The render, the finished job and nothing else: saved together or not at all.
        async with SessionLocal() as session:
            row = await self._add_row(
                session,
                project_id=project_id,
                job_id=job_id,
                recorded=recorded,
                levels=levels,
                path=stored.relative_path,
                size_bytes=temp.size_bytes,
                sha256=temp.sha256,
                width=probe.width,
                height=probe.height,
                frame_count=probe.frame_count,
                duration_s=probe.duration_s,
                audio=audio_out,
            )
            output["render_number"] = row.render_number
            if not await store.finish_job(session, job_id, output):
                await session.rollback()
                # Stored files are never deleted.
                _logger.warning(
                    "job %d: video stored but the job is no longer running: %s",
                    job_id,
                    stored.relative_path,
                )
                return
            await session.commit()
        _logger.info(
            "job %d: story video stored: render=%d frames=%s %sx%s %.2f s, trim %.1f s, "
            "join %.1f s",
            job_id,
            output["render_number"],
            probe.frame_count,
            probe.width,
            probe.height,
            probe.duration_s or 0.0,
            seconds[0],
            seconds[1],
        )

    async def _add_row(
        self,
        session: AsyncSession,
        *,
        project_id: int,
        job_id: int,
        recorded: Any,
        levels: dict[str, Any],
        path: str,
        size_bytes: int,
        sha256: str,
        width: int | None,
        height: int | None,
        frame_count: int | None,
        duration_s: float | None,
        audio: dict[str, Any] | None,
    ) -> Any:
        """Adds the finished video's row, which has a `render_number`. A scene render
        (`jobs/render_scene.py`) adds its own kind of row.
        """
        return await story_renders.save_story_render(
            session,
            project_id=project_id,
            job_id=job_id,
            inputs=recorded["timeline"],
            levels=levels,
            path=path,
            size_bytes=size_bytes,
            sha256=sha256,
            width=width,
            height=height,
            frame_count=frame_count,
            duration_s=duration_s,
            audio=audio,
        )

    def _extra_output(self, recorded: Any, timeline: Timeline) -> dict[str, Any]:
        """What a kind of render adds to the finished job's output."""
        return {}

    @staticmethod
    async def _phase(job_id: int, phase: str) -> None:
        await phase_writer.note(job_id, phase)


# --- Reading the files ----------------------------------------------------------------------


async def probe_shot(storage: Storage, shot: Shot) -> Source:
    """Reads a shot's clip, and refuses one that cannot be used."""
    try:
        path = storage.get_path(shot.path)
    except StorageError as exc:
        raise RenderFailed("A file of this render could not be found on disk.") from exc
    probe = await ffmpeg.probe_video(path)
    if probe is None or probe.frame_count is None:
        raise RenderFailed(
            f"The clip of shot {shot.label} could not be read. Regenerate it, or use another take."
        )
    # A graphic or an evidence clip is drawn at the shot's frames plus one spare, so at the
    # story's rounding it may be one frame short: the render repeats its last frame, as the plan
    # allows (D-9).
    short_by = shot.source_frames - probe.frame_count
    if shot.graphic_id is not None and short_by > 1:
        raise RenderFailed(
            f"The graphic of shot {shot.label} has {probe.frame_count} frames; the shot "
            f"needs {shot.source_frames}. Make the graphics again."
        )
    if shot.evidence_clip_id is not None and short_by > 1:
        raise RenderFailed(
            f"The evidence clip of shot {shot.label} has {probe.frame_count} frames; the shot "
            f"needs {shot.source_frames}. Draw the evidence shots again."
        )
    if shot.soundbite is not None and short_by > 1:
        raise RenderFailed(
            f"The sound bite clip of shot {shot.label} has {probe.frame_count} frames; the shot "
            f"needs {shot.source_frames}. Make the evidence clips again."
        )
    # REV-001: an explainer's short take is used, its last frame held (the plan said so).
    if not shot.is_drawn and short_by > 0 and not shot.hold_short:
        raise RenderFailed(
            f"The clip of shot {shot.label} has {probe.frame_count} frames; the shot "
            f"needs {shot.source_frames}. Regenerate it, or use another take."
        )
    return Source(path=path, probe=probe)


async def probe_card(storage: Storage, card: EvidenceCard) -> Path:
    """The file of an evidence card; refuses one that cannot be read or is too short."""
    try:
        path = storage.get_path(card.path)
    except StorageError as exc:
        raise RenderFailed("A file of this render could not be found on disk.") from exc
    probe = await ffmpeg.probe_video(path)
    if probe is None or probe.frame_count is None or probe.frame_count < card.clip_frames:
        raise RenderFailed(
            f"The evidence card {card.card_id} could not be read. Draw the evidence shots again."
        )
    return path


@dataclass(frozen=True)
class OverlayFiles:
    """The files of a graphic overlay: its video and that video's size, and its full-screen
    drawing (TRN-005), when it has one."""

    path: Path
    width: int
    height: int
    full_path: Path | None = None


async def probe_graphic_overlay(storage: Storage, overlay: GraphicOverlay) -> OverlayFiles:
    """The videos of a graphic overlay; refuses one that cannot be read or is too short."""
    path, width, height = await _probe_graphic(
        storage, overlay.path, overlay.clip_frames, overlay.text
    )
    full_path = None
    if overlay.full_path is not None:
        full_path, _, _ = await _probe_graphic(
            storage, overlay.full_path, overlay.full_clip_frames, overlay.text
        )
    return OverlayFiles(path, width, height, full_path)


async def _probe_graphic(
    storage: Storage, stored: str, clip_frames: int, text: str
) -> tuple[Path, int, int]:
    """One video of a graphic overlay and its size; refuses one that cannot be read or is too
    short."""
    try:
        path = storage.get_path(stored)
    except StorageError as exc:
        raise RenderFailed("A file of this render could not be found on disk.") from exc
    probe = await ffmpeg.probe_video(path)
    if (
        probe is None
        or probe.frame_count is None
        or probe.frame_count < clip_frames
        or not probe.width
        or not probe.height
    ):
        raise RenderFailed(f"The graphic over '{text}' could not be read. Make the graphic again.")
    return path, probe.width, probe.height


async def probe_footage(storage: Storage, piece: FootageOverlay) -> Path:
    """The video of a piece of footage (FTG-006); refuses one that cannot be read or is too
    short."""
    try:
        path = storage.get_path(piece.path)
    except StorageError as exc:
        raise RenderFailed("A file of this render could not be found on disk.") from exc
    probe = await ffmpeg.probe_video(path)
    if probe is None or probe.frame_count is None or probe.frame_count < piece.clip_frames:
        raise RenderFailed("A footage clip could not be read. Draw the footage again.")
    return path


async def probe_split_evidence(storage: Storage, piece: SplitEvidence) -> Path:
    """The clip of evidence beside a graphic (OVL-007); refuses one that cannot be read or is too
    short."""
    try:
        path = storage.get_path(piece.path)
    except StorageError as exc:
        raise RenderFailed("A file of this render could not be found on disk.") from exc
    probe = await ffmpeg.probe_video(path)
    if probe is None or probe.frame_count is None or probe.frame_count < piece.clip_frames:
        raise RenderFailed(
            "The evidence beside a graphic could not be read. Draw the evidence clips again."
        )
    return path


def _footage_part(piece: FootageOverlay) -> str:
    """The part of a mark a piece of footage is in: its key is `{part}:{item_key}` (FTG-004)."""
    return piece.footage_id.rsplit(":", 1)[0]


def _joined_credit(credits: Sequence[str]) -> str:
    """The credits of a montage as one line (VIS-002), each label once, the sources in the order
    they are shown: "Photo: Reuters, AP · Video: CNBC". A credit without a label stays whole."""
    sources: dict[str, list[str]] = {}
    for credit in credits:
        label, found, source = credit.partition(": ")
        key, name = (label, source) if found else ("", credit)
        names = sources.setdefault(key, [])
        if name not in names:
            names.append(name)
    return " \u00b7 ".join(
        f"{label}: {', '.join(names)}" if label else ", ".join(names)
        for label, names in sources.items()
    )


def _with_footage_credits(timeline: Timeline) -> tuple[caption_ass.SourceLineEvent, ...]:
    """The source lines of the evidence and the credit lines of the footage (FTG-006), in the
    order they start. The pieces of one part of a mark (a montage) have one line from the first
    credited piece to the last (VIS-002), so it does not blink at every cut. Without footage this
    is the timeline's own lines."""
    credits: list[caption_ass.SourceLineEvent] = []
    group: list[FootageOverlay] = []

    def close() -> None:
        named = [piece for piece in group if piece.credit]
        if named:
            text = _joined_credit([piece.credit for piece in named if piece.credit])
            credits.append(caption_ass.SourceLineEvent(named[0].start_ms, named[-1].end_ms, text))
        group.clear()

    for piece in sorted(timeline.footage_overlays, key=lambda piece: piece.start_ms):
        if group and (
            _footage_part(piece) != _footage_part(group[-1]) or piece.start_ms != group[-1].end_ms
        ):
            close()
        group.append(piece)
    close()
    if not credits:
        return timeline.source_lines
    return tuple(sorted((*timeline.source_lines, *credits), key=lambda line: line.start_ms))


@dataclass(frozen=True)
class LaidPiece:
    """A piece of a graphic overlay to lay (TRN-003): its story frames, its place, the clip frame
    it starts with (`clip_offset`) and its plate `(width, height, colour)`, if any. A piece of a
    change of shape (TRN-005) has a `move`, whose `at_frame` is a story frame here, and may be
    the plate only."""

    start_frame: int
    frames: int
    x: int
    y: int
    clip_offset: int
    plate: tuple[int, int, str] | None
    plate_only: bool = False
    move: render_commands.OverlayMove | None = None


def graphic_overlay_pieces(
    overlays: Sequence[tuple[GraphicOverlay, OverlayFiles]], width: int, height: int
) -> list[tuple[GraphicOverlay | LaidPiece, Path]]:
    """The graphic overlays to lay: an overlay without pieces as it is, and an overlay with pieces
    as one entry for each, with its video, its place, its clip frames and its plate the size of
    the output. Its changes of shape (TRN-005) are laid over its pieces: the full-screen drawing
    shrinking into the panel and fading out (or the reverse), or, without that drawing, the plate
    fading while the panel glides between the centre and its place. The panel does not also stay
    in its place while it glides."""
    laid: list[tuple[GraphicOverlay | LaidPiece, Path]] = []
    for overlay, files in overlays:
        if not overlay.pieces:
            laid.append((overlay, files.path))
            continue
        gliding = [] if files.full_path is not None else overlay.moves
        for piece in overlay.pieces:
            path = files.full_path if piece.variant is not None else files.path
            assert path is not None
            for low, high in _frames_without(piece, gliding):
                laid.append(
                    (
                        LaidPiece(
                            start_frame=low,
                            frames=high - low,
                            x=piece.x,
                            y=piece.y,
                            clip_offset=low - overlay.start_frame,
                            plate=(width, height, piece.plate) if piece.plate is not None else None,
                        ),
                        path,
                    )
                )
        for move in overlay.moves:
            laid.extend(_shape_move(overlay, files, move, width, height))
    return laid


def _frames_without(
    piece: OverlayPiece, moves: Sequence[OverlayShapeMove]
) -> list[tuple[int, int]]:
    """The story frames `(low, high)` of a piece, without those of `moves` when it is a split
    piece."""
    parts = [(piece.start_frame, piece.start_frame + piece.frames)]
    if piece.layout != split_stretches.LAYOUT_SPLIT:
        return parts
    for move in moves:
        cut_low, cut_high = move.frame, move.frame + move.frames
        parts = [
            part
            for low, high in parts
            for part in ((low, min(high, cut_low)), (max(low, cut_high), high))
            if part[1] > part[0]
        ]
    return parts


def _shape_move(
    overlay: GraphicOverlay,
    files: OverlayFiles,
    move: OverlayShapeMove,
    width: int,
    height: int,
) -> list[tuple[LaidPiece, Path]]:
    """What one change of shape of an overlay lays (TRN-005), with the panel box from its split
    piece and the size of its video, and the centred place and plate from the alone piece beside
    it."""
    index = next(
        index
        for index, piece in enumerate(overlay.pieces)
        if piece.layout == split_stretches.LAYOUT_SPLIT
        and piece.start_frame <= move.frame < piece.start_frame + piece.frames
    )
    split = overlay.pieces[index]
    into_panel = move.to == story_render_plan.MOVE_TO_PANEL
    # `_parse_overlay_moves` made sure the graphic is alone on that side of the split piece.
    alone = overlay.pieces[index - 1] if into_panel else overlay.pieces[index + 1]
    panel = (split.x, split.y, files.width, files.height)
    offset = move.frame - overlay.start_frame

    def piece_of(
        start: tuple[int, int, int, int],
        end: tuple[int, int, int, int],
        fade: str | None,
        plate: tuple[int, int, str] | None = None,
    ) -> LaidPiece:
        """The piece of a move into the panel, `start` to `end`, or of the same move backwards
        when the graphic goes out to the full frame."""
        if not into_panel:
            start, end = end, start
            if fade == render_commands.FADE_OUT:
                fade = render_commands.FADE_IN
        return LaidPiece(
            start_frame=move.frame,
            frames=move.frames,
            x=0,
            y=0,
            clip_offset=offset,
            plate=plate,
            plate_only=plate is not None,
            move=render_commands.OverlayMove(move.frame, move.frames, start, end, fade),
        )

    if files.full_path is not None:
        # Even scaling: the full frame shrinks to the largest size that fits the panel.
        scale = min(files.width / width, files.height / height)
        shrunk_w, shrunk_h = round(width * scale), round(height * scale)
        shrunk = (
            panel[0] + (panel[2] - shrunk_w) // 2,
            panel[1] + (panel[3] - shrunk_h) // 2,
            shrunk_w,
            shrunk_h,
        )
        whole = (0, 0, width, height)
        return [(piece_of(whole, shrunk, render_commands.FADE_OUT), files.full_path)]
    centred = (alone.x, alone.y, files.width, files.height)
    laid: list[tuple[LaidPiece, Path]] = []
    if alone.plate is not None:
        whole = (0, 0, width, height)
        plate = (width, height, alone.plate)
        laid.append((piece_of(whole, whole, render_commands.FADE_OUT, plate), files.path))
    laid.append((piece_of(centred, panel, None), files.path))
    return laid


def card_overlays(
    cards: Sequence[
        tuple[EvidenceCard | GraphicOverlay | SplitEvidence | FootageOverlay | LaidPiece, Path]
    ],
    shot_frames: Sequence[int],
) -> list[list[render_commands.Overlay]]:
    """The overlays of each shot for the evidence cards (and for the graphic overlays, OVL-005),
    as `DrawnCallouts.overlays_by_shot` does for callouts: a card that runs across a cut is split
    over the shots it crosses. A piece of a graphic overlay (TRN-003) starts at its own clip frame
    and may have a plate.
    """
    shots: list[list[render_commands.Overlay]] = []
    first = 0
    for frames in shot_frames:
        end = first + frames
        overlays: list[render_commands.Overlay] = []
        for card, path in cards:
            low = max(first, card.start_frame)
            high = min(end, card.start_frame + card.frames)
            if high <= low:
                continue
            offset = (
                card.clip_offset
                if isinstance(card, (LaidPiece, GraphicOverlay, FootageOverlay))
                else 0
            )
            move = card.move if isinstance(card, LaidPiece) else None
            overlays.append(
                render_commands.Overlay(
                    path=path,
                    x=card.x,
                    y=card.y,
                    at_frame=low - first,
                    from_frame=low - card.start_frame + offset,
                    to_frame=high - card.start_frame + offset,
                    plate=card.plate if isinstance(card, LaidPiece) else None,
                    plate_only=isinstance(card, LaidPiece) and card.plate_only,
                    # The move's start in this shot's frames: before it when it began earlier.
                    move=replace(move, at_frame=move.at_frame - first) if move else None,
                )
            )
        shots.append(overlays)
        first = end
    return shots


@dataclass(frozen=True)
class PlacedTransition:
    """A transition placed in its shot (TRN-002): the move, the shot frame it starts at, and the
    frame held still under it, as `(shot index, frame of that shot)`."""

    kind: str
    at_frame: int
    frames: int
    held_shot: int
    held_frame: int


def shot_transitions(
    transitions: Sequence[Transition], shot_frames: Sequence[int]
) -> list[list[PlacedTransition]]:
    """The transitions of each shot. The held frame is the story frame just before the move: in
    the same shot when the move starts inside it, or the last frame of the shot before at a cut.
    A transition that runs past the end of its shot, or that starts on the story's first frame,
    is refused."""
    starts: list[int] = []
    first = 0
    for frames in shot_frames:
        starts.append(first)
        first += frames
    shots: list[list[PlacedTransition]] = [[] for _ in shot_frames]
    for transition in transitions:
        index = next(
            (
                number
                for number, start in enumerate(starts)
                if start <= transition.frame < start + shot_frames[number]
            ),
            None,
        )
        if index is None or transition.frame == 0:
            raise RenderFailed(_CHANGED_MESSAGE)
        at_frame = transition.frame - starts[index]
        if at_frame + transition.frames > shot_frames[index]:
            raise RenderFailed(_CHANGED_MESSAGE)
        held_shot, held_frame = (
            (index, at_frame - 1) if at_frame > 0 else (index - 1, shot_frames[index - 1] - 1)
        )
        shots[index].append(
            PlacedTransition(transition.kind, at_frame, transition.frames, held_shot, held_frame)
        )
    for moves in shots:
        moves.sort(key=lambda move: move.at_frame)
    return shots


async def probe_speech(storage: Storage, speech: Narration) -> tuple[Path, int | None]:
    """A narration speech's file and its channel count."""
    try:
        path = storage.get_path(speech.path)
    except StorageError as exc:
        raise RenderFailed("A file of this render could not be found on disk.") from exc
    probed = await ffmpeg.probe(path)
    if probed is None or not probed.audio_streams:
        raise RenderFailed(
            f"The speech of the narration {speech.unit_id} could not be read. Make it again."
        )
    return path, probed.audio_streams[0].channels


async def probe_take(storage: Storage, take: VoiceTake) -> tuple[Path, int | None]:
    """A scene's voice take file and its channel count."""
    try:
        path = storage.get_path(take.path)
    except StorageError as exc:
        raise RenderFailed("A file of this render could not be found on disk.") from exc
    probed = await ffmpeg.probe(path)
    if probed is None or not probed.audio_streams:
        raise RenderFailed(
            f"The voice take of scene {take.scene_id} could not be read. Make the take again."
        )
    return path, probed.audio_streams[0].channels


async def probe_music(storage: Storage, sound: MusicSound) -> tuple[Path, int | None]:
    """A placed music sound's file and its channel count."""
    try:
        path = storage.get_path(sound.path)
    except StorageError as exc:
        raise RenderFailed("A file of this render could not be found on disk.") from exc
    probed = await ffmpeg.probe(path)
    if probed is None or not probed.audio_streams:
        raise RenderFailed(
            f"The music of '{sound.cue_id}' could not be read. Make it again, then place the music."
        )
    return path, probed.audio_streams[0].channels


async def probe_sound_effect(storage: Storage, effect: SoundEffect) -> tuple[Path, int | None]:
    """A placed sound effect's file and its channel count."""
    try:
        path = storage.get_path(effect.path)
    except StorageError as exc:
        raise RenderFailed("A file of this render could not be found on disk.") from exc
    probed = await ffmpeg.probe(path)
    if probed is None or not probed.audio_streams:
        raise RenderFailed(
            f"The {effect.role} sound effect could not be read. Make it again in the Sound "
            "effects step."
        )
    return path, probed.audio_streams[0].channels


async def measure_shot(shot: Shot, source: Source, fps: int) -> float | None:
    """The loudness (LUFS) of a clip's sound over the part its shot uses. A clip with no sound is
    not measured. The sound is measured after the same conversion to stereo the render does, so a
    mono clip is compared as it will be heard.
    """
    audio = source.probe.audio
    if audio is None:
        return None
    return await ffmpeg.measure_loudness(
        source.path,
        duration_s=shot.frames / fps,
        pre_filters=render_commands.stereo_filters(audio.channels),
    )


def clip_audio(
    timeline: Timeline,
    shot: Shot,
    source: Source,
    lufs: float | None,
    match: VoiceMatch | None = None,
) -> render_commands.ClipAudio | None:
    """What stage 1 does to a clip's sound, or None for a clip with no sound.

    In a continuous explainer (FLOW-008) the sound of a presenter clip on the take's voice is
    dropped (None). A presenter clip on its own voice is brought to the loudness the take has
    there (`match`), is not ducked, and fades over `voice_fade_s` at both ends, where the take
    fades the other way.
    """
    if shot.voice == story_render_plan.VOICE_TAKE:
        return None
    audio = source.probe.audio
    if shot.soundbite is not None:
        if audio is None:
            raise RenderFailed(
                f"The sound bite clip of shot {shot.label} has no sound. Make the evidence "
                "clips again."
            )
        # Heard whole and not ducked: the take is cut out under it, and the music is lowered in
        # the lanes. Brought to the level the take has over the span it replaced.
        match = match or VoiceMatch(None, 0.0)
        return render_commands.ClipAudio(
            channels=audio.channels,
            duration_s=audio.duration_s,
            gain_db=story_render_plan.voice_match_gain(
                lufs,
                match.take_span_lufs,
                match.take_gain_db,
                timeline.shot_target_lufs,
                timeline.bite_max_boost_db,
            ),
            fade_in_s=timeline.bite_clip_fade_s,
            fade_out_s=timeline.bite_clip_fade_s,
        )
    if shot.voice == story_render_plan.VOICE_CLIP:
        if audio is None:
            raise RenderFailed(
                f"The clip of shot {shot.label} has no sound, so it cannot be its voice. "
                "Switch it back to the take's voice, or select another take."
            )
        match = match or VoiceMatch(None, 0.0)
        return render_commands.ClipAudio(
            channels=audio.channels,
            duration_s=audio.duration_s,
            gain_db=story_render_plan.voice_match_gain(
                lufs,
                match.take_span_lufs,
                match.take_gain_db,
                timeline.shot_target_lufs,
                timeline.max_boost_db,
            ),
            fade_in_s=timeline.voice_fade_s,
            fade_out_s=timeline.voice_fade_s,
        )
    if audio is None:
        return None
    return render_commands.ClipAudio(
        channels=audio.channels,
        duration_s=audio.duration_s,
        gain_db=story_render_plan.gain_toward(
            lufs, timeline.shot_target_lufs, timeline.max_boost_db
        ),
        duck_windows=shot.duck,
        duck_db=timeline.duck_db,
        duck_ramp_s=timeline.duck_ramp_s,
        bed_duck_windows=shot.bed_duck,
        bed_duck_db=timeline.bed_shot_duck_db,
        bed_duck_ramp_s=timeline.bed_shot_ramp_s,
        fade_in_s=shot.fade_in_s if shot.fade_in_s is not None else render_commands.FADE_S,
        fade_out_s=shot.fade_out_s if shot.fade_out_s is not None else render_commands.FADE_S,
    )


def bite_boost_capped(
    timeline: Timeline, shot: Shot, lufs: float | None, match: VoiceMatch | None
) -> bool:
    """Whether a sound bite clip is too quiet to reach the narrator's level within the boost the
    timeline allows (SB-009): the render's record says so, and the owner can listen to it."""
    if shot.soundbite is None or lufs is None or match is None or match.take_span_lufs is None:
        return False
    return match.take_gain_db + match.take_span_lufs - lufs > timeline.bite_max_boost_db


# --- Building the layers --------------------------------------------------------------------


async def build_narration(
    storage: Storage,
    timeline: Timeline,
    speeches: Sequence[tuple[Narration, Path, int | None]],
    temp_paths: list[Path],
) -> tuple[Path | None, float | None, float]:
    """The narration layer of the story's length with the given speeches at their places: its
    path, its loudness as it sits in the mix (silence between the speeches is not counted) and
    the gain that brings it to its target. `(None, None, 0.0)` with no speech.
    """
    if not speeches:
        return None, None, 0.0
    path = storage.new_temp_path("wav")
    temp_paths.append(path)
    slots = [
        render_commands.NarrationInput(
            path=file,
            channels=channels,
            start_sample=speech.start_ms * SAMPLES_PER_MS,
            seconds=speech.seconds,
        )
        for speech, file, channels in speeches
    ]
    await run_ffmpeg(
        render_commands.narration_track_args(slots, path, total_samples=timeline.total_samples),
        NARRATION_TIMEOUT_S,
        "placing the narration",
    )
    lufs = await ffmpeg.measure_loudness(path)
    gain = story_render_plan.gain_toward(
        lufs, timeline.narration_target_lufs, timeline.max_boost_db
    )
    return path, lufs, gain


async def build_voice(
    storage: Storage,
    timeline: Timeline,
    files: Sequence[tuple[VoiceTake, Path, int | None]],
    temp_paths: list[Path],
) -> tuple[Path | None, dict[str, VoiceLevel]]:
    """The voice layer of a continuous explainer (FLOW-008): one WAV of the story's length with
    each scene's take, brought to the narration's loudness, at its place. A take plays in pieces
    that leave out the presenter shots on their clip's own voice, with a crossfade at each edge
    (`story_render_plan.voice_pieces`). Its path (None when no piece is heard) and, by scene id,
    each take's loudness and gain. The layer is already at its level: mix it with a gain of 0.
    """
    levels: dict[str, VoiceLevel] = {}
    members: list[render_commands.LaneSound] = []
    for take, path, channels in files:
        lufs = await ffmpeg.measure_loudness(
            path, pre_filters=render_commands.stereo_filters(channels)
        )
        gain = story_render_plan.gain_toward(
            lufs, timeline.narration_target_lufs, timeline.max_boost_db
        )
        levels[take.scene_id] = VoiceLevel(lufs, gain)
        members += [
            render_commands.LaneSound(
                path=path,
                channels=channels,
                start_sample=piece.start_sample,
                in_sample=piece.in_sample,
                length_samples=piece.length_samples,
                gain_db=gain,
                fade_in_samples=piece.fade_in_samples,
                fade_in_shape="linear",
                fade_out_samples=piece.fade_out_samples,
                fade_out_shape="linear",
            )
            for piece in take.pieces
        ]
    if not members:
        return None, levels
    dest = storage.new_temp_path("wav")
    temp_paths.append(dest)
    await run_ffmpeg(
        render_commands.music_lane_args(members, dest, total_samples=timeline.total_samples),
        LANE_TIMEOUT_S,
        "placing the voice",
    )
    return dest, levels


async def voice_matches(
    timeline: Timeline,
    files: Sequence[tuple[VoiceTake, Path, int | None]],
    levels: dict[str, VoiceLevel],
    numbers: Sequence[int],
) -> dict[int, VoiceMatch]:
    """For each shot (by its position, from `numbers`) that uses its clip's own voice, and each
    sound bite, what its loudness is matched to: the loudness of the scene's take over the shot's
    span (a bite's: the stretch of the take it replaced), and the take's gain.
    """
    by_scene = {take.scene_id: (path, channels) for take, path, channels in files}
    matches: dict[int, VoiceMatch] = {}
    for number in numbers:
        shot = timeline.shots[number]
        if shot.voice != story_render_plan.VOICE_CLIP and shot.soundbite is None:
            continue
        level = levels.get(shot.scene_id)
        found = by_scene.get(shot.scene_id)
        # A sound bite is matched to the take over the stretch it replaced.
        window = shot.voice_window if shot.soundbite is None else shot.soundbite.take_window
        span_lufs: float | None = None
        if found is not None and window is not None:
            span_lufs = await ffmpeg.measure_loudness(
                found[0],
                start_s=window.start_s,
                duration_s=window.end_s - window.start_s,
                pre_filters=render_commands.stereo_filters(found[1]),
            )
        matches[number] = VoiceMatch(span_lufs, level.gain_db if level is not None else 0.0)
    return matches


def _lane_sound(
    timeline: Timeline, sound: MusicSound, path: Path, channels: int | None
) -> render_commands.LaneSound:
    return render_commands.LaneSound(
        path=path,
        channels=channels,
        start_sample=sound.start_sample,
        in_sample=sound.in_sample,
        length_samples=sound.length_samples,
        gain_db=sound.gain_db,
        fade_in_samples=sound.fade_in_samples,
        fade_in_shape=sound.fade_in_shape,
        fade_out_samples=sound.fade_out_samples,
        fade_out_shape=sound.fade_out_shape,
        duck_windows=sound.duck,
        duck_db=sound.duck_db or 0.0,
        duck_ramp_s=timeline.music_duck_ramp_s,
        dip_windows=sound.dips,
        dip_db=timeline.dip_db,
        dip_ramp_s=timeline.dip_ramp_s,
        bump_windows=sound.bumps,
        bump_db=timeline.swell_db,
        bump_ramp_s=timeline.swell_ramp_s,
        bite_ducks=sound.bite_ducks,
        rises=sound.rises,
    )


async def build_lanes(
    storage: Storage,
    timeline: Timeline,
    files: Sequence[tuple[MusicSound, Path, int | None]],
    temp_paths: list[Path],
) -> list[tuple[str, Path]]:
    """One WAV of the story's length for each lane that has a sound among `files` (the beds, the
    score, then the sounds): `(lane, path)`.
    """
    lanes: list[tuple[str, Path]] = []
    for lane in LANES:
        members = [
            _lane_sound(timeline, sound, path, channels)
            for sound, path, channels in files
            if sound.lane == lane
        ]
        if not members:
            continue
        dest = storage.new_temp_path("wav")
        temp_paths.append(dest)
        await run_ffmpeg(
            render_commands.music_lane_args(members, dest, total_samples=timeline.total_samples),
            LANE_TIMEOUT_S,
            f"placing the {lane} music layer",
        )
        lanes.append((lane, dest))
    return lanes


async def build_graphic_tracks(
    storage: Storage, effects: SoundEffects, total_samples: int, temp_paths: list[Path]
) -> tuple[Path | None, Path | None]:
    """The graphics' planned sounds (SND-007) as raw tracks of the story's length: the one that
    goes through the whole effects bus, and the one of the roles that keep their low end
    (`graphic_sound_track.LOW_ROLES`). Either is None when it has no cue. The same cues and takes
    always give the same samples."""
    needed = {cue.cue.take_id: (cue.path, cue.peak_s) for cue in effects.cues}
    try:
        takes = await graphic_sound_track.load_takes(storage, needed)
    except graphic_sound_track.TakeMissing as exc:
        raise RenderFailed(
            f"A sound kit take this render needs cannot be read ({exc}). Make the render again."
        ) from exc
    main, low = graphic_sound_track.split_low(cue.cue for cue in effects.cues)

    async def written(cues: list[graphic_sound_plan.Cue]) -> Path | None:
        if not cues:
            return None
        track = await asyncio.to_thread(
            lambda: graphic_sound_track.build_track(
                cues, takes, total_samples=total_samples, base_gain_db=effects.base_gain_db
            )
        )
        path = storage.new_temp_path("f32")
        temp_paths.append(path)
        data = graphic_sound_track.raw_bytes(track)
        await asyncio.to_thread(_write_new_bytes, path, data)
        return path

    return await written(main), await written(low)


def _track_sound(path: Path, total_samples: int) -> render_commands.LaneSound:
    """A raw track of the story's length as one sound of a lane, from its first sample."""
    return render_commands.LaneSound(
        path=path,
        channels=1,
        start_sample=0,
        in_sample=0,
        length_samples=total_samples,
        gain_db=0.0,
        fade_in_samples=0,
        fade_in_shape="linear",
        fade_out_samples=0,
        fade_out_shape="linear",
        raw_rate=graphic_sound_track.RATE,
    )


def effects_buses(effects: SoundEffects) -> tuple[list[str], list[str]]:
    """The filters of the effects lane (SND-001) and of its low lane (SND-007): the same dip and
    duck, with no high-pass on the low lane, so a thump keeps its low end (§3.5)."""

    def bus(highpass_hz: float | None) -> list[str]:
        return render_commands.effects_bus_filters(
            effects.duck,
            effects.duck_db,
            effects.duck_ramp_s,
            highpass_hz=highpass_hz,
            presence_hz=effects.presence_hz,
            presence_width_oct=effects.presence_width_oct,
            presence_db=effects.presence_db,
        )

    return bus(effects.highpass_hz), bus(None)


async def build_sound_effects_lanes(
    storage: Storage,
    timeline: Timeline,
    files: Sequence[tuple[SoundEffect, Path, int | None]],
    temp_paths: list[Path],
) -> list[Path]:
    """The sound effects layers (EXM-007): WAVs of the story's length. The first has every placed
    sound at its own sample, at its gain, with its fades, and the graphics' planned sounds as one
    track (SND-007). Since SND-001 the whole layer is then mixed like the music: a high-pass, a
    small dip where speech lives and a duck under the narration, as the timeline recorded them (a
    timeline frozen before SND-001 has none, and is heard as placed). The second, when there are
    thumps, is their track with the same dip and duck but no high-pass.
    """
    effects = timeline.sound_effects
    assert effects is not None
    members = [
        render_commands.LaneSound(
            path=path,
            channels=channels,
            start_sample=effect.start_sample,
            in_sample=effect.in_sample,
            length_samples=effect.length_samples,
            gain_db=effect.gain_db,
            fade_in_samples=effect.fade_in_samples,
            fade_in_shape=effect.fade_in_shape,
            fade_out_samples=effect.fade_out_samples,
            fade_out_shape=effect.fade_out_shape,
        )
        for effect, path, channels in files
    ]
    main_track, low_track = (
        await build_graphic_tracks(storage, effects, timeline.total_samples, temp_paths)
        if effects.cues
        else (None, None)
    )
    if main_track is not None:
        members.append(_track_sound(main_track, timeline.total_samples))
    bus, low_bus = effects_buses(effects)
    lanes: list[Path] = []
    for sounds, filters in (
        (members, bus),
        ([_track_sound(low_track, timeline.total_samples)] if low_track else [], low_bus),
    ):
        if not sounds:
            continue
        dest = storage.new_temp_path("wav")
        temp_paths.append(dest)
        await run_ffmpeg(
            render_commands.music_lane_args(
                sounds, dest, total_samples=timeline.total_samples, bus=filters
            ),
            LANE_TIMEOUT_S,
            "placing the sound effects",
        )
        lanes.append(dest)
    return lanes


async def mix_sound(
    storage: Storage,
    listing: Path,
    narration: Path | None,
    narration_gain_db: float,
    lanes: Sequence[Path],
    temp_paths: list[Path],
) -> Path:
    """The pre-master: the sound of the joined shots in `listing`, the narration and the lanes in
    one float WAV.
    """
    premaster = storage.new_temp_path("wav")
    temp_paths.append(premaster)
    await run_ffmpeg(
        render_commands.premaster_mix_args(
            listing,
            premaster,
            narration=narration,
            narration_gain_db=narration_gain_db,
            lanes=lanes,
        ),
        PREMASTER_TIMEOUT_S,
        "mixing the sound",
    )
    return premaster


async def measure_master(
    timeline: Timeline, premaster: Path
) -> tuple[render_commands.Normalization | None, ffmpeg.LoudnormMeasure | None]:
    """The first pass of `loudnorm` over the pre-master. The normalization is None when the sound
    is too quiet or too short to measure: it is then left as it is.
    """
    measured = await ffmpeg.measure_loudnorm(
        premaster,
        target_lufs=timeline.master_lufs,
        true_peak_db=timeline.master_true_peak_db,
        lra=timeline.master_lra,
    )
    if measured is None:
        return None, None
    return (
        render_commands.Normalization(
            target_lufs=timeline.master_lufs,
            true_peak_db=timeline.master_true_peak_db,
            lra=timeline.master_lra,
            measured=measured,
        ),
        measured,
    )


def _placeholder_title(shot: Shot) -> str:
    """The first line of a shot's placeholder picture."""
    placeholder = shot.placeholder
    assert placeholder is not None
    return (
        f"Scene {shot.scene_index} \u00b7 Shot {placeholder.position} of "
        f"{placeholder.shot_count} ({shot.shot_id})"
    )


def _sound_label(shot: Shot, audio: render_commands.ClipAudio | None) -> str:
    """What a shot's sound was, for the render's record."""
    if shot.placeholder is not None:
        return "none (a placeholder)"
    if shot.voice == story_render_plan.VOICE_TAKE:
        return "dropped (the take is the voice)"
    if shot.voice == story_render_plan.VOICE_CLIP:
        return "clip voice"
    if shot.soundbite is not None:
        return "sound bite"
    if shot.graphic_id is not None:
        return "none (a graphic)"
    if shot.evidence_clip_id is not None:
        return "none (an evidence clip)"
    return "clip" if audio is not None else "none in the clip"


def _voice_record(timeline: Timeline, levels: dict[str, VoiceLevel]) -> list[dict[str, Any]] | None:
    """What the render's record says about the voice takes: None when it has none."""
    if timeline.voice is None:
        return None
    return [
        {
            "scene_id": take.scene_id,
            "audio_id": take.audio_id,
            "loudness_lufs": _tenth(levels[take.scene_id].lufs)
            if take.scene_id in levels
            else None,
            "gain_db": _tenth(levels[take.scene_id].gain_db) if take.scene_id in levels else None,
            "pieces": len(take.pieces),
        }
        for take in timeline.voice
    ]


def _music_record(timeline: Timeline, lanes: list[tuple[str, Path]]) -> dict[str, Any] | None:
    """What the render's record says about the music: None when there was none."""
    music = timeline.music
    if music is None:
        return None
    counts = {lane: sum(1 for sound in music.sounds if sound.lane == lane) for lane in LANES}
    return {
        "placement_id": music.placement_id,
        "placement_version": music.placement_version,
        "ambience": music.ambience,
        "sounds": len(music.sounds),
        "left_out": music.left_out,
        "lanes": {lane: counts[lane] for lane, _ in lanes},
    }


def _sound_effects_record(effects: SoundEffects) -> dict[str, Any]:
    """What the render's record says about the sound effects."""
    return {
        "placed": len(effects.entries),
        "skipped": effects.skipped,
        "level_db": effects.level_db,
        "takes": effects.takes,
        # SND-001: how far the lane is lowered under the narration (0 before SND-001).
        "duck_db": effects.duck_db,
        # SND-007: the graphics' planned sounds.
        "cues": len(effects.cues),
        "fallback_ticks": effects.fallback_ticks,
        "missing_roles": list(effects.missing_roles),
    }


def _master_record(
    timeline: Timeline,
    measured: ffmpeg.LoudnormMeasure | None,
    normalized: bool,
    scan: ffmpeg.LoudnessScan | None,
) -> dict[str, Any]:
    """The loudness of the finished sound against its target, with a note for each miss."""
    notes: list[str] = []
    final_lufs = scan.integrated_lufs if scan is not None else None
    final_peak = scan.true_peak_dbtp if scan is not None else None
    if not normalized:
        notes.append(
            "The sound was too quiet or too short to measure, so it was not brought to the "
            "target loudness."
        )
    elif final_lufs is None:
        notes.append("The loudness of the finished video could not be measured.")
    elif abs(final_lufs - timeline.master_lufs) > LOUDNESS_TOLERANCE_LU:
        notes.append(
            f"The finished video measures {final_lufs:.1f} LUFS; the target is "
            f"{timeline.master_lufs:.0f} LUFS."
        )
    if (
        normalized
        and final_peak is not None
        and final_peak > timeline.master_true_peak_db + TRUE_PEAK_TOLERANCE_DB
    ):
        notes.append(
            f"The finished video's true peak is {final_peak:.1f} dBTP; the ceiling is "
            f"{timeline.master_true_peak_db:.0f} dBTP."
        )
    return {
        "target_lufs": timeline.master_lufs,
        "true_peak_db": timeline.master_true_peak_db,
        "premaster_lufs": _tenth(measured.input_i if measured is not None else None),
        "premaster_true_peak_dbtp": _tenth(measured.input_tp if measured is not None else None),
        "normalized": normalized,
        "final_lufs": _tenth(final_lufs),
        "final_true_peak_dbtp": _tenth(final_peak),
        "notes": notes,
    }


def _tenth(value: float | None) -> float | None:
    """A level rounded to 0.1 dB for the render's record."""
    return None if value is None else round(value, 1)


def write_new_file(path: Path, text: str) -> None:
    """Creates a temp file with "xb" (see `services/storage.py`), never over an existing one."""
    _write_new_bytes(path, text.encode("utf-8"))


def _write_new_bytes(path: Path, data: bytes) -> None:
    with path.open("xb") as file:
        file.write(data)


def _count_by_type(track: callout_render.CalloutTrack) -> dict[str, int]:
    counts: dict[str, int] = {}
    for entry in track.entries:
        counts[entry.type] = counts.get(entry.type, 0) + 1
    return counts


async def write_subtitles(
    storage: Storage,
    captions: caption_plan.CaptionTrack | None,
    callouts: callout_render.CalloutTrack | None,
    temp_paths: list[Path],
    source_lines: tuple[caption_ass.SourceLineEvent, ...] = (),
    play_res: tuple[int, int] | None = None,
) -> tuple[Path, Path]:
    """Writes the captions, the callouts and the source lines as one ASS file in the temp folder.
    Returns the file and the folder of the bundled fonts, which `final_encode_args` burns in.
    """
    if not FONTS_DIR.is_dir():
        raise RenderFailed("The caption font is missing from this installation.")
    path = storage.new_temp_path("ass")
    temp_paths.append(path)
    await asyncio.to_thread(
        write_new_file,
        path,
        caption_ass.ass_document(captions, callouts, source_lines, play_res),
    )
    return path, FONTS_DIR


async def run_ffmpeg(args: list[str], timeout_s: float, doing: str) -> None:
    """Runs FFmpeg, and turns any failure into a message for the user."""
    try:
        result = await ffmpeg.run_tool("ffmpeg", args, timeout_s=timeout_s)
    except ffmpeg.ToolError as exc:
        raise RenderFailed(f"FFmpeg stopped while {doing}: {exc}") from exc
    if result.returncode != 0:
        tail = result.stderr.decode("utf-8", errors="replace").strip()[-ERROR_TAIL_CHARS:]
        raise RenderFailed(f"FFmpeg failed while {doing}: {tail or 'no error text'}")


async def _check_final(path: Path, timeline: Timeline) -> ffmpeg.VideoProbe:
    """Compares the rendered file with the timeline: the video must be exactly its frames, at
    the output size and fps, and the video and the sound as long as the timeline to within one
    frame.
    """
    probe = await ffmpeg.probe_video(path)
    if probe is None or probe.frame_count is None:
        raise RenderFailed("The rendered video could not be read.")
    if probe.width != timeline.width or probe.height != timeline.height:
        raise RenderFailed(
            f"The rendered video is {probe.width} x {probe.height}; the project's output size "
            f"is {timeline.width} x {timeline.height}."
        )
    if probe.frame_count != timeline.total_frames:
        raise RenderFailed(
            f"The rendered video has {probe.frame_count} frames; the timeline has "
            f"{timeline.total_frames}."
        )
    if probe.fps is None or abs(probe.fps - timeline.fps) > 0.001:
        raise RenderFailed(f"The rendered video is {probe.fps} fps; the project is {timeline.fps}.")
    if probe.audio is None:
        raise RenderFailed("The rendered video has no sound.")

    expected = timeline.total_frames / timeline.fps
    one_frame = 1 / timeline.fps
    lengths = {"video": probe.duration_s, "sound": probe.audio.duration_s}
    for name, length in lengths.items():
        if length is None or abs(length - expected) > one_frame:
            raise RenderFailed(
                f"The rendered {name} lasts {length} s; the timeline lasts {expected:.3f} s."
            )
    return probe
