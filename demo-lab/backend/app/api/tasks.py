"""Background tasks, for the screens to poll: `GET /api/tasks/{id}` and `GET /api/tasks`."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select

from app.db.models import Task
from app.db.session import SessionDep

router = APIRouter(tags=["tasks"])


class TaskProgress(BaseModel):
    step: str
    done: int | None = None
    total: int | None = None


class TaskOut(BaseModel):
    id: int
    kind: str
    key: str
    params: dict[str, Any]
    status: str
    progress: TaskProgress | None
    message: str | None
    result: dict[str, Any] | None
    error: str | None
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


def task_out(row: Task) -> TaskOut:
    return TaskOut(
        id=row.id,
        kind=row.kind,
        key=row.key,
        params=row.params,
        status=row.status,
        progress=TaskProgress(**row.progress) if row.progress else None,
        message=row.message,
        result=row.result,
        error=row.error,
        created_at=row.created_at,
        started_at=row.started_at,
        finished_at=row.finished_at,
    )


@router.get("/tasks/{task_id}", response_model=TaskOut)
async def get_task(task_id: int, session: SessionDep) -> TaskOut:
    row = await session.get(Task, task_id)
    if row is None:
        raise HTTPException(status_code=404, detail="No such task.")
    return task_out(row)


@router.get("/tasks", response_model=list[TaskOut])
async def list_tasks(
    session: SessionDep,
    kind: str | None = None,
    key: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
) -> list[TaskOut]:
    """The newest tasks first, so a screen can find a task still running after a reload."""
    query = select(Task).order_by(Task.id.desc()).limit(limit)
    if kind is not None:
        query = query.where(Task.kind == kind)
    if key is not None:
        query = query.where(Task.key == key)
    return [task_out(row) for row in await session.scalars(query)]
