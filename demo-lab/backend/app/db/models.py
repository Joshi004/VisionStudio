"""The lab's tables (demo-lab/DATABASE.md).

Empty in CL-001: migration 0001 creates nothing. CL-002 adds the tables of
Demo_lab_mvp_implementation_phases.md §4.2 here, the same tables for every task family.
"""

from __future__ import annotations

from app.db.base import Base

__all__ = ["Base"]
