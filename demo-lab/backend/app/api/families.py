"""Task families and their importers: `GET /api/families` and
`POST /api/families/{family_key}/import/{importer_key}`.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.api.tasks import TaskOut, task_out
from app.engine import imports, tasks
from app.families.base import Item
from app.families.registry import FAMILIES, UnknownFamily

router = APIRouter(tags=["families"])


class ItemOut(BaseModel):
    id: str
    label: str
    level: int
    question: str
    value_kind: str


class ImporterOut(BaseModel):
    key: str
    title: str
    suite_key: str


class FamilyOut(BaseModel):
    key: str
    title: str
    input_kind: str
    output_kind: str
    items: list[ItemOut]
    importers: list[ImporterOut]


class BusyOut(BaseModel):
    detail: str
    task_id: int | None


def item_out(item: Item) -> ItemOut:
    return ItemOut(
        id=item.id,
        label=item.label,
        level=item.level,
        question=item.question,
        value_kind=item.value_kind,
    )


@router.get("/families", response_model=list[FamilyOut])
async def list_families() -> list[FamilyOut]:
    return [
        FamilyOut(
            key=family.key,
            title=family.title,
            input_kind=family.input_kind,
            output_kind=family.output_kind,
            items=[item_out(item) for item in family.items(None)],
            importers=[
                ImporterOut(key=importer.key, title=importer.title, suite_key=importer.suite_key)
                for importer in family.importers().values()
            ],
        )
        for family in FAMILIES.values()
    ]


@router.post(
    "/families/{family_key}/import/{importer_key}",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=TaskOut,
    responses={
        404: {"description": "No such family or importer."},
        409: {"model": BusyOut, "description": "This import is already running."},
        503: {"description": "The data folder is not available."},
    },
)
async def start_import(family_key: str, importer_key: str) -> TaskOut | JSONResponse:
    """Starts the import in the background. Poll `GET /api/tasks/{id}` for its progress."""
    try:
        row = await imports.start_import(family_key, importer_key)
    except (UnknownFamily, imports.UnknownImporter) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from None
    except tasks.TaskBusy as exc:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content=BusyOut(
                detail="This import is already running.", task_id=exc.task_id
            ).model_dump(),
        )
    return task_out(row)
