"""The sound plan of a graphic (SND-006, `Graphic_sound_implementation_phases.md` §3.4, §3.6 and
Appendix B.6, B.7): the rules on small made-up events, then the ten reference graphics from their
real traces.
"""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path
from typing import Any

import pytest

from app.services import graphic_motion_events, graphic_traces
from app.services import graphic_sound_plan as plan
from app.services.graphic_sound_plan import SoundPlan, plan_sounds

FPS = 24
FIXTURES = Path(__file__).parent / "fixtures" / "motion_traces"
REFERENCE: dict[str, Any] = json.loads((FIXTURES / "reference.json").read_text())
GRAPHICS = sorted(key for key in REFERENCE if not key.startswith("_"))

# Five kept takes of every role.
KIT: dict[str, list[int]] = {
    role: list(range(100 * i + 1, 100 * i + 6)) for i, role in enumerate(plan.ROLES)
}
# The roles that compete for one accent's place: no two within ACCENT_SPACING_S.
ACCENT_ROLES = {"pop", "thump", "tick", "swish_short", "swish", "ding"}
TEXTURE_ROLES = {"draw", "shimmer", "riser"}


def event(
    kind: str,
    sync: int,
    *,
    start: int | None = None,
    end: int | None = None,
    sig: float = 0.05,
    label: str = "card",
    box: tuple[int, int, int, int] = (100, 100, 400, 400),
    facts: dict[str, Any] | None = None,
    loop: bool = False,
    beat: str | None = None,
    group: int | None = None,
    group_index: int | None = None,
) -> dict[str, Any]:
    return {
        "kind": kind,
        "family": graphic_motion_events.FAMILIES[kind],
        "sync": sync,
        "start": sync if start is None else start,
        "end": sync if end is None else end,
        "box": list(box),
        "sig": sig,
        "label": label,
        "path": f"/div0/{label}",
        "facts": facts or {},
        "loop": loop,
        "beat": beat,
        "group": group,
        "group_index": group_index,
        "children": 0,
        "merged": 0,
    }


def motion(*events: dict[str, Any], frames: int = 480) -> dict[str, Any]:
    return {"fps": FPS, "frames": frames, "width": 1920, "height": 1080, "events": list(events)}


def run(
    *events: dict[str, Any],
    beats: dict[str, int] | None = None,
    kit: dict[str, list[int]] | None = None,
    seed: int = 7,
) -> SoundPlan:
    return plan_sounds(motion(*events), beats or {}, KIT if kit is None else kit, seed)


def roles_of(result: SoundPlan, index: int) -> list[str]:
    return [role for role, _take, _part in result.decisions[index].sounds]


def main_cue(result: SoundPlan, index: int) -> plan.Cue:
    return next(c for c in result.cues if c.event == index and c.part == "main")


# --- Eligibility and role ----------------------------------------------------------------------


@pytest.mark.parametrize("kind", ["exit", "pulse", "fade_slow", "draw_long"])
def test_silent_kinds_stay_silent_with_a_reason(kind: str) -> None:
    result = run(event(kind, 20))
    decision = result.decisions[0]
    assert decision.sounds == () and decision.reason == "silent_kind" and decision.detail


def test_a_loop_stays_silent() -> None:
    result = run(event("pop", 20, loop=True))
    assert result.decisions[0].reason == "loop"


def test_accents_get_their_roles() -> None:
    result = run(
        event("pop", 10, sig=0.03, label="a"),
        event("pop", 40, sig=0.1, label="b"),
        event("fade", 70, sig=0.1, label="c"),
        event("scale_in", 100, sig=0.03, label="d"),
        event("fade", 130, sig=0.03, label="e"),
        event("fade_slide", 160, sig=0.03, label="f"),
    )
    assert [roles_of(result, i) for i in range(6)] == [
        ["pop"],
        ["thump"],
        ["thump"],
        ["pop"],
        ["tick"],
        ["tick"],
    ]


