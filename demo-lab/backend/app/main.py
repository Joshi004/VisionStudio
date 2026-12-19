"""The Demo lab's FastAPI application (Demo_lab_mvp_implementation_phases.md, CL-001).

Pattern: Vision AI STD's `backend/app/main.py`. Middleware order matters: the first entry is the
outermost, so every request meets the Host check before the Origin check.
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
from app.core.data_folder import DataFolderUnavailable, data_folder_problem
from app.core.logging import configure_logging
from app.core.security import OriginCheckMiddleware
from app.db.session import engine
from app.engine import tasks, worker
from app.engine.pricing import seed_prices

_logger = logging.getLogger(__name__)


@asynccontextmanager
async def _lifespan(app: FastAPI) -> AsyncIterator[None]:
    # A missing data folder marker does not stop the app: the health check and the screens say
    # what is wrong, and file work is refused until it is fixed.
    problem = await asyncio.to_thread(data_folder_problem)
    if problem is not None:
        _logger.error("startup: %s", problem)

    # Tasks the last process left running will never finish.
    await tasks.mark_interrupted()
    # The listed prices that are missing (engine/price_list.py), unconfirmed.
    await seed_prices()
    outbound.start()
    # Marks what the last process left in flight as interrupted, then starts the loop.
    await worker.start()

    yield

    # Tasks and the worker first: they use the outbound client and the database.
    await tasks.stop()
    await worker.stop()
    await outbound.close()
    await engine.dispose()


async def _data_folder_unavailable(request: Request, exc: Exception) -> JSONResponse:
    """A request that needed the data folder while it is not usable."""
    return JSONResponse(status_code=503, content={"detail": str(exc)})


def create_app() -> FastAPI:
    configure_logging(get_config().log_level)

    app = FastAPI(
        title="Demo lab",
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
    app.add_exception_handler(DataFolderUnavailable, _data_folder_unavailable)
    return app


app = create_app()
