"""The FastAPI application factory.

Middleware order matters: the first entry in `middleware=` below is the
outermost, so every request meets the Host check before the Origin check
(ANALYSIS.md Section 3.7; Phase 1's security baseline).
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.middleware import Middleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api import api_router
from app.core import outbound
from app.core.config import get_config
from app.core.logging import configure_logging
from app.core.security import OriginCheckMiddleware
from app.db.session import engine
from app.jobs import dispatcher
from app.services import db_snapshots, graphic_traces, project_summaries
from app.services.ffmpeg import tool_version
from app.services.storage import FilesFolderUnavailable, get_storage

_logger = logging.getLogger(__name__)


@asynccontextmanager
async def _lifespan(app: FastAPI) -> AsyncIterator[None]:
    config = get_config()
    storage = get_storage()
    # STOR-001: a missing or wrong files folder must not get a new empty media folder, and
    # nothing in it may be cleared. The app still starts, so the health check can say why.
    problem = await asyncio.to_thread(storage.files_folder_problem)
    if problem is not None:
        _logger.error("startup: %s", problem)
    else:
        config.media_dir.mkdir(parents=True, exist_ok=True)
        # Temp files of an upload that was cut short by a restart (Phase 3). Stored media stays.
        await asyncio.to_thread(storage.clear_tmp)

    # Read once at startup (Phase 1 decision): GET /api/health just reports these,
    # it never shells out on every request.
    app.state.ffmpeg_version = await tool_version("ffmpeg")
    app.state.ffprobe_version = await tool_version("ffprobe")
    _logger.info(
        "startup: ffmpeg=%s ffprobe=%s", app.state.ffmpeg_version, app.state.ffprobe_version
    )

    outbound.start()
    await dispatcher.start()
    db_snapshots.start()
    # SND-003: motion events of an older rules version (or none) are worked out again from their
    # stored traces, in the background.
    graphic_traces.start_refresh()

    yield

    # The loop and its tasks first: they use the outbound client and the database.
    await graphic_traces.stop_refresh()
    await project_summaries.stop()
    await db_snapshots.stop()
    await dispatcher.stop()
    await outbound.close()
    await engine.dispose()


async def _files_folder_unavailable(request: Request, exc: Exception) -> JSONResponse:
    """A request that needed to store a file while the files folder is not usable (STOR-001)."""
    return JSONResponse(status_code=503, content={"detail": str(exc)})


def create_app() -> FastAPI:
    configure_logging(get_config().log_level)

    app = FastAPI(
        title="Vision AI STD",
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
        swagger_ui_oauth2_redirect_url=None,
        lifespan=_lifespan,
        middleware=[
            # Outermost: reject requests to a Host other than localhost/127.0.0.1.
            Middleware(
                TrustedHostMiddleware,
                allowed_hosts=["localhost", "127.0.0.1"],
                www_redirect=False,
            ),
            # Inside that: reject state-changing requests whose Origin doesn't match Host.
            Middleware(OriginCheckMiddleware),
        ],
    )
    app.include_router(api_router)
    app.add_exception_handler(FilesFolderUnavailable, _files_folder_unavailable)
    return app


app = create_app()
