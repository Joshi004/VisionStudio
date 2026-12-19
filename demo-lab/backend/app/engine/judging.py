"""Judging a finished attempt straight away (Demo_lab_mvp_implementation_phases.md §4.7, §4.9).

The judging itself is the family's (`family.judge`, CL-005). This only calls it and saves the
`code` judgement, replacing an older one. While a family has no judge yet (`NotImplementedError`),
the attempt is left unjudged and waits for **Re-check** (CL-005). A judge that fails is logged and
never changes the attempt: its answer and cost are already recorded.
"""

from __future__ import annotations

import asyncio
import dataclasses
import logging

from sqlalchemy import select

from app.db.models import Attempt, Judgement, Suite, TestCase
from app.db.session import SessionLocal
from app.db.types import utcnow
from app.engine.suites import to_case_data, to_suite_data
from app.families.registry import get_family

CODE_JUDGE = "code"

_logger = logging.getLogger(__name__)
_not_built_logged: set[str] = set()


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
                family.judge, to_suite_data(suite), to_case_data(case), attempt.output_text or ""
            )
        except NotImplementedError:
            if family.key not in _not_built_logged:
                _not_built_logged.add(family.key)
                _logger.info("judging: %s has no judge yet; attempts wait for Re-check", family.key)
            return False
        except Exception:
            _logger.exception("judging: attempt %d could not be judged", attempt_id)
            return False

        row = await session.scalar(
            select(Judgement).where(
                Judgement.attempt_id == attempt_id, Judgement.judge == CODE_JUDGE
            )
        )
        if row is None:
            row = Judgement(attempt_id=attempt_id, judge=CODE_JUDGE)
            session.add(row)
        row.judge_version = family.judge_version
        row.items = [dataclasses.asdict(item) for item in result.items]
        row.passed = result.passed
        row.parse_failed = result.parse_failed
        row.created_at = utcnow()
        await session.commit()
    return True
