"""The FFmpeg commands of the final render (ANALYSIS.md Section 5.6). Pure: no I/O.

The render has two stages, and each is one FFmpeg run:

1. **Trim, per clip** (`trim_args`): the clip's picture is cut to exactly the scene's frame
   count, cropped to the output size, at the project's fps; its sound is cut to the same
   length, made 48 kHz stereo, lowered by the clip's own gain (see below) and faded for 20 ms
   at both ends, or replaced by silence of the same length. The result is a MOV with visually
   lossless H.264 and uncompressed PCM sound. (MP4 is a poor container for PCM, and MOV keeps
   exact timestamps.)

   A shot that holds a transition (TRN-002) is then written again from its trimmed file
   (`transition_args`): the move is laid over the picture, and the sound is copied as it is, so it
   cannot change.
2. **Join and mix** (`join_args`): the trimmed clips are joined in order with FFmpeg's concat
   demuxer (they all share the same parameters), their sound is mixed under the voiceover,
   and the final H.264 and AAC file is written.

**The clip sound level is relative to the voiceover.** The project's clip sound volume is a
share of the voiceover's level: at 5%, a clip's sound sits 26 dB under the voice, whatever
loudness the clip came with. The render measures the voiceover and each clip's loudness
(`ffmpeg.measure_loudness`), and `clip_gain_db` gives each clip the gain that puts it at that
distance under the voice. A clip is never made louder than it is.

The voiceover stays at its own level. FFmpeg's `amix` divides every input by the number of
inputs unless told not to, which would make the voiceover 6 dB quieter (measured on the
image's FFmpeg 7.1.5), so the mix uses `normalize=0`. A mono voiceover is made stereo with
`pan`, because the automatic conversion lowers it by 3 dB.

Every input and output path goes through `ffmpeg.file_input`, so FFmpeg reads and writes a
plain file and never a protocol or an option.
"""

from __future__ import annotations

import math
import re
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Final

from app.services import visual_track
from app.services.ffmpeg import LoudnormMeasure, file_input

SAMPLE_RATE: Final = 48000
# The fade at both ends of a clip's sound, so a cut never clicks.
FADE_S: Final = 0.02

_BASE: Final = ["-hide_banner", "-nostdin", "-loglevel", "error", "-n"]
_PAN_MONO_TO_STEREO: Final = "pan=stereo|c0=c0|c1=c0"
_STEREO: Final = "aformat=channel_layouts=stereo"
_PLATE_COLOUR: Final = re.compile(r"#[0-9A-Fa-f]{6}")


@dataclass(frozen=True)
class OverlayMove:
    """A clip that changes place, size and opacity over a move (TRN-005): from `start_box` to
    `end_box` (`(x, y, width, height)` in the picture) over the `frames` frames from shot frame
    `at_frame`, eased in and out. `at_frame` is negative when the move began in an earlier shot.
    The size is scaled from the clip's own and kept even; `fade` `out` takes it from opaque to
    clear, `in` the other way, and None keeps it opaque.
    """

    at_frame: int
    frames: int
    start_box: tuple[int, int, int, int]
    end_box: tuple[int, int, int, int]
    fade: str | None = None


FADE_IN: Final = "in"
FADE_OUT: Final = "out"


@dataclass(frozen=True)
class Overlay:
    """A drawn callout laid over a shot in stage 1 (CMO-005): a transparent clip (ProRes 4444),
    its place in the picture, and which frames of it show over which frames of the shot.
    """

    path: Path
    x: int
    y: int
    # The first frame of the shot it shows in.
    at_frame: int
    # The clip's frames shown: from `from_frame` up to, not including, `to_frame`.
    from_frame: int
    to_frame: int
    # A full-frame plate `(width, height, "#RRGGBB")` the clip is set on at `(x, y)` (TRN-003):
    # the plate is laid at 0, 0 and covers the whole picture under it.
    plate: tuple[int, int, str] | None = None
    # Only the plate is laid, with nothing of the clip on it but its timing (TRN-005).
    plate_only: bool = False
    # The clip moves (TRN-005): its boxes replace `(x, y)`.
    move: OverlayMove | None = None


def is_plate_colour(value: str) -> bool:
    """Whether `value` is a `#RRGGBB` colour, the only shape a plate colour may take in a filter
    graph."""
    return _PLATE_COLOUR.fullmatch(value) is not None


def _picture_graph(picture: str, overlays: Sequence[Overlay], fps: int) -> str:
    """The picture's filter graph (`[v]` out) of a stage 1 clip: `picture` is the chain up to the
    shot's output size and `setsar`, and each overlay is laid over it before the final
    `format=yuv420p`. With no overlay it is the chain as it always was.

    A clip is cut to the frames that show in this shot and moved to the shot frame it starts at
    (`setpts` in whole frames: after `fps` every frame is on the 1/fps grid, and ProRes frames are
    all key frames, so a clip may start at any of them). The blend is made in `yuv444`: the
    callout's coloured edges keep their chroma, and no YUV to RGB conversion is added. `eof_action=
    pass` shows the shot alone before the clip's first frame and after its last.

    A clip with a plate is padded to the plate's size with its colour, at its `(x, y)`, and the
    whole is laid at 0, 0, so the plate shows only on the frames the clip shows on. A plate-only
    clip is painted over with the plate's colour.

    A moving clip (TRN-005) is laid one frame at a time: it is split into one branch per frame it
    shows (a move is a few frames), and each branch keeps its own frame and gets a fixed size, a
    fixed opacity and a fixed place, worked out here from one eased progress. No frame changes
    size inside a branch, which the filters after a per-frame `scale` would not follow.
    """
    if not overlays:
        return f"{picture},format=yuv420p[v]"
    steps = [f"{picture}[b0]"]
    for number, overlay in enumerate(overlays):
        if (
            overlay.at_frame < 0
            or overlay.from_frame < 0
            or overlay.to_frame <= overlay.from_frame
            or overlay.x < 0
            or overlay.y < 0
        ):
            raise ValueError("An overlay needs a place and at least one frame.")
        after = ""
        x, y = str(overlay.x), str(overlay.y)
        if overlay.plate is not None:
            width, height, colour = overlay.plate
            if width < 1 or height < 1 or not is_plate_colour(colour):
                raise ValueError("A plate needs a size and a #RRGGBB colour.")
            if overlay.plate_only:
                after = (
                    f",pad={width}:{height}:0:0,"
                    f"drawbox=x=0:y=0:w=iw:h=ih:color=0x{colour[1:]}:t=fill"
                )
            else:
                after = f",pad={width}:{height}:{x}:{y}:color=0x{colour[1:]}"
            x, y = "0", "0"
        elif overlay.plate_only:
            raise ValueError("A plate-only overlay needs a plate.")
        timing = (
            f"[{number + 1}:v:0]fps={fps},"
            f"trim=start_frame={overlay.from_frame}:end_frame={overlay.to_frame},"
            f"setpts=PTS-STARTPTS+{overlay.at_frame}/({fps}*TB){after}"
        )
        if overlay.move is not None:
            steps.extend(_moving_steps(number, overlay, overlay.move, timing))
            continue
        blend = (
            f"[b{number}][c{number}]overlay=x={x}:y={y}"
            f":format=yuv444:eof_action=pass[b{number + 1}]"
        )
        steps.extend([f"{timing}[c{number}]", blend])
    steps.append(f"[b{len(overlays)}]format=yuv420p[v]")
    return ";".join(steps)


