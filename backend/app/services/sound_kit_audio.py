"""Cutting a generated file into the sound kit's takes, and the facts of a take (SND-004).

Pure numpy, no I/O. The samples are mono float32, decoded by `ffmpeg.decode_mono_float` at
ANALYSIS_RATE. Times are in seconds from the start of the samples given.

**Finding the hits.** A file asked for "a sequence of separate hits with silence between them"
is read on an RMS envelope of 5 ms frames:

1. A frame is silent when it is SILENCE_BELOW_LOUDEST_DB under the loudest frame of the file
   (never above SILENCE_FLOOR_DB), so a quiet file and a loud one are cut alike.
2. The sounding runs between silences are found, and runs less than MERGE_GAP_S apart are one
   run (a crackle inside a swish is not two hits).
3. A run whose loudest frame is QUIET_RUN_BELOW_DB under the file's loudest is noise: dropped.
4. For a role with sharp hits (`split_onsets`), a run where a second hit starts before the first
   has died away (dings that ring into each other) is split there: where the level jumps
   ONSET_RISE_DB within ONSET_LOOKBACK_S, close to the run's loudest, at least ONSET_MIN_GAP_S
   after the last start. A split never leaves a part shorter than the role's shortest take. A
   swish (its own swells are not new hits) and a texture are never split.
5. Each hit starts LEAD_IN_S before its first sounding frame and ends TAIL_S after its last (or
   just before the next hit), and is capped at the role's longest length. Hits shorter than the
   role's shortest length are dropped, and at most MAX_HITS of the loudest are kept.

The facts of a take are what the checks of `sound_kit_checks` read.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Final

import numpy as np
from numpy.typing import NDArray

from app.services import audio_analysis
from app.services.sound_kit_roles import KitRole

Samples = NDArray[np.float32]

ANALYSIS_RATE: Final = audio_analysis.SAMPLE_RATE
# The longest file that is read, in seconds (Stable Audio 3 makes up to 285 s).
MAX_SOURCE_S: Final = 300.0

FRAME_S: Final = 0.005
SILENCE_BELOW_LOUDEST_DB: Final = 45.0
SILENCE_FLOOR_DB: Final = -70.0
MERGE_GAP_S: Final = 0.04
QUIET_RUN_BELOW_DB: Final = 30.0
ONSET_RISE_DB: Final = 6.0
ONSET_LOOKBACK_S: Final = 0.03
ONSET_WITHIN_DB: Final = 20.0
ONSET_MIN_GAP_S: Final = 0.08
LEAD_IN_S: Final = 0.004
TAIL_S: Final = 0.03
MAX_HITS: Final = 12

# Below this sample peak the samples are digital silence (-100 dBFS).
SILENT_PEAK: Final = 1e-5
# The loudest moment of a take is the middle of its loudest window this long.
PEAK_WINDOW_S: Final = 0.01
# A take starts at its first sample within this of its loudest sample.
START_BELOW_PEAK_DB: Final = 40.0
# The level of the end of a take: the RMS of its last part this long.
ENDING_WINDOW_S: Final = 0.02
# A second hit: after the level fell SECOND_HIT_DROP_DB under the take's loudest frame, it rises
# again to within SECOND_HIT_WITHIN_DB of it.
SECOND_HIT_DROP_DB: Final = 12.0
SECOND_HIT_WITHIN_DB: Final = 6.0

# The level every take is brought to: its highest momentary loudness (400 ms window), so a 20 ms
# tick and a 3 s texture are measured the same way. Kept takes of one role then play at matched
# loudness, and the plan's level per role (SND-006) is an offset from this.
KIT_LEVEL_LUFS: Final = -26.0
# The gain never takes the true peak above this.
PEAK_CEILING_DBTP: Final = -1.0
# Nor is a take raised by more than this, which would mostly raise its noise.
MAX_GAIN_DB: Final = 30.0

# The fades of every stored take: they take the click out of the cut.
FADE_IN_S: Final = 0.002
FADE_OUT_S: Final = 0.02


@dataclass(frozen=True)
class Hit:
    start_s: float
    end_s: float

    @property
    def duration_s(self) -> float:
        return self.end_s - self.start_s


def to_samples(raw: bytes) -> Samples:
    """The samples of `ffmpeg.decode_mono_float`'s answer."""
    usable = len(raw) - len(raw) % 4
    return np.frombuffer(raw[:usable], dtype="<f4").astype(np.float32)


