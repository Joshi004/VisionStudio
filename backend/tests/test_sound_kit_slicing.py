"""Cutting a generated file into the sound kit's takes, and the facts of a take (SND-004,
`services/sound_kit_audio.py`). Synthetic signals at the analysis rate; no I/O.
"""

from __future__ import annotations

import numpy as np
import pytest

from app.services import sound_kit_audio as audio
from app.services import sound_kit_roles as roles
from app.services.sound_kit_audio import Hit, Samples

RATE = audio.ANALYSIS_RATE
FRAME_S = round(RATE * audio.FRAME_S) / RATE


def _silence(seconds: float) -> Samples:
    return np.zeros(round(seconds * RATE), dtype=np.float32)


def _burst(
    seconds: float, *, freq: float = 1500.0, decay: float = 30.0, amp: float = 0.5
) -> Samples:
    """A hit: a tone that starts at full strength and dies away."""
    t = np.arange(round(seconds * RATE)) / RATE
    return (amp * np.sin(2 * np.pi * freq * t) * np.exp(-decay * t)).astype(np.float32)


def _place(total_s: float, parts: list[tuple[float, Samples]]) -> Samples:
    signal = _silence(total_s)
    for at_s, part in parts:
        start = round(at_s * RATE)
        signal[start : start + len(part)] += part[: len(signal) - start]
    return signal


def _sounding_end_s(samples: Samples, hit: Hit) -> float:
    """The end of the last frame of the hit that is within 45 dB of the file's loudest frame."""
    frame = round(RATE * audio.FRAME_S)
    count = len(samples) // frame
    power = np.mean(samples[: count * frame].astype(np.float64).reshape(count, frame) ** 2, axis=1)
    level = 10 * np.log10(np.maximum(power, 1e-12))
    loud = level > level.max() - audio.SILENCE_BELOW_LOUDEST_DB
    first, last = round(hit.start_s / FRAME_S), round(hit.end_s / FRAME_S)
    sounding = np.flatnonzero(loud[first:last])
    return (first + int(sounding[-1]) + 1) * FRAME_S


def test_separate_hits_give_one_take_each() -> None:
    starts = [0.3, 0.9, 1.5, 2.1, 2.7]
    signal = _place(
        3.5,
        [(at, _burst(0.4, freq=1200 + 100 * i, amp=0.2 + 0.1 * i)) for i, at in enumerate(starts)],
    )
    hits = audio.find_hits(signal, RATE, roles.get("pop"))
    assert len(hits) == len(starts)
    for hit, at in zip(hits, starts, strict=True):
        # Each take starts at its hit, with only the short lead-in before it.
        assert 0 <= at - hit.start_s <= audio.LEAD_IN_S + FRAME_S
        # And has no long silence at its end.
        assert hit.end_s - _sounding_end_s(signal, hit) <= audio.TAIL_S + FRAME_S


def test_hits_that_ring_into_each_other_are_split_at_each_strike() -> None:
    strikes = [0.2, 0.7, 1.2, 1.7]
    signal = _place(3.0, [(at, _burst(1.5, freq=880.0, decay=2.0, amp=0.25)) for at in strikes])
    hits = audio.find_hits(signal, RATE, roles.get("ding"))
    assert len(hits) == len(strikes)
    for hit, at in zip(hits, strikes, strict=True):
        assert abs(hit.start_s + audio.LEAD_IN_S - at) <= 2 * FRAME_S
    # A split take ends where the next one starts, so no take holds two strikes.
    for first, second in zip(hits, hits[1:], strict=False):
        assert first.end_s <= second.start_s + 1e-9


def test_a_texture_is_one_take_capped_at_its_longest() -> None:
    rng = np.random.default_rng(3)
    noise = (rng.standard_normal(round(10.0 * RATE)) * 0.1).astype(np.float32)
    # Swells that would look like new hits to a hit role.
    t = np.arange(len(noise)) / RATE
    noise *= (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t)).astype(np.float32)
    role = roles.get("draw")
    hits = audio.find_hits(noise, RATE, role)
    assert len(hits) == 1
    assert hits[0].start_s == 0.0
    assert hits[0].duration_s == pytest.approx(role.max_s, abs=1e-3)


def test_a_fluttering_whoosh_is_one_swish() -> None:
    # A whoosh whose level wobbles by 10 dB within 30 ms, many times: these are not new hits.
    rng = np.random.default_rng(5)
    t = np.arange(round(1.0 * RATE)) / RATE
    swell = np.sin(np.pi * t / t[-1]) * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 9 * t)))
    whoosh = (0.2 * swell * rng.standard_normal(len(t))).astype(np.float32)
    signal = _place(1.6, [(0.3, whoosh)])
    hits = audio.find_hits(signal, RATE, roles.get("swish"))
    assert len(hits) == 1
    assert hits[0].duration_s > 0.8


