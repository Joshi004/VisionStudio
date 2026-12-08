"""review marks

Reviewed graphics fold (REV-003, `Review_usability_implementation_phases.md`): the owner marks a
graphic as reviewed, and the mark holds until the video the graphic uses changes.

- `review_mark`: one row per marked graphic (`kind` `graphic_shot` or `graphic_overlay`, its
  scene and its shot id or `{first}-{last}`), with the fingerprint of what was reviewed.

No data needs preserving, so nothing is backfilled: no graphic is reviewed until the owner marks
it.

Revision ID: 0110
Revises: 0109
Create Date: 2026-12-08 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

from app.db.types import UTCDateTime

# revision identifiers, used by Alembic.
revision: str = "0110"
down_revision: str | Sequence[str] | None = "0109"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_MARK = "review_mark"


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        _MARK,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("scene_id", sa.Text(), nullable=False),
        sa.Column("item_id", sa.Text(), nullable=False),
        sa.Column("fingerprint", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            UTCDateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "kind IN ('graphic_shot', 'graphic_overlay')",
            name=op.f(f"ck_{_MARK}_kind_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["project.id"],
            name=op.f(f"fk_{_MARK}_project_id_project"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{_MARK}")),
        sa.UniqueConstraint(
            "project_id", "kind", "scene_id", "item_id", name=op.f(f"uq_{_MARK}_project_id")
        ),
    )
    with op.batch_alter_table(_MARK, schema=None) as batch_op:
        batch_op.create_index(f"idx_{_MARK}_project", ["project_id"], unique=False)


def downgrade() -> None:
    """Downgrade schema. Every mark is deleted: every graphic is open again."""
    with op.batch_alter_table(_MARK, schema=None) as batch_op:
        batch_op.drop_index(f"idx_{_MARK}_project")
    op.drop_table(_MARK)
