"""The lab's first migration: no tables yet (CL-001). CL-002 adds them in 0002.

Revision ID: 0001
Revises:
Create Date: 2026-12-17

"""

from collections.abc import Sequence

# revision identifiers, used by Alembic.
revision: str = "0001"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Nothing to create: this revision only starts the history (and `alembic_version`)."""


def downgrade() -> None:
    """Nothing to drop."""
