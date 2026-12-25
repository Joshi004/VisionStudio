"""Judging attempts (Demo_lab_mvp_implementation_phases.md §4.7, §4.9, CL-005).

The judging itself is the family's (`family.judge`). This calls it and saves the `code`
judgement, replacing an older one:

- **straight away**, when the worker records an answer (`judge_attempt`);
- **again**, for every finished attempt of a run, when the owner presses **Re-check**
  (`start_recheck`, a background task): after a judge fix (a new `judge_version`) or a label fix.

A judgement is saved with an upsert on (attempt, judge), so the worker and a Re-check running at
the same time never collide. A judge that fails is logged and never changes the attempt: its
answer and cost are already recorded.

**Stale judgements** (`is_stale`): one made by an older judge version, or before a label fix to
its case. The results count them, and Re-check brings them up to date.
"""

from __future__ import annotations

import asyncio
import dataclasses
import logging
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_config
from app.core.data_folder import require_data_folder
from app.db.models import Attempt, Judgement, Run, Suite, TestCase
from app.db.session import SessionLocal
from app.db.types import utcnow
from app.engine import tasks
from app.engine.suites import to_case_data, to_suite_data
from app.families.base import Family, JudgeResult
from app.families.registry import get_family

CODE_JUDGE = "code"
RECHECK_KIND = "recheck"

_logger = logging.getLogger(__name__)
_not_built_logged: set[str] = set()


def recheck_key(run_id: int) -> str:
    return f"{RECHECK_KIND}:run/{run_id}"


async def save_judgement(
    session: AsyncSession, attempt_id: int, judge_version: str, result: JudgeResult
) -> None:
    """Saves the `code` judgement of an attempt, replacing an older one (not committed)."""
    values = {
        "judge_version": judge_version,
        "items": [dataclasses.asdict(item) for item in result.items],
        "passed": result.passed,
        "parse_failed": result.parse_failed,
        "created_at": utcnow(),
    }
    statement = insert(Judgement).values(attempt_id=attempt_id, judge=CODE_JUDGE, **values)
    statement = statement.on_conflict_do_update(
        index_elements=[Judgement.attempt_id, Judgement.judge], set_=values
    )
    await session.execute(statement)


async def judge_attempt(attempt_id: int) -> bool:
    """Judges a `done` attempt and saves the verdict. Returns whether a judgement was saved."""
    async with SessionLocal() as session:
        attempt = await session.get(Attempt, attempt_id)
        if attempt is None or attempt.status != "done":
            return False
        case = await session.get(TestCase, attempt.case_id)
        suite = await session.get(Suite, case.suite_id) if case is not None else None
        if case is None or suite is None:
            return False
        family = get_family(suite.family_key)
        try:
            result = await asyncio.to_thread(
                family.judge,
                to_suite_data(suite),
                to_case_data(case),
                attempt.output_text or "",
                get_config().data_dir,
            )
        except NotImplementedError:
            if family.key not in _not_built_logged:
                _not_built_logged.add(family.key)
                _logger.info("judging: %s has no judge yet; attempts wait for Re-check", family.key)
            return False
        except Exception:
            _logger.exception("judging: attempt %d could not be judged", attempt_id)
            return False
        await save_judgement(session, attempt_id, family.judge_version, result)
        await session.commit()
    return True


def last_label_fix(case: TestCase) -> datetime | None:
    """When the case's labels were last fixed after freezing (`label_notes[].fixed_at`)."""
    times = [
        datetime.fromisoformat(str(note["fixed_at"]))
        for note in case.label_notes or []
        if isinstance(note, Mapping) and note.get("fixed_at")
    ]
    aware = [time if time.tzinfo else time.replace(tzinfo=UTC) for time in times]
    return max(aware) if aware else None


def is_stale(judgement: Judgement, family: Family, fixed_at: datetime | None) -> bool:
    """Made by an older judge, or before the last label fix of its case."""
    if judgement.judge_version != family.judge_version:
        return True
    return fixed_at is not None and judgement.created_at < fixed_at


async def code_judgements(
    session: AsyncSession, attempt_ids: Sequence[int]
) -> dict[int, Judgement]:
    if not attempt_ids:
        return {}
    rows = await session.scalars(
        select(Judgement).where(
            Judgement.attempt_id.in_(attempt_ids), Judgement.judge == CODE_JUDGE
        )
    )
    return {row.attempt_id: row for row in rows}


async def start_recheck(run_id: int) -> Any:
    """Starts Re-check for a run: every `done` attempt is judged again, free (no calls).
    Raises `DataFolderUnavailable` or `tasks.TaskBusy`. Returns the task row.
    """
    await asyncio.to_thread(require_data_folder)

    async def work(ctx: tasks.TaskContext) -> dict[str, Any]:
        await asyncio.to_thread(require_data_folder)
        async with SessionLocal() as session:
            ids = list(
                await session.scalars(
                    select(Attempt.id)
                    .where(Attempt.run_id == run_id, Attempt.status == "done")
                    .order_by(Attempt.id)
                )
            )
            run = await session.get(Run, run_id)
            suite = await session.get(Suite, run.suite_id) if run is not None else None
        family = get_family(suite.family_key) if suite is not None else None
        judged = 0
        for done, attempt_id in enumerate(ids):
            await ctx.progress("Judging the answers", done, len(ids))
            if await judge_attempt(attempt_id):
                judged += 1
        await ctx.progress("Judging the answers", len(ids), len(ids))
        async with SessionLocal() as session:
            passed = await session.scalar(
                select(func.count())
                .select_from(Judgement)
                .where(
                    Judgement.attempt_id.in_(ids),
                    Judgement.judge == CODE_JUDGE,
                    Judgement.passed.is_(True),
                )
            )
        version = family.judge_version if family is not None else None
        message = f"Judged {judged} of {len(ids)} answers again (judge version {version})."
        if judged < len(ids):
            message += f" {len(ids) - judged} could not be judged; see the backend log."
        return {
            "message": message,
            "run_id": run_id,
            "attempts": len(ids),
            "judged": judged,
            "passed": int(passed or 0),
            "judge_version": version,
        }

    return await tasks.start_task(RECHECK_KIND, recheck_key(run_id), {"run_id": run_id}, work)
