"""The graphics' sounds in the real render (SND-007, `Graphic_sound_implementation_phases.md`):
where each graphic is heard on the story, the planned cues the timeline records, how a scene
render matches the full render, how the render job reads the cues and builds their tracks, and
when a render is out of date.
"""

from __future__ import annotations

import hashlib
import shutil
import subprocess
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from app.jobs import render_story
from app.services import graphic_motion_events, render_commands, story_render_plan, story_renders
from app.services import graphic_sound_plan as plan
from app.services.storage import Storage
from app.services.story_render_plan import (
    GraphicSource,
    KitTakeSource,
    RenderPlanError,
    SoundEffectSource,
    SoundEffectTakeSource,
)

RATE = render_commands.SAMPLE_RATE
FPS = 24

needs_ffmpeg = pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="needs ffmpeg")


def _event(kind: str, sync: int, *, sig: float = 0.05, label: str = "card") -> dict[str, Any]:
    return {
        "kind": kind,
        "family": graphic_motion_events.FAMILIES[kind],
        "sync": sync,
        "start": sync,
        "end": sync,
        "box": [100, 100, 400, 400],
        "sig": sig,
        "label": label,
        "facts": {},
        "loop": False,
        "beat": None,
        "group": None,
        "group_index": None,
    }


def _motion(*events: dict[str, Any]) -> dict[str, Any]:
    return {"fps": FPS, "frames": 480, "width": 1920, "height": 1080, "events": list(events)}


def _graphic(graphic_id: int, *events: dict[str, Any], traced: bool = True) -> GraphicSource:
    return GraphicSource(
        graphic_id=graphic_id,
        engine="generated_component",
        attempt=1,
        path=f"1/{graphic_id}.mp4",
        frame_count=480,
        file_exists=True,
        motion=_motion(*events) if traced else None,
        events_version=graphic_motion_events.EVENTS_VERSION if traced else None,
    )


def _scene(*graphics: GraphicSource | None, overlays: tuple[Any, ...] = ()) -> Any:
    return SimpleNamespace(
        shots=[SimpleNamespace(graphic=graphic) for graphic in graphics],
        overlays=list(overlays),
    )


def _shot(scene: str, shot: str, start_frame: int, frames: int, graphic_id: int) -> dict[str, Any]:
    return {
        "scene_id": scene,
        "shot_id": shot,
        "start_frame": start_frame,
        "frames": frames,
        "graphic": {"id": graphic_id, "engine": "generated_component", "attempt": 1},
    }


def _overlay(
    scene: str, overlay: str, start_frame: int, frames: int, graphic_id: int, **extra: Any
) -> dict[str, Any]:
    return {
        "id": f"{scene}/{overlay}",
        "scene_id": scene,
        "start_frame": start_frame,
        "frames": frames,
        "graphic_id": graphic_id,
        **extra,
    }


def _kit(roles: tuple[str, ...] = plan.ROLES) -> dict[str, tuple[KitTakeSource, ...]]:
    return {
        role: tuple(
            KitTakeSource(
                take_id=100 * index + n,
                role=role,
                path=f"kit/{role}{n}.flac",
                peak_s=0.01,
                length_s=0.3,
            )
            for n in range(1, 4)
        )
        for index, role in enumerate(roles)
    }


def _source(kit: dict[str, tuple[KitTakeSource, ...]] | None = None) -> SoundEffectSource:
    return SoundEffectSource(
        level_db=-14,
        takes={},
        kit=_kit() if kit is None else kit,
        kit_signature="k1",
        base_gain_db=-4.0,
        project_id=5,
    )