def test_a_split_never_leaves_a_part_too_short() -> None:
    # Two strikes 0.12 s apart: a ding is at least 0.2 s, so they stay one take.
    signal = _place(2.0, [(0.2, _burst(1.0, decay=3.0)), (0.32, _burst(1.0, decay=3.0))])
    assert len(audio.find_hits(signal, RATE, roles.get("ding"))) == 1


def test_a_quiet_noise_is_not_a_hit() -> None:
    signal = _place(2.0, [(0.2, _burst(0.4)), (1.2, _burst(0.4, amp=0.5 * 10 ** (-35 / 20)))])
    hits = audio.find_hits(signal, RATE, roles.get("pop"))
    assert len(hits) == 1
    assert hits[0].start_s < 0.2


def test_silence_has_no_hits() -> None:
    assert audio.find_hits(_silence(2.0), RATE, roles.get("pop")) == []
    assert audio.find_hits(np.zeros(0, dtype=np.float32), RATE, roles.get("pop")) == []


def test_hits_shorter_than_the_role_allows_are_dropped() -> None:
    # 20 ms clicks are too short for a ding (at least 0.2 s) but fine for a tick.
    clicks = _place(2.0, [(0.2 + 0.4 * i, _burst(0.02, decay=200.0)) for i in range(4)])
    assert audio.find_hits(clicks, RATE, roles.get("ding")) == []
    assert len(audio.find_hits(clicks, RATE, roles.get("tick"))) == 4


def test_at_most_max_hits_of_the_loudest_are_kept() -> None:
    count = audio.MAX_HITS + 4
    parts = [(0.1 + 0.3 * i, _burst(0.1, decay=60.0, amp=0.05 + 0.03 * i)) for i in range(count)]
    signal = _place(0.3 * count + 0.5, parts)
    hits = audio.find_hits(signal, RATE, roles.get("tick"))
    assert len(hits) == audio.MAX_HITS
    # The quietest (the first ones) went; the rest stay in time order.
    assert hits[0].start_s > parts[3][0]
    assert [hit.start_s for hit in hits] == sorted(hit.start_s for hit in hits)


def test_the_facts_of_a_sharp_hit() -> None:
    lead = 0.004
    take = np.concatenate([_silence(lead), _burst(0.3, decay=40.0)])
    facts = audio.take_facts(take, RATE)
    assert facts["silent"] is False
    assert facts["leading_silence_s"] == pytest.approx(lead, abs=0.001)
    assert facts["peak_s"] < 0.02
    assert facts["attack_s"] < 0.015
    assert facts["ending_drop_db"] > 40
    assert facts["second_hit"] is False


def test_a_second_hit_is_seen() -> None:
    take = _place(0.6, [(0.0, _burst(0.25, decay=40.0)), (0.3, _burst(0.25, decay=40.0))])
    assert audio.take_facts(take, RATE)["second_hit"] is True


def test_a_rising_sound_peaks_late() -> None:
    t = np.arange(round(2.0 * RATE)) / RATE
    rise = (0.4 * (t / t[-1]) ** 2 * np.sin(2 * np.pi * 500 * t)).astype(np.float32)
    facts = audio.take_facts(rise, RATE)
    assert facts["peak_share"] > 0.9


def test_silent_samples_have_no_facts() -> None:
    assert audio.take_facts(_silence(0.2), RATE) == {"duration_s": 0.2, "silent": True}


@pytest.mark.parametrize(
    ("momentary", "true_peak", "gain", "shortfall", "limited_by"),
    [
        (-30.0, -14.0, 4.0, 0.0, None),  # raised to the kit level
        (-20.0, -3.0, -6.0, 0.0, None),  # lowered to it
        (-30.0, -2.0, 1.0, 3.0, "peak"),  # held back by the peak ceiling (-1 dBTP)
        (-70.0, -60.0, audio.MAX_GAIN_DB, 14.0, "gain"),  # held back by the largest gain
    ],
)
def test_the_level_gain(
    momentary: float, true_peak: float, gain: float, shortfall: float, limited_by: str | None
) -> None:
    result = audio.level_gain(momentary, true_peak)
    assert result.gain_db == pytest.approx(gain)
    assert result.shortfall_db == pytest.approx(shortfall)
    assert result.limited_by == limited_by
