"""The effects track of a sound plan (SND-006, `Graphic_sound_implementation_phases.md` §3.4).

A plan's cues become one finished mono track in numpy, as the spike did: each cue's take is
pitched, fitted, faded, shaped by its envelope, given its level and placed; the cues are summed.
FFmpeg then mixes the track as one input, instead of a graph with an `adelay` per sound.

- **Pitch** is varispeed: the take is resampled by 2^(cents ÷ 1200), so a higher take is also
  shorter, and its loudest moment moves with it.
- **Fit** (`graphic_sound_plan.Fit`): `peak` puts the take's loudest moment on the cue's time,
  `start` its beginning, `end` its end. A sound longer than its take loops with a crossfade (a
  texture); a shorter one is cut, from its start for `end` (a riser), from its end otherwise.
- **Level**: every kit take is level-matched (SND-004), so a cue's level is the track's base gain
  plus the cue's own `gain_db`.

`build_track` is pure and deterministic: the same cues and takes give the same samples, byte for
byte. `load_takes` is the I/O beside it.
"""

from __future__ import annotations

import math
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from typing import Final

import numpy as np
from numpy.typing import NDArray

from app.services import ffmpeg
from app.services.graphic_sound_plan import LOOP_CROSSFADE_S, Cue, Fit
from app.services.sound_kit_audio import to_samples
from app.services.storage import Storage

Samples = NDArray[np.float32]

# The track's rate: the render's (`render_commands.SAMPLE_RATE`).
RATE: Final = 48000
# A take longer than this is not a kit take; it is read no further.
MAX_TAKE_S: Final = 30.0
# The roles that keep their low end: a track of their own skips the bus's high-pass (§3.5,
# SND-007). A thump is meant to land between words.
LOW_ROLES: Final = frozenset({"thump"})


@dataclass(frozen=True)
class TrackTake:
    """A kit take's samples at `RATE`, and its loudest moment."""

    samples: Samples
    peak_s: float


def _pitched(samples: Samples, cents: float) -> tuple[Samples, float]:
    """The take resampled by 2^(cents ÷ 1200), and the ratio. Higher is shorter."""
    if abs(cents) < 1e-6 or len(samples) < 2:
        return samples, 1.0
    ratio = 2.0 ** (cents / 1200.0)
    count = max(int(math.floor((len(samples) - 1) / ratio)) + 1, 1)
    positions = np.arange(count, dtype=np.float64) * ratio
    source = np.arange(len(samples), dtype=np.float64)
    return np.interp(positions, source, samples.astype(np.float64)).astype(np.float32), ratio


def _looped(samples: Samples, length: int, crossfade: int) -> Samples:
    """The take repeated to `length` samples, each join crossfaded over `crossfade` samples."""
    if len(samples) >= length:
        return samples[:length]
    crossfade = min(crossfade, len(samples) // 2)
    if crossfade < 1:
        return np.resize(samples, length).astype(np.float32)
    fade_in = np.linspace(0.0, 1.0, crossfade, dtype=np.float32)
    fade_out = 1.0 - fade_in
    out = samples.copy()
    while len(out) < length:
        joined = out[-crossfade:] * fade_out + samples[:crossfade] * fade_in
        out = np.concatenate((out[:-crossfade], joined, samples[crossfade:]))
    return out[:length]


def _faded(samples: Samples, fade_in: int, fade_out: int) -> Samples:
    out = samples.copy()
    fade_in = min(fade_in, len(out))
    fade_out = min(fade_out, len(out))
    if fade_in > 0:
        out[:fade_in] *= np.linspace(0.0, 1.0, fade_in, endpoint=False, dtype=np.float32)
    if fade_out > 0:
        out[len(out) - fade_out :] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)
    return out


def _enveloped(samples: Samples, envelope: Sequence[float]) -> Samples:
    """The sound shaped by gains spread evenly over it, joined in straight lines."""
    if len(envelope) < 2 or len(samples) < 2:
        return samples
    points = np.linspace(0.0, len(samples) - 1, len(envelope))
    gains = np.interp(np.arange(len(samples)), points, np.asarray(envelope, dtype=np.float64))
    return (samples * gains.astype(np.float32)).astype(np.float32)