def _entry(
    placements: list[story_render_plan.GraphicPlacement],
    *,
    source: SoundEffectSource | None = None,
    bites: tuple[tuple[int, int], ...] = (),
    window: tuple[int, int] = (0, 60 * RATE),
    placeholders: bool = False,
    warnings: list[dict[str, Any]] | None = None,
    windows: tuple[tuple[float, float], ...] = (),
    moments: list[Any] | None = None,
) -> dict[str, Any]:
    return story_render_plan._sound_effects_entry(
        source or _source(),
        moments or [],
        bite_spans=bites,
        fps=FPS,
        window_start=window[0],
        window_end=window[1],
        placeholders=placeholders,
        warnings=[] if warnings is None else warnings,
        placements=placements,
        duck_windows=windows,
    )


# --- Where each graphic is heard -----------------------------------------------------------------


def test_a_graphic_shots_cues_are_offset_to_its_place() -> None:
    graphic = _graphic(11, _event("pop", 24))
    placements = story_render_plan.graphic_placements(
        [_scene(graphic)], [_shot("s1", "a", 10 * FPS, 5 * FPS, 11)], [], FPS
    )
    (cue,) = _entry(placements)["cues"]
    assert cue["at_sample"] == round((11.0 - plan.CUE_LEAD_S) * RATE)
    assert cue["graphic_id"] == 11 and cue["event"] == 0 and cue["part"] == "main"
    assert cue["ref"] == "s1/a" and cue["id"] == "cue:s1/a:0:main:0"
    assert cue["path"] == f"kit/{cue['role']}{cue['take_id'] % 100}.flac"
    assert cue["fit"]["anchor"] == "peak"


def test_an_overlays_full_drawing_is_heard_while_it_shows() -> None:
    # The panel drawing and the full drawing each pop at their 1 s and 3 s; the full drawing
    # shows from 2 s to 4 s of the overlay.
    panel = _graphic(21, _event("pop", 24, label="p1"), _event("pop", 72, label="p3"))
    full = _graphic(22, _event("pop", 24, label="f1"), _event("pop", 72, label="f3"))
    overlay_source = SimpleNamespace(graphic=panel, full=full)
    pieces = [
        {"start_frame": 0, "frames": 48, "layout": "split"},
        {"start_frame": 48, "frames": 48, "layout": "graphic_alone", "variant": "full"},
    ]
    entry = _overlay("s1", "o1", 0, 96, 21, pieces=pieces, full={"graphic_id": 22})
    placements = story_render_plan.graphic_placements(
        [_scene(overlays=(overlay_source,))], [], [entry], FPS
    )
    assert [p.ref for p in placements] == ["s1/o1", "s1/o1#full"]
    heard = {(c["graphic_id"], c["event"]) for c in _entry(placements)["cues"]}
    assert heard == {(21, 0), (22, 1)}


def test_a_graphic_shot_under_a_full_screen_overlay_is_not_heard() -> None:
    shot_graphic = _graphic(31, _event("pop", 24), _event("pop", 96))
    overlay_graphic = _graphic(32, traced=True)
    scenes = [_scene(shot_graphic, overlays=(SimpleNamespace(graphic=overlay_graphic, full=None),))]
    shots = [_shot("s1", "a", 0, 6 * FPS, 31)]
    covering = _overlay("s1", "o1", 3 * FPS, 2 * FPS, 32)
    placements = story_render_plan.graphic_placements(scenes, shots, [covering], FPS)
    heard = {(c["graphic_id"], c["event"]) for c in _entry(placements)["cues"]}
    # The pop at 4 s is under the overlay (3 to 5 s); the one at 1 s is heard.
    assert heard == {(31, 0)}
    split = _overlay("s1", "o1", 3 * FPS, 2 * FPS, 32, split=True)
    placements = story_render_plan.graphic_placements(scenes, shots, [split], FPS)
    heard = {(c["graphic_id"], c["event"]) for c in _entry(placements)["cues"]}
    assert heard == {(31, 0), (31, 1)}


