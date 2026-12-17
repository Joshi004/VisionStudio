"""The graphic proposals of a continuous explainer: the words of the story that GLM suggests a
graphic for, and the owner keeps or drops. It is modelled on `services/footage_marks.py`.

Every version is a new `graphic_proposal_list` row and a stored row is never changed (the artifact
provenance convention, DATABASE_STRUCTURE.md Section 2.1). `content` is `{next_id, proposals}`, and
a proposal is `{id, start, end, text, kind_hint, reason, kept}`.

- `kept` is null until the owner decides: true when kept, false when dropped. A dropped proposal
  stays in the list so that it is not proposed again.
- `kind_hint` is what GLM thinks the graphic is: `chart`, `diagram` or `text`.

**This table holds only proposals.** Keeping one copies its words into
`project.graphic_suggestions` (through `graphic_suggestions.normalise`), the list of graphics that
count. Everything that places, briefs or makes graphics reads that list only, so a proposal nobody
has decided on can never cost a paid job. A kept proposal is one of the owner's graphics now, and
is removed from the graphics list; only the undo of Keep (`decide` with `kept` None, UX-024) takes
its graphic out again, while it is still exactly the proposal's words.

Two ways make a version:

- `start_suggest` queues a job: one model call proposes graphics, and code finds each in the story
  (`services/graphic_proposals_writer`). A new proposal list replaces only the proposals the owner
  has not decided on.
- `decide` stores a `manual` version with one proposal kept or dropped.

**The proposals follow the story on read**, as footage marks do: a proposal stays where it is when
its words are still there, moves to the nearest place where its words are, or is flagged
`words_changed` when they are gone (or no longer whole words, or now overlap another proposal).
`words_changed` is worked out on every read and never stored.
"""

from __future__ import annotations

import hashlib
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Final

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import GraphicProposalList, Job, Project
from app.db.state_memo import memoized_state
from app.jobs import store
from app.services import evidence_claims, explainer, graphic_suggestions, projects
from app.services.script_ranges import nearest_occurrence, snap_to_words

JOB_TYPE: Final = "suggest_graphic_suggestions"
SOURCE_AI: Final = "ai"
SOURCE_MANUAL: Final = "manual"

KIND_TEXT: Final = "text"
KINDS: Final = ("chart", "diagram", KIND_TEXT)

_PROPOSAL_FIELDS: Final = ("id", "start", "end", "text", "kind_hint", "reason", "kept")

OFF_MESSAGE: Final = (
    "Graphic proposals are only for an explainer with a continuous voice and graphics on, and "
    "this project does not have it."
)
NO_STORY_MESSAGE: Final = "Save the story before asking for graphics."
BUSY_MESSAGE: Final = "GLM is proposing graphics. Wait for it to finish first."
NOT_FOUND_MESSAGE: Final = "There is no such graphic proposal."
KEPT_MESSAGE: Final = (
    "This proposal is one of your graphics now. Remove it from the graphics list instead."
)
JOINED_MESSAGE: Final = (
    "The graphic made from this suggestion was joined with another graphic or changed, so it "
    "cannot be taken back. Remove the graphic instead."
)
STORY_CHANGED_MESSAGE: Final = (
    "The story changed while the graphics were being proposed. Ask again."
)
PROPOSALS_CHANGED_MESSAGE: Final = (
    "The graphic proposals changed while they were being proposed. Ask again."
)


class GraphicProposalsError(ValueError):
    """A request that cannot be done. The message is meant to be shown to the user."""


class ProposalNotFoundError(GraphicProposalsError):
    """The proposal does not exist."""


class BusyError(GraphicProposalsError):
    """The proposals cannot be changed while the model is proposing."""


# --- What applies --------------------------------------------------------------------------


def wanted(project: Project) -> bool:
    """Whether the project has graphic proposals at all: a continuous explainer with graphics on.
    Turning `graphics` off later keeps the rows and ignores them.
    """
    return (
        explainer.is_explainer(project)
        and project.voice_track == projects.VOICE_CONTINUOUS
        and project.graphics
    )


def blocked_reason(project: Project) -> str | None:
    """Why no graphic can be proposed now (or at all for this project), or None."""
    if not wanted(project):
        return OFF_MESSAGE
    if project.script_text is None:
        return NO_STORY_MESSAGE
    return None


def script_sha256(script: str) -> str:
    return hashlib.sha256(script.encode("utf-8")).hexdigest()


# --- Reading proposals (pure) --------------------------------------------------------------


def is_active(proposal: dict[str, Any]) -> bool:
    """Whether the proposal counts: not dropped."""
    return proposal["kept"] is not False


