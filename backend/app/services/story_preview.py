"""What saving a changed story would do to the words marked on it (UI/UX revamp B-7, UX-024).

Saving the story re-anchors everything marked on it: the owner's graphics
(`project.graphic_suggestions`) follow their words or are **dropped** when the words are gone,
and the evidence claims, footage marks and graphic proposals follow their words or are flagged
`words_changed` (they stay in their lists, and the owner removes or dismisses them). This module
works that out for a story that is not saved yet, with the same functions the save and the reads
use, so "Save story" can say what it will do before it does it. It stores nothing.

What goes out of date is not worked out here: every step made from the story reads it through the
Story Bible and its own provenance, and the board already lists those steps with their work.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Project
from app.services import evidence_claims, footage_marks, graphic_proposals, graphic_suggestions


@dataclass(frozen=True)
class LostMark:
    """A mark whose words the new story no longer has where it can find them."""

    id: str
    text: str
    # "owner" for the owner's own mark, "glm" for a suggestion of the model.
    origin: str
    # None while a suggestion is undecided, True once kept (the owner's marks are kept).
    kept: bool | None


@dataclass
class StoryPreview:
    # The story to save differs from the saved one (after the save's own normalisation).
    changed: bool
    # The owner's graphics that saving drops, as they are stored now: `{id, start, end, text,
    # note?}`.
    graphics_dropped: list[dict[str, Any]] = field(default_factory=list)
    # How many of the owner's graphics follow their words into the new story.
    graphics_kept: int = 0
    # Claims, footage marks and graphic proposals that count today and would lose their words.
    claims_lost: list[LostMark] = field(default_factory=list)
    footage_lost: list[LostMark] = field(default_factory=list)
    proposals_lost: list[LostMark] = field(default_factory=list)


def _normalise(script: str | None) -> str | None:
    """The story as the save stores it (`projects._normalise_script`): kept exactly as pasted,
    and NULL when it is nothing but whitespace.
    """
    if script is None or not script.strip():
        return None
    return script


def _graphics(project: Project, new_story: str | None) -> tuple[list[dict[str, Any]], int]:
    """The owner's graphics the new story drops, and how many it keeps. Each is re-anchored on
    its own with the save's rule (`graphic_suggestions.reanchor`), so one that would be joined
    with another is kept, not dropped.
    """
    stored = project.graphic_suggestions if isinstance(project.graphic_suggestions, list) else []
    dropped: list[dict[str, Any]] = []
    for entry in stored:
        _, lost = graphic_suggestions.reanchor(new_story, [entry])
        if lost:
            dropped.append(dict(entry))
    return dropped, len(stored) - len(dropped)


def _lost(
    now: list[dict[str, Any]],
    after: list[dict[str, Any]],
    *,
    counts: bool,
) -> list[LostMark]:
    """The marks that sit in the story now and would not after the save. `now` is the list as
    it reads today; `after` the same marks re-anchored in the new story. Only marks that count
    (`counts`: not dismissed) or wait for a decision are listed: a dismissed one changes
    nothing.
    """
    before = {mark["id"]: mark for mark in now}
    lost: list[LostMark] = []
    for mark in after:
        old = before.get(mark["id"])
        if old is None or old["words_changed"] or not mark["words_changed"]:
            continue
        if counts and old["kept"] is False:
            continue
        lost.append(
            LostMark(
                id=str(mark["id"]),
                text=str(mark["text"]),
                origin=str(mark.get("origin", "glm")),
                kept=mark["kept"],
            )
        )
    return sorted(lost, key=lambda item: before[item.id]["start"])


async def preview(session: AsyncSession, project: Project, script_text: str | None) -> StoryPreview:
    """What saving `script_text` as the project's story would do to the marks on it. Reads only:
    nothing is stored, and no job or model is called.
    """
    new_story = _normalise(script_text)
    result = StoryPreview(changed=new_story != project.script_text)
    if not result.changed:
        return result
    result.graphics_dropped, result.graphics_kept = _graphics(project, new_story)

    if evidence_claims.wanted(project):
        claims = (await evidence_claims.state(session, project)).claims
        after = evidence_claims.reanchor_claims(new_story, claims)
        result.claims_lost = _lost(claims, after, counts=True)
    if footage_marks.wanted(project):
        marks = (await footage_marks.state(session, project)).marks
        after = footage_marks.reanchor_marks(new_story, marks)
        result.footage_lost = _lost(marks, after, counts=True)
    if graphic_proposals.wanted(project):
        proposals = (await graphic_proposals.state(session, project)).proposals
        after = graphic_proposals.reanchor_proposals(new_story, proposals)
        # A kept proposal is one of the graphics now, and is counted there.
        result.proposals_lost = [
            item for item in _lost(proposals, after, counts=True) if item.kept is None
        ]
    return result