def test_an_untraced_graphic_gets_one_tick_on_its_first_frame() -> None:
    placements = story_render_plan.graphic_placements(
        [_scene(_graphic(41, traced=False))], [_shot("s1", "a", 2 * FPS, 3 * FPS, 41)], [], FPS
    )
    entry = _entry(placements)
    (cue,) = entry["cues"]
    assert cue["part"] == "fallback" and cue["event"] == -1 and cue["role"] == "tick"
    assert cue["at_sample"] == 2 * RATE
    assert entry["graphic"]["fallback_ticks"] == 1
    assert entry["graphic"]["events"] == {"41": None}


def test_nothing_sounds_inside_a_sound_bite() -> None:
    graphic = _graphic(51, _event("pop", 24), _event("pop", 96))
    placements = story_render_plan.graphic_placements(
        [_scene(graphic)], [_shot("s1", "a", 0, 6 * FPS, 51)], [], FPS
    )
    entry = _entry(placements, bites=((3500, 4500),))
    assert [c["event"] for c in entry["cues"]] == [0]
    assert entry["graphic"]["silent"] == {"sound_bite": 1}


# --- The timeline's record ----------------------------------------------------------------------


def test_the_record_says_what_the_plan_was_made_from() -> None:
    placements = story_render_plan.graphic_placements(
        [_scene(_graphic(61, _event("pop", 24)))], [_shot("s1", "a", 0, 3 * FPS, 61)], [], FPS
    )
    record = _entry(placements)["graphic"]
    assert record["plan_version"] == plan.PLAN_VERSION
    assert record["render_plan_version"] == plan.RENDER_PLAN_VERSION
    assert record["kit"] == "k1" and record["base_gain_db"] == -4.0
    assert record["events"] == {"61": graphic_motion_events.EVENTS_VERSION}
    assert record["missing_roles"] == [] and record["fallbacks"] == {}


def test_a_missing_role_refuses_a_full_render() -> None:
    placements = story_render_plan.graphic_placements(
        [_scene(_graphic(71, _event("pop", 24)))], [_shot("s1", "a", 0, 3 * FPS, 71)], [], FPS
    )
    with pytest.raises(RenderPlanError) as raised:
        _entry(placements, source=_source(_kit(("tick",))))
    assert str(raised.value) == (
        "The sound kit has no kept takes for pop. Keep some in Lab → Sound kit, or switch sound "
        "effects off in the project's settings."
    )


def test_a_missing_role_warns_in_a_scene_render() -> None:
    placements = story_render_plan.graphic_placements(
        [_scene(_graphic(72, _event("pop", 24)))], [_shot("s1", "a", 0, 3 * FPS, 72)], [], FPS
    )
    warnings: list[dict[str, Any]] = []
    entry = _entry(
        placements, source=_source(_kit(("tick",))), placeholders=True, warnings=warnings
    )
    assert entry["cues"] == []
    assert entry["graphic"]["missing_roles"] == ["pop"]
    assert warnings[0]["code"] == story_render_plan.SOUND_EFFECT_MISSING
    assert warnings[0]["message"].startswith("The sound kit has no kept takes for pop.")


def test_the_duck_keeps_the_windows_a_cue_touches() -> None:
    placements = story_render_plan.graphic_placements(
        [_scene(_graphic(81, _event("pop", 48)))], [_shot("s1", "a", 0, 4 * FPS, 81)], [], FPS
    )
    entry = _entry(placements, windows=((0.0, 1.0), (1.9, 2.5), (5.0, 6.0)))
    assert entry["duck"] == [[1.9, 2.5]]


def test_evidence_sounds_keep_their_places() -> None:
    evidence = SoundEffectTakeSource(
        role="evidence", take_id=9, path="e.wav", file_exists=True, peak_s=0.05, length_s=0.4
    )
    source = SoundEffectSource(
        level_db=-14,
        takes={"evidence": evidence},
        kit=_kit(),
        kit_signature="k1",
        base_gain_db=-4.0,
        project_id=5,
    )
    placements = story_render_plan.graphic_placements(
        [_scene(_graphic(91, _event("pop", 24)))], [_shot("s1", "a", 0, 3 * FPS, 91)], [], FPS
    )
    moment = (FPS, 0, "evidence", "evidence_card", "s1/c", "s1")
    entry = _entry(placements, source=source, moments=[moment])
    assert len(entry["entries"]) == 1
    assert entry["cues"] == []
    assert entry["graphic"]["silent"] == {"density": 1}