def is_undecided(proposal: dict[str, Any]) -> bool:
    """A proposal the owner has neither kept nor dropped."""
    return proposal["kept"] is None


def _overlaps(start: int, end: int, taken: Sequence[tuple[int, int]]) -> bool:
    return any(start < other_end and end > other_start for other_start, other_end in taken)


def reanchor_proposals(
    script: str | None, proposals: Sequence[dict[str, Any]]
) -> list[dict[str, Any]]:
    """The proposals as they stand in `script`, in story order, each with `words_changed`.

    A proposal whose words are still at its place stays. Otherwise it moves to the occurrence of
    its words nearest the old place. It is flagged `words_changed` (and keeps its old place) when
    the words are gone, are no longer whole words there, or now overlap a proposal that counts.
    Kept proposals are placed first, so an undecided one gives way to them.
    """
    found: list[dict[str, Any]] = []
    taken: list[tuple[int, int]] = []
    order = sorted(proposals, key=lambda item: (item["kept"] is not True, item["start"]))
    for stored in order:
        placed = {key: stored[key] for key in _PROPOSAL_FIELDS}
        start, end, text = placed["start"], placed["end"], placed["text"]
        ok = False
        if script:
            if script[start:end] != text:
                moved = nearest_occurrence(script, text, start)
                if moved is not None:
                    start, end = moved, moved + len(text)
            ok = script[start:end] == text and snap_to_words(script, start, end) == (start, end)
        if ok:
            placed["start"], placed["end"] = start, end
            if is_active(placed):
                if _overlaps(start, end, taken):
                    ok = False
                else:
                    taken.append((start, end))
        placed["words_changed"] = not ok
        found.append(placed)
    return sorted(found, key=lambda item: item["start"])


# --- Versions ------------------------------------------------------------------------------


async def latest(session: AsyncSession, project_id: int) -> GraphicProposalList | None:
    """The project's newest version, or None when it has none."""
    statement = (
        select(GraphicProposalList)
        .where(GraphicProposalList.project_id == project_id)
        .order_by(GraphicProposalList.version.desc())
        .limit(1)
    )
    return (await session.execute(statement)).scalars().first()


async def has_ai_version(session: AsyncSession, project_id: int) -> bool:
    """Whether the model has been asked, and answered, for this project."""
    statement = (
        select(GraphicProposalList.id)
        .where(
            GraphicProposalList.project_id == project_id,
            GraphicProposalList.source == SOURCE_AI,
        )
        .limit(1)
    )
    return (await session.execute(statement)).first() is not None


def _stored_proposals(row: GraphicProposalList | None) -> list[dict[str, Any]]:
    """The proposals of a version as stored, or none."""
    if row is None or not isinstance(row.content, dict):
        return []
    proposals = row.content.get("proposals")
    return [dict(item) for item in proposals] if isinstance(proposals, list) else []


def _next_id(row: GraphicProposalList | None) -> int:
    if row is None or not isinstance(row.content, dict):
        return 1
    value = row.content.get("next_id")
    return value if isinstance(value, int) and value >= 1 else 1


def _content(proposals: Sequence[dict[str, Any]], next_id: int) -> dict[str, Any]:
    """What is stored: the proposals in story order, without anything worked out on read."""
    stored = [{key: item[key] for key in _PROPOSAL_FIELDS} for item in proposals]
    return {"next_id": next_id, "proposals": sorted(stored, key=lambda item: item["start"])}


async def _add_version(
    session: AsyncSession,
    project: Project,
    *,
    source: str,
    job_id: int | None,
    based_on: GraphicProposalList | None,
    proposals: Sequence[dict[str, Any]],
    next_id: int,
) -> GraphicProposalList:
    assert project.script_text is not None
    statement = select(func.max(GraphicProposalList.version)).where(
        GraphicProposalList.project_id == project.id
    )
    highest = (await session.execute(statement)).scalar_one_or_none()
    row = GraphicProposalList(
        project_id=project.id,
        version=(highest or 0) + 1,
        source=source,
        job_id=job_id,
        inputs={
            "script_sha256": script_sha256(project.script_text),
            "based_on_version": based_on.version if based_on is not None else None,
        },
        content=_content(proposals, next_id),
    )
    session.add(row)
    await session.flush()
    return row


# --- The owner's decision ------------------------------------------------------------------