def render_cue(cue: Cue, take: TrackTake, *, rate: int = RATE) -> tuple[int, Samples]:
    """One cue's sound, and the sample of the track where it starts (it may be negative)."""
    fit: Fit = cue.fit
    samples, ratio = _pitched(take.samples, cue.cents)
    peak = int(round(take.peak_s / ratio * rate))
    anchor = int(round(cue.at_s * rate))

    if fit.length_s is not None:
        length = max(int(round(fit.length_s * rate)), 1)
        if fit.anchor == "end":
            samples = samples[max(len(samples) - length, 0) :]
        elif length > len(samples) and fit.loop:
            samples = _looped(samples, length, int(round(LOOP_CROSSFADE_S * rate)))
        else:
            samples = samples[:length]
    fade_out = int(round(fit.fade_out_s * rate))
    if fit.anchor == "peak" and fit.tail_s is not None:
        end = peak + int(round(fit.tail_s * rate))
        if end < len(samples):
            samples = samples[: max(end, 1)]
        else:
            fade_out = 0  # the take ends by itself within its tail
    samples = _faded(samples, int(round(fit.fade_in_s * rate)), fade_out)
    if fit.envelope is not None:
        samples = _enveloped(samples, fit.envelope)
    samples = (samples * np.float32(10.0 ** (cue.gain_db / 20.0))).astype(np.float32)

    if fit.anchor == "peak":
        start = anchor - peak
    elif fit.anchor == "end":
        start = anchor - len(samples)
    else:
        start = anchor
    return start, samples


def build_track(
    cues: Iterable[Cue],
    takes: Mapping[int, TrackTake],
    *,
    total_samples: int,
    base_gain_db: float,
    rate: int = RATE,
) -> Samples:
    """The effects track: every cue placed and summed, `total_samples` long, mono float32.

    `base_gain_db` is the level of every cue before its own `gain_db` (the role level). A cue
    whose take is missing is skipped. Nothing is limited here: the mix's limiter does that.
    """
    track = np.zeros(max(total_samples, 0), dtype=np.float32)
    base = np.float32(10.0 ** (base_gain_db / 20.0))
    for cue in cues:
        take = takes.get(cue.take_id)
        if take is None or len(take.samples) == 0:
            continue
        start, sound = render_cue(cue, take, rate=rate)
        begin, end = max(start, 0), min(start + len(sound), len(track))
        if end <= begin:
            continue
        track[begin:end] += sound[begin - start : end - start] * base
    return track


def split_low(cues: Iterable[Cue]) -> tuple[list[Cue], list[Cue]]:
    """The cues of the track that goes through the whole effects bus, and those of the roles that
    keep their low end (`LOW_ROLES`), which skip its high-pass (§3.5)."""
    main: list[Cue] = []
    low: list[Cue] = []
    for cue in cues:
        (low if cue.role in LOW_ROLES else main).append(cue)
    return main, low


def raw_bytes(track: Samples) -> bytes:
    """A track as the raw input FFmpeg reads: mono 32-bit float, little-endian, no header."""
    return track.astype(np.dtype("<f4")).tobytes()


class TakeMissing(Exception):
    """A kit take's file cannot be read. The message says which."""


async def load_takes(
    storage: Storage, takes: Mapping[int, tuple[str, float]], *, rate: int = RATE
) -> dict[int, TrackTake]:
    """The samples of kit takes, by id, from `{take_id: (path, peak_s)}`: decoded to mono at
    `rate`. Raises TakeMissing when one cannot be read."""
    loaded: dict[int, TrackTake] = {}
    for take_id, (path, peak_s) in sorted(takes.items()):
        try:
            source = storage.get_path(path)
        except Exception as exc:  # noqa: BLE001 - any storage refusal names the take
            raise TakeMissing(f"Kit take {take_id} has no file: {exc}") from exc
        if not source.is_file():
            raise TakeMissing(f"Kit take {take_id}'s file is gone.")
        raw = await ffmpeg.decode_mono_float(source, rate, max_seconds=MAX_TAKE_S)
        if raw is None:
            raise TakeMissing(f"Kit take {take_id}'s file could not be decoded.")
        loaded[take_id] = TrackTake(samples=to_samples(raw), peak_s=peak_s)
    return loaded
