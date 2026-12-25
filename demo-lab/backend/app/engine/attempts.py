"""One attempt: one call to one model for one case, and everything about it recorded
(Demo_lab_mvp_implementation_phases.md §4.6, §4.8, CL-004).

The worker marks an attempt `running` and starts `run_attempt`. It builds the request from the
suite's own prompt (`family.build_request`), sends it through the provider, and records:

- **every try** in `attempt.tries`: the answer, and each transport failure, cut-off stream or
  interruption, with whether it may have been billed and its estimate;
- **transport failures** (no answer, 429, 5xx, a cut-off stream) are retried up to 3 times with
  backoff (2 s, 10 s, 30 s, or the server's `Retry-After` up to 60 s). An unusable answer is never
  sent back with a correction (CD-13);
- **an answer with `usage`** always counts its cost, even when its JSON is broken or cut off;
- **an answer without `usage`** gets `usage_missing` and a cost estimated from characters ÷ 4;
- **the reasoning** goes to `runs/<run id>/reasoning/<attempt id>.txt` in the data folder;
- **the cost** is saved with its calculation and added to the run's spend in one transaction.

A missing or refused key, or a missing data folder, puts the attempt back to `waiting` and stops
the run (`auth`, `data_folder`), so the owner fixes it once and resumes.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import math
import os
import uuid
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

from sqlalchemy import update

from app.core.config import get_config
from app.core.data_folder import DataFolderUnavailable, require_data_folder
from app.db.models import Attempt, Price, Run, Suite, TestCase
from app.db.session import SessionLocal
from app.db.types import utcnow
from app.engine import judging
from app.engine.pricing import attempt_cost
from app.engine.runs import target_of
from app.engine.suites import to_case_data, to_suite_data
from app.families.base import ChatRequest
from app.families.registry import get_family
from app.providers.base import ChatResult, ProviderError, scrub_secrets, usage_counts
from app.providers.registry import get_provider

MAX_RETRIES = 3
BACKOFF_S = (2.0, 10.0, 30.0)
REASONING_DIR = "runs"
UNEXPECTED = "Unexpected error; see the backend log."

_logger = logging.getLogger(__name__)
# Tests replace this, so retries do not wait.
sleep: Callable[[float], Awaitable[None]] = asyncio.sleep


def _now_iso() -> str:
    return utcnow().isoformat(timespec="seconds")


def reasoning_rel_path(run_id: int, attempt_id: int) -> str:
    return f"{REASONING_DIR}/{run_id}/reasoning/{attempt_id}.txt"


def _write_text(dest: Path, content: str) -> None:
    """Writes through a temporary file and a rename. Blocking."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    temporary = dest.with_name(f".{dest.name}.{uuid.uuid4().hex}.tmp")
    temporary.write_text(content, encoding="utf-8")
    os.replace(temporary, dest)


def _estimated_counts(request: ChatRequest, result: ChatResult) -> dict[str, int | None]:
    """Token counts from characters (4 characters ≈ 1 token), for an answer without `usage`."""
    prompt_chars = sum(len(str(message.get("content", ""))) for message in request.messages)
    return {
        "prompt_tokens": math.ceil(prompt_chars / 4),
        "completion_tokens": math.ceil((len(result.content) + len(result.reasoning)) / 4),
        "reasoning_tokens": math.ceil(len(result.reasoning) / 4) if result.reasoning else None,
        "cached_tokens": None,
    }


def _usable_counts(usage: dict[str, Any] | None) -> dict[str, int | None] | None:
    counts = usage_counts(usage)
    if counts["prompt_tokens"] is None or counts["completion_tokens"] is None:
        return None
    return counts


async def _save(attempt_id: int, **values: Any) -> None:
    async with SessionLocal() as session:
        await session.execute(update(Attempt).where(Attempt.id == attempt_id).values(**values))
        await session.commit()


async def _stop_run(run_id: int, reason: str) -> None:
    """Stops starting new calls in the run; the worker makes it `stopped` once none are left."""
    async with SessionLocal() as session:
        await session.execute(
            update(Run)
            .where(Run.id == run_id, Run.status == "running")
            .values(status="stopping", stop_reason=reason)
        )
        await session.commit()


async def _back_to_waiting(attempt_id: int, run_id: int, reason: str, tries: list[Any]) -> None:
    await _save(attempt_id, status="waiting", started_at=None, tries=tries)
    await _stop_run(run_id, reason)


