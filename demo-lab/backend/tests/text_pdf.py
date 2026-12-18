"""Small PDFs with a real text layer, for the locate and page-image tests. Built with pypdfium2's
raw API: Helvetica text objects, one per line.
"""

from __future__ import annotations

import ctypes
import io

import pypdfium2 as pdfium
import pypdfium2.raw as pdfium_c

# Two pages. The renewal sentence runs over the page break, and page 1 has a curly quote.
PAGES: tuple[tuple[str, ...], ...] = (
    (
        "SUPPLY AGREEMENT",
        "This Agreement is governed by the laws of",
        "the State of New York. The parties’ rights",
        "continue until the end of the",
    ),
    (
        "Initial Term and renew automatically for",
        "successive one year periods.",
        "Nothing else here.",
    ),
)
PAGE_WIDTH = 612
PAGE_HEIGHT = 792


def text_pdf(pages: tuple[tuple[str, ...], ...] = PAGES) -> bytes:
    document = pdfium.PdfDocument.new()
    try:
        for lines in pages:
            page = document.new_page(PAGE_WIDTH, PAGE_HEIGHT)
            y = 740
            for line in lines:
                obj = pdfium_c.FPDFPageObj_NewTextObj(document.raw, b"Helvetica", 12.0)
                wide = ctypes.create_string_buffer((line + "\x00").encode("utf-16-le"))
                pdfium_c.FPDFText_SetText(
                    obj, ctypes.cast(wide, ctypes.POINTER(pdfium_c.FPDF_WCHAR))
                )
                pdfium_c.FPDFPageObj_Transform(obj, 1, 0, 0, 1, 72, y)
                pdfium_c.FPDFPage_InsertObject(page.raw, obj)
                y -= 20
            if not pdfium_c.FPDFPage_GenerateContent(page.raw):
                raise RuntimeError("PDFium could not write the page's content.")
            page.close()
        buffer = io.BytesIO()
        document.save(buffer)
        return buffer.getvalue()
    finally:
        document.close()


def plain_text(pages: tuple[tuple[str, ...], ...] = PAGES) -> str:
    """The same contract as `contract.txt` would hold it."""
    return "\n\n".join("\n".join(lines) for lines in pages) + "\n"
