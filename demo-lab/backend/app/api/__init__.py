"""All routes live under `/api`."""

from __future__ import annotations

from fastapi import APIRouter

from app.api import attempts, cases, families, health, prices, results, runs, suites, tasks

api_router = APIRouter(prefix="/api")
api_router.include_router(health.router)
api_router.include_router(families.router)
api_router.include_router(suites.router)
api_router.include_router(cases.router)
api_router.include_router(tasks.router)
api_router.include_router(prices.router)
api_router.include_router(runs.router)
api_router.include_router(results.router)
api_router.include_router(attempts.router)