def _moving_steps(number: int, overlay: Overlay, move: OverlayMove, timing: str) -> list[str]:
    """The steps that lay a moving clip (TRN-005), `[b{number}]` in and `[b{number + 1}]` out: its
    `timing` chain split into one branch per frame it shows, each with that frame's size (even,
    so its 4:2:0 frame scales cleanly), opacity and place, from the eased progress of the move."""
    x0, y0, w0, h0 = move.start_box
    x1, y1, w1, h1 = move.end_box
    if move.frames < 1 or min(w0, h0, w1, h1) < 1:
        raise ValueError("A move needs at least one frame and boxes with a size.")
    if move.fade not in (None, FADE_IN, FADE_OUT):
        raise ValueError(f"Unknown fade: {move.fade}.")
    count = overlay.to_frame - overlay.from_frame
    branches = [f"m{number}_{index}" for index in range(count)]
    steps = [
        f"{timing}[{branches[0]}]"
        if count == 1
        else f"{timing},split={count}" + "".join(f"[{name}]" for name in branches)
    ]
    previous = f"b{number}"
    for index, branch in enumerate(branches):
        eased = eased_value(overlay.at_frame + index, move.at_frame, move.frames)
        width = max(2, 2 * round((w0 + (w1 - w0) * eased) / 2))
        height = max(2, 2 * round((h0 + (h1 - h0) * eased) / 2))
        x = math.floor(x0 + w0 / 2 + (x1 + w1 / 2 - x0 - w0 / 2) * eased - width / 2)
        y = math.floor(y0 + h0 / 2 + (y1 + h1 / 2 - y0 - h0 / 2) * eased - height / 2)
        filters = [f"trim=start_frame={index}:end_frame={index + 1}"] if count > 1 else []
        if (w0, h0) != (w1, h1):
            filters.append(f"scale={width}:{height}")
        if move.fade is not None:
            alpha = eased if move.fade == FADE_IN else 1 - eased
            filters.extend(["format=yuva444p", f"lutyuv=y=val:u=val:v=val:a=val*{alpha:.4f}"])
        out = f"b{number + 1}" if index == count - 1 else f"b{number}_{index}"
        steps.extend(
            [
                f"[{branch}]{','.join(filters) or 'null'}[c{number}_{index}]",
                f"[{previous}][c{number}_{index}]overlay=x={x}:y={y}"
                f":format=yuv444:eof_action=pass[{out}]",
            ]
        )
        previous = out
    return steps


@dataclass(frozen=True)
class ClipAudio:
    """The sound of a clip that is used in the render (a muted clip has none)."""

    channels: int | None
    # How long the sound is, as ffprobe reports it. LTX sound is 17 to 45 ms shorter than
    # its video, so the rest of the scene is filled with silence.
    duration_s: float | None
    # The gain given to this clip's sound, in dB. See `clip_gain_db` (the story render's own
    # gain, `story_render_plan.shot_gain_db`, may also be a small boost).
    gain_db: float
    # The stretches of the clip, in its own seconds, in which narration plays and the sound is
    # lowered by `duck_db` (negative), with ramps of `duck_ramp_s`. See `duck_volume_filter`.
    duck_windows: tuple[tuple[float, float], ...] = ()
    duck_db: float = 0.0
    duck_ramp_s: float = 0.0
    # The stretches in which an ambience bed plays and the shot's own sound is lowered by
    # `bed_duck_db` (MD-17, MUSIC-012). Empty when the setting is 0.
    bed_duck_windows: tuple[tuple[float, float], ...] = ()
    bed_duck_db: float = 0.0
    bed_duck_ramp_s: float = 0.0
    # The fade at each end of the sound. A presenter clip whose own voice is used in place of
    # the take fades over the crossfade of the voice layer (FLOW-008). The first and the last
    # shot of a scene fade longer at the scene's edge (SCN-013).
    fade_in_s: float = FADE_S
    fade_out_s: float = FADE_S


def clip_gain_db(volume: float, voice_lufs: float | None, clip_lufs: float | None) -> float:
    """The gain, in dB, that puts a clip's sound `volume` (a share of the voiceover's level)
    under the voiceover. `volume` is from above 0 to 1: 0.2 is 14 dB under the voice, 0.05 is
    26 dB under.

    With both loudnesses (in LUFS) the clip is brought to `voice + 20 * log10(volume)`, and a
    clip that is already quieter than that keeps its own level: it is never boosted, so the
    16-bit sound cannot clip. When either loudness is unknown (a silent or very short clip),
    the plain volume is used, as if the clip were as loud as the voice.
    """
    if volume <= 0:
        raise ValueError("The clip sound volume must be above 0.")
    below_voice_db = 20 * math.log10(volume)
    if voice_lufs is None or clip_lufs is None:
        return below_voice_db
    return min(0.0, voice_lufs + below_voice_db - clip_lufs)


def stereo_filters(channels: int | None) -> list[str]:
    """What turns a source into stereo without changing its level.

    A mono source is copied to both channels (the automatic conversion would lower it by
    3 dB), stereo is left alone, and anything else is downmixed by FFmpeg.
    """
    if channels == 1:
        return [_PAN_MONO_TO_STEREO]
    if channels == 2:
        return []
    return [_STEREO]


