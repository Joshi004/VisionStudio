"""ai suggestions

VIS-001 (`Visuals_agent_implementation_phases.md`, VA-4): a project asks GLM for evidence
claims, footage marks or graphic proposals only when `project.ai_suggestions` is on. It is off
for every project, existing ones included: the visuals are decided by the visuals agent. The GLM
code stays, so a project can switch it back on.

Revision ID: 0119
Revises: 0118
Create Date: 2026-12-14 12:00:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0119"
down_revision: str | Sequence[str] | None = "0118"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("project", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("ai_suggestions", sa.Boolean(), server_default=sa.text("0"), nullable=False)
        )


def downgrade() -> None:
    with op.batch_alter_table("project", schema=None) as batch_op:
        batch_op.drop_column("ai_suggestions")
