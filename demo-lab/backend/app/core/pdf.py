"""Reading PDFs with pypdfium2.

PDFium is not thread-safe, so every use goes through `PDFIUM_LOCK`, including page images and
text search later (CL-003). Blocking: call from a thread.
"""

from __future__ import annotations

import threading
from dataclasses import dataclass
from pathlib import Path

import pypdfium2 as pdfium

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