# --- A scene render sounds like the same scene in the full render --------------------------------


def test_a_scene_render_has_the_full_renders_cues_for_its_scene() -> None:
    one = _graphic(101, *(_event("pop", 12 * n, label=str(n)) for n in range(1, 9)))
    two = _graphic(102, *(_event("pop", 12 * n + 4, label=str(n)) for n in range(1, 9)))
    scenes = [_scene(one), _scene(two)]
    shots = [_shot("s1", "a", 0, 5 * FPS, 101), _shot("s2", "a", 5 * FPS, 5 * FPS, 102)]
    full = _entry(story_render_plan.graphic_placements(scenes, shots, [], FPS))
    scene_entry = _entry(
        story_render_plan.graphic_placements(scenes[1:], shots[1:], [], FPS),
        window=(5 * RATE, 10 * RATE),
        placeholders=True,
    )
    timeline = {
        "total_frames": 10 * FPS,
        "shots": [],
        "narration": [],
        "voice": None,
        "music": None,
        "captions": None,
        "callouts": None,
        "sound_effects": scene_entry,
    }
    story_render_plan._shift_timeline(timeline, 5 * FPS, FPS)
    shifted = timeline["sound_effects"]["cues"]
    expected = [
        {**cue, "at_sample": cue["at_sample"] - 5 * RATE}
        for cue in full["cues"]
        if cue["scene_id"] == "s2"
    ]
    assert shifted and shifted == expected


def test_each_scene_has_its_own_seed() -> None:
    assert story_render_plan.scene_seed(5, "s1") != story_render_plan.scene_seed(5, "s2")
    assert story_render_plan.scene_seed(5, "s1") == story_render_plan.scene_seed(5, "s1")


# --- The render job ------------------------------------------------------------------------------


def _raw_cue(**extra: Any) -> dict[str, Any]:
    return {
        "id": "cue:s1/a:0:main:0",
        "scene_id": "s1",
        "ref": "s1/a",
        "graphic_id": 11,
        "event": 0,
        "part": "main",
        "role": "thump",
        "wanted": None,
        "take_id": 1,
        "path": "kit/" + "a" * 32 + ".flac",
        "peak_s": 0.01,
        "length_s": 0.3,
        "at_sample": RATE,
        "gain_db": -1.0,
        "cents": 0.0,
        "fit": plan.Fit("peak").out(),
        **extra,
    }


def _raw_effects(*cues: dict[str, Any], **graphic: Any) -> dict[str, Any]:
    return {
        "level_db": -14.0,
        "takes": {},
        "entries": [],
        "skipped": [],
        "cues": list(cues),
        "graphic": {"base_gain_db": -4.0, "fallback_ticks": 0, "missing_roles": [], **graphic},
        "duck": [],
        "duck_db": -4.0,
        "duck_ramp_s": 0.15,
    }


def test_parse_reads_the_cues() -> None:
    texture = plan.Fit("start", length_s=1.0, loop=True, fade_in_s=0.03, envelope=(0.3, 1.0))
    parsed = render_story._parse_sound_effects(
        _raw_effects(_raw_cue(), _raw_cue(id="b", role="draw", fit=texture.out())),
        10 * RATE,
        story_render_plan.sound_effect_constants(),
    )
    assert parsed is not None and len(parsed.cues) == 2
    first = parsed.cues[0]
    assert first.cue.at_s == 1.0 and first.cue.role == "thump" and first.peak_s == 0.01
    assert parsed.cues[1].cue.fit == texture
    assert parsed.base_gain_db == -4.0