def _frame_samples(rate: int) -> int:
    return max(1, round(rate * FRAME_S))


def _envelope_db(samples: Samples, frame: int) -> NDArray[np.float64]:
    """The level of each frame, in dBFS (RMS). A last part shorter than a frame is one frame."""
    count = math.ceil(len(samples) / frame)
    padded = np.zeros(count * frame, dtype=np.float64)
    padded[: len(samples)] = samples
    power = np.mean(padded.reshape(count, frame) ** 2, axis=1)
    return 10 * np.log10(np.maximum(power, 1e-12))


def _runs(mask: NDArray[np.bool_]) -> list[tuple[int, int]]:
    """The (first, end) frame indexes of each run of True values; `end` is one past the last."""
    padded = np.concatenate(([False], mask, [False])).astype(np.int8)
    changes = np.flatnonzero(np.diff(padded))
    return [(int(a), int(b)) for a, b in zip(changes[::2], changes[1::2], strict=True)]


def _merged(runs: list[tuple[int, int]], gap: int) -> list[tuple[int, int]]:
    merged: list[tuple[int, int]] = []
    for first, end in runs:
        if merged and first - merged[-1][1] < gap:
            merged[-1] = (merged[-1][0], end)
        else:
            merged.append((first, end))
    return merged


def _onsets(envelope: NDArray[np.float64], first: int, end: int, frame_s: float) -> list[int]:
    """The frames inside the run `first .. end` where a new hit starts (not the run's start)."""
    look = max(1, round(ONSET_LOOKBACK_S / frame_s))
    gap = max(1, round(ONSET_MIN_GAP_S / frame_s))
    loudest = float(envelope[first:end].max())
    starts: list[int] = []
    last = first
    for index in range(first + 1, end):
        if index - last < gap:
            continue
        window = envelope[max(first, index - look) : index]
        lowest = int(np.argmin(window)) + max(first, index - look)
        level = float(envelope[index])
        if level - float(envelope[lowest]) >= ONSET_RISE_DB and level >= loudest - ONSET_WITHIN_DB:
            start = lowest + 1
            if start - last >= gap:
                starts.append(start)
                last = start
    return starts


def _splits(
    envelope: NDArray[np.float64], first: int, end: int, frame_s: float, role: KitRole
) -> list[int]:
    """The onsets of a run to split it at, leaving no part shorter than the role's shortest."""
    shortest = math.ceil(role.min_s / frame_s)
    splits: list[int] = []
    last = first
    for onset in _onsets(envelope, first, end, frame_s):
        if onset - last >= shortest and end - onset >= shortest:
            splits.append(onset)
            last = onset
    return splits


def find_hits(samples: Samples, rate: int, role: KitRole) -> list[Hit]:
    """The takes to cut out of a file for `role`, in time order. Empty for silence."""
    if len(samples) == 0 or float(np.max(np.abs(samples))) < SILENT_PEAK:
        return []
    frame = _frame_samples(rate)
    frame_s = frame / rate
    envelope = _envelope_db(samples, frame)
    loudest = float(envelope.max())
    threshold = max(loudest - SILENCE_BELOW_LOUDEST_DB, SILENCE_FLOOR_DB)

    runs = _merged(_runs(envelope > threshold), max(1, round(MERGE_GAP_S / frame_s)))
    runs = [(a, b) for a, b in runs if float(envelope[a:b].max()) >= loudest - QUIET_RUN_BELOW_DB]

    total_s = len(samples) / rate
    found: list[tuple[Hit, float]] = []
    for first, end in runs:
        cuts = _splits(envelope, first, end, frame_s, role) if role.split_onsets else []
        bounds = [first, *cuts, end]
        for index in range(len(bounds) - 1):
            start_frame, end_frame = bounds[index], bounds[index + 1]
            is_last = index == len(bounds) - 2
            start_s = max(0.0, start_frame * frame_s - LEAD_IN_S)
            end_s = end_frame * frame_s + (TAIL_S if is_last else -LEAD_IN_S)
            end_s = min(end_s, total_s, start_s + role.max_s)
            if end_s - start_s < role.min_s:
                continue
            level = float(envelope[start_frame:end_frame].max())
            found.append((Hit(round(start_s, 4), round(end_s, 4)), level))

    if len(found) > MAX_HITS:
        found = sorted(found, key=lambda pair: -pair[1])[:MAX_HITS]
    return sorted((hit for hit, _level in found), key=lambda hit: hit.start_s)


