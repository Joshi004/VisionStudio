"""The figure focus of a footage page or PDF piece (capture tool version 3, `focus_kind`
`figure`): the import's checks, what is stored, the item key, and how the clip frames it.
"""

from __future__ import annotations

from typing import Any

from app.services import footage_checks, footage_clip_layout
from app.services.evidence_checks import _Reasons

PAGE_TEXT = b"Intro.\nHigh, medium, and low projections of the future human world population\n"
FIGURE_WORDS = "High, medium, and low projections of the future human world population"


def _page_capture(**changes: Any) -> dict[str, Any]:
    capture: dict[str, Any] = {
        "tool": "vision-footage-capture",
        "tool_version": "3",
        "viewport": [360, 640],
        "device_scale": 4,
        "focus_text": FIGURE_WORDS,
        "focus_rects": [[0.044, 0.223, 0.912, 0.114]],
        "focus_kind": "figure",
    }
    capture.update(changes)
    return capture


def _check(capture: dict[str, Any], kind: str = "page") -> tuple[bool, list[str]]:
    problems = _Reasons()
    missing = footage_checks._check_focus(kind, capture, {"text_copy": PAGE_TEXT}, None, problems)
    return missing, problems.items


def test_a_figure_box_passes() -> None:
    assert _check(_page_capture()) == (False, [])


def test_a_figure_is_one_box() -> None:
    capture = _page_capture(focus_rects=[[0.1, 0.1, 0.5, 0.1], [0.1, 0.3, 0.5, 0.1]])
    assert _check(capture)[1] == ["A figure focus is exactly one rectangle."]


def test_a_figure_box_is_not_tiny() -> None:
    _, problems = _check(_page_capture(focus_rects=[[0.1, 0.1, 0.05, 0.05]]))
    assert problems and "figure box" in problems[0]


def test_an_unknown_focus_kind_is_refused() -> None:
    _, problems = _check(_page_capture(focus_kind="chart"))
    assert problems and "focus_kind" in problems[0]


def test_an_image_has_no_focus_kind() -> None:
    capture = {"focus_rects": [], "focus_text": None, "focus_kind": "figure"}
    assert _check(capture, kind="image")[1] == ["An image has no focus."]


def test_the_stored_capture_keeps_only_a_figure_kind() -> None:
    figure = footage_checks._tidy_still(_page_capture(), "page", (1440, 10240))
    assert figure["focus_kind"] == "figure"
    text = footage_checks._tidy_still(_page_capture(focus_kind=None), "page", (1440, 10240))
    assert "focus_kind" not in text


def test_the_key_of_a_text_focus_is_unchanged() -> None:
    values = {
        "kind": "page",
        "hashes": {"image": "a"},
        "slots": ["image"],
        "page": None,
        "rects": [[0.1, 0.2, 0.3, 0.04]],
    }
    before = footage_checks._item_key("f1", values=values, unusable_id=None)
    # The payload of a text focus has no focus_kind key, as before version 3 of the tool.
    assert before == footage_checks._item_key("f1", values=dict(values), unusable_id=None)
    figure = footage_checks._item_key(
        "f1", values={**values, "focus_kind": "figure"}, unusable_id=None
    )
    assert figure != before


def _inside(camera: tuple[float, ...], box: tuple[float, ...]) -> bool:
    return (
        camera[0] <= box[0]
        and camera[1] <= box[1]
        and camera[0] + camera[2] >= box[0] + box[2]
        and camera[1] + camera[3] >= box[1] + box[3]
    )


def test_a_page_figure_is_framed_whole() -> None:
    image = (1440, 10240)
    box = (63.0, 2283.0, 1313.0, 1167.0)
    plan = footage_clip_layout.page_plan(
        image, (360, 640), (1080, 1920), [box], fps=24, frames=96, address="x", figure=True
    )
    assert plan.figure
    assert plan.end is not None and _inside(plan.end, box)
    resolved = footage_clip_layout.resolved_for(
        plan,
        accent="#FF0000",
        background="#000000",
        fonts={"display": "a", "text": "b"},
        frame_size=(1080, 1920),
    )
    assert resolved["focus_kind"] == "figure"


def test_a_pdf_figure_is_framed_whole() -> None:
    image = (2895, 4096)
    box = (145.0, 123.0, 1592.0, 696.0)
    plan = footage_clip_layout.pdf_plan(image, (1080, 1920), [box], fps=24, frames=96, figure=True)
    assert plan.end is not None and _inside(plan.end, box)


def test_a_text_focus_has_no_focus_kind() -> None:
    plan = footage_clip_layout.page_plan(
        (1440, 10240),
        (360, 640),
        (1080, 1920),
        [(60.0, 2000.0, 900.0, 60.0)],
        fps=24,
        frames=96,
        address="x",
    )
    resolved = footage_clip_layout.resolved_for(
        plan,
        accent="#FF0000",
        background="#000000",
        fonts={"display": "a", "text": "b"},
        frame_size=(1080, 1920),
    )
    assert not plan.figure and "focus_kind" not in resolved


def test_is_figure_reads_the_capture() -> None:
    assert footage_clip_layout.is_figure({"focus_kind": "figure"})
    assert not footage_clip_layout.is_figure({"focus_rects": []})
    assert not footage_clip_layout.is_figure(None)