async def run_attempt(attempt_id: int, estimate_usd: float) -> None:
    """Runs one attempt the worker has marked `running`. See the module's notes."""
    async with SessionLocal() as session:
        attempt = await session.get(Attempt, attempt_id)
        if attempt is None:
            return
        run = await session.get(Run, attempt.run_id)
        case = await session.get(TestCase, attempt.case_id)
        assert run is not None and case is not None
        suite = await session.get(Suite, case.suite_id)
        assert suite is not None
        target = target_of(run, attempt.provider, attempt.model)
        price = await session.get(Price, target["price_id"])
        tries: list[dict[str, Any]] = list(attempt.tries or [])
        retries_before = attempt.transport_retries
    run_id = run.id
    config = get_config()
    provider = get_provider(attempt.provider)
    family = get_family(suite.family_key)

    try:
        await asyncio.to_thread(require_data_folder)
        request = await asyncio.to_thread(
            family.build_request, to_suite_data(suite), to_case_data(case), config.data_dir
        )
    except DataFolderUnavailable:
        await _back_to_waiting(attempt_id, run_id, "data_folder", tries)
        return
    except Exception as exc:
        _logger.exception("attempt %d: could not build the request", attempt_id)
        message = scrub_secrets(f"Could not build the request: {exc}")[:500]
        tries.append(
            {
                "n": len(tries) + 1,
                "at": _now_iso(),
                "outcome": "lab_error",
                "error": message,
                "possibly_billed": False,
            }
        )
        await _save(attempt_id, status="failed", error=message, tries=tries)
        return

    if not provider.key_present():
        tries.append(
            {
                "n": len(tries) + 1,
                "at": _now_iso(),
                "outcome": "auth",
                "error": "BITDEEP_API_KEY is not set.",
                "possibly_billed": False,
            }
        )
        await _back_to_waiting(attempt_id, run_id, "auth", tries)
        return

    body = provider.build_body(attempt.model, request, target["settings"])
    retries = 0
    # True while a call is in flight, or its answer is not recorded yet: a cancel then may leave
    # a billed call with no record.
    unrecorded = False
    try:
        while True:
            entry: dict[str, Any] = {"n": len(tries) + 1, "at": _now_iso()}
            unrecorded = True
            try:
                result = await provider.chat(
                    body, timeout_s=config.call_timeout_s, idle_timeout_s=config.idle_timeout_s
                )
            except ProviderError as err:
                unrecorded = False
                entry.update(
                    {
                        "outcome": err.kind,
                        "http_status": err.status_code,
                        "error": err.message,
                        "total_s": round(err.total_s, 3) if err.total_s is not None else None,
                        "possibly_billed": err.partial,
                        "estimate_usd": estimate_usd if err.partial else 0.0,
                    }
                )
                tries.append(entry)
                if err.kind == "auth":
                    await _back_to_waiting(attempt_id, run_id, "auth", tries)
                    return
                if err.retryable and retries < MAX_RETRIES:
                    delay = err.retry_after_s
                    if delay is None:
                        delay = BACKOFF_S[retries]
                    retries += 1
                    await _save(attempt_id, tries=tries, transport_retries=retries_before + retries)
                    await sleep(delay)
                    continue
                await _save(
                    attempt_id,
                    status="failed",
                    error=err.message,
                    http_status=err.status_code,
                    ttft_s=err.ttft_s,
                    total_s=err.total_s,
                    transport_retries=retries_before + retries,
                    tries=tries,
                )
                return
            entry.update(
                {
                    "outcome": "answer",
                    "http_status": result.http_status,
                    "finish_reason": result.finish_reason,
                    "total_s": round(result.total_s, 3),
                    "possibly_billed": False,
                }
            )
            await _record_answer(
                attempt_id,
                run_id,
                request,
                result,
                price,
                [*tries, entry],
                retries_before + retries,
            )
            unrecorded = False
            break
    except asyncio.CancelledError:
        # The lab is stopping. A call in flight may have been billed with no record.
        tries.append(
            {
                "n": len(tries) + 1,
                "at": _now_iso(),
                "outcome": "interrupted",
                "possibly_billed": unrecorded,
                "estimate_usd": estimate_usd if unrecorded else 0.0,
            }
        )
        with contextlib.suppress(Exception):
            await _save(attempt_id, status="interrupted", tries=tries)
        raise

    await judging.judge_attempt(attempt_id)


async def _record_answer(
    attempt_id: int,
    run_id: int,
    request: ChatRequest,
    result: ChatResult,
    price: Price | None,
    tries: list[dict[str, Any]],
    transport_retries: int,
) -> None:
    counts = _usable_counts(result.usage)
    usage_missing = counts is None
    if counts is None:
        counts = _estimated_counts(request, result)
    cost = attempt_cost(price, counts, estimated=usage_missing) if price is not None else None

    reasoning_path: str | None = None
    if result.reasoning:
        relative = reasoning_rel_path(run_id, attempt_id)
        try:
            await asyncio.to_thread(require_data_folder)
            await asyncio.to_thread(_write_text, get_config().data_dir / relative, result.reasoning)
            reasoning_path = relative
        except (OSError, DataFolderUnavailable) as exc:
            _logger.error("attempt %d: the reasoning was not saved: %s", attempt_id, exc)
            tries[-1]["reasoning_not_saved"] = scrub_secrets(str(exc))[:500]

    async with SessionLocal() as session:
        await session.execute(
            update(Attempt)
            .where(Attempt.id == attempt_id)
            .values(
                status="done",
                ttft_s=result.ttft_s,
                total_s=result.total_s,
                http_status=result.http_status,
                finish_reason=result.finish_reason,
                error=None,
                transport_retries=transport_retries,
                usage=result.usage,
                usage_missing=usage_missing,
                output_text=result.content,
                reasoning_path=reasoning_path,
                response_id=result.response_id,
                cost=cost,
                tries=tries,
            )
        )
        if cost is not None:
            await session.execute(
                update(Run)
                .where(Run.id == run_id)
                .values(spend_usd=Run.spend_usd + float(cost["total_usd"]))
            )
        await session.commit()
