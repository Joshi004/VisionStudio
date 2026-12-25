"""Copies a project into a new one with the other orientation.

Run it inside the backend container. Without `--apply` it only reports what it would do:

    python -m app.copy_project --source 90 --orientation landscape --name "My video L"
    python -m app.copy_project --source 90 --orientation landscape --name "My video L" --apply

What is copied and what is not is described in `app/services/project_copy.py`. The source project
is never changed.
"""

from __future__ import annotations

import argparse
import asyncio
import sys

from app.db.session import engine
from app.services import project_copy


def _parse(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="python -m app.copy_project",
        description="Copy a project into a new one with the other orientation.",
    )
    parser.add_argument("--source", type=int, required=True, help="id of the project to copy")
    parser.add_argument(
        "--orientation",
        choices=("landscape", "portrait"),
        required=True,
        help="orientation of the new project",
    )
    parser.add_argument("--name", required=True, help="name of the new project")
    parser.add_argument(
        "--apply",
        action="store_true",
        help="write the copy (without it nothing is written)",
    )
    return parser.parse_args(argv)


def _print(report: project_copy.CopyReport) -> None:
    mode = "COPIED" if report.applied else "DRY RUN (nothing was written)"
    print(f"\n{mode}: project {report.source_id}")
    if report.new_project_id is not None:
        print(f"New project id: {report.new_project_id}")
    print("\nRows per table:")
    for table, count in report.rows.items():
        print(f"  {table:<28} {count}")
    print(f"  {'job (finished, referenced)':<28} {report.jobs}")
    print(f"\nMedia files: {report.files} ({report.file_bytes / 1_000_000:.1f} MB)")
    print("Round folders:")
    for folder in report.rounds:
        print(f"  {folder}")
    if report.dropped:
        print("\nNot copied:")
        for reason, count in report.dropped.items():
            print(f"  {reason} ({count} row(s))")
    print(f"\nFootage crops cleared: {report.footage_framings_cleared}")
    if report.warnings:
        print("\nWarnings:")
        for warning in report.warnings:
            print(f"  {warning}")


async def _run(arguments: argparse.Namespace) -> int:
    try:
        report = await project_copy.copy_project(
            arguments.source, arguments.orientation, arguments.name, apply=arguments.apply
        )
    except project_copy.CopyError as exc:
        print(f"Not copied: {exc}", file=sys.stderr)
        return 1
    finally:
        await engine.dispose()
    _print(report)
    return 0


def main() -> None:
    sys.exit(asyncio.run(_run(_parse(sys.argv[1:]))))


if __name__ == "__main__":
    main()
