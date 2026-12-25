"""`GET /api/health`: the database, the data folder and the worker.
`GET /api/health/live`: only "the process answers", for Docker's health check.

The database is checked through the app's own engine, because `foreign_keys` is a per-connection
SQLite setting. The status is 200 `ok` or 503 `degraded`, with the same body either way.
"""

from __future__ import annotations

import asyncio
from typing import Literal

from fastapi import APIRouter, Response, status
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_config
from app.core.data_folder import data_folder_problem
from app.db.session import SessionDep
from app.engine import worker

router = APIRouter()


class DatabaseStatus(BaseModel):
    ok: bool
    journal_mode: str | None = None
    foreign_keys: int | None = None
    revision: str | None = None


class DataFolderStatus(BaseModel):
    ok: bool
    # Where the folder is on the Mac (or in the container, when that is not known).
    host_path: str
    problem: str | None = None


class WorkerStatus(BaseModel):
    running: bool
    in_flight: int = 0  # model calls in flight now


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    database: DatabaseStatus
    data_folder: DataFolderStatus
    worker: WorkerStatus


class LiveResponse(BaseModel):
    ok: bool


async def _check_database(session: AsyncSession) -> DatabaseStatus:
    try:
        await session.execute(text("SELECT 1"))
        journal_mode = (await session.execute(text("PRAGMA journal_mode"))).scalar_one()
        foreign_keys = (await session.execute(text("PRAGMA foreign_keys"))).scalar_one()
        revision = (
            await session.execute(text("SELECT version_num FROM alembic_version"))
        ).scalar_one_or_none()
    except SQLAlchemyError:
        return DatabaseStatus(ok=False)

    ok = journal_mode == "wal" and foreign_keys == 1 and revision is not None
    return DatabaseStatus(
        ok=ok, journal_mode=journal_mode, foreign_keys=foreign_keys, revision=revision
    )


async def _check_data_folder() -> DataFolderStatus:
    config = get_config()
    problem = await asyncio.to_thread(data_folder_problem)
    return DataFolderStatus(
        ok=problem is None,
        host_path=str(config.data_host_dir or config.data_dir),
        problem=problem,
    )


@router.get(
    "/health",
    response_model=HealthResponse,
    responses={503: {"model": HealthResponse, "description": "Something is not OK."}},
)
async def get_health(response: Response, session: SessionDep) -> HealthResponse:
    database = await _check_database(session)
    data_folder = await _check_data_folder()
    running = worker.is_running()

    healthy = database.ok and data_folder.ok and running
    response.status_code = status.HTTP_200_OK if healthy else status.HTTP_503_SERVICE_UNAVAILABLE
    return HealthResponse(
        status="ok" if healthy else "degraded",
        database=database,
        data_folder=data_folder,
        worker=WorkerStatus(running=running, in_flight=worker.in_flight()),
    )


@router.get("/health/live", response_model=LiveResponse)
async def get_live() -> LiveResponse:
    return LiveResponse(ok=True)
