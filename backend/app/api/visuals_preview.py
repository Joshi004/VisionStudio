"""`/api/projects/{project_id}/visuals-preview`: what the evidence claims, footage marks and
graphic suggestions of a story will do on screen, in story order with times (VIS-006,
`Visuals_agent_implementation_phases.md` section 4.4).

- `GET ...` previews the items as stored.
- `POST ...` previews a draft: each list it sends (`evidence`, `footage`, `graphics`) replaces the
  stored list for this answer only. **Nothing is stored.** A list left out is read from the store.

Both answer the entries, the warnings (information, never a refusal) and the errors (the hard
limits), worked out by `app/services/visuals_preview.py`. 422 when the story is not saved.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, StrictInt, StrictStr

from app.api.errors import ErrorResponse
from app.api.projects import load_project
from app.db.session import SessionDep
from app.services import visuals_preview as preview_service

router = APIRouter()

# SQLite integers are 64-bit. Larger numbers cannot exist, and must not reach the database.
_MAX_INT = 2**63 - 1
# A draft may be longer than the app allows, so that the preview can say what is wrong with it
# rather than refuse it; these only keep a request to a sane size.
_MAX_DRAFT_ITEMS = 500
_MAX_TEXT_CHARS = 20_000
_MAX_NOTE_CHARS = 5_000

_RESPONSES = {
    404: {"model": ErrorResponse, "description": "No such project."},
    422: {"model": ErrorResponse, "description": "The story is not saved."},
}

EntryKind = Literal["evidence", "soundbite", "footage", "graphic", "presenter"]
Want = Literal["evidence", "soundbite"]
ClaimKind = Literal["number", "quote", "statement", "event", "other"]
FootageKind = Literal["any", "video", "photo", "page"]


# --- What the preview answers ----------------------------------------------------------------


class VisualsEntryOut(BaseModel):
    kind: EntryKind
    # The claim's, mark's or suggestion's id; null for a `presenter` run (words with no item).
    id: str | None
    # Character positions in the project's `script_text`; `end` is not included.
    start: int
    end: int
    text: str
    words: int
    # Seconds in the story, from the first word's start to the last word's end. `estimated` is
    # true when any of its words has no timed take (then `words_per_second` is used).
    start_s: float
    end_s: float
    length_s: float
    # How long it is actually on screen: footage is hidden under evidence, a sound bite or a
    # graphic, and a graphic under a sound bite.
    shown_s: float
    estimated: bool
    # The claim's hint, the mark's or the suggestion's note.
    note: str
    speaker: str | None
    kind_hint: str | None
    # How many pieces a footage mark shows, when known.
    pieces: int | None
    # A GLM proposal nobody kept or dropped yet.
    undecided: bool
    # The ids of the items of other layers that share words with this one.
    shares: list[str]


class VisualsProblemOut(BaseModel):
    code: str
    message: str
    ids: list[str]


class VisualsTotalsOut(BaseModel):
    words: int
    story_s: float
    estimated: bool
    evidence_words: int
    soundbite_words: int
    footage_words: int
    graphic_words: int
    presenter_words: int
    evidence_s: float
    soundbite_s: float
    footage_s: float
    graphic_s: float
    presenter_s: float


class VisualsPreviewOut(BaseModel):
    entries: list[VisualsEntryOut]
    warnings: list[VisualsProblemOut]
    errors: list[VisualsProblemOut]
    totals: VisualsTotalsOut
    words_per_second: float
    # The layers read from the draft (`evidence`, `footage`, `graphic`); empty for a GET.
    draft: list[str]


# --- What a draft sends ----------------------------------------------------------------------


class DraftClaimIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Left out: c1, c2, ... in the order sent.
    id: StrictStr | None = Field(default=None, max_length=40)
    # Left out: the one place the text occurs in the story.
    start: StrictInt | None = Field(default=None, ge=0, le=_MAX_INT)
    end: StrictInt | None = Field(default=None, ge=0, le=_MAX_INT)
    text: StrictStr = Field(min_length=1, max_length=_MAX_TEXT_CHARS)
    hint: StrictStr = Field(default="", max_length=_MAX_NOTE_CHARS)
    want: Want = "evidence"
    speaker: StrictStr | None = Field(default=None, max_length=200)
    # Not used by the preview: the coordinator skill's apply script sends it to the claim.
    kind_hint: ClaimKind | None = None


class DraftMarkIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: StrictStr | None = Field(default=None, max_length=40)
    start: StrictInt | None = Field(default=None, ge=0, le=_MAX_INT)
    end: StrictInt | None = Field(default=None, ge=0, le=_MAX_INT)
    text: StrictStr = Field(min_length=1, max_length=_MAX_TEXT_CHARS)
    note: StrictStr = Field(default="", max_length=_MAX_NOTE_CHARS)
    kind_hint: FootageKind = "any"
    # How many pieces the mark is meant to show, for the montage check. Left out: the stored
    # count, when the mark is unchanged and its pieces are chosen.
    pieces: StrictInt | None = Field(default=None, ge=1, le=100)


class DraftGraphicIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: StrictStr | None = Field(default=None, max_length=40)
    start: StrictInt | None = Field(default=None, ge=0, le=_MAX_INT)
    end: StrictInt | None = Field(default=None, ge=0, le=_MAX_INT)
    text: StrictStr = Field(min_length=1, max_length=_MAX_TEXT_CHARS)
    note: StrictStr = Field(default="", max_length=_MAX_NOTE_CHARS)


class VisualsDraftIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Each list given replaces the stored one for this preview; left out, the stored one is used.
    evidence: list[DraftClaimIn] | None = Field(default=None, max_length=_MAX_DRAFT_ITEMS)
    footage: list[DraftMarkIn] | None = Field(default=None, max_length=_MAX_DRAFT_ITEMS)
    graphics: list[DraftGraphicIn] | None = Field(default=None, max_length=_MAX_DRAFT_ITEMS)


# --- Mapping ---------------------------------------------------------------------------------


def _problem(problem: preview_service.Problem) -> VisualsProblemOut:
    return VisualsProblemOut(code=problem.code, message=problem.message, ids=list(problem.ids))


def _out(preview: preview_service.Preview) -> VisualsPreviewOut:
    totals = preview.totals
    return VisualsPreviewOut(
        entries=[
            VisualsEntryOut(
                kind=entry.kind,
                id=entry.id,
                start=entry.start,
                end=entry.end,
                text=entry.text,
                words=entry.words,
                start_s=entry.start_s,
                end_s=entry.end_s,
                length_s=entry.length_s,
                shown_s=entry.shown_s,
                estimated=entry.estimated,
                note=entry.note,
                speaker=entry.speaker,
                kind_hint=entry.kind_hint,
                pieces=entry.pieces,
                undecided=entry.undecided,
                shares=list(entry.shares),
            )
            for entry in preview.entries
        ],
        warnings=[_problem(problem) for problem in preview.warnings],
        errors=[_problem(problem) for problem in preview.errors],
        totals=VisualsTotalsOut(
            words=totals.words,
            story_s=totals.story_s,
            estimated=totals.estimated,
            evidence_words=totals.evidence_words,
            soundbite_words=totals.soundbite_words,
            footage_words=totals.footage_words,
            graphic_words=totals.graphic_words,
            presenter_words=totals.presenter_words,
            evidence_s=totals.evidence_s,
            soundbite_s=totals.soundbite_s,
            footage_s=totals.footage_s,
            graphic_s=totals.graphic_s,
            presenter_s=totals.presenter_s,
        ),
        words_per_second=preview.words_per_second,
        draft=list(preview.draft),
    )


def _plain(items: Sequence[BaseModel] | None) -> list[dict[str, Any]] | None:
    return None if items is None else [item.model_dump() for item in items]


async def _answer(
    session: SessionDep, project_id: int, draft: preview_service.Draft | None
) -> VisualsPreviewOut:
    project = await load_project(session, project_id)
    try:
        preview = await preview_service.preview(session, project, draft)
    except preview_service.VisualsPreviewError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    return _out(preview)


# --- Endpoints -------------------------------------------------------------------------------


@router.get(
    "/projects/{project_id}/visuals-preview",
    response_model=VisualsPreviewOut,
    responses=_RESPONSES,
)
async def get_visuals_preview(project_id: int, session: SessionDep) -> VisualsPreviewOut:
    return await _answer(session, project_id, None)


@router.post(
    "/projects/{project_id}/visuals-preview",
    response_model=VisualsPreviewOut,
    responses=_RESPONSES,
)
async def preview_visuals_draft(
    project_id: int, body: VisualsDraftIn, session: SessionDep
) -> VisualsPreviewOut:
    draft = preview_service.Draft(
        evidence=_plain(body.evidence),
        footage=_plain(body.footage),
        graphics=_plain(body.graphics),
    )
    return await _answer(session, project_id, draft)
