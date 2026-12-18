"""Reading PDFs with pypdfium2: facts, page images, and the text with the boxes of its
characters (CL-002, CL-003).

PDFium is not thread-safe, so every use goes through `PDFIUM_LOCK`. Blocking: call from a thread.

Boxes are given as fractions of the page as it is shown, (x0, y0, x1, y1) from the top left,
so the screens can draw them over a page image of any size. They follow the page's crop box and
its rotation, as the rendering does.
"""

from __future__ import annotations

import struct
import threading
import zlib
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import pypdfium2 as pdfium
import pypdfium2.raw as pdfium_c

Box = tuple[float, float, float, float]

PDFIUM_LOCK = threading.Lock()

# A first page with fewer characters of text than this is taken to have no text layer (a scan).
TEXT_LAYER_MIN_CHARS = 50


@dataclass(frozen=True)
class PdfFacts:
    pages: int
    text_layer: bool


def pdf_facts(path: Path) -> PdfFacts:
    """The number of pages, and whether the first page has a text layer. Raises
    `pdfium.PdfiumError` for a file that is not a readable PDF.
    """
    with PDFIUM_LOCK:
        document = pdfium.PdfDocument(str(path))
        try:
            pages = len(document)
            text_layer = False
            if pages:
                page = document[0]
                try:
                    textpage = page.get_textpage()
                    try:
                        text = textpage.get_text_range()
                    finally:
                        textpage.close()
                finally:
                    page.close()
                text_layer = len(text.strip()) >= TEXT_LAYER_MIN_CHARS
        finally:
            document.close()
    return PdfFacts(pages=pages, text_layer=text_layer)


class PageOutOfRange(IndexError):
    """The PDF has no such page."""


def _png(width: int, height: int, channels: int, stride: int, buffer: bytes) -> bytes:
    """An 8-bit RGB (3 channels) or RGBA (4) PNG from raw rows, without pillow."""
    row_bytes = width * channels
    raw = b"".join(
        b"\x00" + buffer[row * stride : row * stride + row_bytes] for row in range(height)
    )
    colour_type = 2 if channels == 3 else 6

    def chunk(kind: bytes, data: bytes) -> bytes:
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))

    header = struct.pack(">IIBBBBB", width, height, 8, colour_type, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(raw, 6))
        + chunk(b"IEND", b"")
    )


def render_page_png(path: Path, page_no: int, width: int) -> bytes:
    """Page `page_no` (from 1) as a PNG `width` pixels wide, on white. Raises `PageOutOfRange`,
    or `pdfium.PdfiumError` for a file that is not a readable PDF.
    """
    with PDFIUM_LOCK:
        document = pdfium.PdfDocument(str(path))
        try:
            if not 1 <= page_no <= len(document):
                raise PageOutOfRange(f"The PDF has {len(document)} pages.")
            page = document[page_no - 1]
            try:
                scale = width / page.get_width()
                bitmap = page.render(scale=scale, rev_byteorder=True)
                try:
                    data = bytes(bitmap.buffer)
                    return _png(bitmap.width, bitmap.height, bitmap.n_channels, bitmap.stride, data)
                finally:
                    bitmap.close()
            finally:
                page.close()
        finally:
            document.close()


@dataclass(frozen=True)
class PdfText:
    """Every page's characters, one per PDFium character index (generated line breaks
    included), so a position in a page's string is the index of its box.
    """

    pages: tuple[str, ...]


def _file_id(path: Path) -> tuple[str, int, int]:
    stat = path.stat()
    return str(path), stat.st_size, stat.st_mtime_ns


@lru_cache(maxsize=8)
def _pdf_text(path: str, size: int, mtime_ns: int) -> PdfText:
    with PDFIUM_LOCK:
        document = pdfium.PdfDocument(path)
        try:
            pages = []
            for index in range(len(document)):
                page = document[index]
                try:
                    textpage = page.get_textpage()
                    try:
                        count = textpage.count_chars()
                        pages.append(
                            "".join(
                                chr(pdfium_c.FPDFText_GetUnicode(textpage, i) or 0xFFFD)
                                for i in range(count)
                            )
                        )
                    finally:
                        textpage.close()
                finally:
                    page.close()
        finally:
            document.close()
    return PdfText(tuple(pages))


def pdf_text(path: Path) -> PdfText:
    """The PDF's text by character index, cached for the last few files (a long contract is
    not read again on every click). Raises `OSError` or `pdfium.PdfiumError`.
    """
    return _pdf_text(*_file_id(path))


def _shown_fraction(
    x: float, y: float, crop: tuple[float, float, float, float], rotation: int
) -> tuple[float, float]:
    """A point in PDF space as fractions of the page as shown, from the top left."""
    left, bottom, right, top = crop
    width, height = right - left, top - bottom
    if rotation == 90:
        return (y - bottom) / height, (x - left) / width
    if rotation == 180:
        return (right - x) / width, (y - bottom) / height
    if rotation == 270:
        return (top - y) / height, (right - x) / width
    return (x - left) / width, (top - y) / height


def _clamp(value: float) -> float:
    return min(1.0, max(0.0, value))


def _line_boxes(char_boxes: Iterable[Box]) -> list[Box]:
    """Joins character boxes (PDF space, in reading order) into one box per line: a character
    starts a new line when it does not overlap the line vertically by half its height, or
    goes back to the left.
    """
    lines: list[list[float]] = []
    for left, bottom, right, top in char_boxes:
        if right <= left and top <= bottom:
            continue  # a generated character (line break) has no box
        if lines:
            line = lines[-1]
            overlap = min(top, line[3]) - max(bottom, line[1])
            height = min(top - bottom, line[3] - line[1]) or 1.0
            if overlap >= height / 2 and left >= line[0] - 1:
                line[0] = min(line[0], left)
                line[1] = min(line[1], bottom)
                line[2] = max(line[2], right)
                line[3] = max(line[3], top)
                continue
        lines.append([left, bottom, right, top])
    return [(line[0], line[1], line[2], line[3]) for line in lines]


def char_boxes(path: Path, wanted: Mapping[int, Iterable[int]]) -> dict[int, list[Box]]:
    """For each page (from 1) the boxes of the given character indices, one per line of text,
    as fractions of the page as shown. Raises `OSError` or `pdfium.PdfiumError`.
    """
    found: dict[int, list[Box]] = {}
    with PDFIUM_LOCK:
        document = pdfium.PdfDocument(str(path))
        try:
            for page_no in sorted(wanted):
                if not 1 <= page_no <= len(document):
                    continue
                page = document[page_no - 1]
                try:
                    crop = page.get_cropbox()
                    rotation = page.get_rotation() % 360
                    textpage = page.get_textpage()
                    try:
                        count = textpage.count_chars()
                        indices = sorted({i for i in wanted[page_no] if 0 <= i < count})
                        raw = [textpage.get_charbox(i, loose=True) for i in indices]
                    finally:
                        textpage.close()
                finally:
                    page.close()
                boxes = []
                for left, bottom, right, top in _line_boxes(raw):
                    x0, y0 = _shown_fraction(left, top, crop, rotation)
                    x1, y1 = _shown_fraction(right, bottom, crop, rotation)
                    boxes.append(
                        (
                            _clamp(min(x0, x1)),
                            _clamp(min(y0, y1)),
                            _clamp(max(x0, x1)),
                            _clamp(max(y0, y1)),
                        )
                    )
                if boxes:
                    found[page_no] = boxes
        finally:
            document.close()
    return found