def test_softer_variants_are_softer_by_their_offsets() -> None:
    # One take per role and no jitter would hide nothing: the offsets are read from the levels
    # with the jitter's bounds.
    result = run(event("pop", 10, sig=0.1), event("fade", 60, sig=0.1, label="b"))
    pop_thump, fade_thump = main_cue(result, 0), main_cue(result, 1)
    base = plan.ROLE_OFFSET_DB["thump"]
    assert abs(pop_thump.gain_db - base) <= plan.LEVEL_JITTER_DB
    assert abs(fade_thump.gain_db - (base + plan.THUMP_FADE_DB)) <= plan.LEVEL_JITTER_DB


def test_an_accent_lands_just_before_its_sync_frame_on_its_peak() -> None:
    result = run(event("pop", 48))
    cue = main_cue(result, 0)
    assert cue.at_s == pytest.approx(48 / FPS - plan.CUE_LEAD_S, abs=1e-4)
    assert cue.fit.anchor == "peak"


def test_small_accents_are_silent_unless_they_lead_a_list_build() -> None:
    result = run(
        event("fade", 10, sig=0.01, label="small"),
        event("pop", 40, sig=0.002, label="speck"),
        event("fade", 100, sig=0.01, label="lead", group=1, group_index=0),
        event("fade", 110, sig=0.01, label="next", group=1, group_index=1),
    )
    assert result.decisions[0].reason == "small"
    assert result.decisions[1].reason == "small"
    assert roles_of(result, 2) == ["tick"]
    assert result.decisions[3].reason == "small"


def test_slides_by_length_and_distance() -> None:
    def slide(sync: int, seconds: float, distance: float, label: str) -> dict[str, Any]:
        return event(
            "slide",
            sync,
            start=sync - 3,
            end=sync + 3,
            label=label,
            facts={"seconds": seconds, "distance": distance},
        )

    result = run(
        slide(20, 0.5, 50, "short"),
        slide(60, 0.1, 300, "quick"),
        slide(100, 0.3, 300, "medium"),
        slide(140, 0.6, 300, "long"),
    )
    assert result.decisions[0].reason == "short_move"
    assert roles_of(result, 1) == ["tick"]
    assert roles_of(result, 2) == ["swish_short"]
    assert roles_of(result, 3) == ["swish"]
    assert main_cue(result, 3).fit.tail_s == pytest.approx(plan.SWISH_TAIL_SHARE * 0.6)


def test_textures_fit_their_motion_and_draws_end_with_a_tick() -> None:
    long_box = (0, 0, 800, 10)
    result = run(
        event("draw", 10, start=10, end=58, box=long_box, label="line", sig=0.02),
        event("grow", 100, start=100, end=124, box=long_box, label="bar", sig=0.02),
        event("swarm", 200, start=200, end=400, label="dots", sig=0.05),
    )
    draw, grow, swarm = main_cue(result, 0), main_cue(result, 1), main_cue(result, 2)
    assert draw.role == "draw" and draw.fit.anchor == "start" and draw.fit.loop
    assert draw.fit.length_s == pytest.approx(48 / FPS, abs=1e-3)
    assert roles_of(result, 0) == ["draw", "tick"]
    assert grow.role == "riser" and grow.fit.anchor == "end"
    assert grow.at_s == pytest.approx(124 / FPS, abs=1e-4)
    # The riser ends on the landing, and the tick lands just before it.
    assert sorted(roles_of(result, 1)) == ["riser", "tick"]
    assert swarm.role == "shimmer" and swarm.fit.length_s == plan.SWARM_MAX_S
    assert roles_of(result, 2) == ["shimmer"]


def test_small_draws_are_silent_but_a_swarm_never_is_for_its_size() -> None:
    result = run(
        event("draw", 10, start=10, end=30, box=(0, 0, 50, 50), sig=0.001, label="tiny"),
        event("swarm", 60, start=60, end=90, box=(0, 0, 50, 50), sig=0.001, label="dots"),
    )
    assert result.decisions[0].reason == "small"
    assert roles_of(result, 1) == ["shimmer"]


def test_the_texture_loudness_follows_the_drawing_speed() -> None:
    result = run(
        event(
            "draw",
            10,
            start=10,
            end=20,
            box=(0, 0, 800, 10),
            sig=0.02,
            facts={"speeds": [1, 2, 4, 2]},
        )
    )
    envelope = main_cue(result, 0).fit.envelope
    assert envelope == (0.475, 0.65, 1.0, 0.65)