def duck_volume_filter(
    windows: Sequence[tuple[float, float]],
    depth_db: float,
    ramp_s: float,
    release_s: float | None = None,
) -> str:
    """A `volume` filter that lowers the sound by `depth_db` (negative) inside each window and
    brings it back with linear ramps (PHASE-028).

    `windows` are `(start, end)` in the sound's own seconds. The sound reaches its full depth at
    `start` (the fall begins `ramp_s` earlier) and starts to come back at `end` (it is whole
    again `ramp_s` later; `release_s`, when given, is how long it takes instead, which a sound bite
    uses, SB-009). Where two windows' ramps meet, the deeper one wins. The expression is
    evaluated per audio frame (`eval=frame`), so the gain moves in steps of one frame (about
    21 ms for 1024 samples at 48 kHz), which is smooth enough for ramps of a quarter second.

    Every number is a formatted float and never text from outside, and the expression is quoted
    so the commas inside it are not read as filter separators.
    """
    if depth_db >= 0:
        raise ValueError("The ducking depth must be below 0 dB.")
    if ramp_s <= 0:
        raise ValueError("The ducking ramp must be longer than 0 s.")
    if release_s is not None and release_s <= 0:
        raise ValueError("The ducking release must be longer than 0 s.")
    if not windows:
        raise ValueError("A ducking filter needs at least one window.")
    drop = 1 - 10 ** (depth_db / 20)
    return f"volume='1-{drop:.6f}*{_envelope(windows, ramp_s, release_s)}':eval=frame"


def _envelope(
    windows: Sequence[tuple[float, float]], ramp_s: float, release_s: float | None = None
) -> str:
    """An FFmpeg expression of `t` that is 0 outside the windows and their ramps and 1 inside
    them. The product of the rise and the fall is both ramps at once, whatever the window's
    length, and where two windows' ramps meet the higher one wins.
    """
    release = ramp_s if release_s is None else release_s
    depths = [
        f"(clip((t-({start - ramp_s:.6f}))/{ramp_s:.6f},0,1)"
        f"*clip((({end + release:.6f})-t)/{release:.6f},0,1))"
        for start, end in windows
    ]
    deepest = depths[0]
    for other in depths[1:]:
        deepest = f"max({deepest},{other})"
    return deepest


def gain_bump_filter(windows: Sequence[tuple[float, float]], gain_db: float, ramp_s: float) -> str:
    """A `volume` filter that raises the sound by `gain_db` (above 0) inside each window, with
    linear ramps, the opposite of `duck_volume_filter` (a swell of an ambience bed, MUSIC-012).
    """
    if gain_db <= 0:
        raise ValueError("The swell must be above 0 dB.")
    if ramp_s <= 0:
        raise ValueError("The swell ramp must be longer than 0 s.")
    if not windows:
        raise ValueError("A swell filter needs at least one window.")
    rise = 10 ** (gain_db / 20) - 1
    return f"volume='1+{rise:.6f}*{_envelope(windows, ramp_s)}':eval=frame"


def sample_count(frames: int, fps: int) -> int:
    """How many samples of 48 kHz sound last as long as `frames` frames at `fps`."""
    return round(frames * SAMPLE_RATE / fps)


def shot_sound_graph(audio: ClipAudio | None, samples: int) -> str:
    """The filter graph (`[0:a:0]` in, `[a]` out) of one shot's sound: `samples` samples of
    48 kHz stereo 16-bit sound, at the clip's gain, lowered under the narration (and under a
    bed), faded at both ends, or silence when `audio` is None. One definition for the render's
    stage 1 (`trim_args`) and the preview (`shot_audio_args`), so the two cannot differ.
    """
    scene_s = samples / SAMPLE_RATE
    if audio is None or (audio.duration_s is not None and audio.duration_s <= 0):
        return (
            f"anullsrc=r={SAMPLE_RATE}:cl=stereo,atrim=end_sample={samples},"
            f"asetpts=PTS-STARTPTS,aformat=sample_fmts=s16:sample_rates={SAMPLE_RATE}"
            ":channel_layouts=stereo[a]"
        )
    # The sound ends where the clip's own sound ends (or the scene does, if that is
    # first). The fade-out is placed there, not at the padded end: a fade on the silence
    # would leave a click where the real sound stops.
    available = scene_s if audio.duration_s is None else min(audio.duration_s, scene_s)
    fade_in = min(audio.fade_in_s, available / 2)
    fade_out = min(audio.fade_out_s, available / 2)
    steps = [
        *stereo_filters(audio.channels),
        f"aresample={SAMPLE_RATE}",
        f"volume={audio.gain_db:.2f}dB",
        "asetpts=PTS-STARTPTS",
        # After `asetpts`, so the ducking's `t` is the clip's own time, from 0.
        *(
            [duck_volume_filter(audio.duck_windows, audio.duck_db, audio.duck_ramp_s)]
            if audio.duck_windows
            else []
        ),
        *(
            [duck_volume_filter(audio.bed_duck_windows, audio.bed_duck_db, audio.bed_duck_ramp_s)]
            if audio.bed_duck_windows and audio.bed_duck_db < 0
            else []
        ),
        f"atrim=end={available:.6f}",
        f"afade=t=in:st=0:d={fade_in:.6f}",
        f"afade=t=out:st={available - fade_out:.6f}:d={fade_out:.6f}",
        f"apad=whole_len={samples}",
        f"atrim=end_sample={samples}",
        f"aformat=sample_fmts=s16:sample_rates={SAMPLE_RATE}:channel_layouts=stereo",
    ]
    return "[0:a:0]" + ",".join(steps) + "[a]"


