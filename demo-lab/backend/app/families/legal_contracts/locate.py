"""Where a passage is in a contract (Demo_lab_mvp_implementation_phases.md §4.12, CL-003).

The passage is looked for in the PDF's text layer, which gives pages and boxes for the viewer,
and in `contract.txt`, which gives spans for the text fallback. Both are always searched, so the
screen can switch to the text even when the PDF was found. The matching rules are in
`app/core/textmatch.py`.

A match may run over a page break: each page then gets its own `Location`, in page order. A PDF
that cannot be read, or has no text layer, gives no locations, and the text is still searched.
"""

from __future__ import annotations

import logging
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

import pypdfium2 as pdfium

from app.core.pdf import char_boxes, pdf_text
from app.core.textmatch import IndexedText, find, index_text, text_spans
from app.families.base import CaseData, LocateResult, Location

_logger = logging.getLogger(__name__)

PdfPointer = tuple[int, int]  # (page from 1, PDFium character index)


@lru_cache(maxsize=8)
def _pdf_index(path: str, size: int, mtime_ns: int) -> IndexedText[PdfPointer]:
    text = pdf_text(Path(path))
    return IndexedText.build(
        (char, (page_no, index))
        for page_no, page in enumerate(text.pages, start=1)
        for index, char in enumerate(page)
    )


@lru_cache(maxsize=8)
def _text_index(path: str, size: int, mtime_ns: int) -> tuple[str, IndexedText[int]]:
    text = Path(path).read_text(encoding="utf-8")
    return text, index_text(text)


def _file_id(path: Path) -> tuple[str, int, int]:
    stat = path.stat()
    return str(path), stat.st_size, stat.st_mtime_ns


def _in_pdf(path: Path, text: str) -> tuple[tuple[Location, ...], bool]:
    try:
        indexed = _pdf_index(*_file_id(path))
    except (OSError, pdfium.PdfiumError) as exc:
        _logger.warning("locate: cannot read %s: %s", path, exc)
        return (), False
    match = find(indexed, text)
    if match is None:
        return (), False
    wanted: dict[int, set[int]] = defaultdict(set)
    for span in match.spans:
        for page_no, index in indexed.pointers_of(span):
            wanted[page_no].add(index)
    try:
        boxes = char_boxes(path, wanted)
    except (OSError, pdfium.PdfiumError) as exc:
        _logger.warning("locate: cannot read the boxes in %s: %s", path, exc)
        return (), False
    locations = tuple(
        Location(page=page_no, boxes=tuple(boxes[page_no]), exact=match.exact)
        for page_no in sorted(boxes)
    )
    return locations, match.exact


def _in_text(path: Path, text: str) -> tuple[tuple[tuple[int, int], ...], bool]:
    try:
        _, indexed = _text_index(*_file_id(path))
    except (OSError, UnicodeDecodeError) as exc:
        _logger.warning("locate: cannot read %s: %s", path, exc)
        return (), False
    match = find(indexed, text)
    if match is None:
        return (), False
    return tuple(text_spans(indexed, match)), match.exact


def locate(case: CaseData, text: str, data_dir: Path) -> LocateResult:
    """Where `text` is in the case's PDF and in its text. Blocking."""
    locations: tuple[Location, ...] = ()
    pdf_exact = False
    if case.inputs.get("pdf"):
        locations, pdf_exact = _in_pdf(data_dir / str(case.inputs["pdf"]), text)
    spans: tuple[tuple[int, int], ...] = ()
    text_exact = False
    if case.inputs.get("text"):
        spans, text_exact = _in_text(data_dir / str(case.inputs["text"]), text)
    return LocateResult(
        locations=locations,
        text_spans=spans,
        exact=pdf_exact if locations else text_exact,
    )