def test_a_count_ticks_on_its_digits_and_dings_on_the_last() -> None:
    ticks = list(range(10, 31))
    result = run(event("count", 30, start=10, end=30, label="57", facts={"ticks": ticks}))
    rolls = [c for c in result.cues if c.part == "count_tick"]
    ding = [c for c in result.cues if c.part == "ding"]
    assert len(ding) == 1 and ding[0].role == "ding" and ding[0].cents == 0
    assert rolls and all(c.role == "tick" for c in rolls)
    gaps = [b.at_s - a.at_s for a, b in zip(rolls, rolls[1:], strict=False)]
    assert min(gaps) >= 1 / plan.COUNT_TICKS_PER_S - 1e-6
    assert all(c.at_s < ding[0].at_s for c in rolls)


# --- List builds -------------------------------------------------------------------------------


def test_a_tight_list_build_gets_one_sound() -> None:
    result = run(
        *(
            event("pop", 10 + gap, sig=0.03, label=f"r{i}", group=1, group_index=i)
            for i, gap in enumerate((0, 2, 5))
        )
    )
    assert roles_of(result, 0) == ["pop"]
    assert [result.decisions[i].reason for i in (1, 2)] == ["list_build", "list_build"]


def test_a_loose_list_build_steps_down_and_up_and_its_tail_is_silent() -> None:
    members = [
        event("pop", 10 + 8 * i, sig=0.03, label=f"r{i}", group=1, group_index=i) for i in range(8)
    ]
    result = run(*members)
    for step in range(1, plan.LIST_MAX_STEPS):
        cue = main_cue(result, step)
        expected = plan.ROLE_OFFSET_DB["pop"] + plan.LIST_STEP_DB
        assert abs(cue.gain_db - expected) <= plan.LEVEL_JITTER_DB
        assert abs(cue.cents - plan.LIST_STEP_CENTS * step) <= plan.PITCH_JITTER_CENTS
    assert [result.decisions[i].reason for i in (6, 7)] == ["list_tail", "list_tail"]


def test_a_draw_list_build_plays_its_first_texture_to_the_end() -> None:
    long_box = (0, 0, 800, 10)
    result = run(
        event("draw", 10, start=10, end=30, box=long_box, sig=0.02, group=1, group_index=0),
        event("draw", 20, start=20, end=60, box=long_box, sig=0.02, group=1, group_index=1),
    )
    assert main_cue(result, 0).fit.length_s == pytest.approx(50 / FPS, abs=1e-3)
    assert result.decisions[1].reason == "list_build"


# --- Density (B.6, SD-12) ----------------------------------------------------------------------


def test_no_two_accents_within_250_ms_the_larger_wins() -> None:
    result = run(event("pop", 48, sig=0.03, label="small"), event("pop", 51, sig=0.05))
    assert result.decisions[0].reason == "density"
    assert "card" in (result.decisions[0].detail or "")
    assert roles_of(result, 1) == ["pop"]


def test_a_beat_event_keeps_its_sound_over_a_larger_one_beside_it() -> None:
    events = (event("pop", 48, sig=0.04, label="10"), event("pop", 53, sig=0.05, label="9"))
    with_beat = run(*events, beats={"b2": 47})
    assert with_beat.decisions[0].beat == "b2"
    assert roles_of(with_beat, 0) == ["pop"]
    assert with_beat.decisions[1].reason == "density"
    # Without beats the larger one wins, as in the spike.
    by_size = run(*events)
    assert by_size.decisions[1].sounds and by_size.decisions[0].reason == "density"


def test_a_silent_event_is_never_a_beat_event() -> None:
    result = run(
        event("exit", 47, label="card"),
        event("pop", 50, sig=0.03, label="57"),
        beats={"b6": 47},
    )
    assert result.decisions[0].beat is None and result.decisions[0].reason == "silent_kind"
    assert result.decisions[1].beat == "b6"


def test_one_texture_at_a_time() -> None:
    long_box = (0, 0, 800, 10)
    result = run(
        event("draw", 10, start=10, end=60, box=long_box, sig=0.02, label="line"),
        event("swarm", 30, start=30, end=80, sig=0.05, label="dots"),
    )
    assert roles_of(result, 1) == ["shimmer"]
    assert result.decisions[0].reason == "one_texture"


