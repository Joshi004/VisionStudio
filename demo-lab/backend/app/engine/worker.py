"""The lab's worker (Demo_lab_mvp_implementation_phases.md §4.9).

It runs inside the backend process, started and stopped with the app. In CL-001 it does nothing:
CL-004 makes it start waiting attempts within the limits and the budget cap.
"""

from __future__ import annotations

_running = False


async def start() -> None:
    """Called once at app start."""
    global _running
    _running = True


async def stop() -> None:
    """Called once at app shutdown: no new calls; calls in flight finish (CL-004)."""
    global _running
    _running = False


def is_running() -> bool:
    return _running