@pytest.mark.parametrize(
    "cue",
    [
        {"at_sample": 10 * RATE},
        {"at_sample": -1},
        {"take_id": "one"},
        {"fit": {"anchor": "middle"}},
        {"fit": {**plan.Fit("peak").out(), "loop": "yes"}},
        {"fit": {**plan.Fit("peak").out(), "envelope": ["loud"]}},
        {"peak_s": -0.1},
    ],
)
def test_parse_refuses_a_malformed_cue(cue: dict[str, Any]) -> None:
    with pytest.raises(render_story.RenderFailed):
        render_story._parse_sound_effects(_raw_effects(_raw_cue(**cue)), 10 * RATE, {})


def test_parse_refuses_cues_without_their_gain() -> None:
    raw = _raw_effects(_raw_cue())
    del raw["graphic"]["base_gain_db"]
    with pytest.raises(render_story.RenderFailed):
        render_story._parse_sound_effects(raw, 10 * RATE, {})


def test_a_raw_track_is_read_as_mono_float() -> None:
    track = render_story._track_sound(Path("/tmp/fx.f32"), 5 * RATE)
    args = render_commands.music_lane_args([track], Path("/tmp/lane.wav"), total_samples=5 * RATE)
    at = args.index(f"file:{Path('/tmp/fx.f32').resolve()}")
    assert args[at - 7 : at] == ["-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i"]
    assert "pan=stereo|c0=c0|c1=c0" in args[args.index("-filter_complex") + 1]


def test_the_thump_lane_skips_the_high_pass() -> None:
    parsed = render_story._parse_sound_effects(
        _raw_effects(_raw_cue(), duck=[[0.5, 2.0]]) | {"duck": [[0.5, 2.0]]},
        10 * RATE,
        story_render_plan.sound_effect_constants(),
    )
    assert parsed is not None
    bus, low_bus = render_story.effects_buses(parsed)
    assert bus[0].startswith("highpass=")
    assert not any(step.startswith("highpass=") for step in low_bus)
    assert low_bus == bus[1:]


def _sine(storage: Storage, relative: str, frequency: int) -> None:
    path = storage.get_path(relative)
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-nostdin",
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"sine=frequency={frequency}:sample_rate=44100",
            "-t",
            "0.3",
            str(path),
        ],
        check=True,
    )


