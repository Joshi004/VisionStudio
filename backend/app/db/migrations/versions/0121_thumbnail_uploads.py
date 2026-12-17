"""thumbnail uploads

The owner can bring a thumbnail of their own (upload, drop or paste). It is a `thumbnails` row
with no idea and no Image lab run: its `background_image_id` is the uploaded lab image, and the
app fits it to the thumbnail size.

- `origin`: `generated` (drawn from an idea's prompt, every row made before) or `upload`.
- `crop_x`, `crop_y`: where the crop of an uploaded picture sits, each from 0 to 1 (0 keeps the
  left or top edge, 1 the right or bottom). NULL means centred.

Every existing row is a generated one, which the column's default says, so nothing is backfilled.

Revision ID: 0121
Revises: 0120
Create Date: 2026-12-17 18:00:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0121"
down_revision: str | Sequence[str] | None = "0120"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_TABLE = "thumbnails"


def upgrade() -> None:
    with op.batch_alter_table(_TABLE, schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("origin", sa.Text(), server_default=sa.text("'generated'"), nullable=False)
        )
        batch_op.add_column(sa.Column("crop_x", sa.Float(), nullable=True))
        batch_op.add_column(sa.Column("crop_y", sa.Float(), nullable=True))
        batch_op.create_check_constraint(
            op.f(f"ck_{_TABLE}_origin_valid"), "origin IN ('generated', 'upload')"
        )


def downgrade() -> None:
    """Every uploaded thumbnail row is deleted (its picture files are kept); the generated ones
    stay as they were.
    """
    op.execute(f"DELETE FROM {_TABLE} WHERE origin = 'upload'")
    with op.batch_alter_table(_TABLE, schema=None) as batch_op:
        batch_op.drop_constraint(op.f(f"ck_{_TABLE}_origin_valid"), type_="check")
        batch_op.drop_column("crop_y")
        batch_op.drop_column("crop_x")
        batch_op.drop_column("origin")