def trim_args(
    src: Path,
    dest: Path,
    *,
    frames: int,
    fps: int,
    width: int,
    height: int,
    audio: ClipAudio | None,
    overlays: Sequence[Overlay] = (),
    hold_frames: int = 1,
) -> list[str]:
    """Stage 1: one clip, trimmed to `frames` frames, at the output size, as a MOV.

    `audio` is None for silence (a muted scene, a clip with no sound, or a clip sound volume
    of 0). `overlays` are the motion callouts laid over the picture (CMO-005); without any, the
    arguments are exactly what they were. `hold_frames` is how many copies of the last frame
    may follow the clip: 1 (D-9) unless an explainer's clip is shorter than its shot (REV-001).
    """
    if frames < 1:
        raise ValueError("A clip needs at least one frame.")
    if hold_frames < 1:
        raise ValueError("A clip holds its last frame at least once.")
    samples = sample_count(frames, fps)

    # `scale ... increase` covers the output size and `crop` takes the centre, so a 1088 wide
    # clip for a 1080 wide video only loses 4 pixels on each side, with no resampling.
    # `tpad` repeats the last frame once, in case the clip is one frame short of its shot: a shot's
    # length is stored on H3's own length, so a project at another frame rate can need one frame
    # more than the clip has after the rates are converted (D-9). A longer clip is cut as before.
    # An explainer's clip that is shorter still has its last frame held longer (REV-001).
    picture = (
        f"[0:v:0]fps={fps},tpad=stop_mode=clone:stop={hold_frames},trim=end_frame={frames},"
        "setpts=PTS-STARTPTS,"
        f"scale={width}:{height}:force_original_aspect_ratio=increase:flags=lanczos,"
        f"crop={width}:{height},setsar=1"
    )
    video = _picture_graph(picture, overlays, fps)

    sound = shot_sound_graph(audio, samples)

    return [
        *_BASE,
        "-i",
        file_input(src),
        *_overlay_inputs(overlays),
        "-filter_complex",
        f"{video};{sound}",
        "-map",
        "[v]",
        "-map",
        "[a]",
        *_trimmed_output_args(frames, fps, dest),
    ]


def _overlay_inputs(overlays: Sequence[Overlay]) -> list[str]:
    return [part for overlay in overlays for part in ("-i", file_input(overlay.path))]


def _trimmed_output_args(
    frames: int, fps: int, dest: Path, *, copy_audio: bool = False
) -> list[str]:
    """How a trimmed clip is written, for `trim_args`, `placeholder_args` and `transition_args`.
    One definition, so they can never differ in the parameters the concat join needs to match.
    `copy_audio` copies the sound of a clip that is already trimmed (`transition_args`).
    """
    audio = (
        ["-c:a", "copy"]
        if copy_audio
        else ["-c:a", "pcm_s16le", "-ar", str(SAMPLE_RATE), "-ac", "2"]
    )
    return [
        "-frames:v",
        str(frames),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "12",
        # No B-frames: every packet's decode and display times agree, so the joined files
        # cannot shift against each other.
        "-bf",
        "0",
        "-pix_fmt",
        "yuv420p",
        "-r",
        str(fps),
        "-fps_mode",
        "cfr",
        *audio,
        "-f",
        "mov",
        file_input(dest),
    ]


def soundbite_clip_args(
    src: Path,
    overlay: Path | None,
    dest: Path,
    *,
    start_s: float,
    graph: str,
    frames: int,
    fps: int,
    for_browser: bool,
) -> list[str]:
    """The clip of a sound bite (SB-009): the video window `src` from `start_s`, put through
    `graph` (`soundbite_render.compose_graph`: input 1 is `overlay`, the transparent lower third,
    when there is one), as `frames` frames at `fps` with 48 kHz stereo sound. The sound is only cut
    and padded: no gain, no speed, no pitch (SB-7). For the render the clip is written as
    `trim_args` writes a clip (a MOV with PCM sound); for the review's preview (`for_browser`) it
    is an MP4 with AAC sound, which a browser plays."""
    if frames < 1 or start_s < 0:
        raise ValueError("A clip needs frames and a start.")
    inputs = ["-ss", f"{start_s:.3f}", "-i", file_input(src)]
    if overlay is not None:
        inputs += ["-i", file_input(overlay)]
    if for_browser:
        output = [
            "-frames:v",
            str(frames),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-r",
            str(fps),
            "-fps_mode",
            "cfr",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "2",
            "-movflags",
            "+faststart",
            "-f",
            "mp4",
            file_input(dest),
        ]
    else:
        output = _trimmed_output_args(frames, fps, dest)
    return [
        *_BASE,
        *inputs,
        "-filter_complex",
        graph,
        "-map",
        "[v]",
        "-map",
        "[a]",
        *output,
    ]


def placeholder_args(
    picture: Path,
    dest: Path,
    *,
    frames: int,
    fps: int,
    width: int,
    height: int,
    overlays: Sequence[Overlay] = (),
) -> list[str]:
    """Stage 1 for a shot with no clip yet (a scene render, SCN-003): the still picture held for
    `frames` frames at the output size, with silence, written like any trimmed clip.
    """
    if frames < 1:
        raise ValueError("A placeholder needs at least one frame.")
    still = (
        f"[0:v:0]fps={fps},trim=end_frame={frames},setpts=PTS-STARTPTS,"
        f"scale={width}:{height}:flags=lanczos,setsar=1"
    )
    video = _picture_graph(still, overlays, fps)
    sound = shot_sound_graph(None, sample_count(frames, fps))
    return [
        *_BASE,
        "-loop",
        "1",
        "-framerate",
        str(fps),
        "-i",
        file_input(picture),
        *_overlay_inputs(overlays),
        "-filter_complex",
        f"{video};{sound}",
        "-map",
        "[v]",
        "-map",
        "[a]",
        *_trimmed_output_args(frames, fps, dest),
    ]


@dataclass(frozen=True)
class TransitionStep:
    """A move drawn over a trimmed shot (TRN-002): the still of the picture just before it (`held`,
    a PNG at the output size), the move `kind` (one of `visual_track.KINDS`), and the frames of the
    shot it runs over, from `at_frame` for `frames` frames.
    """

    held: Path
    kind: str
    at_frame: int
    frames: int


def frame_number(fps: int) -> str:
    """An FFmpeg expression of a frame's number, from its time `t`, for a stream whose frames are
    on the 1/fps grid from 0. `overlay`'s own `n` counts from 1 in its `x` and `y` but from 0 in
    `enable` (FFmpeg 8.0), so it is not used."""
    return f"round(t*{fps})"


def eased_progress(at_frame: int, frames: int, fps: int) -> str:
    """An FFmpeg expression that goes from 0 to 1 over the `frames` frames from `at_frame`, eased
    in and out (cubic). It is 0 before them and 1 after. The first of them is already a step in,
    so the picture before the move is never shown twice.
    """
    if at_frame < 0 or frames < 1:
        raise ValueError("A move needs a start and at least one frame.")
    p = f"clip(({frame_number(fps)}+1-{at_frame})/{frames + 1},0,1)"
    return f"if(lt({p},0.5),4*pow({p},3),1-pow(2-2*{p},3)/2)"


def eased_value(frame: int, at_frame: int, frames: int) -> float:
    """What `eased_progress` is at shot frame `frame`, worked out here (TRN-005). `at_frame` may
    be before the shot (negative)."""
    p = min(max((frame + 1 - at_frame) / (frames + 1), 0.0), 1.0)
    return 4 * p**3 if p < 0.5 else 1 - (2 - 2 * p) ** 3 / 2


