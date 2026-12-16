"""Starting an importer as a background task (Demo_lab_mvp_implementation_phases.md §4.14).

The importer builds a `SuiteDraft` from its source, and `engine/suites.py` saves it. The task's
result says what happened (`created`, `updated` or `unchanged`) plus the importer's report.
"""

from __future__ import annotations

import asyncio
from typing import Any

from app.core.config import get_config
from app.core.data_folder import require_data_folder
from app.db.models import Task
from app.db.session import SessionLocal
from app.engine import tasks
from app.engine.suites import save_suite
from app.families.base import ImportContext
from app.families.registry import get_family


class UnknownImporter(LookupError):
    pass


def task_key(family_key: str, importer_key: str) -> str:
    return f"import:{family_key}/{importer_key}"


async def start_import(family_key: str, importer_key: str) -> Task:
    """Starts the import. Raises `UnknownFamily`, `UnknownImporter`, `DataFolderUnavailable` or
    `tasks.TaskBusy`.
    """
    family = get_family(family_key)
    importer = family.importers().get(importer_key)
    if importer is None:
        raise UnknownImporter(f"{family_key} has no importer called {importer_key!r}.")
    await asyncio.to_thread(require_data_folder)

    async def work(ctx: tasks.TaskContext) -> dict[str, Any]:
        await asyncio.to_thread(require_data_folder)
        config = get_config()
        draft = await importer.run(
            ImportContext(
                data_dir=config.data_dir,
                data_host_dir=config.data_host_dir,
                progress=ctx.progress,
            )
        )
        await ctx.progress("Saving the suite", None, None)
        async with SessionLocal() as session:
            saved = await save_suite(session, draft, config.data_dir)
        what = {
            "created": "created",
            "updated": "updated",
            "unchanged": "already up to date; nothing changed",
        }[saved.outcome]
        return {
            "message": f"Suite {draft.key} {what} ({len(draft.cases)} cases, "
            f"{len(draft.quick_case_keys)} quick).",
            "suite_id": saved.suite_id,
            "suite_key": draft.key,
            "outcome": saved.outcome,
            "files_written": saved.files_written,
            "folders_removed": saved.folders_removed,
            "report": dict(draft.report),
        }

    return await tasks.start_task(
        "import",
        task_key(family_key, importer_key),
        {"family": family_key, "importer": importer_key},
        work,
    )