def slice_of(samples: Samples, rate: int, hit: Hit) -> Samples:
    """The samples of one hit."""
    return samples[round(hit.start_s * rate) : round(hit.end_s * rate)]


def _db(power: float) -> float:
    return 10 * math.log10(max(power, 1e-12))


def take_facts(samples: Samples, rate: int) -> dict[str, Any]:
    """What the checks read about one take, measured on its samples before any fade or gain:

    - `duration_s`;
    - `silent`: True when there is nothing to hear (the other facts are then missing);
    - `peak_s`: the middle of its loudest 10 ms, the moment that lands on the frame;
    - `leading_silence_s`: the time before its first sample within 40 dB of its loudest;
    - `attack_s`: the time from that first sample to `peak_s`;
    - `peak_share`: `peak_s` as a share of the length (0 at the start, 1 at the end);
    - `ending_drop_db`: how far its last 20 ms are under its loudest 10 ms;
    - `second_hit`: True when the level falls well away and comes back close to its loudest.
    """
    duration = len(samples) / rate
    facts: dict[str, Any] = {"duration_s": round(duration, 4)}
    if len(samples) == 0 or float(np.max(np.abs(samples))) < SILENT_PEAK:
        facts["silent"] = True
        return facts
    facts["silent"] = False

    power = samples.astype(np.float64) ** 2
    window = min(len(power), max(1, round(PEAK_WINDOW_S * rate)))
    sums = np.concatenate(([0.0], np.cumsum(power)))
    means = (sums[window:] - sums[:-window]) / window
    loudest_index = int(np.argmax(means))
    peak_s = (loudest_index + window / 2) / rate
    loudest_db = _db(float(means[loudest_index]))

    magnitude = np.abs(samples)
    floor = float(magnitude.max()) * 10 ** (-START_BELOW_PEAK_DB / 20)
    leading_s = int(np.argmax(magnitude >= floor)) / rate

    ending = min(len(power), max(1, round(ENDING_WINDOW_S * rate)))
    ending_db = _db(float(np.mean(power[-ending:])))

    envelope = _envelope_db(samples, _frame_samples(rate))
    top = int(np.argmax(envelope))
    top_db = float(envelope[top])
    fell = False
    second_hit = False
    for level in envelope[top:]:
        if level <= top_db - SECOND_HIT_DROP_DB:
            fell = True
        elif fell and level >= top_db - SECOND_HIT_WITHIN_DB:
            second_hit = True
            break

    facts.update(
        {
            "peak_s": round(peak_s, 4),
            "leading_silence_s": round(leading_s, 4),
            "attack_s": round(max(0.0, peak_s - leading_s), 4),
            "peak_share": round(peak_s / duration, 3) if duration > 0 else 0.0,
            "ending_drop_db": round(loudest_db - ending_db, 1),
            "second_hit": second_hit,
        }
    )
    return facts


@dataclass(frozen=True)
class LevelGain:
    # The gain that brings the take to KIT_LEVEL_LUFS.
    wanted_db: float
    # The gain applied: `wanted_db`, held back by the peak ceiling and MAX_GAIN_DB.
    gain_db: float
    # What held it back: "peak" (it would clip), "gain" (MAX_GAIN_DB), or None.
    limited_by: str | None = None

    @property
    def shortfall_db(self) -> float:
        """How far under the kit level the take stays."""
        return max(0.0, self.wanted_db - self.gain_db)


def level_gain(momentary_max_lufs: float, true_peak_dbtp: float | None) -> LevelGain:
    """The gain for a take whose highest momentary loudness is `momentary_max_lufs`."""
    wanted = KIT_LEVEL_LUFS - momentary_max_lufs
    gain, limited_by = wanted, None
    if true_peak_dbtp is not None and PEAK_CEILING_DBTP - true_peak_dbtp < gain:
        gain, limited_by = PEAK_CEILING_DBTP - true_peak_dbtp, "peak"
    if gain > MAX_GAIN_DB:
        gain, limited_by = MAX_GAIN_DB, "gain"
    return LevelGain(wanted_db=round(wanted, 2), gain_db=round(gain, 2), limited_by=limited_by)