def _move_positions(
    kind: str, eased: str, width: int, height: int, portrait: bool
) -> tuple[str, str, str, str]:
    """Where the held picture and the shot's own picture are during a move, as `x` and `y`
    expressions: held x, held y, shot x, shot y. Every offset is one whole number of pixels."""
    across = f"floor({width}*{eased})"
    down = f"floor({height}*{eased})"
    if kind == visual_track.PUSH:
        return f"-{across}", "0", f"{width}-{across}", "0"
    if kind == visual_track.SLIDE_UP:
        return "0", "0", "0", f"{height}-{down}"
    if kind == visual_track.SLIDE_IN:
        # From the side a graphic has in a split: the top in portrait, the right in landscape.
        if portrait:
            return "0", "0", "0", f"-({height}-{down})"
        return "0", "0", f"{width}-{across}", "0"
    raise ValueError(f"Unknown move: {kind}.")


def transition_args(
    src: Path,
    dest: Path,
    *,
    steps: Sequence[TransitionStep],
    frames: int,
    fps: int,
    width: int,
    height: int,
) -> list[str]:
    """Pass 2 of stage 1 (TRN-002): the trimmed shot `src` written again with each move of `steps`
    laid over its picture, at the parameters of every trimmed clip. Its sound is copied as it is.

    A move is drawn on a black canvas: the held picture at its place, then the shot's own picture
    over it, moved during the move and in place everywhere else. In a push both places come from
    one rounded offset, so the two pictures meet with no gap and the canvas never shows. The blend
    is made in `yuv444`, like the overlays of `_picture_graph`.
    """
    if frames < 1:
        raise ValueError("A clip needs at least one frame.")
    if not steps:
        raise ValueError("A transition pass needs at least one move.")
    portrait = height > width
    graph = ["[0:v:0]setpts=PTS-STARTPTS[s0]"]
    free_from = 0
    for number, step in enumerate(steps):
        if (
            step.kind not in visual_track.KINDS
            or step.frames < 1
            or step.at_frame < free_from
            or step.at_frame + step.frames > frames
        ):
            raise ValueError("A move needs a known kind and frames of its own inside the shot.")
        free_from = step.at_frame + step.frames
        held_x, held_y, shot_x, shot_y = _move_positions(
            step.kind, eased_progress(step.at_frame, step.frames, fps), width, height, portrait
        )
        during = f"between({frame_number(fps)},{step.at_frame},{free_from - 1})"
        graph.extend(
            [
                f"[s{number}]split[a{number}][b{number}]",
                f"[a{number}]drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill[k{number}]",
                f"[k{number}][{number + 1}:v:0]overlay=x='{held_x}':y='{held_y}'"
                f":format=yuv444:shortest=1:enable='{during}'[h{number}]",
                f"[h{number}][b{number}]overlay=x='if({during},{shot_x},0)'"
                f":y='if({during},{shot_y},0)':format=yuv444[s{number + 1}]",
            ]
        )
    graph.append(f"[s{len(steps)}]format=yuv420p[v]")
    held_inputs = [
        part
        for step in steps
        for part in ("-loop", "1", "-framerate", str(fps), "-i", file_input(step.held))
    ]
    return [
        *_BASE,
        "-i",
        file_input(src),
        *held_inputs,
        "-filter_complex",
        ";".join(graph),
        "-map",
        "[v]",
        "-map",
        "0:a:0",
        *_trimmed_output_args(frames, fps, dest, copy_audio=True),
    ]


def concat_list(paths: Sequence[Path]) -> str:
    """The list file the concat demuxer reads: one `file` line per trimmed clip."""
    lines = []
    for path in paths:
        name = file_input(path).replace("'", "'\\''")
        lines.append(f"file '{name}'\n")
    return "".join(lines)


def join_args(
    list_path: Path,
    voiceover: Path,
    dest: Path,
    *,
    fps: int,
    voiceover_channels: int | None,
) -> list[str]:
    """Stage 2: join the trimmed clips, mix their sound under the voiceover, and encode.

    The clips' sound is already at its level under the voice (stage 1), so it is mixed as
    it is. The voiceover is the first mix input and sets the length of the sound
    (`duration=first`). The video is the joined clips: exactly the timeline's frames.
    """
    voice = [
        *stereo_filters(voiceover_channels),
        f"aresample={SAMPLE_RATE}",
        f"aformat=sample_fmts=fltp:sample_rates={SAMPLE_RATE}:channel_layouts=stereo",
    ]
    graph = (
        f"[1:a:0]{','.join(voice)}[voice];"
        f"[0:a:0]aformat=sample_fmts=fltp:sample_rates={SAMPLE_RATE}:channel_layouts=stereo[clips];"
        "[voice][clips]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[mix]"
    )
    return [
        *_BASE,
        "-f",
        "concat",
        "-safe",
        "0",
        "-protocol_whitelist",
        "file",
        "-i",
        file_input(list_path),
        "-i",
        file_input(voiceover),
        "-filter_complex",
        graph,
        "-map",
        "0:v:0",
        "-map",
        "[mix]",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-profile:v",
        "high",
        "-pix_fmt",
        "yuv420p",
        "-r",
        str(fps),
        "-fps_mode",
        "cfr",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        "-f",
        "mp4",
        file_input(dest),
    ]


# --- The story render (PHASE-028) ---------------------------------------------------------------


@dataclass(frozen=True)
class NarrationInput:
    """One narration speech and where it starts on the story's timeline."""

    path: Path
    channels: int | None
    start_sample: int
    # How long the speech is, in seconds, as it was measured.
    seconds: float


