"""visuals decided

VIS-009 (`Visuals_agent_implementation_phases.md`, VA-9): with AI suggestions off, each visuals
layer (evidence, footage, graphics) waits for the visuals pass until it is decided, by the visuals
agent's apply or by the owner ("None for this video"). Three flags on the project.

Backfill: a layer that already has something is decided, so the projects made before go on as
they did. Evidence and footage count as having something when they have any stored version of
their claims or marks (GLM's or the owner's); graphics when they have a stored version of the
proposals or kept graphic suggestions. A layer with nothing stays undecided and waits.

Revision ID: 0120
Revises: 0119
Create Date: 2026-12-17 12:00:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0120"
down_revision: str | Sequence[str] | None = "0119"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("project", schema=None) as batch_op:
        for column in ("evidence_decided", "footage_decided", "graphics_decided"):
            batch_op.add_column(
                sa.Column(column, sa.Boolean(), server_default=sa.text("0"), nullable=False)
            )
    op.execute(
        "UPDATE project SET evidence_decided = 1 WHERE id IN "
        "(SELECT DISTINCT project_id FROM evidence_claim_list)"
    )
    op.execute(
        "UPDATE project SET footage_decided = 1 WHERE id IN "
        "(SELECT DISTINCT project_id FROM footage_mark_list)"
    )
    op.execute(
        "UPDATE project SET graphics_decided = 1 WHERE id IN "
        "(SELECT DISTINCT project_id FROM graphic_proposal_list) "
        "OR (graphic_suggestions IS NOT NULL AND graphic_suggestions != '[]' "
        "AND graphic_suggestions != 'null')"
    )


def downgrade() -> None:
    with op.batch_alter_table("project", schema=None) as batch_op:
        for column in ("graphics_decided", "footage_decided", "evidence_decided"):
            batch_op.drop_column(column)