async def decide(
    session: AsyncSession, project: Project, proposal_id: str, *, kept: bool | None
) -> None:
    """Keeps or drops one proposal, or takes it back to undecided (`kept` None, the undo of Keep
    and Dismiss, UX-024), as a new `manual` version, and commits.

    Keeping copies the words into `project.graphic_suggestions` (ranges that touch another
    graphic are joined, as when the owner marks words) in the same transaction. A dropped
    proposal can be kept again; a kept one cannot be dropped here (`KEPT_MESSAGE`). Taking a kept
    one back removes its graphic, which must still be its own (`JOINED_MESSAGE` when it was
    joined with another or changed). Nothing is stored when nothing changes. Raises
    GraphicProposalsError (ProposalNotFoundError for an unknown proposal, BusyError while the
    model is proposing).
    """
    reason = blocked_reason(project)
    if reason is not None:
        raise GraphicProposalsError(reason)
    script = project.script_text
    assert script is not None
    active = await store.latest_job(session, project.id, JOB_TYPE)
    if active is not None and active.status in store.ACTIVE_STATUSES:
        raise BusyError(BUSY_MESSAGE)
    row = await latest(session, project.id)
    proposals = reanchor_proposals(script, _stored_proposals(row))
    proposal = next((item for item in proposals if item["id"] == proposal_id), None)
    if proposal is None:
        raise ProposalNotFoundError(NOT_FOUND_MESSAGE)
    if proposal["kept"] is kept:
        return
    if kept is None and proposal["kept"] is True:
        _remove_kept_graphic(project, proposal)
    elif proposal["kept"] is True:
        raise GraphicProposalsError(KEPT_MESSAGE)
    if kept:
        if proposal["words_changed"]:
            raise GraphicProposalsError(
                "The words of this proposal are no longer in the story, so it cannot be kept."
            )
        existing = project.graphic_suggestions
        entries = [dict(entry) for entry in existing] if isinstance(existing, list) else []
        entries.append(
            {"start": proposal["start"], "end": proposal["end"], "text": proposal["text"]}
        )
        try:
            stored = graphic_suggestions.normalise(script, entries)
        except graphic_suggestions.GraphicSuggestionError as exc:
            raise GraphicProposalsError(str(exc)) from exc
        project.graphic_suggestions = stored or None
    changed = [{**item, "kept": kept} if item["id"] == proposal_id else item for item in proposals]
    await _add_version(
        session,
        project,
        source=SOURCE_MANUAL,
        job_id=None,
        based_on=row,
        proposals=changed,
        next_id=_next_id(row),
    )
    await session.commit()


def _remove_kept_graphic(project: Project, proposal: dict[str, Any]) -> None:
    """Takes the graphic a kept proposal made out of `project.graphic_suggestions` (the undo of
    Keep). Only a graphic with exactly the proposal's words can go: one that was joined with
    another graphic, or moved, is the owner's to remove.
    """
    existing = project.graphic_suggestions
    entries = [dict(entry) for entry in existing] if isinstance(existing, list) else []
    remaining = [
        entry
        for entry in entries
        if not (entry.get("start") == proposal["start"] and entry.get("end") == proposal["end"])
    ]
    if len(remaining) == len(entries):
        raise GraphicProposalsError(JOINED_MESSAGE)
    try:
        stored = graphic_suggestions.normalise(project.script_text or "", remaining)
    except graphic_suggestions.GraphicSuggestionError as exc:
        raise GraphicProposalsError(str(exc)) from exc
    project.graphic_suggestions = stored or None


# --- The model's proposals -----------------------------------------------------------------


async def _context(session: AsyncSession, project: Project) -> dict[str, Any]:
    """What GLM reads beside the story, so it keeps graphics off words that are already taken:
    the sound bite quotes, the footage marks and the graphics the owner has. Each is
    `{start, end, text}`. Plain data, copied now. Evidence claims are left out on purpose: a claim
    may share words with a graphic, and its source then shows as a line on it (EVD-012).
    """
    # `footage_marks` reads this module for its own context, so it is imported here when used.
    from app.services import footage_marks

    soundbites: list[dict[str, Any]] = []
    if evidence_claims.wanted(project):
        state = await evidence_claims.state(session, project)
        soundbites = [
            {"start": claim["start"], "end": claim["end"], "text": claim["text"]}
            for claim in evidence_claims.counting(state.claims)
            if evidence_claims.is_soundbite(claim)
        ]
    footage: list[dict[str, Any]] = []
    if footage_marks.wanted(project):
        marks_state = await footage_marks.state(session, project)
        footage = [
            {"start": mark["start"], "end": mark["end"], "text": mark["text"]}
            for mark in footage_marks.counting(marks_state.marks)
        ]
    existing = project.graphic_suggestions
    graphics = (
        [
            {"start": entry["start"], "end": entry["end"], "text": entry["text"]}
            for entry in existing
        ]
        if isinstance(existing, list)
        else []
    )
    return {"soundbites": soundbites, "footage": footage, "graphics": graphics}