def narration_track_args(
    units: Sequence[NarrationInput], dest: Path, *, total_samples: int
) -> list[str]:
    """The narration layer: one 48 kHz stereo WAV of exactly `total_samples` samples with each
    speech at its own start sample and silence everywhere else.

    The pieces are joined with the `concat` filter (silence, speech, silence, speech, ...) rather
    than delayed and mixed, so every start is a sample-exact position and nothing can overlap. A
    speech is cut to its slot (it never runs into the next speech or past the end) and padded
    with silence to its measured length. The units must be in order of their start.
    """
    if not units:
        raise ValueError("The narration track needs at least one speech.")
    labels: list[str] = []
    steps: list[str] = []
    cursor = 0
    inputs: list[str] = []
    for position, unit in enumerate(units):
        next_start = (
            units[position + 1].start_sample if position + 1 < len(units) else total_samples
        )
        start = max(unit.start_sample, cursor)
        length = min(round(unit.seconds * SAMPLE_RATE), next_start - start, total_samples - start)
        if length < 1:
            continue
        if start > cursor:
            gap = f"gap{position}"
            steps.append(
                f"anullsrc=r={SAMPLE_RATE}:cl=stereo,atrim=end_sample={start - cursor},"
                f"asetpts=PTS-STARTPTS,aformat=sample_fmts=fltp:sample_rates={SAMPLE_RATE}"
                f":channel_layouts=stereo[{gap}]"
            )
            labels.append(gap)
        index = len(inputs) // 2  # `inputs` holds `-i` and a path for each file
        inputs += ["-i", file_input(unit.path)]
        speech = f"speech{position}"
        chain = [
            *stereo_filters(unit.channels),
            f"aresample={SAMPLE_RATE}",
            f"aformat=sample_fmts=fltp:sample_rates={SAMPLE_RATE}:channel_layouts=stereo",
            f"apad=whole_len={length}",
            f"atrim=end_sample={length}",
            "asetpts=PTS-STARTPTS",
        ]
        steps.append(f"[{index}:a:0]" + ",".join(chain) + f"[{speech}]")
        labels.append(speech)
        cursor = start + length
    if not inputs:
        raise ValueError("No narration speech fits on the timeline.")
    if cursor < total_samples:
        steps.append(
            f"anullsrc=r={SAMPLE_RATE}:cl=stereo,atrim=end_sample={total_samples - cursor},"
            f"asetpts=PTS-STARTPTS,aformat=sample_fmts=fltp:sample_rates={SAMPLE_RATE}"
            ":channel_layouts=stereo[tail]"
        )
        labels.append("tail")

    graph = ";".join(steps) + ";" + "".join(f"[{label}]" for label in labels)
    graph += f"concat=n={len(labels)}:v=0:a=1[out]"
    return [
        *_BASE,
        *inputs,
        "-filter_complex",
        graph,
        "-map",
        "[out]",
        "-c:a",
        "pcm_s16le",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "2",
        "-f",
        "wav",
        file_input(dest),
    ]


# --- The music layers and the master (MUSIC-012) --------------------------------------------

_FADE_CURVES: Final = {"linear": "tri", "equal_power": "qsin"}
_FLOAT_STEREO: Final = f"aformat=sample_fmts=fltp:sample_rates={SAMPLE_RATE}:channel_layouts=stereo"
_LIMITER: Final = "alimiter=limit=0.97:level=0"


@dataclass(frozen=True)
class BiteDuck:
    """How far the music is lowered under the sound bite clips that touch one sound (SB-009): by
    `depth_db` (negative) inside each window, going down over `attack_s` before it and coming back
    over `release_s` after it. A window is in the sound's own seconds."""

    windows: tuple[tuple[float, float], ...]
    depth_db: float
    attack_s: float
    release_s: float


@dataclass(frozen=True)
class Rise:
    """How far the music is raised inside one planned post of a continuous explainer (EXM-005): by
    `gain_db` (above 0) inside each window, with linear ramps of `ramp_s` outside it. A window is
    in the sound's own seconds."""

    windows: tuple[tuple[float, float], ...]
    gain_db: float
    ramp_s: float


@dataclass(frozen=True)
class LaneSound:
    """One placed sound of a music lane: where it starts on the story's timeline, the part of
    the file it plays, its fades and its own ducks, dips and swells. Every window is in the
    sound's own seconds (0 is its first sample), as `story_render_plan` records them.
    """

    path: Path
    channels: int | None
    start_sample: int
    in_sample: int
    length_samples: int
    gain_db: float
    fade_in_samples: int
    fade_in_shape: str
    fade_out_samples: int
    fade_out_shape: str
    duck_windows: tuple[tuple[float, float], ...] = ()
    duck_db: float = 0.0
    duck_ramp_s: float = 0.0
    dip_windows: tuple[tuple[float, float], ...] = ()
    dip_db: float = 0.0
    dip_ramp_s: float = 0.0
    bump_windows: tuple[tuple[float, float], ...] = ()
    bump_db: float = 0.0
    bump_ramp_s: float = 0.0
    # Only a sound that a sound bite touches has these (SB-009).
    bite_ducks: tuple[BiteDuck, ...] = ()
    # Only a continuous explainer's sound whose cue has a post has these (EXM-005).
    rises: tuple[Rise, ...] = ()
    # Set for a raw track (SND-007: the graphics' sounds built in numpy): the file is mono 32-bit
    # float little-endian samples at this rate, with no header.
    raw_rate: int | None = None


def _lane_chain(sound: LaneSound, total_samples: int) -> list[str]:
    length = sound.length_samples
    steps = [
        *stereo_filters(sound.channels),
        # Resampled first: the placement counts samples at 48 kHz, whatever the file's rate.
        f"aresample={SAMPLE_RATE}",
        _FLOAT_STEREO,
        f"atrim=start_sample={sound.in_sample}:end_sample={sound.in_sample + length}",
        "asetpts=PTS-STARTPTS",
        f"volume={sound.gain_db:.2f}dB",
    ]
    if sound.fade_in_samples > 0:
        curve = _FADE_CURVES[sound.fade_in_shape]
        steps.append(f"afade=t=in:ss=0:ns={sound.fade_in_samples}:curve={curve}")
    if sound.fade_out_samples > 0:
        curve = _FADE_CURVES[sound.fade_out_shape]
        steps.append(
            f"afade=t=out:ss={length - sound.fade_out_samples}:ns={sound.fade_out_samples}"
            f":curve={curve}"
        )
    # After `asetpts`, so every window's `t` is the sound's own time, from 0.
    if sound.duck_windows and sound.duck_db < 0:
        steps.append(duck_volume_filter(sound.duck_windows, sound.duck_db, sound.duck_ramp_s))
    if sound.dip_windows and sound.dip_db < 0:
        steps.append(duck_volume_filter(sound.dip_windows, sound.dip_db, sound.dip_ramp_s))
    if sound.bump_windows and sound.bump_db > 0:
        steps.append(gain_bump_filter(sound.bump_windows, sound.bump_db, sound.bump_ramp_s))
    steps += [
        gain_bump_filter(rise.windows, rise.gain_db, rise.ramp_s)
        for rise in sound.rises
        if rise.windows and rise.gain_db > 0
    ]
    steps += [
        duck_volume_filter(bite.windows, bite.depth_db, bite.attack_s, bite.release_s)
        for bite in sound.bite_ducks
        if bite.windows and bite.depth_db < 0
    ]
    if sound.start_sample > 0:
        steps.append(f"adelay={sound.start_sample}S|{sound.start_sample}S")
    steps += [
        f"apad=whole_len={total_samples}",
        f"atrim=end_sample={total_samples}",
        "asetpts=PTS-STARTPTS",
    ]
    return steps