@needs_ffmpeg
@pytest.mark.anyio
async def test_the_tracks_are_built_the_same_every_time(storage: Storage) -> None:
    pop, thump = "kit/" + "a" * 32 + ".flac", "kit/" + "b" * 32 + ".flac"
    _sine(storage, pop, 800)
    _sine(storage, thump, 120)
    raw = _raw_effects(
        _raw_cue(id="p", role="pop", take_id=1, path=pop, at_sample=RATE // 2),
        _raw_cue(id="t", role="thump", take_id=2, path=thump, at_sample=RATE),
    )
    parsed = render_story._parse_sound_effects(raw, 2 * RATE, {})
    assert parsed is not None
    digests = []
    for _ in range(2):
        temp: list[Path] = []
        main, low = await render_story.build_graphic_tracks(storage, parsed, 2 * RATE, temp)
        assert main is not None and low is not None
        lane = storage.new_temp_path("wav")
        args = render_commands.music_lane_args(
            [render_story._track_sound(main, 2 * RATE), render_story._track_sound(low, 2 * RATE)],
            lane,
            total_samples=2 * RATE,
        )
        subprocess.run(["ffmpeg", *args], check=True)
        digests.append(
            (
                hashlib.md5(main.read_bytes()).hexdigest(),
                hashlib.md5(low.read_bytes()).hexdigest(),
                hashlib.md5(lane.read_bytes()).hexdigest(),
            )
        )
        assert main.stat().st_size == 2 * RATE * 4
    assert digests[0] == digests[1]


@pytest.mark.anyio
async def test_a_missing_kit_take_fails_the_render(storage: Storage) -> None:
    parsed = render_story._parse_sound_effects(_raw_effects(_raw_cue()), 2 * RATE, {})
    assert parsed is not None
    with pytest.raises(render_story.RenderFailed, match="sound kit take"):
        await render_story.build_graphic_tracks(storage, parsed, 2 * RATE, [])


# --- When a render is out of date ----------------------------------------------------------------


def _recorded(**sound_effects: Any) -> dict[str, Any]:
    return {
        "sound_effects": {
            "level_db": -14.0,
            "takes": {},
            "graphic": {
                "plan_version": plan.PLAN_VERSION,
                "render_plan_version": plan.RENDER_PLAN_VERSION,
                "kit": "k1",
                "base_gain_db": -4.0,
                "events": {"11": 1, "12": None},
            },
            **sound_effects,
        },
        "constants": story_render_plan.sound_effect_constants(),
    }


def test_a_render_with_todays_plan_is_current() -> None:
    reasons = story_renders.sound_effect_reasons(_recorded(), _source(), {11: 1, 12: None})
    assert reasons == []


def test_a_render_from_before_snd_007_is_out_of_date_once() -> None:
    old = {"sound_effects": {"level_db": -14.0, "takes": {"graphic": 7}}}
    old["constants"] = story_render_plan.sound_effect_constants()  # type: ignore[assignment]
    reasons = story_renders.sound_effect_reasons(old, _source())
    assert reasons == [
        "The graphic sounds are now planned from each graphic's motion since this video was made."
    ]
    beats = _recorded(beat_offset_db=-6.0)
    assert len(story_renders.sound_effect_reasons(beats, _source(), {})) == 1


def test_a_render_with_another_kit_is_out_of_date() -> None:
    source = SoundEffectSource(
        level_db=-14, takes={}, kit=_kit(), kit_signature="k2", base_gain_db=-4.0, project_id=5
    )
    assert story_renders.sound_effect_reasons(_recorded(), source) == [
        "The sound kit changed since this video was made."
    ]


def test_a_render_whose_graphic_got_its_events_is_out_of_date() -> None:
    reasons = story_renders.sound_effect_reasons(_recorded(), _source(), {11: 1, 12: 1})
    assert reasons == [
        "A graphic's motion events changed or became ready since this video was made."
    ]
    # A graphic the render did not play is not compared.
    assert story_renders.sound_effect_reasons(_recorded(), _source(), {99: 3}) == []


def test_a_render_with_other_rules_is_out_of_date() -> None:
    recorded = _recorded()
    recorded["sound_effects"]["graphic"]["render_plan_version"] = 0
    assert story_renders.sound_effect_reasons(recorded, _source()) == [
        "The rules of the graphic sounds changed since this video was made."
    ]


def test_the_lab_preview_mixes_the_thumps_without_the_high_pass() -> None:
    from app.services import av_lab_render

    args = av_lab_render.sound_preview_args(
        Path("/tmp/v.mp4"),
        Path("/tmp/fx.f32"),
        Path("/tmp/voice.wav"),
        Path("/tmp/out.mp4"),
        length_s=2.0,
        effects_rate=RATE,
        bus=["highpass=f=90.0:poles=2", "equalizer=f=3000.0:t=o:w=1.000:g=-3.00"],
        voice_gain_db=0.0,
        low=Path("/tmp/low.f32"),
        low_bus=["equalizer=f=3000.0:t=o:w=1.000:g=-3.00"],
    )
    graph = args[args.index("-filter_complex") + 1].split(";")
    assert graph[0].startswith("[1:a]") and "highpass" in graph[0]
    assert graph[1].startswith("[2:a]") and "highpass" not in graph[1]
    assert graph[2] == "[fm][fl]amix=inputs=2:duration=first:normalize=0[fx]"
    assert graph[3].startswith("[3:a]") and graph[3].endswith("[vo]")
    assert args.count("f32le") == 2