def test_textures_and_accents_are_spaced_apart() -> None:
    result = run(
        event("swarm", 10, start=10, end=80, sig=0.05, label="dots"),
        event("pop", 11, sig=0.03, label="card"),
    )
    assert roles_of(result, 0) == ["shimmer"] and roles_of(result, 1) == ["pop"]


# --- Takes -------------------------------------------------------------------------------------


def test_the_round_robin_never_repeats_one_of_the_last_two() -> None:
    result = run(*(event("pop", 12 * i, sig=0.03, label=f"p{i}") for i in range(1, 30)))
    takes = [cue.take_id for cue in result.cues if cue.role == "pop"]
    assert len(takes) == 29
    for i, take in enumerate(takes):
        assert take not in takes[max(0, i - plan.ROUND_ROBIN_AVOID) : i]


def test_a_role_with_two_takes_alternates() -> None:
    kit = {**KIT, "pop": [1, 2]}
    result = run(*(event("pop", 12 * i, sig=0.03, label=f"p{i}") for i in range(1, 8)), kit=kit)
    takes = [cue.take_id for cue in result.cues if cue.role == "pop"]
    assert all(a != b for a, b in zip(takes, takes[1:], strict=False))


def test_jitter_stays_within_its_bounds() -> None:
    result = run(*(event("pop", 12 * i, sig=0.03, label=f"p{i}") for i in range(1, 30)))
    for cue in result.cues:
        assert abs(cue.cents) <= plan.PITCH_JITTER_CENTS
        assert abs(cue.gain_db - plan.ROLE_OFFSET_DB["pop"]) <= plan.LEVEL_JITTER_DB


def test_the_same_input_gives_the_same_plan_and_the_seed_changes_it() -> None:
    events = [event("pop", 12 * i, sig=0.03, label=f"p{i}") for i in range(1, 20)]
    assert run(*events).out() == run(*events).out()
    assert run(*events, seed=1).out() != run(*events, seed=2).out()


# --- A thin kit --------------------------------------------------------------------------------


def test_a_missing_role_falls_back_at_the_wanted_level() -> None:
    kit = {**KIT, "thump": [], "shimmer": []}
    result = run(
        event("pop", 10, sig=0.1),
        event("swarm", 60, start=60, end=90, sig=0.05, label="dots"),
        kit=kit,
    )
    assert result.fallbacks == {"shimmer": "draw", "thump": "pop"}
    thump = main_cue(result, 0)
    assert thump.role == "pop" and thump.wanted == "thump"
    assert abs(thump.gain_db - plan.ROLE_OFFSET_DB["thump"]) <= plan.LEVEL_JITTER_DB
    assert main_cue(result, 1).role == "draw"


def test_a_role_with_nothing_to_fall_back_to_is_silent_and_missing() -> None:
    kit = {**KIT, "thump": [], "pop": []}
    result = run(event("pop", 10, sig=0.1), kit=kit)
    assert result.decisions[0].reason == "no_takes"
    assert result.missing == ("thump",)
    assert result.cues == ()


def test_an_empty_kit_plans_silence() -> None:
    result = run(event("pop", 10), kit={})
    assert result.cues == () and result.decisions[0].reason == "no_takes"


def test_every_event_is_decided_with_a_reason_or_a_sound() -> None:
    result = run(
        event("pop", 10),
        event("exit", 20),
        event("fade", 22, sig=0.01),
        event("pop", 11, sig=0.02, label="b"),
    )
    for decision in result.decisions:
        assert bool(decision.sounds) != bool(decision.reason)
        assert (decision.reason is None) == (decision.detail is None)


# --- The reference graphics (Appendix B.7) -----------------------------------------------------

# Today's audible counts with a full kit, as a guard: a rule that changes them is a decision,
# and these change with it. The spike's are in reference.json.
AUDIBLE = {
    "160": 8,
    "176": 6,
    "201": 7,
    "203": 6,
    "309": 4,
    "319": 10,
    "385": 7,
    "387": 9,
    "391": 18,
    "392": 6,
}


