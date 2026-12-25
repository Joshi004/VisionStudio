"""Background tasks the screens poll, such as an import (Demo_lab_mvp_implementation_phases.md
§4.14). Each one is a `task` row and an asyncio task inside the backend process.

They are not model calls: those are attempts, started by the worker (`engine/worker.py`). A task
is small and rare, so there is no queue: it starts at once, and at most one task per `key` is
running. A task that was running when the lab stopped is marked `interrupted` at the next start;
the work it does (an import) can always be started again safely.
"""

from __future__ import annotations

import asyncio
import logging
import time
from collections.abc import Awaitable, Callable
from typing import Any

from sqlalchemy import select, update

from app.core.data_folder import DataFolderUnavailable
from app.db.models import Task
from app.db.session import SessionLocal
from app.db.types import utcnow

ACTIVE_STATUSES = ("queued", "running")
RESTARTED = "The lab restarted while this was running. Start it again."
STOPPED = "The lab stopped while this was running. Start it again."
UNEXPECTED = "Unexpected error; see the backend log."

# The shortest gap between two progress writes, unless the step changes.
_PROGRESS_INTERVAL_S = 1.0

_logger = logging.getLogger(__name__)
_running: dict[int, asyncio.Task[None]] = {}
# Keys being started right now: the check and the insert are not one step.
_starting: set[str] = set()


class TaskFailed(Exception):
    """Ends a task as `failed`. The message is shown to the owner as it is, so it must be a
    readable sentence that says what to do.
    """


class TaskBusy(Exception):
    """A task with the same key is already queued or running."""

    def __init__(self, task_id: int | None) -> None:
        super().__init__("A task like this one is already running.")
        self.task_id = task_id


class TaskContext:
    """What a running task gets: its id and a way to report how far it is."""

    def __init__(self, task_id: int) -> None:
        self.task_id = task_id
        self._last_step: str | None = None
        self._last_write = 0.0

    async def progress(self, step: str, done: int | None = None, total: int | None = None) -> None:
        """Records the current step, and how many of `total` are done. A new step is always
        written; the same step at most once a second (and when it reaches its total).
        """
        now = time.monotonic()
        finished = done is not None and total is not None and done >= total
        recent = now - self._last_write < _PROGRESS_INTERVAL_S
        if step == self._last_step and not finished and recent:
            return
        self._last_step = step
        self._last_write = now
        async with SessionLocal() as session:
            await session.execute(
                update(Task)
                .where(Task.id == self.task_id)
                .values(progress={"step": step, "done": done, "total": total}, message=step)
            )
            await session.commit()


TaskFn = Callable[[TaskContext], Awaitable[dict[str, Any]]]


async def start_task(kind: str, key: str, params: dict[str, Any], fn: TaskFn) -> Task:
    """Creates the task's row and starts `fn` in the background. Raises `TaskBusy` when a task
    with the same `key` is already queued or running. Returns the new row.
    """
    if key in _starting:
        raise TaskBusy(None)
    _starting.add(key)
    try:
        async with SessionLocal() as session:
            busy = await session.scalar(
                select(Task.id).where(Task.key == key, Task.status.in_(ACTIVE_STATUSES)).limit(1)
            )
            if busy is not None:
                raise TaskBusy(busy)
            now = utcnow()
            row = Task(
                kind=kind,
                key=key,
                params=params,
                status="running",
                message="Starting",
                created_at=now,
                started_at=now,
            )
            session.add(row)
            await session.commit()
        handle = asyncio.create_task(_run(row.id, fn), name=f"task-{row.id}")
        _running[row.id] = handle
        handle.add_done_callback(lambda _: _running.pop(row.id, None))
    finally:
        _starting.discard(key)
    return row


async def _run(task_id: int, fn: TaskFn) -> None:
    try:
        result = await fn(TaskContext(task_id))
    except asyncio.CancelledError:
        await _finish(task_id, "interrupted", error=STOPPED)
        raise
    except (TaskFailed, DataFolderUnavailable) as exc:
        await _finish(task_id, "failed", error=str(exc))
    except Exception:
        _logger.exception("task %d failed", task_id)
        await _finish(task_id, "failed", error=UNEXPECTED)
    else:
        message = result.get("message") if isinstance(result.get("message"), str) else "Done"
        await _finish(task_id, "done", result=result, message=message)


async def _finish(
    task_id: int,
    status: str,
    *,
    result: dict[str, Any] | None = None,
    message: str | None = None,
    error: str | None = None,
) -> None:
    async with SessionLocal() as session:
        await session.execute(
            update(Task)
            .where(Task.id == task_id)
            .values(
                status=status,
                result=result,
                message=message if message is not None else error,
                error=error,
                finished_at=utcnow(),
            )
        )
        await session.commit()


async def mark_interrupted() -> int:
    """At startup: tasks left queued or running by the last process will never finish."""
    async with SessionLocal() as session:
        outcome = await session.execute(
            update(Task)
            .where(Task.status.in_(ACTIVE_STATUSES))
            .values(status="interrupted", error=RESTARTED, message=RESTARTED, finished_at=utcnow())
        )
        await session.commit()
    count = outcome.rowcount or 0  # type: ignore[attr-defined]
    if count:
        _logger.warning("startup: %d task(s) were interrupted by the last restart", count)
    return count


async def stop() -> None:
    """At shutdown: cancels the running tasks, which mark themselves `interrupted`."""
    handles = list(_running.values())
    for handle in handles:
        handle.cancel()
    if handles:
        await asyncio.gather(*handles, return_exceptions=True)


def running_ids() -> list[int]:
    """The ids of the tasks running in this process (for tests)."""
    return list(_running)


async def wait(task_id: int) -> None:
    """Waits until the task finishes, if it runs in this process (for tests)."""
    handle = _running.get(task_id)
    if handle is not None:
        await asyncio.gather(handle, return_exceptions=True)
