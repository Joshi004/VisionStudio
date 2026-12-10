"""beat sounds off

SND-001 (`Graphic_sound_implementation_phases.md`): the graphic sound no longer repeats on each
beat of a graphic. The setting `graphic_beat_sounds` (GRX-005) already defaults to `off`, so its
stored value is deleted and the default applies again. The setting itself is removed in SND-007,
when designed graphic sounds replace the one sound per graphic. `graphic_beat_sound_db` is left as
it is: it does nothing while beat sounds are off.

Downgrade does nothing: the value that was stored is not known any more, and `off` is the default.

Revision ID: 0114
Revises: 0113
Create Date: 2026-12-10 12:00:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0114"
down_revision: str | Sequence[str] | None = "0113"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("DELETE FROM setting WHERE key = 'graphic_beat_sounds'")


def downgrade() -> None:
    pass