def effects_bus_filters(
    duck_windows: Sequence[tuple[float, float]],
    duck_db: float,
    ramp_s: float,
    *,
    highpass_hz: float | None,
    presence_hz: float | None,
    presence_width_oct: float | None,
    presence_db: float | None,
) -> list[str]:
    """The filters of the whole sound effects lane (SND-001), mixed like the music: a high-pass
    that takes the rumble out, a dip where speech lives (a peaking band `presence_width_oct`
    octaves wide around `presence_hz`), and a duck under the narration. Each one is left out when
    its values are missing (a timeline frozen before SND-001), or when it would do nothing.

    `duck_windows` are in the lane's own seconds, which are the render's: the lane starts at its
    first sample.
    """
    filters: list[str] = []
    if highpass_hz is not None and highpass_hz > 0:
        filters.append(f"highpass=f={highpass_hz:.1f}:poles=2")
    if (
        presence_hz is not None
        and presence_hz > 0
        and presence_width_oct is not None
        and presence_width_oct > 0
        and presence_db is not None
        and presence_db != 0
    ):
        filters.append(
            f"equalizer=f={presence_hz:.1f}:t=o:w={presence_width_oct:.3f}:g={presence_db:.2f}"
        )
    if duck_windows and duck_db < 0 and ramp_s > 0:
        filters.append(duck_volume_filter(duck_windows, duck_db, ramp_s))
    return filters


def music_lane_args(
    sounds: Sequence[LaneSound], dest: Path, *, total_samples: int, bus: Sequence[str] = ()
) -> list[str]:
    """One music lane: a 32-bit float 48 kHz stereo WAV of exactly `total_samples` samples with
    every sound at its own start sample (sample-exact: `adelay` counts samples) and silence
    everywhere else. Sounds that overlap, such as the two sides of a crossfade, are added
    (`amix normalize=0`), and their fades make the crossfade.

    `bus` are filters run on the whole lane after its sounds are added (the sound effects lane's,
    SND-001, from `effects_bus_filters`). Their `t` is the lane's own time, from 0. A music lane
    has none.
    """
    if not sounds:
        raise ValueError("A music lane needs at least one sound.")
    if total_samples < 1:
        raise ValueError("A music lane needs at least one sample.")
    inputs: list[str] = []
    steps: list[str] = []
    labels: list[str] = []
    for number, sound in enumerate(sounds):
        if sound.length_samples < 1:
            raise ValueError("A placed sound needs at least one sample.")
        if sound.raw_rate is not None:
            inputs += ["-f", "f32le", "-ar", str(sound.raw_rate), "-ac", "1"]
        inputs += ["-i", file_input(sound.path)]
        label = f"s{number}"
        steps.append(f"[{number}:a:0]" + ",".join(_lane_chain(sound, total_samples)) + f"[{label}]")
        labels.append(f"[{label}]")
    tail = "".join(f",{step}" for step in bus)
    if len(labels) == 1:
        steps[0] = steps[0][: -len(labels[0])] + tail + "[lane]"
        graph = ";".join(steps)
    else:
        graph = ";".join(steps) + ";" + "".join(labels)
        graph += (
            f"amix=inputs={len(labels)}:duration=longest:dropout_transition=0:normalize=0"
            f"{tail}[lane]"
        )
    return [
        *_BASE,
        *inputs,
        "-filter_complex",
        graph,
        "-map",
        "[lane]",
        "-c:a",
        "pcm_f32le",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "2",
        "-f",
        "wav",
        file_input(dest),
    ]


def premaster_mix_args(
    list_path: Path,
    dest: Path,
    *,
    narration: Path | None,
    narration_gain_db: float,
    lanes: Sequence[Path] = (),
) -> list[str]:
    """Stage 2 of the story render: the sound of the joined shots, the narration layer and the
    music lanes mixed into one 32-bit float WAV, the pre-master.

    The shots' sound is already at its level and ducked under the narration (stage 1), the lanes
    already hold the music's own level and ducks. Everything is mixed as it is (`normalize=0`, so
    nothing is made quieter by the mix) and a limiter keeps a peak from clipping. The shots' sound
    is the first input and sets the length (`duration=first`): the joined shots, exactly the
    timeline's frames. Without narration and lanes the shots' sound is only limited, and with
    narration only, this is the mix the render has always made.
    """
    graph_parts: list[str] = []
    labels: list[str] = []
    extra_inputs: list[str] = []
    if narration is not None:
        extra_inputs += ["-i", file_input(narration)]
    for lane in lanes:
        extra_inputs += ["-i", file_input(lane)]
    if narration is None and not lanes:
        graph = f"[0:a:0]{_FLOAT_STEREO},{_LIMITER},{_FLOAT_STEREO}[mix]"
    else:
        graph_parts.append(f"[0:a:0]{_FLOAT_STEREO}[shots]")
        labels.append("[shots]")
        position = 1
        if narration is not None:
            graph_parts.append(
                f"[{position}:a:0]volume={narration_gain_db:.2f}dB,{_FLOAT_STEREO}[narration]"
            )
            labels.append("[narration]")
            position += 1
        for number in range(len(lanes)):
            graph_parts.append(f"[{position}:a:0]{_FLOAT_STEREO}[lane{number}]")
            labels.append(f"[lane{number}]")
            position += 1
        graph = (
            ";".join(graph_parts)
            + ";"
            + "".join(labels)
            + f"amix=inputs={len(labels)}:duration=first:dropout_transition=0:normalize=0,"
            + f"{_LIMITER},{_FLOAT_STEREO}[mix]"
        )
    return [
        *_BASE,
        "-f",
        "concat",
        "-safe",
        "0",
        "-protocol_whitelist",
        "file",
        "-i",
        file_input(list_path),
        *extra_inputs,
        "-filter_complex",
        graph,
        "-map",
        "[mix]",
        "-c:a",
        "pcm_f32le",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "2",
        "-f",
        "wav",
        file_input(dest),
    ]


