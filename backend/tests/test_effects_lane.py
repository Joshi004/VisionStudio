"""The sound effects lane mixed like the music (SND-001): its filters, the duck windows the plan
records, their move in a scene render, how the render job reads them, and the out-of-date reason.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from app.jobs import render_story
from app.services import render_commands, story_render_plan, story_renders
from app.services.story_render_plan import SoundEffectSource, SoundEffectTakeSource

RATE = render_commands.SAMPLE_RATE
FPS = 24


def _sound(start_sample: int = 0, length: int = 4800) -> render_commands.LaneSound:
    return render_commands.LaneSound(
        path=Path("/tmp/effect.wav"),
        channels=2,
        start_sample=start_sample,
        in_sample=0,
        length_samples=length,
        gain_db=-3.0,
        fade_in_samples=240,
        fade_in_shape="linear",
        fade_out_samples=240,
        fade_out_shape="linear",
    )


def _graph(args: list[str]) -> str:
    return args[args.index("-filter_complex") + 1]


def _bus(windows: list[tuple[float, float]]) -> list[str]:
    return render_commands.effects_bus_filters(
        windows,
        story_render_plan.SOUND_EFFECT_DUCK_DB,
        story_render_plan.SOUND_EFFECT_DUCK_RAMP_S,
        highpass_hz=story_render_plan.SOUND_EFFECT_HIGHPASS_HZ,
        presence_hz=story_render_plan.SOUND_EFFECT_PRESENCE_HZ,
        presence_width_oct=story_render_plan.SOUND_EFFECT_PRESENCE_WIDTH_OCT,
        presence_db=story_render_plan.SOUND_EFFECT_PRESENCE_DB,
    )


# --- render_commands ------------------------------------------------------------------------


def test_bus_filters_in_order() -> None:
    filters = _bus([(1.0, 2.5)])
    assert filters[0] == "highpass=f=90.0:poles=2"
    assert filters[1] == "equalizer=f=3000.0:t=o:w=1.000:g=-3.00"
    assert filters[2].startswith("volume='1-")
    assert filters[2].endswith(":eval=frame")
    assert len(filters) == 3


def test_bus_without_windows_has_no_duck() -> None:
    filters = _bus([])
    assert len(filters) == 2
    assert not any(step.startswith("volume=") for step in filters)


def test_bus_of_an_old_timeline_is_empty() -> None:
    assert (
        render_commands.effects_bus_filters(
            (),
            0.0,
            0.0,
            highpass_hz=None,
            presence_hz=None,
            presence_width_oct=None,
            presence_db=None,
        )
        == []
    )


@pytest.mark.parametrize("count", [1, 3])
def test_lane_without_bus_is_unchanged(count: int) -> None:
    sounds = [_sound(start_sample=number * RATE) for number in range(count)]
    dest = Path("/tmp/lane.wav")
    plain = render_commands.music_lane_args(sounds, dest, total_samples=10 * RATE)
    empty = render_commands.music_lane_args(sounds, dest, total_samples=10 * RATE, bus=())
    assert plain == empty
    assert _graph(plain).endswith("[lane]")
    assert "highpass" not in _graph(plain)


def test_bus_runs_after_the_mix() -> None:
    sounds = [_sound(), _sound(start_sample=RATE)]
    bus = _bus([(0.5, 1.5)])
    graph = _graph(
        render_commands.music_lane_args(
            sounds, Path("/tmp/lane.wav"), total_samples=5 * RATE, bus=bus
        )
    )
    mix = graph.index("amix=")
    assert graph.index("highpass=") > mix
    assert graph.index("equalizer=") > graph.index("highpass=")
    assert graph.endswith(bus[-1] + "[lane]")


def test_bus_on_a_single_sound() -> None:
    bus = _bus([])
    graph = _graph(
        render_commands.music_lane_args(
            [_sound()], Path("/tmp/lane.wav"), total_samples=5 * RATE, bus=bus
        )
    )
    assert "amix" not in graph
    assert graph.endswith(f"asetpts=PTS-STARTPTS,{bus[0]},{bus[1]}[lane]")


# --- story_render_plan ----------------------------------------------------------------------


def _source() -> SoundEffectSource:
    take = SoundEffectTakeSource(
        role=story_render_plan.ROLE_EVIDENCE,
        take_id=7,
        path="media/sfx/evidence.wav",
        file_exists=True,
        peak_s=0.1,
        length_s=0.5,
        lufs=-20.0,
    )
    return SoundEffectSource(level_db=-14, takes={story_render_plan.ROLE_EVIDENCE: take})


def _moment(frame: int, ref: str) -> tuple[int, int, str, str, str, str]:
    return (frame, 0, story_render_plan.ROLE_EVIDENCE, "evidence_shot", ref, "s1")


def _entry(windows: list[tuple[float, float]], window_start: int = 0) -> dict[str, Any]:
    return story_render_plan._sound_effects_entry(
        _source(),
        # Sounds at 2 s and 10 s (their loudest moment), each 0.5 s long from 0.1 s before.
        [_moment(2 * FPS, "a"), _moment(10 * FPS, "b")],
        bite_spans=(),
        fps=FPS,
        window_start=window_start,
        window_end=30 * RATE,
        placeholders=False,
        warnings=[],
        duck_windows=windows,
    )


def test_entry_keeps_only_windows_that_touch_a_sound() -> None:
    entry = _entry([(0.0, 1.0), (1.5, 3.0), (5.0, 8.0), (9.95, 12.0), (20.0, 25.0)])
    # 0 to 1 s ends more than a ramp before the first sound (1.9 s); 9.95 s starts inside the
    # second sound (9.9 to 10.4 s); 5 to 8 s and 20 to 25 s touch nothing.
    assert entry["duck"] == [[1.5, 3.0], [9.95, 12.0]]
    assert entry["duck_db"] == story_render_plan.SOUND_EFFECT_DUCK_DB
    assert entry["duck_ramp_s"] == story_render_plan.SOUND_EFFECT_DUCK_RAMP_S
    assert len(entry["entries"]) == 2


def test_entry_keeps_a_window_within_a_ramp() -> None:
    # The window ends 0.1 s before the first sound starts (1.9 s): its ramp reaches it.
    entry = _entry([(1.0, 1.8)])
    assert entry["duck"] == [[1.0, 1.8]]


def test_entry_without_windows_has_an_empty_duck() -> None:
    assert _entry([])["duck"] == []


def test_constants_carry_the_lane_mix() -> None:
    constants = story_render_plan.sound_effect_constants()
    for key, value in story_render_plan.SOUND_EFFECT_MIX_CONSTANTS.items():
        assert constants[key] == value


def _timeline_with(effects: dict[str, Any], total_frames: int) -> dict[str, Any]:
    return {
        "total_frames": total_frames,
        "shots": [],
        "narration": [],
        "voice": None,
        "music": None,
        "captions": None,
        "callouts": None,
        "sound_effects": effects,
    }


def test_shift_moves_and_cuts_the_duck() -> None:
    effects = {
        "entries": [
            {"start_sample": 11 * RATE, "length_samples": RATE // 2},
        ],
        "duck": [[4.0, 9.0], [9.5, 12.0], [14.0, 15.0]],
    }
    timeline = _timeline_with(effects, 20 * FPS)
    story_render_plan._shift_timeline(timeline, 10 * FPS, FPS)
    shifted = timeline["sound_effects"]
    assert shifted["entries"][0]["start_sample"] == RATE
    # 4 to 9 s ends before the scene, 9.5 to 12 s is cut at its start.
    assert shifted["duck"] == [[0.0, 2.0], [4.0, 5.0]]


def test_shift_of_a_key_without_duck() -> None:
    effects: dict[str, Any] = {"entries": []}
    timeline = _timeline_with(effects, 20 * FPS)
    story_render_plan._shift_timeline(timeline, 10 * FPS, FPS)
    assert timeline["sound_effects"]["duck"] == []


# --- render_story ---------------------------------------------------------------------------


def _raw_effects(**extra: Any) -> dict[str, Any]:
    # A key frozen before SND-007, with the per-project graphic sound in `entries`.
    return {
        "level_db": -14.0,
        "takes": {"graphic": 7},
        "entries": [
            {
                "id": "graphic_shot:s1/a",
                "role": "graphic",
                "path": "media/sfx/graphic.wav",
                "start_sample": RATE,
                "in_sample": 0,
                "length_samples": RATE // 2,
                "gain_db": -2.0,
                "fade_in": {"samples": 240, "shape": "linear"},
                "fade_out": {"samples": 240, "shape": "linear"},
            }
        ],
        "skipped": [],
        **extra,
    }


def test_parse_an_old_key_has_no_lane_mix() -> None:
    parsed = render_story._parse_sound_effects(_raw_effects(), 10 * RATE, {})
    assert parsed is not None
    assert parsed.duck == ()
    assert parsed.duck_db == 0.0
    assert parsed.highpass_hz is None
    assert parsed.presence_db is None


def test_parse_reads_the_lane_mix() -> None:
    parsed = render_story._parse_sound_effects(
        _raw_effects(duck=[[0.5, 2.0]], duck_db=-4.0, duck_ramp_s=0.15),
        10 * RATE,
        story_render_plan.sound_effect_constants(),
    )
    assert parsed is not None
    assert parsed.duck == ((0.5, 2.0),)
    assert parsed.duck_db == -4.0
    assert parsed.duck_ramp_s == 0.15
    assert parsed.highpass_hz == story_render_plan.SOUND_EFFECT_HIGHPASS_HZ
    assert parsed.presence_db == story_render_plan.SOUND_EFFECT_PRESENCE_DB


@pytest.mark.parametrize(
    "extra",
    [
        {"duck": "not windows"},
        {"duck": [[0.5]]},
        {"duck": [[0.5, 2.0]]},  # windows without a depth
        {"duck": [[0.5, 2.0]], "duck_db": 3.0, "duck_ramp_s": 0.15},
        {"duck": [[0.5, 2.0]], "duck_db": -4.0, "duck_ramp_s": 0.0},
        {"duck": [], "duck_db": "loud"},
    ],
)
def test_parse_refuses_a_malformed_lane_mix(extra: dict[str, Any]) -> None:
    with pytest.raises(render_story.RenderFailed):
        render_story._parse_sound_effects(_raw_effects(**extra), 10 * RATE, {})


def test_parse_refuses_a_malformed_constant() -> None:
    with pytest.raises(render_story.RenderFailed):
        render_story._parse_sound_effects(
            _raw_effects(), 10 * RATE, {"sound_effect_highpass_hz": "high"}
        )


# --- story_renders --------------------------------------------------------------------------

_REASON = "The mix of the sound effects changed since this video was made."


def _recorded(constants: dict[str, Any]) -> dict[str, Any]:
    return {
        "sound_effects": {"level_db": -14.0, "takes": {"evidence": 7}},
        "constants": constants,
    }


def test_render_with_the_current_mix_is_current() -> None:
    reasons = story_renders.sound_effect_reasons(
        _recorded(story_render_plan.sound_effect_constants()), _source()
    )
    assert reasons == []


def test_render_before_snd_001_is_out_of_date() -> None:
    reasons = story_renders.sound_effect_reasons(
        _recorded({"sound_effect_min_spacing_s": 1.5, "sound_effect_fade_s": 0.005}), _source()
    )
    assert reasons == [_REASON]


def test_render_with_another_duck_is_out_of_date() -> None:
    constants = {**story_render_plan.sound_effect_constants(), "sound_effect_duck_db": -6.0}
    assert story_renders.sound_effect_reasons(_recorded(constants), _source()) == [_REASON]