@cache
def reference(graphic: str) -> tuple[dict[str, Any], SoundPlan]:
    entry = REFERENCE[graphic]
    resolved = {"beats": {beat: {"frame": frame} for beat, frame in entry["beats"].items()}}
    found = graphic_traces.work_out_events(FIXTURES / f"{graphic}.json.gz", resolved)
    return found, plan_sounds(found, entry["beats"], KIT, 1)


@pytest.mark.parametrize("graphic", GRAPHICS)
def test_the_reference_graphics_sound_about_as_often_as_the_spikes(graphic: str) -> None:
    _found, result = reference(graphic)
    spike = REFERENCE[graphic]["spike_audible"]
    assert result.audible >= 1
    # Within the spike's range: two either way, or half for the busy ones.
    assert abs(result.audible - spike) <= max(2, spike // 2), (result.audible, spike)
    assert result.audible == AUDIBLE[graphic]


@pytest.mark.parametrize("graphic", GRAPHICS)
def test_no_two_accents_of_a_reference_graphic_within_250_ms(graphic: str) -> None:
    _found, result = reference(graphic)
    times = sorted(c.at_s for c in result.cues if c.role in ACCENT_ROLES and c.part != "count_tick")
    gaps = [b - a for a, b in zip(times, times[1:], strict=False)]
    assert all(gap >= plan.ACCENT_SPACING_S - 1e-6 for gap in gaps), gaps


@pytest.mark.parametrize("graphic", GRAPHICS)
def test_one_texture_at_a_time_on_a_reference_graphic(graphic: str) -> None:
    _found, result = reference(graphic)
    spans = []
    for cue in result.cues:
        if cue.role not in TEXTURE_ROLES:
            continue
        length = cue.fit.length_s or 0.0
        start = cue.at_s - length if cue.fit.anchor == "end" else cue.at_s
        spans.append((start, start + length))
    spans.sort()
    assert all(b[0] >= a[1] - 1e-6 for a, b in zip(spans, spans[1:], strict=False)), spans


@pytest.mark.parametrize("graphic", GRAPHICS)
def test_every_reference_event_is_decided(graphic: str) -> None:
    found, result = reference(graphic)
    assert len(result.decisions) == len(found["events"])
    for decision in result.decisions:
        assert bool(decision.sounds) != bool(decision.reason)


def test_392_on_beat_b2_the_10_pops_not_the_9() -> None:
    found, result = reference("392")
    labels = [e["label"] for e in found["events"]]
    ten = next(
        i for i, e in enumerate(found["events"]) if e["label"] == "10" and e["kind"] == "pop"
    )
    nine = labels.index("9")
    assert result.decisions[ten].beat == "b2" and result.decisions[ten].sounds
    assert result.decisions[nine].reason == "density"


def test_319_the_57_pop_is_beat_b6s_beat_event() -> None:
    found, result = reference("319")
    index = next(i for i, e in enumerate(found["events"]) if e["label"] == "57")
    assert result.decisions[index].beat == "b6"
    assert roles_of(result, index) == ["pop"]
    exits = [i for i, e in enumerate(found["events"]) if e["kind"] == "exit"]
    assert all(result.decisions[i].reason == "silent_kind" for i in exits)


def test_309_the_letter_by_letter_reveal_is_silent() -> None:
    found, result = reference("309")
    letters = [i for i, e in enumerate(found["events"]) if len(e["label"]) == 1]
    assert len(letters) >= 5
    assert all(not result.decisions[i].sounds for i in letters)


def test_391_the_dot_grid_is_one_shimmer() -> None:
    found, result = reference("391")
    grid = next(
        i
        for i, e in enumerate(found["events"])
        if e["kind"] == "swarm" and e["start"] <= 33 and e["facts"]["count"] > 200
    )
    assert roles_of(result, grid) == ["shimmer"]
    loops = [i for i, e in enumerate(found["events"]) if e["loop"]]
    assert loops and all(result.decisions[i].reason == "loop" for i in loops)


# --- In a video (SND-007): several graphics planned together -----------------------------------


def placed(
    key: int,
    *events: dict[str, Any],
    offset_s: float = 0.0,
    window: tuple[float, float] | None = None,
    hidden: tuple[tuple[float, float], ...] = (),
    beats: dict[str, int] | None = None,
) -> plan.GraphicMotion:
    return plan.GraphicMotion(
        key=key,
        motion=motion(*events),
        beats=beats or {},
        offset_s=offset_s,
        window=window,
        hidden=hidden,
    )


def accent_times(result: plan.VideoPlan) -> list[float]:
    return sorted(c.at_s for c in result.cues if c.role in ACCENT_ROLES and c.part != "count_tick")


def test_plan_sounds_is_plan_many_of_one_graphic_at_time_0() -> None:
    events = [
        event("pop", 24, label="a"),
        event("slide", 60, facts={"distance": 400, "seconds": 0.5}),
    ]
    alone = run(*events, seed=3)
    together = plan.plan_many([placed(9, *events)], KIT, 3)
    assert [cue.at_s for cue in together.cues] == [cue.at_s for cue in alone.cues]
    assert [cue.take_id for cue in together.cues] == [cue.take_id for cue in alone.cues]
    assert all(cue.graphic == 9 for cue in together.cues)
    assert all(cue.graphic is None for cue in alone.cues)
    assert together.graphics[0].decisions == alone.decisions
    # A cue of one graphic's plan keeps its stored shape (no `graphic` key).
    assert "graphic" not in alone.cues[0].out()
    assert together.cues[0].out()["graphic"] == 9


def test_graphics_are_placed_at_their_offset() -> None:
    result = plan.plan_many([placed(1, event("pop", 24), offset_s=10.0)], KIT, 1)
    assert result.cues[0].at_s == pytest.approx(11.0 - plan.CUE_LEAD_S)


def test_the_accent_spacing_holds_across_graphics() -> None:
    # A shot graphic and an overlay over it: pops 4 frames apart in story time.
    shot = placed(1, event("pop", 24, sig=0.05, label="small"), offset_s=0.0)
    overlay = placed(2, event("pop", 4, sig=0.055, label="big"), offset_s=0.84)
    result = plan.plan_many([shot, overlay], KIT, 1)
    gaps = [b - a for a, b in zip(accent_times(result), accent_times(result)[1:], strict=False)]
    assert all(gap >= plan.ACCENT_SPACING_S - 1e-6 for gap in gaps)
    # They compete as one: the larger wins, the other is silenced by density.
    assert result.graphics[1].decisions[0].sounds
    assert result.graphics[0].decisions[0].reason == "density"
    assert "big" in (result.graphics[0].decisions[0].detail or "")


def test_one_texture_at_a_time_across_graphics() -> None:
    draw = event("draw", 40, start=24, end=72, sig=0.05, box=(0, 0, 800, 400))
    result = plan.plan_many([placed(1, draw), placed(2, draw, offset_s=0.5)], KIT, 1)
    reasons = [graphic.decisions[0].reason for graphic in result.graphics]
    assert reasons.count("one_texture") == 1


def test_each_graphic_picks_its_own_beat_events() -> None:
    # Graphic 2's beat is at its frame 0, which is story time 10 s; graphic 1's only event is far
    # from it, and must not be claimed by graphic 2's beat.
    one = placed(1, event("pop", 24, sig=0.01, label="one"))
    two = placed(2, event("pop", 30, sig=0.05, label="two"), offset_s=10.0, beats={"b1": 0})
    result = plan.plan_many([one, two], KIT, 1)
    assert result.graphics[0].decisions[0].beat is None
    assert result.graphics[1].decisions[0].beat == "b1"


def test_a_sound_bite_silences_before_density() -> None:
    # The bigger pop sits in a bite: silent there, so the smaller pop near it keeps its sound.
    big = event("pop", 24, sig=0.09, label="big")
    small = event("pop", 28, sig=0.01, label="small")
    result = plan.plan_many([placed(1, big), placed(2, small)], KIT, 1, blocked=[(0.9, 1.1)])
    assert result.graphics[0].decisions[0].reason == "sound_bite"
    assert result.graphics[1].decisions[0].sounds
    assert result.silent == {"sound_bite": 1}


def test_an_accent_just_before_a_bite_is_silent() -> None:
    result = plan.plan_many([placed(1, event("pop", 24))], KIT, 1, blocked=[(1.1, 3.0)])
    assert result.graphics[0].decisions[0].reason == "sound_bite"


def test_evidence_sounds_hold_their_places() -> None:
    result = plan.plan_many([placed(1, event("pop", 24))], KIT, 1, extra=[1.1])
    decision = result.graphics[0].decisions[0]
    assert decision.reason == "density" and "evidence" in (decision.detail or "")
    assert result.cues == ()


def test_a_graphic_is_heard_only_on_screen() -> None:
    events = [event("pop", 24, label="in"), event("pop", 120, label="after"), event("pop", 60)]
    graphic = placed(1, *events, window=(0.0, 4.0), hidden=((2.0, 3.0),))
    result = plan.plan_many([graphic], KIT, 1)
    reasons = [decision.reason for decision in result.graphics[0].decisions]
    # Frame 24 is on screen; frame 120 (5 s) is after its window; frame 60 (2.5 s) is covered.
    assert reasons == [None, "off_screen", "off_screen"]


def test_a_texture_is_cut_where_its_graphic_stops_showing() -> None:
    draw = event("draw", 40, start=24, end=120, sig=0.05, box=(0, 0, 800, 400))
    result = plan.plan_many([placed(1, draw, window=(0.0, 3.0))], KIT, 1)
    texture = next(cue for cue in result.cues if cue.role == "draw")
    assert texture.fit.length_s == pytest.approx(2.0)
    # Its end tick (at 5 s) is past the window, so it is dropped.
    assert all(cue.part != "end_tick" for cue in result.cues)


def test_a_graphic_without_events_gets_one_soft_tick_on_its_first_frame() -> None:
    bare = plan.GraphicMotion(key=4, motion=None, offset_s=6.0, window=(6.0, 9.0))
    result = plan.plan_many([bare], KIT, 1)
    (cue,) = result.cues
    assert cue.role == "tick" and cue.part == "fallback" and cue.event == -1
    assert cue.at_s == pytest.approx(6.0)
    assert cue.graphic == 4
    assert result.fallback_ticks == 1
    assert result.graphics[0].fallback and result.graphics[0].decisions[0].sounds
    # Softer than a tick: the tick's level, FALLBACK_TICK_DB, and at most the jitter.
    expected = plan.ROLE_OFFSET_DB["tick"] + plan.FALLBACK_TICK_DB
    assert abs(cue.gain_db - expected) <= plan.LEVEL_JITTER_DB + 1e-6


def test_a_fallback_tick_competes_like_any_accent() -> None:
    bare = plan.GraphicMotion(key=1, motion=None, offset_s=1.0)
    result = plan.plan_many([bare, placed(2, event("pop", 24))], KIT, 1)
    assert result.graphics[0].decisions[0].reason == "density"
    assert result.fallback_ticks == 0


def test_a_role_the_kit_lacks_is_missing_in_a_video_plan() -> None:
    result = plan.plan_many([placed(1, event("pop", 24))], {"tick": [1]}, 1)
    assert result.missing == ("pop",)
    assert result.graphics[0].decisions[0].reason == "no_takes"


def test_an_off_screen_event_never_asks_for_a_role() -> None:
    graphic = placed(1, event("pop", 120), window=(0.0, 2.0))
    result = plan.plan_many([graphic], {"tick": [1]}, 1)
    assert result.missing == ()


def test_a_video_plan_is_repeatable_and_seeded() -> None:
    graphics = [
        placed(1, *(event("pop", 12 * n, label=str(n)) for n in range(1, 12))),
        placed(2, *(event("fade", 12 * n + 6, sig=0.03) for n in range(1, 12)), offset_s=0.3),
    ]
    first = plan.plan_many(graphics, KIT, 11)
    assert first == plan.plan_many(graphics, KIT, 11)
    assert [c.take_id for c in first.cues] != [
        c.take_id for c in plan.plan_many(graphics, KIT, 12).cues
    ]
    for role in {c.role for c in first.cues}:
        takes = [c.take_id for c in first.cues if c.role == role]
        assert all(t not in takes[max(0, i - 2) : i] for i, t in enumerate(takes))