@dataclass(frozen=True)
class Normalization:
    """The second pass of `loudnorm`: the targets and what the first pass measured."""

    target_lufs: float
    true_peak_db: float
    lra: float
    measured: LoudnormMeasure


def master_filters(norm: Normalization | None) -> list[str]:
    """The filters that bring the pre-master to the target loudness and true-peak ceiling (the
    second pass of `loudnorm`, linear when the sound allows it), back at 48 kHz. Without
    measurements (a sound too quiet or too short to measure) the sound is left as it is.
    """
    if norm is None:
        return [_FLOAT_STEREO]
    m = norm.measured
    return [
        f"loudnorm=I={norm.target_lufs:.2f}:TP={norm.true_peak_db:.2f}:LRA={norm.lra:.2f}"
        f":measured_I={m.input_i:.2f}:measured_TP={m.input_tp:.2f}:measured_LRA={m.input_lra:.2f}"
        f":measured_thresh={m.input_thresh:.2f}:offset={m.target_offset:.2f}:linear=true",
        # loudnorm works at 192 kHz inside and hands that rate on.
        f"aresample={SAMPLE_RATE}",
        # In its dynamic mode, loudnorm stamps its last block as a full 100 ms, so the file
        # would claim a length rounded up to 0.1 s. The samples themselves are right.
        "asetpts=N/SR/TB",
        _FLOAT_STEREO,
    ]


_FILTER_SAFE_PATH: Final = re.compile(r"[A-Za-z0-9/_.\-]+")


def subtitles_filter(subtitles: Path, fonts_dir: Path) -> str:
    """The `subtitles` filter that burns an ASS file into the picture, with the fonts of
    `fonts_dir` (and no other font file) loaded for it (EXPLAINER-008).

    The two paths are written inside a filtergraph, where `:`, `,`, `'` and `\\` mean something,
    so only paths made of letters, digits and `/ _ . -` are accepted. The render's temp files
    and the app's fonts folder always are. Raises ValueError for any other path.
    """
    names = [str(subtitles.resolve()), str(fonts_dir.resolve())]
    if not all(_FILTER_SAFE_PATH.fullmatch(name) for name in names):
        raise ValueError("A caption file path has a character a filter cannot take.")
    return f"subtitles=filename='{names[0]}':fontsdir='{names[1]}'"


def final_encode_args(
    list_path: Path,
    premaster: Path,
    dest: Path,
    *,
    fps: int,
    norm: Normalization | None,
    captions: tuple[Path, Path] | None = None,
) -> list[str]:
    """The last stage: the joined shots' picture and the normalized pre-master, encoded as the
    finished H.264 and AAC video. The picture is the first input and the pre-master the second.

    `captions` is `(ASS file, fonts folder)` for an explainer with captions: the picture then
    goes through the `subtitles` filter as its own `-vf` graph. It is kept apart from the
    sound's `-filter_complex` graph on purpose: in one graph with the sound's `asetpts`, the
    sound's timestamps run backwards and the track comes out much shorter than the video.
    Without it the commands are exactly what they were before captions, so a story is
    rendered as it always was.
    """
    graph = "[1:a:0]" + ",".join(master_filters(norm)) + "[out]"
    picture_filter = ["-vf", subtitles_filter(*captions)] if captions is not None else []
    return [
        *_BASE,
        "-f",
        "concat",
        "-safe",
        "0",
        "-protocol_whitelist",
        "file",
        "-i",
        file_input(list_path),
        "-i",
        file_input(premaster),
        "-filter_complex",
        graph,
        "-map",
        "0:v:0",
        *picture_filter,
        "-map",
        "[out]",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-profile:v",
        "high",
        "-pix_fmt",
        "yuv420p",
        "-r",
        str(fps),
        "-fps_mode",
        "cfr",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        "-f",
        "mp4",
        file_input(dest),
    ]


# --- The preview (MUSIC-012, MD-20) ---------------------------------------------------------


def shot_audio_args(
    src: Path, dest: Path, *, frames: int, fps: int, audio: ClipAudio | None
) -> list[str]:
    """One shot's sound alone, as the render's stage 1 makes it (`shot_sound_graph`), as a 16-bit
    WAV: for the preview, which has no picture.
    """
    if frames < 1:
        raise ValueError("A clip needs at least one frame.")
    return [
        *_BASE,
        "-i",
        file_input(src),
        "-filter_complex",
        shot_sound_graph(audio, sample_count(frames, fps)),
        "-map",
        "[a]",
        "-c:a",
        "pcm_s16le",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "2",
        "-f",
        "wav",
        file_input(dest),
    ]


def silence_args(dest: Path, *, samples: int) -> list[str]:
    """`samples` samples of silence as a 16-bit 48 kHz stereo WAV (a shot outside a preview)."""
    if samples < 1:
        raise ValueError("A silence needs at least one sample.")
    graph = (
        f"anullsrc=r={SAMPLE_RATE}:cl=stereo,atrim=end_sample={samples},asetpts=PTS-STARTPTS,"
        f"aformat=sample_fmts=s16:sample_rates={SAMPLE_RATE}:channel_layouts=stereo[a]"
    )
    return [
        *_BASE,
        "-filter_complex",
        graph,
        "-map",
        "[a]",
        "-c:a",
        "pcm_s16le",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "2",
        "-f",
        "wav",
        file_input(dest),
    ]


def window_args(src: Path, dest: Path, *, start_sample: int, end_sample: int) -> list[str]:
    """The part of a 48 kHz WAV from `start_sample` to `end_sample`, as a float WAV."""
    if start_sample < 0 or end_sample <= start_sample:
        raise ValueError("A window needs an end after its start.")
    return [
        *_BASE,
        "-i",
        file_input(src),
        "-af",
        f"atrim=start_sample={start_sample}:end_sample={end_sample},asetpts=PTS-STARTPTS",
        "-c:a",
        "pcm_f32le",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "2",
        "-f",
        "wav",
        file_input(dest),
    ]


def audio_encode_args(src: Path, dest: Path, *, norm: Normalization | None) -> list[str]:
    """A normalized, AAC-encoded sound-only file (the preview), with the render's own master."""
    return [
        *_BASE,
        "-i",
        file_input(src),
        "-af",
        ",".join(master_filters(norm)),
        "-vn",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        "-f",
        "mp4",
        file_input(dest),
    ]
