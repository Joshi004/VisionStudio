"""The lab's worker (Demo_lab_mvp_implementation_phases.md §4.9, CL-004).

It runs inside the backend process, started and stopped with the app; Vision AI STD's dispatcher
is not used. One loop wakes when poked (a run created, resumed or stopped, an attempt finished)
or every 2 s, and for each run:

- **running:** starts waiting attempts in id order (each repeat, then each case, then each
  target), within the limits per target (provider and model, across runs) and overall. Before
  each start it checks the budget: spend so far + tries that may have been billed + the estimates
  of the calls in flight + this call ≤ the cap. When the next call does not fit, the run becomes
  `stopping` with `stop_reason = "cap"`. With nothing waiting and nothing in flight, it is `done`.
- **stopping:** starts nothing; once nothing of it is in flight, it is `stopped`.

A missing key or data folder stops a run before anything is sent (`auth`, `data_folder`).

**Restart.** When the lab stops, calls in flight are cancelled and marked `interrupted` (such a
call may have been billed with no record). At the next start, attempts still marked `running`
become `interrupted` too, and runs that were running become `stopped` with
`stop_reason = "restart"`: nothing more is spent until the owner presses Resume (owner decision,
2026-12-18), which sends the interrupted attempts again.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Callable
from dataclasses import dataclass

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_config
from app.core.data_folder import DataFolderUnavailable, require_data_folder
from app.db.models import Attempt, Run
from app.db.session import SessionLocal
from app.db.types import utcnow
from app.engine import attempts
from app.engine.runs import attempt_estimate_usd, possibly_billed_usd
from app.providers.registry import PROVIDERS

INTERVAL_S = 2.0

_logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Limits:
    target_calls: int  # per provider and model, across runs
    max_calls: int  # in all


@dataclass
class _Call:
    run_id: int
    target: tuple[str, str]
    estimate_usd: float
    task: asyncio.Task[None]


def config_limits() -> Limits:
    config = get_config()
    return Limits(target_calls=config.target_calls, max_calls=config.max_calls)


_running = False
_limits = Limits(4, 8)
_loop_task: asyncio.Task[None] | None = None
_wake: asyncio.Event | None = None
_in_flight: dict[int, _Call] = {}
# Called with the limits when the worker starts: tests replace it.
limits_source: Callable[[], Limits] = config_limits


async def start() -> None:
    """Called once at app start: recovers from the last process, then starts the loop."""
    global _running, _limits, _loop_task, _wake
    if _running:
        return
    await recover_after_restart()
    _limits = limits_source()
    _wake = asyncio.Event()
    _running = True
    _loop_task = asyncio.create_task(_loop(), name="worker")


async def stop() -> None:
    """Called once at app shutdown: no new calls; calls in flight are cancelled and marked
    `interrupted` (they would not finish within Docker's stop timeout).
    """
    global _running, _loop_task
    _running = False
    if _loop_task is not None:
        _loop_task.cancel()
        await asyncio.gather(_loop_task, return_exceptions=True)
        _loop_task = None
    calls = [call.task for call in _in_flight.values()]
    for task in calls:
        task.cancel()
    if calls:
        await asyncio.gather(*calls, return_exceptions=True)
    _in_flight.clear()


def is_running() -> bool:
    return _running


def in_flight(run_id: int | None = None) -> int:
    """How many calls are in flight, for one run or in all."""
    return sum(1 for call in _in_flight.values() if run_id is None or call.run_id == run_id)


def poke() -> None:
    """Wakes the loop now instead of at its next tick."""
    if _wake is not None:
        _wake.set()


async def recover_after_restart() -> tuple[int, int]:
    """Attempts the last process left `running` become `interrupted`, and its running runs
    `stopped`. Returns (attempts, runs) changed.
    """
    now = utcnow().isoformat(timespec="seconds")
    async with SessionLocal() as session:
        left = list(await session.scalars(select(Attempt).where(Attempt.status == "running")))
        runs = {run.id: run for run in await session.scalars(select(Run))} if left else {}
        for attempt in left:
            run = runs.get(attempt.run_id)
            estimate = (
                attempt_estimate_usd(run, attempt.case_id, attempt.provider, attempt.model)
                if run is not None
                else 0.0
            )
            tries = list(attempt.tries or [])
            tries.append(
                {
                    "n": len(tries) + 1,
                    "at": now,
                    "outcome": "interrupted",
                    "possibly_billed": True,
                    "estimate_usd": estimate,
                }
            )
            attempt.tries = tries
            attempt.status = "interrupted"
        stopped_running = await session.execute(
            update(Run)
            .where(Run.status == "running")
            .values(status="stopped", stop_reason="restart")
        )
        stopped_stopping = await session.execute(
            update(Run).where(Run.status == "stopping").values(status="stopped")
        )
        await session.commit()
    count = (stopped_running.rowcount or 0) + (stopped_stopping.rowcount or 0)  # type: ignore[attr-defined]
    if left or count:
        _logger.warning(
            "startup: %d attempt(s) interrupted and %d run(s) stopped by the last restart",
            len(left),
            count,
        )
    return len(left), count


async def _loop() -> None:
    assert _wake is not None
    while _running:
        _wake.clear()
        try:
            await _fill()
        except asyncio.CancelledError:
            raise
        except Exception:
            _logger.exception("worker: a pass failed")
        try:
            await asyncio.wait_for(_wake.wait(), INTERVAL_S)
        except TimeoutError:
            pass


def _target_count(target: tuple[str, str]) -> int:
    return sum(1 for call in _in_flight.values() if call.target == target)


async def _fill() -> None:
    """One pass over the active runs. See the module's notes."""
    async with SessionLocal() as session:
        runs = list(
            await session.scalars(
                select(Run).where(Run.status.in_(("running", "stopping"))).order_by(Run.id)
            )
        )
        for run in runs:
            flying = [call for call in _in_flight.values() if call.run_id == run.id]
            if run.status == "stopping":
                if not flying:
                    run.status = "stopped"
                    await session.commit()
                continue

            waiting = (
                await session.execute(
                    select(Attempt.id, Attempt.provider, Attempt.model, Attempt.case_id)
                    .where(Attempt.run_id == run.id, Attempt.status == "waiting")
                    .order_by(Attempt.id)
                )
            ).all()
            if not waiting:
                if not flying:
                    run.status = "done"
                    run.finished_at = utcnow()
                    await session.commit()
                continue

            reason = await _cannot_send(run)
            if reason is not None:
                run.status = "stopping" if flying else "stopped"
                run.stop_reason = reason
                await session.commit()
                continue

            committed = run.spend_usd + await possibly_billed_usd(session, run.id)
            committed += sum(call.estimate_usd for call in flying)
            for attempt_id, provider, model, case_id in waiting:
                if len(_in_flight) >= _limits.max_calls:
                    return
                target = (provider, model)
                if attempt_id in _in_flight or _target_count(target) >= _limits.target_calls:
                    continue
                estimate = attempt_estimate_usd(run, case_id, provider, model)
                if committed + estimate > run.cap_usd:
                    run.status = "stopping" if in_flight(run.id) else "stopped"
                    run.stop_reason = "cap"
                    await session.commit()
                    break
                committed += estimate
                await _launch(session, run.id, attempt_id, target, estimate)


async def _cannot_send(run: Run) -> str | None:
    """Why the run cannot send anything now: `auth` or `data_folder`, or None."""
    for target in run.targets:
        provider = PROVIDERS.get(target["provider"])
        if provider is None or not provider.key_present():
            return "auth"
    try:
        await asyncio.to_thread(require_data_folder)
    except DataFolderUnavailable:
        return "data_folder"
    return None


async def _launch(
    session: AsyncSession, run_id: int, attempt_id: int, target: tuple[str, str], estimate: float
) -> None:
    """Marks the attempt `running` (so no later pass starts it twice), then starts it."""
    await session.execute(
        update(Attempt)
        .where(Attempt.id == attempt_id, Attempt.status == "waiting")
        .values(status="running", started_at=utcnow())
    )
    await session.commit()
    task = asyncio.create_task(_run_one(attempt_id, estimate), name=f"attempt-{attempt_id}")
    _in_flight[attempt_id] = _Call(run_id, target, estimate, task)

    def finished(_: asyncio.Task[None]) -> None:
        _in_flight.pop(attempt_id, None)
        poke()

    task.add_done_callback(finished)


async def _run_one(attempt_id: int, estimate: float) -> None:
    try:
        await attempts.run_attempt(attempt_id, estimate)
    except asyncio.CancelledError:
        raise
    except Exception:
        _logger.exception("worker: attempt %d failed unexpectedly", attempt_id)
        async with SessionLocal() as session:
            await session.execute(
                update(Attempt)
                .where(Attempt.id == attempt_id, Attempt.status == "running")
                .values(status="failed", error=attempts.UNEXPECTED)
            )
            await session.commit()
