"""What saving a changed story would do to its marks (UI/UX revamp B-7, UX-024), and the undo of
Keep and Dismiss (`kept` back to undecided) on claims, footage marks and graphic proposals.

Nothing is paid or remote: the rows are written straight into a test database.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.models import EvidenceClaimList, FootageMarkList, GraphicProposalList, Project
from app.services import evidence_claims, footage_marks, graphic_proposals, story_preview

pytestmark = pytest.mark.anyio

_START = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)

STORY = "Prices rose by ten percent. The minister said nothing. Then the market fell."


def _span(words: str) -> tuple[int, int]:
    start = STORY.index(words)
    return start, start + len(words)


def _project(project_id: int = 1) -> Project:
    first = _span("Prices rose by ten percent.")
    last = _span("Then the market fell.")
    return Project(
        id=project_id,
        name="Preview",
        orientation="landscape",
        kind="explainer",
        voice_track="continuous",
        evidence=True,
        footage=True,
        graphics=True,
        created_at=_START,
        gen_width=1920,
        gen_height=1088,
        out_width=1920,
        out_height=1080,
        script_text=STORY,
        graphic_suggestions=[
            {"id": "g1", "start": first[0], "end": first[1], "text": STORY[first[0] : first[1]]},
            {
                "id": "g2",
                "start": last[0],
                "end": last[1],
                "text": STORY[last[0] : last[1]],
                "note": "a falling line",
            },
        ],
    )


def _claim(claim_id: str, words: str, *, origin: str, kept: bool | None) -> dict[str, Any]:
    start, end = _span(words)
    return {
        "id": claim_id,
        "origin": origin,
        "start": start,
        "end": end,
        "text": words,
        "hint": "",
        "kind_hint": "statement",
        "want": "evidence",
        "speaker": None,
        "reason": "",
        "kept": kept,
    }


def _mark(mark_id: str, words: str, *, origin: str, kept: bool | None) -> dict[str, Any]:
    start, end = _span(words)
    return {
        "id": mark_id,
        "origin": origin,
        "start": start,
        "end": end,
        "text": words,
        "note": "",
        "kind_hint": "any",
        "reason": "",
        "kept": kept,
    }


def _proposal(proposal_id: str, words: str, *, kept: bool | None) -> dict[str, Any]:
    start, end = _span(words)
    return {
        "id": proposal_id,
        "start": start,
        "end": end,
        "text": words,
        "kind_hint": "chart",
        "reason": "",
        "kept": kept,
    }


async def _seed(session: AsyncSession) -> Project:
    project = _project()
    session.add(project)
    inputs = {"script_sha256": evidence_claims.script_sha256(STORY), "based_on_version": None}
    session.add(
        EvidenceClaimList(
            project_id=1,
            version=1,
            source="manual",
            job_id=None,
            inputs=inputs,
            content={
                "next_id": 3,
                "claims": [
                    _claim("c1", "Prices rose by ten percent.", origin="owner", kept=True),
                    _claim("c2", "The minister said nothing.", origin="glm", kept=None),
                ],
            },
        )
    )
    session.add(
        FootageMarkList(
            project_id=1,
            version=1,
            source="manual",
            job_id=None,
            inputs=inputs,
            content={
                "next_id": 3,
                "marks": [
                    _mark("f1", "Then the market fell.", origin="glm", kept=True),
                    _mark("f2", "The minister said nothing.", origin="glm", kept=False),
                ],
            },
        )
    )
    session.add(
        GraphicProposalList(
            project_id=1,
            version=1,
            source="manual",
            job_id=None,
            inputs=inputs,
            content={
                "next_id": 2,
                "proposals": [_proposal("p1", "The minister said nothing.", kept=None)],
            },
        )
    )
    await session.commit()
    return project


async def test_an_unchanged_story_changes_nothing(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as session:
        project = await _seed(session)
        result = await story_preview.preview(session, project, STORY)
    assert not result.changed
    assert result.graphics_dropped == []
    assert result.claims_lost == []


async def test_removed_words_name_every_mark_they_carried(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    edited = STORY.replace("The minister said nothing. ", "").replace(
        "Then the market fell.", "Then it rallied."
    )
    async with sessions() as session:
        project = await _seed(session)
        result = await story_preview.preview(session, project, edited)

    assert result.changed
    # The owner's graphic on the last sentence goes; the one on the first sentence stays.
    assert [entry["id"] for entry in result.graphics_dropped] == ["g2"]
    assert result.graphics_dropped[0]["note"] == "a falling line"
    assert result.graphics_kept == 1
    # The undecided claim loses its words; the owner's claim keeps them.
    assert [(mark.id, mark.origin, mark.kept) for mark in result.claims_lost] == [
        ("c2", "glm", None)
    ]
    # The kept footage mark loses its words; the dismissed one changes nothing.
    assert [mark.id for mark in result.footage_lost] == ["f1"]
    assert [mark.id for mark in result.proposals_lost] == ["p1"]
    # Nothing was saved.
    assert project.script_text == STORY


async def test_an_emptied_story_drops_every_graphic(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as session:
        project = await _seed(session)
        result = await story_preview.preview(session, project, "   ")
    assert result.changed
    assert [entry["id"] for entry in result.graphics_dropped] == ["g1", "g2"]
    assert result.graphics_kept == 0


async def test_keep_and_dismiss_can_be_undone(sessions: async_sessionmaker[AsyncSession]) -> None:
    async with sessions() as session:
        project = await _seed(session)
        await evidence_claims.update_claim(session, project, "c2", kept=False)
        await evidence_claims.update_claim(session, project, "c2", undecide=True)
        claims = (await evidence_claims.state(session, project)).claims
        assert next(claim for claim in claims if claim["id"] == "c2")["kept"] is None

        with pytest.raises(evidence_claims.EvidenceClaimsError):
            await evidence_claims.update_claim(session, project, "c1", undecide=True)

        await footage_marks.update_mark(session, project, "f2", undecide=True)
        marks = (await footage_marks.state(session, project)).marks
        assert next(mark for mark in marks if mark["id"] == "f2")["kept"] is None


async def test_undoing_keep_takes_the_graphic_out_again(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as session:
        project = await _seed(session)
        await graphic_proposals.decide(session, project, "p1", kept=True)
        assert len(project.graphic_suggestions or []) == 3

        await graphic_proposals.decide(session, project, "p1", kept=None)
        assert [entry["text"] for entry in project.graphic_suggestions or []] == [
            "Prices rose by ten percent.",
            "Then the market fell.",
        ]
        proposals = (await graphic_proposals.state(session, project)).proposals
        assert proposals[0]["kept"] is None
