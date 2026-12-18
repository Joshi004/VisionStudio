"""A case's PDF for the screens (Demo_lab_mvp_implementation_phases.md §4.12, CL-003):
`GET /api/cases/{id}/pages/{n}` and `POST /api/cases/{id}/locate`.

Page images are rendered once and kept in the data folder's `tmp/pages/`, named after the PDF's
size and modification time, so a PDF changed by a draft rebuild gets new images. Where a passage
is comes from the case's family (`locate`), so these endpoints know nothing about contracts.
"""

from __future__ import annotations

import asyncio
import os
import re
import uuid
from pathlib import Path
from typing import Annotated, Literal

import pypdfium2 as pdfium
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, StringConstraints

from app.core.config import get_config
from app.core.data_folder import require_data_folder
from app.core.pdf import PageOutOfRange, render_page_png
from app.db.models import Suite, TestCase
from app.db.session import SessionDep
from app.engine.suites import to_case_data
from app.families.registry import get_family

router = APIRouter(tags=["cases"])

# The widths a page image is rendered at, so the cache stays small. The screen asks for the
# smallest one at least as wide as it shows the page.
PAGE_WIDTHS = (800, 1200, 1600)
MAX_TEXTS = 50
MAX_TEXT_CHARS = 20_000
_CACHE_HEADERS = {"Cache-Control": "private, max-age=86400"}
_SAFE_NAME = re.compile(r"[\w.-]+")

LocateText = Annotated[str, StringConstraints(min_length=1, max_length=MAX_TEXT_CHARS)]


class LocateIn(BaseModel):
    texts: list[LocateText] = Field(min_length=1, max_length=MAX_TEXTS)


class LocationOut(BaseModel):
    page: int
    boxes: list[tuple[float, float, float, float]]
    exact: bool


class LocateOut(BaseModel):
    """Where one text is: PDF pages with boxes, and spans of the case's text. `found` says
    which the screen should show: `pdf`, `text` (only the text has it) or `none`.
    """

    locations: list[LocationOut]
    text_spans: list[tuple[int, int]]
    exact: bool
    found: Literal["pdf", "text", "none"]


async def _case_and_suite(session: SessionDep, case_id: int) -> tuple[TestCase, Suite]:
    row = await session.get(TestCase, case_id)
    if row is None:
        raise HTTPException(status_code=404, detail="No such case.")
    suite = await session.get(Suite, row.suite_id)
    if suite is None:
        raise HTTPException(status_code=404, detail="No such suite.")
    return row, suite


def _page_image(pdf: Path, cache_dir: Path, page_no: int, width: int) -> Path:
    """The cached page image, rendered first when missing. Blocking."""
    stat = pdf.stat()
    target = cache_dir / f"{stat.st_size}-{stat.st_mtime_ns}-p{page_no}-w{width}.png"
    if target.is_file():
        return target
    data = render_page_png(pdf, page_no, width)
    cache_dir.mkdir(parents=True, exist_ok=True)
    temporary = target.with_name(f".{target.name}.{uuid.uuid4().hex}.tmp")
    temporary.write_bytes(data)
    os.replace(temporary, target)
    return target


@router.get(
    "/cases/{case_id}/pages/{page_no}",
    response_class=FileResponse,
    responses={
        200: {"content": {"image/png": {}}, "description": "The page as a PNG."},
        404: {"description": "No such case or page, or the case has no readable PDF."},
        422: {"description": "A width that is not 800, 1200 or 1600."},
        503: {"description": "The data folder is not available."},
    },
)
async def page_image(
    case_id: int,
    page_no: int,
    session: SessionDep,
    width: int = Query(default=1200, description="800, 1200 or 1600 pixels."),
) -> FileResponse:
    """One page of the case's PDF (pages count from 1), `width` pixels wide."""
    if width not in PAGE_WIDTHS:
        raise HTTPException(status_code=422, detail="The width must be 800, 1200 or 1600.")
    row, suite = await _case_and_suite(session, case_id)
    await asyncio.to_thread(require_data_folder)
    pdf_rel = row.inputs.get("pdf")
    if not pdf_rel:
        raise HTTPException(status_code=404, detail="This case has no PDF.")
    if not (_SAFE_NAME.fullmatch(suite.key) and _SAFE_NAME.fullmatch(row.case_key)):
        raise HTTPException(status_code=404, detail="This case's key cannot name a folder.")
    config = get_config()
    pdf = config.data_dir / str(pdf_rel)
    if not pdf.is_file():
        raise HTTPException(status_code=404, detail="This case's PDF is not in the data folder.")
    if page_no < 1:
        raise HTTPException(status_code=404, detail="Pages count from 1.")
    cache_dir = config.tmp_dir / "pages" / suite.key / row.case_key
    try:
        path = await asyncio.to_thread(_page_image, pdf, cache_dir, page_no, width)
    except PageOutOfRange as exc:
        raise HTTPException(status_code=404, detail=f"No page {page_no}. {exc}") from None
    except pdfium.PdfiumError:
        raise HTTPException(status_code=404, detail="This case's PDF cannot be read.") from None
    return FileResponse(path, media_type="image/png", headers=_CACHE_HEADERS)


@router.post(
    "/cases/{case_id}/locate",
    response_model=list[LocateOut],
    responses={
        404: {"description": "No such case."},
        503: {"description": "The data folder is not available."},
    },
)
async def locate(case_id: int, body: LocateIn, session: SessionDep) -> list[LocateOut]:
    """Where each text is in the case's input, in the order given."""
    row, suite = await _case_and_suite(session, case_id)
    await asyncio.to_thread(require_data_folder)
    family = get_family(suite.family_key)
    case = to_case_data(row)
    data_dir = get_config().data_dir

    def run() -> list[LocateOut]:
        found = []
        for text in body.texts:
            result = family.locate(case, text, data_dir)
            found.append(
                LocateOut(
                    locations=[
                        LocationOut(page=loc.page, boxes=list(loc.boxes), exact=loc.exact)
                        for loc in result.locations
                    ],
                    text_spans=list(result.text_spans),
                    exact=result.exact,
                    found="pdf" if result.locations else "text" if result.text_spans else "none",
                )
            )
        return found

    return await asyncio.to_thread(run)
