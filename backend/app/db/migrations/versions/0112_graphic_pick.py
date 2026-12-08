"""graphic pick

Earlier graphics stay and can be picked (REV-006, `Review_usability_implementation_phases.md`
§4.7): the owner may pin one attempt of a graphic, of any of its briefs, as the video it uses.

- `shot_graphic_choice` gains `attempt_id` (INTEGER, NULL, FK → `shot_graphic.id`,
  `ON DELETE CASCADE`). NULL is the version choice as before (it counts only while its brief is
  the newest). Set, the row is a **pick**: `brief_id` and `engine` are the attempt's, and it holds
  while the attempt still fits, across new briefs.

No data needs preserving, so nothing is backfilled: every row that exists reads NULL and stays a
version choice. Downgrade deletes the picks first, since a pick names a brief that may not be the
newest and would otherwise turn into a version choice of an earlier brief (which counts for
nothing anyway).

Revision ID: 0112
Revises: 0111
Create Date: 2026-12-08 22:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0112"
down_revision: str | Sequence[str] | None = "0111"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_CHOICE = "shot_graphic_choice"
_ATTEMPT_FK = "fk_shot_graphic_choice_attempt_id_shot_graphic"


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table(_CHOICE, schema=None) as batch_op:
        batch_op.add_column(sa.Column("attempt_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            batch_op.f(_ATTEMPT_FK),
            "shot_graphic",
            ["attempt_id"],
            ["id"],
            ondelete="CASCADE",
        )


def downgrade() -> None:
    """Downgrade schema. The picks are deleted first; version choices stay."""
    op.execute(f"DELETE FROM {_CHOICE} WHERE attempt_id IS NOT NULL")
    with op.batch_alter_table(_CHOICE, schema=None) as batch_op:
        batch_op.drop_constraint(batch_op.f(_ATTEMPT_FK), type_="foreignkey")
        batch_op.drop_column("attempt_id")
