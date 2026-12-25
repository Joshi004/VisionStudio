"""The effects track of a sound plan (SND-006, `services/graphic_sound_track.py`): placing,
pitching, fitting, fading and shaping each cue, on made-up takes. Pure numpy, no files.
"""

from __future__ import annotations

import numpy as np
import pytest

from app.services.graphic_sound_plan import Cue, Fit
from app.services.graphic_sound_track import RATE, TrackTake, build_track, render_cue


def cue(
    at_s: float,
    fit: Fit | None = None,
    *,
    take_id: int = 1,
    gain_db: float = 0.0,
    cents: float = 0.0,
) -> Cue:
    return Cue(
        at_s=at_s,
        role="pop",
        take_id=take_id,
        gain_db=gain_db,
        cents=cents,
        fit=fit or Fit("peak"),
        event=0,
        part="main",
    )


def impulse(length_s: float, peak_s: float) -> TrackTake:
    samples = np.zeros(int(round(length_s * RATE)), dtype=np.float32)
    samples[int(round(peak_s * RATE))] = 1.0
    return TrackTake(samples=samples, peak_s=peak_s)


def constant(length_s: float, value: float = 0.5) -> TrackTake:
    return TrackTake(
        samples=np.full(int(round(length_s * RATE)), value, dtype=np.float32), peak_s=0.0
    )


def test_the_peak_lands_on_the_cue_time_to_the_sample() -> None:
    track = build_track([cue(0.5)], {1: impulse(0.2, 0.05)}, total_samples=RATE, base_gain_db=0.0)
    assert int(np.argmax(track)) == int(round(0.5 * RATE))
    assert track.max() == pytest.approx(1.0)


def test_a_pitched_take_is_shorter_and_its_peak_still_lands() -> None:
    take = impulse(0.4, 0.1)
    start, sound = render_cue(cue(0.5, cents=1200), take)
    assert len(sound) == pytest.approx(len(take.samples) / 2, abs=2)
    track = build_track([cue(0.5, cents=1200)], {1: take}, total_samples=RATE, base_gain_db=0.0)
    assert abs(int(np.argmax(track)) - int(round(0.5 * RATE))) <= 1
    assert start == int(round(0.5 * RATE)) - int(round(0.05 * RATE))


def test_gain_and_base_gain_scale_the_level() -> None:
    track = build_track(
        [cue(0.5, gain_db=-6.0)], {1: impulse(0.2, 0.05)}, total_samples=RATE, base_gain_db=-6.0
    )
    assert track.max() == pytest.approx(10 ** (-12 / 20), rel=1e-4)


def test_a_longer_texture_loops_with_no_gap() -> None:
    fit = Fit("start", length_s=0.5, loop=True)
    _start, sound = render_cue(cue(0.0, fit), constant(0.2))
    assert len(sound) == int(round(0.5 * RATE))
    # Two takes of a constant crossfaded never dip: the joins hold the level.
    assert sound.min() == pytest.approx(0.5, abs=1e-3)


def test_a_shorter_texture_is_cut_and_fades_out() -> None:
    fit = Fit("start", length_s=0.1, fade_in_s=0.03, fade_out_s=0.08)
    _start, sound = render_cue(cue(0.0, fit), constant(0.5))
    assert len(sound) == int(round(0.1 * RATE))
    assert sound[0] == pytest.approx(0.0) and sound[-1] == pytest.approx(0.0)
    assert sound.max() <= 0.5


def test_a_riser_is_cut_from_its_start_and_ends_on_its_time() -> None:
    ramp = np.linspace(0.0, 1.0, RATE, dtype=np.float32)
    take = TrackTake(samples=ramp, peak_s=0.99)
    fit = Fit("end", length_s=0.3)
    start, sound = render_cue(cue(1.0, fit), take)
    assert len(sound) == int(round(0.3 * RATE))
    assert sound[0] == pytest.approx(0.7, abs=1e-3)
    assert start + len(sound) == RATE


def test_a_swish_tail_is_cut_after_its_peak() -> None:
    fit = Fit("peak", fade_out_s=0.06, tail_s=0.3)
    take = TrackTake(samples=np.full(RATE, 0.5, dtype=np.float32), peak_s=0.2)
    _start, sound = render_cue(cue(1.0, fit), take)
    assert len(sound) == int(round(0.5 * RATE))
    assert sound[-1] == pytest.approx(0.0)


def test_the_envelope_shapes_the_level() -> None:
    fit = Fit("start", length_s=0.5, envelope=(0.3, 1.0))
    _start, sound = render_cue(cue(0.0, fit), constant(0.5, 1.0))
    assert sound[0] == pytest.approx(0.3, abs=1e-3)
    assert sound[-1] == pytest.approx(1.0, abs=1e-3)


def test_sounds_are_summed_and_cut_at_the_track_edges() -> None:
    takes = {1: constant(0.2, 0.25), 2: constant(0.2, 0.25)}
    fit = Fit("start")
    track = build_track(
        [cue(-0.1, fit), cue(0.05, fit, take_id=2), cue(0.95, fit), cue(0.0, take_id=9)],
        takes,
        total_samples=RATE,
        base_gain_db=0.0,
    )
    assert len(track) == RATE
    assert track[int(0.06 * RATE)] == pytest.approx(0.5)
    assert track[-1] == pytest.approx(0.25)


def test_two_builds_are_the_same_byte_for_byte() -> None:
    rng = np.random.default_rng(3)
    takes = {
        i: TrackTake(samples=rng.standard_normal(RATE // 4).astype(np.float32), peak_s=0.05)
        for i in range(1, 4)
    }
    cues = [
        cue(0.1 * i, take_id=1 + i % 3, cents=37.5 * (i % 5 - 2), gain_db=-0.5 * i)
        for i in range(10)
    ]
    first = build_track(cues, takes, total_samples=RATE * 2, base_gain_db=-4.0)
    second = build_track(cues, takes, total_samples=RATE * 2, base_gain_db=-4.0)
    assert first.tobytes() == second.tobytes()
