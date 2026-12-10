"""The motion events of the ten reference graphics (SND-003,
`Graphic_sound_implementation_phases.md` Appendix B.1 and B.7), from their real traces in
`fixtures/motion_traces/`.

`reference.json` holds each graphic's beats, the spike's event counts, and `change_peaks`: the
frames where its video changes most, measured from the rendered video. Every change peak must have
an event (a motion the trace sees and the rules keep). The counts are today's, as a guard: when a
rule changes on purpose, `EVENTS_VERSION` goes up and they are updated with it.
"""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path
from typing import Any

import pytest

from app.services import graphic_traces

FIXTURES = Path(__file__).parent / "fixtures" / "motion_traces"
REFERENCE: dict[str, Any] = json.loads((FIXTURES / "reference.json").read_text())
GRAPHICS = sorted(key for key in REFERENCE if not key.startswith("_"))

# Today's event counts. The spike's (Appendix B.1) are in reference.json; ours differ where the
# tracks are better: an element that grows around its content or sweeps while its path changes
# stays one element here instead of ending and starting again (graphic_motion_tracks rules 2, 3).
COUNTS = {
    "160": 12,
    "176": 19,
    "201": 16,
    "203": 15,
    "309": 16,
    "319": 27,
    "385": 27,
    "387": 53,
    "391": 47,
    "392": 11,
}
# The most today's counts may move before this guard fails, and the most they may stray from the
# spike's: a rule that doubles or halves the events is a mistake, not a tune.
COUNT_DRIFT = 0.1
SPIKE_DRIFT = 0.4
# A change peak is matched by an event within this many frames of its span.
PEAK_SLACK = 3


@cache
def found(graphic: str) -> dict[str, Any]:
    entry = REFERENCE[graphic]
    resolved = {"beats": {beat: {"frame": frame} for beat, frame in entry["beats"].items()}}
    return graphic_traces.work_out_events(FIXTURES / f"{graphic}.json.gz", resolved)


def events_of(graphic: str) -> list[dict[str, Any]]:
    return found(graphic)["events"]


@pytest.mark.parametrize("graphic", GRAPHICS)
def test_the_trace_reads_whole(graphic: str) -> None:
    entry = REFERENCE[graphic]
    with graphic_traces.TraceReader(FIXTURES / f"{graphic}.json.gz") as reader:
        frames = sum(1 for _ in reader.frames())
    assert reader.head.frames == frames == entry["frames"]
    assert (reader.head.width, reader.head.height, reader.head.fps) == (
        entry["width"],
        entry["height"],
        entry["fps"],
    )


@pytest.mark.parametrize("graphic", GRAPHICS)
def test_every_event_is_well_formed(graphic: str) -> None:
    frames = REFERENCE[graphic]["frames"]
    assert "error" not in found(graphic)
    for event in events_of(graphic):
        assert 0 <= event["start"] <= event["sync"] <= event["end"] < frames + 1, event
        assert event["label"]
        assert event["beat"] is None or event["beat"] in REFERENCE[graphic]["beats"]


@pytest.mark.parametrize("graphic", GRAPHICS)
def test_every_big_change_in_the_video_has_an_event(graphic: str) -> None:
    missing = [
        peak
        for peak in REFERENCE[graphic]["change_peaks"]
        if not any(
            event["start"] - PEAK_SLACK <= peak <= event["end"] + PEAK_SLACK
            for event in events_of(graphic)
        )
    ]
    assert missing == []


@pytest.mark.parametrize("graphic", GRAPHICS)
def test_the_count_of_events(graphic: str) -> None:
    count = len(events_of(graphic))
    assert abs(count - COUNTS[graphic]) <= COUNT_DRIFT * COUNTS[graphic], count
    spike = REFERENCE[graphic]["spike_events"]
    assert abs(count - spike) <= SPIKE_DRIFT * spike, (count, spike)


def test_319_the_57_pops_on_its_arrival_not_on_its_overshoot() -> None:
    pops = [e for e in events_of("319") if e["kind"] == "pop" and e["label"] == "57"]
    assert len(pops) == 1
    # It is fully visible at 233 and reaches 90 % of its size at 234; its overshoot tops at 236.
    assert pops[0]["sync"] in (233, 234)
    assert pops[0]["beat"] == "b6"


def test_391_the_dot_grid_is_one_swarm_and_its_repeats_are_loops() -> None:
    events = events_of("391")
    building = [e for e in events if e["start"] <= 33 and e["end"] >= 9]
    swarms = [e for e in building if e["kind"] == "swarm"]
    assert len(swarms) == 1 and swarms[0]["facts"]["count"] > 200
    # The dots are not dozens of pops.
    assert len([e for e in building if e["family"] == "accent"]) <= 5
    # The bar that sweeps the grid again and again is a loop after its first sweep.
    sweeps = [e for e in events if e["kind"] == "slide" and e["label"] == "g 56x580"]
    assert len(sweeps) >= 3
    assert [e["loop"] for e in sweeps[:2]] == [False, True]


def test_309_the_letter_by_letter_reveal_is_one_list_of_small_fades() -> None:
    groups: dict[int, list[dict[str, Any]]] = {}
    for event in events_of("309"):
        if event["group"] is not None:
            groups.setdefault(event["group"], []).append(event)
    reveals = [
        members
        for members in groups.values()
        if len(members) >= 5 and all(e["kind"] == "fade" and e["sig"] < 0.006 for e in members)
    ]
    assert len(reveals) == 1


def test_392_a_line_draw_and_a_swarm_overlap() -> None:
    events = events_of("392")
    draws = [e for e in events if e["kind"] == "draw"]
    swarms = [e for e in events if e["kind"] == "swarm"]
    assert any(d["start"] <= s["end"] and s["start"] <= d["end"] for d in draws for s in swarms)


def test_the_events_are_the_same_every_time() -> None:
    entry = REFERENCE["319"]
    resolved = {"beats": {beat: {"frame": frame} for beat, frame in entry["beats"].items()}}
    again = graphic_traces.work_out_events(FIXTURES / "319.json.gz", resolved)
    assert again == found("319")
