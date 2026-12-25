"""Two columns on `attempt` (CL-004): `tries` and `response_id`.

- `tries`: a JSON list with one entry per try of the call (a retried 429 or 5xx, a cut-off stream,
  an interruption by a restart, the try that answered), so every attempt can be traced (CD-18).
- `response_id`: the provider's id for the answer, e.g. Bitdeer's `chatcmpl-...`.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-18

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0003"
down_revision: str | Sequence[str] | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("attempt", schema=None) as batch_op:
        batch_op.add_column(sa.Column("tries", sa.JSON(), nullable=False, server_default="[]"))
        batch_op.add_column(sa.Column("response_id", sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("attempt", schema=None) as batch_op:
        batch_op.drop_column("response_id")
        batch_op.drop_column("tries")