async def start_suggest(session: AsyncSession, project: Project) -> Job:
    """Queues the job that asks the model for graphics, from a copy of what it needs taken now:
    the story, its hash, the proposals as they stand, the version they are, and the context. If
    one is already waiting or running, that job is returned. Raises GraphicProposalsError.
    """
    reason = blocked_reason(project)
    if reason is not None:
        raise GraphicProposalsError(reason)
    if not project.ai_suggestions:
        # VIS-001 (VA-4): GLM is asked only when the project has AI suggestions on.
        raise GraphicProposalsError(projects.AI_SUGGESTIONS_OFF_MESSAGE)
    assert project.script_text is not None
    row = await latest(session, project.id)
    job, _created = await store.create_job(
        session,
        project_id=project.id,
        type=JOB_TYPE,
        provider="llm",
        input={
            "script": project.script_text,
            "script_sha256": script_sha256(project.script_text),
            "proposals": reanchor_proposals(project.script_text, _stored_proposals(row)),
            "based_on_version": row.version if row is not None else None,
            "context": await _context(session, project),
        },
    )
    return job


async def save_ai_version(
    session: AsyncSession,
    project: Project,
    *,
    job_id: int,
    based_on_version: int | None,
    script_hash: str,
    proposals: Sequence[dict[str, Any]],
) -> GraphicProposalList:
    """Adds the next version with the model's proposals (`source` is `ai`). Flushes but does not
    commit: the job commits it together with finishing itself.

    `proposals` are `{start, end, text, kind_hint, reason}`, already found in the story as it was
    when the job was queued. The proposals the owner has decided on stay; the ones the owner has
    not decided on are replaced (one with the same words and place keeps its id). Raises
    GraphicProposalsError when the story or the proposals are no longer what the job started
    from.
    """
    script = project.script_text
    if script is None or script_sha256(script) != script_hash:
        raise GraphicProposalsError(STORY_CHANGED_MESSAGE)
    row = await latest(session, project.id)
    if (row.version if row is not None else None) != based_on_version:
        raise GraphicProposalsError(PROPOSALS_CHANGED_MESSAGE)
    current = reanchor_proposals(script, _stored_proposals(row))
    old_ids = {
        (item["start"], item["end"], item["text"]): item["id"]
        for item in current
        if is_undecided(item)
    }
    next_id = _next_id(row)
    stay = [item for item in current if not is_undecided(item)]
    for proposal in proposals:
        proposal_id = old_ids.get((proposal["start"], proposal["end"], proposal["text"]))
        if proposal_id is None:
            proposal_id = f"p{next_id}"
            next_id += 1
        stay.append(
            {
                "id": proposal_id,
                "start": proposal["start"],
                "end": proposal["end"],
                "text": proposal["text"],
                "kind_hint": proposal["kind_hint"],
                "reason": proposal["reason"],
                "kept": None,
            }
        )
    return await _add_version(
        session,
        project,
        source=SOURCE_AI,
        job_id=job_id,
        based_on=row,
        proposals=stay,
        next_id=next_id,
    )


# --- Reading the state ---------------------------------------------------------------------


@dataclass(frozen=True)
class ProposalsState:
    """What the story panel shows."""

    # The newest version, or None when there is none (or the project has no graphics).
    latest: GraphicProposalList | None
    # The proposals as they stand in the story now, each with `words_changed`.
    proposals: list[dict[str, Any]]
    # The newest `suggest_graphic_suggestions` job, whatever its status.
    job: Job | None
    # Why no graphic can be proposed now (or at all for this project), or None.
    blocked_reason: str | None
    # Whether the project has graphic proposals at all.
    wanted: bool
    # Whether the model has been asked, and answered, for this project.
    has_ai_version: bool


@memoized_state
async def state(session: AsyncSession, project: Project) -> ProposalsState:
    """The project's graphic proposals with where they stand. Worked out on every read. A project
    without graphics reads nothing from the tables.
    """
    if not wanted(project):
        return ProposalsState(
            latest=None,
            proposals=[],
            job=None,
            blocked_reason=OFF_MESSAGE,
            wanted=False,
            has_ai_version=False,
        )
    row = await latest(session, project.id)
    return ProposalsState(
        latest=row,
        proposals=reanchor_proposals(project.script_text, _stored_proposals(row)),
        job=await store.latest_job(session, project.id, JOB_TYPE),
        blocked_reason=blocked_reason(project),
        wanted=True,
        has_ai_version=await has_ai_version(session, project.id),
    )
