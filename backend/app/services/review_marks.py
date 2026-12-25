"""The owner's reviewed marks (REV-003, `Review_usability_implementation_phases.md` §4.3).

The owner marks a graphic as reviewed. The mark is stored with a fingerprint of what was reviewed
(`review_mark.fingerprint`): for a graphic, the id of the attempt whose video is used, and for an
overlay with a full-screen drawing (TRN-005) also that drawing's attempt id, as `"<used>"` or
`"<used>/<full>"`. Each read compares the stored fingerprint with the one worked out now: equal,
the graphic is reviewed; different, the mark has lapsed and the card opens again. A lapsed row is
kept until the owner marks or unmarks again, so the card can say it changed.

The mark is a note for the owner only: nothing in the pipeline reads it.

This module reads and writes the table and holds the rule. It does not know how the video used is
decided: `shot_graphics` works out the fingerprint's ids and calls it.
"""

from __future__ import annotations

from typing import Final

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ReviewMark

KIND_GRAPHIC_SHOT: Final = "graphic_shot"
KIND_GRAPHIC_OVERLAY: Final = "graphic_overlay"
KINDS: Final = (KIND_GRAPHIC_SHOT, KIND_GRAPHIC_OVERLAY)

NOTHING_USED_MESSAGE: Final = "Nothing is used in the video yet, so there is nothing to review."

MarkKey = tuple[str, str, str]


def graphic_fingerprint(used_attempt_id: int | None, full_attempt_id: int | None) -> str | None:
    """What a reviewed graphic is: the attempt whose video is used, and the full-screen drawing
    shown while an overlay is alone, when it has one. None when nothing is used, which cannot be
    marked."""
    if used_attempt_id is None:
        return None
    if full_attempt_id is None:
        return str(used_attempt_id)
    return f"{used_attempt_id}/{full_attempt_id}"


def review_state(stored: str | None, current: str | None) -> tuple[bool, bool]:
    """`(reviewed, lapsed)` for a stored fingerprint (None: not marked) and today's (None:
    nothing is used). A mark on a graphic that has no video now has lapsed."""
    if stored is None:
        return False, False
    if current is not None and stored == current:
        return True, False
    return False, True


async def marks(session: AsyncSession, project_id: int) -> dict[MarkKey, str]:
    """Every mark of the project, as `(kind, scene_id, item_id)` → its fingerprint."""
    rows = (
        await session.execute(select(ReviewMark).where(ReviewMark.project_id == project_id))
    ).scalars()
    return {(row.kind, row.scene_id, row.item_id): row.fingerprint for row in rows}


async def set_mark(
    session: AsyncSession,
    project_id: int,
    kind: str,
    scene_id: str,
    item_id: str,
    fingerprint: str | None,
) -> None:
    """Writes or replaces the mark of one item; `None` deletes it. Does not commit."""
    if kind not in KINDS:
        raise ValueError(f"'{kind}' is not a kind of reviewed mark.")
    existing = (
        await session.execute(
            select(ReviewMark).where(
                ReviewMark.project_id == project_id,
                ReviewMark.kind == kind,
                ReviewMark.scene_id == scene_id,
                ReviewMark.item_id == item_id,
            )
        )
    ).scalar_one_or_none()
    if fingerprint is None:
        if existing is not None:
            await session.execute(delete(ReviewMark).where(ReviewMark.id == existing.id))
        return
    if existing is None:
        session.add(
            ReviewMark(
                project_id=project_id,
                kind=kind,
                scene_id=scene_id,
                item_id=item_id,
                fingerprint=fingerprint,
            )
        )
    else:
        existing.fingerprint = fingerprint
