"""retire graphic sound

SND-007 (`Graphic_sound_implementation_phases.md`): the graphics of a render sound from their own
motion, planned from the channel's sound kit, instead of one per-project graphic sound on each
graphic's first frame and beats. The beat sound settings of GRX-005 (`graphic_beat_sounds`,
`graphic_beat_sound_db`) are gone from the settings registry, so their stored values are deleted.

No schema change: the old `graphic` takes in `sound_effect_take` and their files are kept, unused
(the role stays in the table's CHECK, so they still read). A render frozen before SND-007 still
renders as it was made.

Downgrade does nothing: the values that were stored are not known any more, and the settings no
longer exist.

Revision ID: 0118
Revises: 0117
Create Date: 2026-12-11 12:00:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0118"
down_revision: str | Sequence[str] | None = "0117"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("DELETE FROM setting WHERE key IN ('graphic_beat_sounds', 'graphic_beat_sound_db')")


def downgrade() -> None:
    pass
