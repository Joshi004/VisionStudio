"""Where a passage is in a contract: PDF pages with boxes, and spans of the text
(app/families/legal_contracts/locate.py, app/core/pdf.py).
"""

from __future__ import annotations

from pathlib import Path

import pytest

from app.core.pdf import PageOutOfRange, char_boxes, pdf_text, render_page_png
from app.families.base import CaseData
from app.families.registry import FAMILIES
from tests.text_pdf import plain_text, text_pdf

FAMILY = FAMILIES["legal_contracts"]


def _case(data_dir: Path, pdf: bytes | None = None, text: str | None = None) -> CaseData:
    folder = data_dir / "suites" / "s" / "cases" / "c-1"
    folder.mkdir(parents=True)
    (folder / "contract.pdf").write_bytes(text_pdf() if pdf is None else pdf)
    (folder / "contract.txt").write_text(plain_text() if text is None else text, encoding="utf-8")
    return CaseData(
        id=1,
        case_key="c-1",
        position=1,
        source="test",
        source_ref="c-1.pdf",
        source_url=None,
        inputs={
            "text": "suites/s/cases/c-1/contract.txt",
            "pdf": "suites/s/cases/c-1/contract.pdf",
        },
        meta={},
        expected={},
        labels_raw={},
    )


def _inside(box: tuple[float, float, float, float]) -> bool:
    x0, y0, x1, y1 = box
    return 0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1


def test_a_passage_on_one_page(tmp_path: Path) -> None:
    case = _case(tmp_path)
    result = FAMILY.locate(case, "governed by the laws of the State of New York", tmp_path)
    assert result.exact
    [location] = result.locations
    assert location.page == 1
    assert location.exact
    # Two lines of text, so two boxes, one under the other, near the top of the page.
    assert len(location.boxes) == 2
    assert all(_inside(box) for box in location.boxes)
    first, second = location.boxes
    assert first[1] < second[1]
    assert first[1] < 0.15
    # "governed" is partway along its line; the second line starts at the left margin.
    assert first[0] > 0.2
    assert second[0] == pytest.approx(72 / 612, abs=0.01)
    [(start, end)] = result.text_spans
    assert plain_text()[start:end].startswith("governed by the laws of\nthe State")


def test_a_curly_quote_matches_a_straight_one(tmp_path: Path) -> None:
    case = _case(tmp_path)
    result = FAMILY.locate(case, "The parties' rights", tmp_path)
    assert [location.page for location in result.locations] == [1]


def test_a_passage_over_the_page_break(tmp_path: Path) -> None:
    case = _case(tmp_path)
    result = FAMILY.locate(
        case, "continue until the end of the Initial Term and renew automatically", tmp_path
    )
    assert [location.page for location in result.locations] == [1, 2]
    assert all(len(location.boxes) == 1 for location in result.locations)
    assert result.exact


def test_a_passage_found_only_in_part(tmp_path: Path) -> None:
    case = _case(tmp_path)
    result = FAMILY.locate(case, "SUPPLY AGREEMENT<omitted>a clause that is not there", tmp_path)
    assert not result.exact
    [location] = result.locations
    assert location.page == 1 and not location.exact


def test_text_only_in_the_text_file(tmp_path: Path) -> None:
    case = _case(tmp_path, text=plain_text() + "Schedule A: prices are fixed.\n")
    result = FAMILY.locate(case, "Schedule A: prices are fixed", tmp_path)
    assert result.locations == ()
    [(start, end)] = result.text_spans
    assert result.exact
    assert (tmp_path / case.inputs["text"]).read_text()[start:end] == "Schedule A: prices are fixed"


def test_nothing_found(tmp_path: Path) -> None:
    case = _case(tmp_path)
    result = FAMILY.locate(case, "an arbitration clause", tmp_path)
    assert result.locations == () and result.text_spans == () and not result.exact


def test_an_unreadable_pdf_still_gives_the_text(tmp_path: Path) -> None:
    case = _case(tmp_path, pdf=b"not a pdf")
    result = FAMILY.locate(case, "renew automatically", tmp_path)
    assert result.locations == ()
    assert len(result.text_spans) == 1


def test_pdf_text_and_boxes(tmp_path: Path) -> None:
    path = tmp_path / "a.pdf"
    path.write_bytes(text_pdf())
    text = pdf_text(path)
    assert len(text.pages) == 2
    assert text.pages[0].startswith("SUPPLY AGREEMENT")
    boxes = char_boxes(path, {1: range(0, 6), 3: [0]})
    assert list(boxes) == [1]
    [box] = boxes[1]
    assert _inside(box)


def test_page_png(tmp_path: Path) -> None:
    path = tmp_path / "a.pdf"
    path.write_bytes(text_pdf())
    png = render_page_png(path, 2, 800)
    assert png.startswith(b"\x89PNG\r\n\x1a\n")
    width = int.from_bytes(png[16:20], "big")
    height = int.from_bytes(png[20:24], "big")
    assert width == 800
    assert abs(height - 800 * 792 / 612) <= 1
    with pytest.raises(PageOutOfRange):
        render_page_png(path, 3, 800)
