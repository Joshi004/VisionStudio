"""The motion event rules (SND-003, `Graphic_sound_implementation_phases.md` Appendix B.3 to B.5) on
small made-up traces: one element or a few, a few dozen frames, each built to show one rule.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any, get_args

import pytest

from app.api.motion_events import MotionEventFamily, MotionEventKind
from app.services.graphic_motion_events import (
    EVENTS_VERSION,
    FAMILIES,
    KINDS,
    find_events,
)
from app.services.graphic_motion_tracks import TraceHead

W, H, FPS = 1920, 1080, 24

Record = dict[str, Any]
# An element's record at a frame, or None where it is not on the page.
Timeline = Callable[[int], Record | None]


def rec(
    path: str, *, x: float, y: float, w: float, h: float, o: float = 1.0, **extra: Any
) -> Record:
    record: Record = {
        "p": path,
        "g": extra.pop("g", "div"),
        "o": round(o, 3),
        "x": round(x),
        "y": round(y),
        "w": round(w),
        "h": round(h),
    }
    record.update(extra)
    return record


def trace(frames: int, *timelines: Timeline) -> list[list[Record]]:
    return [
        [record for timeline in timelines if (record := timeline(frame)) is not None]
        for frame in range(frames)
    ]


def events(frames: list[list[Record]], beats: dict[str, int] | None = None) -> list[dict[str, Any]]:
    head = TraceHead(width=W, height=H, fps=FPS, frames=len(frames))
    result = find_events(head, frames, beats or {})
    return result["events"]


def of_kind(found: list[dict[str, Any]], *kinds: str) -> list[dict[str, Any]]:
    return [event for event in found if event["kind"] in kinds]


def card(
    path: str = "/div0",
    *,
    at: int = 10,
    x: float = 760,
    y: float = 340,
    w: float = 400,
    h: float = 400,
    text: str | None = None,
    fade: int = 3,
    until: int | None = None,
) -> Timeline:
    """A box that fades in from `at` over `fade` frames, stays, and goes at `until`."""

    def at_frame(frame: int) -> Record | None:
        if frame < at or (until is not None and frame >= until):
            return None
        o = min(1.0, (frame - at + 1) / fade)
        extra = {"t": text} if text else {}
        return rec(path, x=x, y=y, w=w, h=h, o=o, **extra)

    return at_frame


# --- The kinds ----------------------------------------------------------------------------------


def scaled(path: str, at: int, scales: list[float], *, size: float = 300) -> Timeline:
    """A box centred on the frame that appears at `at` and scales through `scales`, then stays."""
    cx, cy = W / 2, H / 2

    def at_frame(frame: int) -> Record | None:
        if frame < at:
            return None
        k = frame - at
        scale = scales[k] if k < len(scales) else 1.0
        o = min(1.0, 0.3 + 0.35 * k)
        side = size * scale
        return rec(path, x=cx - side / 2, y=cy - side / 2, w=side, h=side, o=o)

    return at_frame


def test_a_pop_syncs_on_its_arrival_not_on_the_top_of_its_overshoot() -> None:
    scales = [0.2, 0.55, 0.93, 1.12, 1.16, 1.08, 1.0]
    found = events(trace(70, scaled("/div0", 10, scales)))
    pops = of_kind(found, "pop")
    assert len(pops) == 1, found
    # Arrive (first frame at 90 % of full size) is frame 12; visible from frame 11.
    assert pops[0]["sync"] == 12
    assert pops[0]["facts"]["overshoot"] > 0.1
    assert pops[0]["family"] == "accent"


def test_a_scale_in_has_no_overshoot() -> None:
    found = events(trace(70, scaled("/div0", 10, [0.2, 0.5, 0.8, 0.95, 1.0])))
    assert [event["kind"] for event in found] == ["scale_in"]


def test_a_bar_that_grows_from_nothing_is_a_grow_on_its_first_frame() -> None:
    def bar(frame: int) -> Record | None:
        if frame < 10:
            return None
        width = min(600, (frame - 10) * 60)
        return rec("/div0", x=200, y=500, w=width, h=40)

    found = events(trace(70, bar))
    grows = of_kind(found, "grow")
    assert len(grows) == 1 and grows[0]["sync"] == 10
    assert grows[0]["facts"]["side"] == "w"


@pytest.mark.parametrize(
    ("fade", "move", "kind"),
    # A fade_slow takes over 0.6 s (15 frames) to reach half its opacity: 40 frames to full.
    [(3, 0, "fade"), (40, 0, "fade_slow"), (4, 40, "fade_slide")],
)
def test_fades(fade: int, move: int, kind: str) -> None:
    def element(frame: int) -> Record | None:
        if frame < 10:
            return None
        k = frame - 10
        o = min(1.0, (k + 1) / fade)
        shift = move * max(0.0, 1 - k / fade)
        return rec("/div0", x=760, y=340 + shift, w=400, h=400, o=o)

    found = events(trace(80, element))
    assert [event["kind"] for event in found] == [kind]
    assert FAMILIES[kind] == ("silent" if kind == "fade_slow" else "accent")


def test_an_exit_is_the_first_frame_gone_but_not_the_graphics_end() -> None:
    found = events(trace(60, card(at=0, until=40), card("/div1", at=0, x=100, w=200, h=200)))
    exits = of_kind(found, "exit")
    assert [event["sync"] for event in exits] == [40]
    assert exits[0]["family"] == "silent"


def test_a_slide_syncs_on_its_fastest_frame() -> None:
    steps = [0, 10, 40, 90, 140, 170, 180]

    def element(frame: int) -> Record | None:
        k = frame - 20
        dx = steps[min(max(k, 0), len(steps) - 1)]
        return rec("/div0", x=300 + dx, y=400, w=300, h=200)

    found = events(trace(60, element))
    slides = of_kind(found, "slide")
    assert len(slides) == 1
    # The moves are 10, 30, 50, 50, 30, 10 px: the first 50 px move ends at frame 23.
    assert slides[0]["sync"] == 23
    assert slides[0]["facts"]["distance"] == 180


def stroke(path: str, start: int, frames: int, dash: list[float]) -> Timeline:
    def at_frame(frame: int) -> Record | None:
        share = min(1.0, max(0.0, (frame - start) / frames))
        return rec(path, g="path", x=200, y=300, w=1200, h=400, da=dash, do=dash[0] * (1 - share))

    return at_frame


def test_a_dashed_stroke_that_draws_is_a_draw_from_its_start() -> None:
    found = events(trace(60, stroke("/svg0/path0", 10, 12, [1500])))
    draws = of_kind(found, "draw")
    assert len(draws) == 1 and draws[0]["sync"] == 10
    assert draws[0]["facts"]["reveal_to"] == 1.0
    assert draws[0]["family"] == "continuous"


def test_a_long_draw_is_silent() -> None:
    found = events(trace(140, stroke("/svg0/path0", 10, 100, [1500, 1500])))
    assert [event["kind"] for event in found] == ["draw_long"]
    assert found[0]["family"] == "silent"


def test_a_decorative_dash_pattern_is_not_a_draw() -> None:
    found = events(trace(60, stroke("/svg0/path0", 10, 12, [3, 16])))
    assert of_kind(found, "draw", "draw_long") == []


def test_a_path_whose_shape_keeps_changing_draws() -> None:
    def line(frame: int) -> Record:
        points = min(frame, 20)
        return rec(
            "/svg0/path0", g="path", x=200, y=300, w=40 * points + 1, h=300, dl=points, dh=points
        )

    found = events(trace(60, line))
    assert [event["kind"] for event in of_kind(found, "draw")] == ["draw"]
    assert found[0]["facts"]["how"] == "shape"


def test_a_counter_is_one_count_that_ends_on_its_last_number() -> None:
    def counter(frame: int) -> Record | None:
        if frame < 5:
            return None
        value = min(57, (frame - 5) * 3)
        return rec("/div0", x=800, y=400, w=200, h=120, t=str(value))

    found = events(trace(60, counter))
    counts = of_kind(found, "count")
    assert len(counts) == 1
    assert counts[0]["label"] == "57"
    # 0 at frame 5, then 3 a frame: 57 at frame 24.
    assert counts[0]["sync"] == 24
    assert counts[0]["facts"]["ticks"][0] == 6


def test_specks_that_appear_together_are_one_swarm_and_no_pops() -> None:
    def speck(index: int) -> Timeline:
        # Ten dots a frame for six frames, in a grid.
        def at_frame(frame: int) -> Record | None:
            if frame < 10 + index // 10:
                return None
            x, y = 100 + 30 * (index % 50), 500 + 30 * (index // 50)
            return rec(f"/svg0/circle{index}", g="circle", x=x, y=y, w=8, h=8)

        return at_frame

    found = events(trace(50, *(speck(index) for index in range(60))))
    assert [event["kind"] for event in found] == ["swarm"]
    assert found[0]["sync"] == 10
    assert found[0]["facts"]["count"] == 60


def test_a_pulse_rises_and_returns() -> None:
    def element(frame: int) -> Record:
        k = frame - 30
        grow = [0, 8, 16, 24, 16, 8, 0][k] if 0 <= k < 7 else 0
        return rec("/div0", x=800 - grow / 2, y=400 - grow / 2, w=200 + grow, h=200 + grow)

    found = events(trace(60, element))
    pulses = of_kind(found, "pulse")
    assert len(pulses) == 1 and pulses[0]["sync"] == 33
    assert pulses[0]["family"] == "silent"


# --- Tracks (B.3) -------------------------------------------------------------------------------


def test_an_element_whose_path_shifts_stays_one_element() -> None:
    def text(frame: int) -> Record:
        # Something mounts before it at frame 20: its path changes, its box does not.
        return rec("/div1" if frame < 20 else "/div2", x=300, y=300, w=400, h=60, t="Stays")

    def newcomer(frame: int) -> Record | None:
        return rec("/div1", x=1200, y=700, w=300, h=300, o=1.0) if frame >= 20 else None

    found = events(trace(50, text, newcomer))
    assert [event["label"] for event in found] == ["div 300x300"]


def test_an_element_that_jumps_and_resizes_on_its_path_is_a_new_one() -> None:
    def element(frame: int) -> Record:
        if frame < 20:
            return rec("/div0", x=100, y=100, w=100, h=100)
        return rec("/div0", x=900, y=600, w=300, h=200)

    found = events(trace(50, element))
    assert sorted(event["kind"] for event in found) == ["exit", "fade"]


def test_a_container_that_grows_around_its_content_stays_one_element() -> None:
    def group(frame: int) -> Record:
        # An SVG group whose box is its children: it doubles at frame 20 as a row mounts.
        height = 300 if frame < 20 else 600
        return rec("/svg0/g0", g="g", x=100, y=100, w=1500, h=height)

    found = events(trace(50, group))
    assert of_kind(found, "exit", "fade") == []


def test_a_bar_that_sweeps_while_its_path_changes_is_one_slide() -> None:
    def bar(frame: int) -> Record:
        # Dots mount before it every 3 frames, so its path changes as it moves.
        return rec(f"/svg0/g{frame // 3}", g="g", x=100 + 40 * min(frame, 30), y=200, w=56, h=580)

    found = events(trace(50, bar))
    assert [event["kind"] for event in found] == ["slide"]


# --- Cleaning (B.5) -----------------------------------------------------------------------------


def test_an_element_that_blinks_out_and_back_is_no_event() -> None:
    def element(frame: int) -> Record | None:
        return None if frame == 20 else rec("/div0", x=500, y=500, w=300, h=100, t="Here")

    found = events(trace(50, element))
    assert found == []


def test_a_text_that_reappears_where_it_stood_is_no_entrance() -> None:
    def old(frame: int) -> Record | None:
        return rec("/div0", x=100, y=100, w=200, h=50, t="Hello") if frame <= 10 else None

    def new(frame: int) -> Record | None:
        # Two frames later, 8 px off and a little wider: not found by any track rule.
        return rec("/div1", x=108, y=100, w=210, h=50, t="Hello") if frame >= 12 else None

    found = events(trace(40, old, new))
    assert of_kind(found, "fade", "fade_slide", "pop", "scale_in") == []


def test_an_element_without_text_is_named_by_the_tallest_text_inside_it() -> None:
    found = events(
        trace(
            50,
            card("/div0", at=10, w=600, h=400),
            card("/div0/div0", at=10, x=800, y=400, w=300, h=40, text="Small print"),
            card("/div0/div1", at=10, x=800, y=500, w=300, h=90, text="Headline"),
        )
    )
    assert len(found) == 1
    assert found[0]["label"] == "Headline"
    assert found[0]["children"] == 2


def test_an_event_on_a_beat_is_marked_with_the_beat() -> None:
    found = events(
        trace(80, card("/div0", at=12), card("/div1", at=50, x=100, w=200)),
        beats={"b1": 10, "b2": 30},
    )
    assert [(event["start"], event["beat"]) for event in found] == [(12, "b1"), (50, None)]


def test_repeats_of_one_motion_are_loops_after_the_first() -> None:
    def blinker(frame: int) -> Record | None:
        # Fades in for 6 frames every 20 frames, then is gone.
        k = frame % 20
        if k >= 10:
            return None
        return rec("/div0", x=800, y=400, w=200, h=200, o=min(1.0, (k + 1) / 3), t="Live")

    found = of_kind(events(trace(100, blinker), beats={"b1": 60}), "fade")
    assert [(event["start"], event["loop"]) for event in found] == [
        (0, False),
        (20, True),
        (40, True),
        (60, False),  # on a beat: a story moment, not a loop
        (80, True),
    ]


def test_specks_alone_are_dropped() -> None:
    found = events(trace(40, card("/div0", at=10, w=12, h=12)))
    assert found == []


def test_accents_at_the_same_moment_merge_into_the_largest() -> None:
    found = events(
        trace(
            50,
            card("/div0", at=10, x=100, y=100, w=600, h=400),
            card("/div1", at=11, x=1200, y=600, w=200, h=200),
        )
    )
    assert len(found) == 1
    assert found[0]["box"][2] == 600 and found[0]["merged"] == 1


def test_items_arriving_one_after_another_are_a_list_build() -> None:
    found = events(
        trace(
            70,
            *(card(f"/div{i}", at=10 + 6 * i, x=200 + 500 * i, w=300, h=300) for i in range(3)),
        )
    )
    assert [(event["group"], event["group_index"]) for event in found] == [(1, 0), (1, 1), (1, 2)]


# --- The whole ----------------------------------------------------------------------------------


def test_the_same_trace_gives_the_same_events() -> None:
    frames = trace(
        80,
        card("/div0", at=5, text="Title"),
        scaled("/div1", 20, [0.2, 0.6, 0.95, 1.1, 1.0]),
        stroke("/svg0/path0", 30, 12, [900]),
    )
    head = TraceHead(width=W, height=H, fps=FPS, frames=len(frames))
    assert find_events(head, frames, {"b1": 20}) == find_events(head, frames, {"b1": 20})


def test_the_stored_value_has_its_measures_and_stats() -> None:
    frames = trace(30, card("/div0", at=5))
    result = find_events(TraceHead(width=W, height=H, fps=FPS, frames=30), frames, {})
    assert (result["fps"], result["frames"], result["width"], result["height"]) == (FPS, 30, W, H)
    assert set(result["stats"]) == {"tracks", "raw_events", "dropped"}
    assert EVENTS_VERSION >= 1


def test_the_api_knows_every_kind_and_family() -> None:
    assert set(get_args(MotionEventKind)) == set(KINDS)
    assert set(get_args(MotionEventFamily)) == set(FAMILIES.values())
