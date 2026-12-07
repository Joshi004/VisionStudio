"""evidence strips

Web pieces of one page join (CNT-005, `Evidence_continuity_implementation_phases.md`): the
capture tool (version 3) stores a strip of the page that holds two pieces' screens from one page
load, and the import checks and keeps it.

- `evidence_strip`: one strip of one import, owned by the piece it was captured with
  (`item_id`), naming the other piece (`partner_item_id`), with its stored file, its size and
  both screens' boxes as fractions of the strip.

No data needs preserving, so nothing is backfilled. Rounds imported before have no strips until
they are imported again.

Revision ID: 0109
Revises: 0108
Create Date: 2026-12-07 20:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

from app.db.types import UTCDateTime

# revision identifiers, used by Alembic.
revision: str = "0109"
down_revision: str | Sequence[str] | None = "0108"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_STRIP = "evidence_strip"


def _cascade_fk(column: str, target: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint(
        [column],
        [f"{target}.id"],
        name=op.f(f"fk_{_STRIP}_{column}_{target}"),
        ondelete="CASCADE",
    )


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        _STRIP,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("import_id", sa.Integer(), nullable=False),
        sa.Column("item_id", sa.Integer(), nullable=False),
        sa.Column("partner_item_id", sa.Integer(), nullable=False),
        sa.Column("path", sa.Text(), nullable=False),
        sa.Column("sha256", sa.Text(), nullable=False),
        sa.Column("image_px", sa.JSON(), nullable=False),
        sa.Column("box", sa.JSON(), nullable=False),
        sa.Column("partner_box", sa.JSON(), nullable=False),
        sa.Column("partner_diff", sa.Float(), nullable=False),
        sa.Column(
            "created_at",
            UTCDateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        _cascade_fk("project_id", "project"),
        _cascade_fk("import_id", "evidence_import"),
        _cascade_fk("item_id", "evidence_item"),
        _cascade_fk("partner_item_id", "evidence_item"),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{_STRIP}")),
        sa.UniqueConstraint("item_id", "partner_item_id", name=op.f(f"uq_{_STRIP}_item_id")),
    )
    with op.batch_alter_table(_STRIP, schema=None) as batch_op:
        batch_op.create_index(f"idx_{_STRIP}_import", ["import_id"], unique=False)


def downgrade() -> None:
    """Downgrade schema. Every strip row is deleted; the stored files stay in the media folder,
    as files of rejected pieces do."""
    with op.batch_alter_table(_STRIP, schema=None) as batch_op:
        batch_op.drop_index(f"idx_{_STRIP}_import")
    op.drop_table(_STRIP)
