"""The checks the import makes on a round's results (EVD-006,
`Evidence_layer_implementation_phases.md` §4.6, checks 1 to 5).

Pure: the caller (`services/evidence_import.py`) has already read `result.json` and the files it
names, safely, and passes them in. Nothing here touches the disk or the database.

The capture tool's `validate` command applies checks 1 to 4 too, in the same order and with the
same rules, so what passes `validate` imports. The import does not trust that run: it checks
again. Beyond `validate` it is a little stricter, because the app shows the values to the owner:

- an image must be a PNG (the only image the tool makes);
- `url`, `final_url` and `archive_url` must start with http:// or https://;
- text values have the same length limits the tool keeps;
- a link anywhere in a claim folder makes every piece of that claim unusable.

A failure in checks 1 to 4 makes that piece unusable and gives its reason. Check 5 (a number the
claim says that the quote does not) is a warning only. The strips of a web piece (CNT-005) are
checked as `validate` checks them, and their junction is measured again, but a strip that fails
is only dropped with a warning: the piece and its `item_key` are not affected.

The agent's words (the quote, `what_it_says`, `agent_notes`, the summary) are data: they are
tidied and length-checked here and stored as text. They are never used as a path or as HTML.
"""

from __future__ import annotations

import hashlib
import io
import json
import re
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import Any, Final
from urllib.parse import urlsplit

from PIL import Image, ImageChops, ImageStat, UnidentifiedImageError

from app.services import evidence_text
from app.services.number_words import numbers_in

RESULT_SCHEMA: Final = "vision.evidence.result"
RESULT_VERSION: Final = 1
TOOL_NAME: Final = "vision-evidence-capture"
# Names written before the rename from Visio Studio (2026-12). Rounds made then are still read.
RESULT_SCHEMAS: Final = (RESULT_SCHEMA, "visio.evidence.result")
TOOL_NAMES: Final = (TOOL_NAME, "visio-evidence-capture")

STATUSES: Final = ("found", "partial", "not_found", "contradicted", "blocked")
STATUSES_WITH_EVIDENCE: Final = ("found", "partial", "contradicted")
KINDS: Final = ("web", "pdf", "video")
RELATIONS: Final = ("supports", "partly_supports", "contradicts", "context")
TIERS: Final = ("primary", "secondary", "other")

# Limits. They are the capture tool's, so that output which passes `validate` imports.
MAX_RESULT_BYTES: Final = 1024 * 1024
MAX_IMAGE_BYTES: Final = 20 * 1024 * 1024
MAX_TEXT_BYTES: Final = 5 * 1024 * 1024
MAX_PDF_BYTES: Final = 50 * 1024 * 1024
MAX_IMAGE_PIXELS: Final = 40_000_000
MAX_RECTS: Final = 12
QUOTE_MIN_CHARS: Final = 3
QUOTE_MAX_CHARS: Final = 600
MAX_ATTEMPTS: Final = 40
TEXT_LIMITS: Final = {
    "publisher": 200,
    "title": 300,
    "author": 200,
    "what_it_says": 1000,
    "notes": 2000,
    "summary": 1500,
    "attempt": 500,
    "url": 2000,
    "retrieved_at": 40,
}
DEFAULT_MAX_EVIDENCE: Final = 3

# The files a piece of evidence may name: result key, short slot name, kind of file, size limit.
# The order is the order of the checks.
SLOTS: Final = (
    ("image", "image", "png", MAX_IMAGE_BYTES),
    ("context_image", "context", "png", MAX_IMAGE_BYTES),
    ("text_copy", "text", "text", MAX_TEXT_BYTES),
    ("source_copy", "pdf", "pdf", MAX_PDF_BYTES),
)
SLOT_ORDER: Final = tuple(slot for _, slot, _, _ in SLOTS)

# The files of a `video` piece (SB-006): the downloaded window, YouTube's caption track and the
# captions' plain text. The slot names are the ones the import stores them under; the text copy
# is the same `text` slot a web page has.
MAX_VIDEO_BYTES: Final = 150 * 1024 * 1024
MAX_CAPTIONS_BYTES: Final = 5 * 1024 * 1024
VIDEO_SLOTS: Final = (
    ("media", "video", "mp4", MAX_VIDEO_BYTES),
    ("captions", "captions", "json", MAX_CAPTIONS_BYTES),
    ("context_text", "text", "text", MAX_TEXT_BYTES),
)
VIDEO_SLOT_ORDER: Final = tuple(slot for _, slot, _, _ in VIDEO_SLOTS)

# The limits of the capture tool for a video (`vision_evidence_capture`), so that a clip which
# passes its `validate` imports.
MAX_WINDOW_S: Final = 90.0
VIDEO_DURATION_TOLERANCE_S: Final = 0.5
MAX_VIDEO_HEIGHT: Final = 1080
LICENCES: Final = ("standard", "creative_commons", "unknown")
# The most characters of a clip's role and venue, the lines of the lower third (SB-016).
LINE_MAX_CHARS: Final = 80
VIDEO_ID: Final = re.compile(r"^[A-Za-z0-9_-]{11}$")
YOUTUBE_HOSTS: Final = ("youtube.com", "youtu.be")


def slots_for(kind: object) -> tuple[tuple[str, str, str, int], ...]:
    """The file slots of a kind of evidence: result key, short slot name, kind of file, limit."""
    return VIDEO_SLOTS if kind == "video" else SLOTS


# Strips of a web page (CNT-005): the capture tool's names and limits (`rounds.strip_name`,
# `STRIP_MAX_SCREENS`, `JOIN_MAX_DIFF`), so that a strip which passes its `validate` imports.
STRIP_FILE: Final = re.compile(r"^(e\d{1,2})-strip-(e\d{1,2})\.png$")
STRIP_MAX_SCREENS: Final = 6
# The most mean grey difference (0 to 255) of a piece's own image and its screen in a strip.
JOIN_MAX_DIFF: Final = 4.0
SHA256_TEXT: Final = re.compile(r"^[0-9a-f]{64}$")
STRIP_DROPPED: Final = "strip_dropped"

PLAIN_NAME: Final = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$")
EVIDENCE_ID: Final = re.compile(r"^e\d{1,2}$")
DATE_TEXT: Final = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PNG_SIGNATURE: Final = b"\x89PNG\r\n\x1a\n"
EPSILON: Final = 1e-5
_SHOWN_NAME_CHARS: Final = 60


@dataclass(frozen=True)
class FileProblem:
    """A file the reader could not use, and why (in a few words, for a sentence)."""

    reason: str


# A file the reader read (its bytes), or why it could not.
FileRead = bytes | FileProblem


@dataclass(frozen=True)
class StripCheck:
    """A strip of a web piece that passed the checks (CNT-005). `partner` is the other piece's
    evidence id in the same claim; `box` and `partner_box` are the two screens, as fractions of
    the strip."""

    name: str
    sha256: str
    partner: str
    image_px: tuple[int, int]
    box: tuple[float, float, float, float]
    partner_box: tuple[float, float, float, float]
    partner_diff: float


@dataclass
class PieceCheck:
    """The outcome for one piece of evidence."""

    # The id stored in the row: the agent's id when it is valid and first, else `?<position>`.
    evidence_id: str
    usable: bool
    # {"shape": {"ok": true}, "files": {"ok": false, "reason": "a sentence"}, ...}
    checks: dict[str, dict[str, Any]]
    # Every reason a check failed, as sentences (for the report).
    reasons: list[str]
    warnings: list[dict[str, str]]
    item_key: str
    kind: str | None = None
    relation: str | None = None
    source_tier: str | None = None
    source: dict[str, Any] | None = None
    quote: str | None = None
    what_it_says: str | None = None
    agent_notes: str | None = None
    # Tidied values of the capture block, set only for a usable piece.
    capture: dict[str, Any] | None = None
    # slot -> (file name in the claim folder, real SHA-256). The files that were read as the
    # right type; the import copies them only when the piece is usable.
    files: dict[str, tuple[str, str]] = field(default_factory=dict)
    # The strips of a usable web piece that passed their checks. They are not slots: they are
    # stored apart (`evidence_strip`) and never count in `item_key`.
    strips: list[StripCheck] = field(default_factory=list)


@dataclass
class ClaimCheck:
    """The outcome for one claim."""

    # None when the claim has no usable `result.json`.
    status: str | None
    summary: str
    attempts: list[dict[str, str]]
    problems: list[str]
    warnings: list[str]
    pieces: list[PieceCheck]
    # A `result.json` exists but cannot be used (not "no result").
    invalid: bool = False


def shown(value: object) -> str:
    """A value of the agent's, cut short, for a sentence."""
    text = repr(value)
    return text if len(text) <= _SHOWN_NAME_CHARS else text[: _SHOWN_NAME_CHARS - 3] + "..."


def _is_text(value: object, *, allow_empty: bool = False) -> bool:
    return isinstance(value, str) and (allow_empty or bool(value.strip()))


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _http(value: str) -> bool:
    return value.lower().startswith(("http://", "https://"))


# --- The claim --------------------------------------------------------------------------------


def no_result(reason: str | None, *, invalid: bool) -> ClaimCheck:
    """A claim with no usable result. `invalid` is true when a `result.json` was there. A claim
    with no result at all has no reason to give (`None`).
    """
    return ClaimCheck(
        status=None,
        summary="",
        attempts=[],
        problems=[reason] if reason else [],
        warnings=[],
        pieces=[],
        invalid=invalid,
    )


def _check_attempts(value: object, problems: list[str]) -> list[dict[str, str]]:
    attempts: list[dict[str, str]] = []
    if not isinstance(value, list):
        problems.append("attempts is not a list.")
        return attempts
    if len(value) > MAX_ATTEMPTS:
        problems.append(f"{len(value)} attempts, the limit is {MAX_ATTEMPTS}.")
        return attempts
    for attempt in value:
        if (
            isinstance(attempt, dict)
            and _is_text(attempt.get("what"))
            and _is_text(attempt.get("outcome"))
            and len(attempt["what"]) <= TEXT_LIMITS["attempt"]
            and len(attempt["outcome"]) <= TEXT_LIMITS["attempt"]
        ):
            attempts.append(
                {"what": attempt["what"].strip(), "outcome": attempt["outcome"].strip()}
            )
        else:
            problems.append("an attempt is not {what, outcome} of reasonable length.")
            return []
    return attempts


def check_claim(
    *,
    claim: dict[str, Any],
    round_id: str,
    max_evidence: int,
    result: dict[str, Any],
    files: dict[str, FileRead],
    folder_problem: str | None,
) -> ClaimCheck:
    """Checks one claim's `result.json` and the files it names. `claim` is the claim's entry of
    the brief, `files` the files the reader read by name, and `folder_problem` says that the
    claim's folder holds something that is never allowed (a link).
    """
    claim_id = claim["id"]
    problems: list[str] = []
    # Check 1 for the whole result. Any failure here makes the whole result unusable.
    if result.get("schema") not in RESULT_SCHEMAS or result.get("version") != RESULT_VERSION:
        problems.append("result.json is not a version 1 evidence result.")
    if result.get("round_id") != round_id:
        problems.append(f"round_id is {shown(result.get('round_id'))}, not {shown(round_id)}.")
    if result.get("claim_id") != claim_id:
        problems.append("result.json is not this claim's result.")
    status = result.get("status")
    if status is None:
        problems.append("the status is not set (the report command was not run).")
    elif status not in STATUSES:
        problems.append(f"status {shown(status)} is not one of: {', '.join(STATUSES)}.")
    summary = result.get("summary")
    if not _is_text(summary):
        problems.append("the summary is empty (the report command was not run).")
    elif len(summary) > TEXT_LIMITS["summary"]:
        problems.append("the summary is too long.")
    attempts = _check_attempts(result.get("attempts"), problems)
    evidence = result.get("evidence")
    if not isinstance(evidence, list):
        problems.append("evidence is not a list.")
    if problems:
        return no_result(" ".join(problems), invalid=True)
    assert isinstance(summary, str) and isinstance(evidence, list)

    # The status against the evidence. These are problems to show, and the status is kept.
    if status in STATUSES_WITH_EVIDENCE and not evidence:
        problems.append(f"The status is {status} but there is no evidence.")
    if status in ("not_found", "blocked") and evidence:
        problems.append(f"The status is {status}, which means no evidence, but there is some.")
    if status == "not_found" and not attempts:
        problems.append("The status is not_found but no attempt is listed.")
    if folder_problem is not None:
        problems.append(folder_problem)
    examined = evidence[:max_evidence]
    if len(evidence) > max_evidence:
        problems.append(
            f"{len(evidence)} pieces of evidence, the limit is {max_evidence}. "
            "The first ones were looked at and the rest were left out."
        )

    pieces: list[PieceCheck] = []
    seen_ids: set[str] = set()
    seen_keys: dict[str, str] = {}
    for position, item in enumerate(examined, start=1):
        piece = _check_piece(
            item,
            position=position,
            claim=claim,
            files=files,
            seen_ids=seen_ids,
            folder_problem=folder_problem,
        )
        if piece.usable:
            earlier = seen_keys.get(piece.item_key)
            if earlier is not None:
                reason = f"This is the same evidence as {earlier}."
                piece.usable = False
                piece.reasons.append(reason)
                piece.checks["duplicate"] = {"ok": False, "reason": reason}
                piece.item_key = _item_key(
                    claim_id,
                    piece_values={},
                    unusable_id=piece.evidence_id,
                )
            else:
                seen_keys[piece.item_key] = piece.evidence_id
        pieces.append(piece)
    _check_strips(examined, pieces, files)

    warnings: list[str] = []
    if status in ("found", "partial") and not any(
        piece.relation in ("supports", "partly_supports") for piece in pieces
    ):
        warnings.append(f"The status is {status} but no evidence supports the claim.")
    if status == "contradicted" and not any(piece.relation == "contradicts" for piece in pieces):
        warnings.append("The status is contradicted but no evidence contradicts the claim.")
    if pieces and not any(piece.usable for piece in pieces):
        warnings.append("No piece of evidence for this claim passed the checks.")
    return ClaimCheck(
        status=status,
        summary=summary.strip(),
        attempts=attempts,
        problems=problems,
        warnings=warnings,
        pieces=pieces,
    )


# --- One piece of evidence ----------------------------------------------------------------------


class _Reasons:
    """Collects the reasons one check fails."""

    def __init__(self) -> None:
        self.items: list[str] = []

    def __call__(self, text: str) -> None:
        self.items.append(text)

    def result(self) -> dict[str, Any]:
        if not self.items:
            return {"ok": True}
        return {"ok": False, "reason": " ".join(self.items)}


def _check_piece(
    item: object,
    *,
    position: int,
    claim: dict[str, Any],
    files: dict[str, FileRead],
    seen_ids: set[str],
    folder_problem: str | None,
) -> PieceCheck:
    claim_id = claim["id"]
    fallback_id = f"?{position}"
    if not isinstance(item, dict):
        reason = "This piece of evidence is not an object."
        return PieceCheck(
            evidence_id=fallback_id,
            usable=False,
            checks={"shape": {"ok": False, "reason": reason}},
            reasons=[reason],
            warnings=[],
            item_key=_item_key(claim_id, piece_values={}, unusable_id=fallback_id),
        )

    shape, file_problems, quote_problems, rect_problems = (_Reasons() for _ in range(4))

    # Check 1: shape.
    raw_id = item.get("id")
    evidence_id = fallback_id
    if isinstance(raw_id, str) and EVIDENCE_ID.match(raw_id) and raw_id not in seen_ids:
        evidence_id = raw_id
    else:
        shape(f"The id {shown(raw_id)} is not valid or is used twice.")
    if isinstance(raw_id, str):
        seen_ids.add(raw_id)
    label = f"evidence {evidence_id}" if evidence_id != fallback_id else f"evidence #{position}"
    kind = item.get("kind") if item.get("kind") in KINDS else None
    if kind is None:
        shape(f"kind must be one of: {', '.join(KINDS)}.")
    relation = item.get("relation") if item.get("relation") in RELATIONS else None
    if relation is None:
        shape(f"relation must be one of: {', '.join(RELATIONS)}.")
    tier = item.get("source_tier") if item.get("source_tier") in TIERS else None
    if tier is None:
        shape(f"source_tier must be one of: {', '.join(TIERS)}.")
    source = _tidy_source(item.get("source"), shape)
    if kind == "video" and source is not None:
        _check_youtube_source(source, shape)
    quote = _tidy_quote(item.get("quote"), shape)
    what_it_says = item.get("what_it_says")
    if not _is_text(what_it_says):
        shape("what_it_says is missing.")
        what_it_says = None
    elif len(what_it_says) > TEXT_LIMITS["what_it_says"]:
        shape("what_it_says is too long.")
        what_it_says = None
    else:
        what_it_says = what_it_says.strip()
    notes = item.get("agent_notes")
    if notes is None:
        notes = ""
    if not isinstance(notes, str) or len(notes) > TEXT_LIMITS["notes"]:
        shape("agent_notes is not text or is too long.")
        notes = None
    capture = item.get("capture")
    if not isinstance(capture, dict):
        shape("capture is missing.")
        capture = {}
    elif capture.get("tool") not in TOOL_NAMES:
        shape(f"The capture was not made by {TOOL_NAME} (coordinates are never written by hand).")

    # Check 2: files.
    if folder_problem is not None:
        file_problems(folder_problem)
    slots = slots_for(kind)
    data, named = _check_files(capture, files, file_problems, slots)
    image_size = _check_image(data.get("image"), capture, file_problems)
    context_box = None
    if "context_image" in data:
        context_box = _check_context_box(capture.get("context_box"), file_problems)
    if kind == "video":
        _check_video_capture(capture, file_problems)

    # Check 3: the quote is in the source. For a video the words are proved by the app's own
    # transcription of the clip (SB-006), not here.
    page = None
    if quote is not None and kind != "video":
        page = _check_quote(kind, quote, capture, data, quote_problems)

    # Check 4: rectangles. A video has none.
    rects = None if kind == "video" else _check_rects(capture.get("rects"), rect_problems)

    checks = {
        "shape": shape.result(),
        "files": file_problems.result(),
        "quote": quote_problems.result(),
        "rects": rect_problems.result(),
    }
    reasons = [
        f"{checks[name]['reason']}"
        for name in ("shape", "files", "quote", "rects")
        if "reason" in checks[name]
    ]
    usable = all(entry["ok"] for entry in checks.values())

    # Check 5: numbers. A warning, never a refusal.
    warnings: list[dict[str, str]] = []
    if quote is not None:
        for number in sorted(numbers_in(str(claim.get("text", ""))) - numbers_in(quote)):
            warnings.append(
                {
                    "code": "number_not_in_quote",
                    "message": f"The claim says {_show_number(number)}, but the quote does not.",
                }
            )

    hashes = {slot: _sha(data.get(key)) for key, slot, _, _ in slots}
    values = {
        "kind": kind,
        "relation": relation,
        "quote": quote,
        "page": page,
        "rects": rects,
        "hashes": hashes,
    }
    piece = PieceCheck(
        evidence_id=evidence_id,
        usable=usable,
        checks=checks,
        reasons=[f"{label}: {reason}" for reason in reasons],
        warnings=warnings,
        item_key=_item_key(
            claim_id,
            piece_values=values,
            unusable_id=None if usable else evidence_id,
        ),
        kind=kind,
        relation=relation,
        source_tier=tier,
        source=source,
        quote=quote,
        what_it_says=what_it_says,
        agent_notes=notes.strip() if isinstance(notes, str) else None,
    )
    if usable:
        piece.files = {
            slot: (named[key], hashes[slot] or "")
            for key, slot, _, _ in slots
            if key in named and hashes[slot] is not None
        }
        if kind == "video":
            piece.capture = _tidy_video_capture(capture)
        else:
            piece.capture = _tidy_capture(capture, kind, image_size, context_box, page, rects)
    return piece


def mark_unusable(claim_id: str, piece: PieceCheck, check: str, reason: str) -> None:
    """Makes a piece that passed the checks unusable for a reason found later (the media check of
    a video, which needs ffprobe). Its files are not copied, and its key becomes the key of an
    unusable piece, as for a duplicate."""
    label = f"evidence {piece.evidence_id}" if not piece.evidence_id.startswith("?") else "evidence"
    piece.usable = False
    piece.files = {}
    piece.strips = []
    piece.capture = None
    piece.checks[check] = {"ok": False, "reason": reason}
    piece.reasons.append(f"{label}: {reason}")
    piece.item_key = _item_key(claim_id, piece_values={}, unusable_id=piece.evidence_id)


def _sha(content: bytes | None) -> str | None:
    return hashlib.sha256(content).hexdigest() if content is not None else None


def _show_number(number: Decimal) -> str:
    text = format(number.normalize(), "f")
    return text


def _tidy_source(source: object, shape: _Reasons) -> dict[str, Any] | None:
    if not isinstance(source, dict):
        shape("source is missing.")
        return None
    ok = True
    out: dict[str, Any] = {}
    for key in ("url", "final_url"):
        value = source.get(key)
        if not _is_text(value) or len(value) > TEXT_LIMITS["url"] or not _http(value.strip()):
            shape(f"source.{key} must be an http or https address.")
            ok = False
        else:
            out[key] = value.strip()
    for key in ("publisher", "retrieved_at"):
        value = source.get(key)
        if not _is_text(value) or len(value) > TEXT_LIMITS[key]:
            shape(f"source.{key} is missing or too long.")
            ok = False
        else:
            out[key] = value.strip()
    for key in ("title", "author"):
        value = source.get(key)
        if value is None or (isinstance(value, str) and not value.strip()):
            out[key] = None
        elif isinstance(value, str) and len(value) <= TEXT_LIMITS[key]:
            out[key] = value.strip()
        else:
            shape(f"source.{key} is not text or is too long.")
            ok = False
    archive = source.get("archive_url")
    if archive is None or (isinstance(archive, str) and not archive.strip()):
        out["archive_url"] = None
    elif isinstance(archive, str) and len(archive) <= TEXT_LIMITS["url"] and _http(archive.strip()):
        out["archive_url"] = archive.strip()
    else:
        shape("source.archive_url must be an http or https address, or null.")
        ok = False
    published = source.get("published")
    if published is None:
        out["published"] = None
    else:
        try:
            if not (isinstance(published, str) and DATE_TEXT.match(published)):
                raise ValueError
            date.fromisoformat(published)
            out["published"] = published
        except ValueError:
            shape("source.published must be a date written YYYY-MM-DD, or null.")
            ok = False
    return out if ok else None


def _check_youtube_source(source: dict[str, Any], shape: _Reasons) -> None:
    """A video piece comes from YouTube only (SB-5): its two addresses must be on a YouTube
    host."""
    for key in ("url", "final_url"):
        host = (urlsplit(source[key]).hostname or "").lower() if key in source else ""
        if not any(host == name or host.endswith(f".{name}") for name in YOUTUBE_HOSTS):
            shape(f"source.{key} must be a YouTube address for a video.")


def _tidy_quote(quote: object, shape: _Reasons) -> str | None:
    if not _is_text(quote):
        shape("quote is missing.")
        return None
    assert isinstance(quote, str)
    if len(quote) > QUOTE_MAX_CHARS:
        shape(f"The quote is too long (the limit is {QUOTE_MAX_CHARS} characters).")
        return None
    if len(evidence_text.normalise(quote)) < QUOTE_MIN_CHARS:
        shape(f"The quote is too short (at least {QUOTE_MIN_CHARS} characters).")
        return None
    return " ".join(quote.split())


# --- Check 2: files ----------------------------------------------------------------------------


def _file_type_ok(kind: str, content: bytes) -> bool:
    if kind == "png":
        return content.startswith(PNG_SIGNATURE)
    if kind == "pdf":
        return b"%PDF-" in content[:1024]
    if kind == "mp4":
        return content[4:8] == b"ftyp"
    if kind == "json":
        try:
            return isinstance(json.loads(content.decode("utf-8")), dict)
        except (UnicodeDecodeError, ValueError, RecursionError):
            return False
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        return False
    return "\x00" not in text


def _check_files(
    capture: dict[str, Any],
    files: dict[str, FileRead],
    problem: _Reasons,
    slots: tuple[tuple[str, str, str, int], ...] = SLOTS,
) -> tuple[dict[str, bytes], dict[str, str]]:
    """Checks the files a capture names. Returns the bytes of those read as the right type, by
    result key, and the names the capture gave, by result key.
    """
    hashes = capture.get("sha256")
    if not isinstance(hashes, dict):
        problem("capture.sha256 is missing.")
        hashes = {}
    data: dict[str, bytes] = {}
    named: dict[str, str] = {}
    used: set[str] = set()
    # A web page or PDF must name its image; a video must name all of its three files.
    required = {key for key, _slot, _kind, _limit in slots} if slots is VIDEO_SLOTS else {"image"}
    for key, _slot, kind, limit in slots:
        name = capture.get(key)
        if name is None:
            if key in required:
                problem(f"capture.{key} is missing.")
            continue
        if not isinstance(name, str) or not PLAIN_NAME.match(name):
            problem(f"capture.{key}: the file name {shown(name)} is not a plain name.")
            continue
        if name in used:
            problem(f"capture.{key}: {name} is used for two files.")
            continue
        used.add(name)
        content = files.get(name)
        if content is None:
            problem(f"capture.{key}: {name} was not read.")
            continue
        if isinstance(content, FileProblem):
            problem(f"capture.{key}: {name} {content.reason}.")
            continue
        named[key] = name
        if len(content) > limit:
            problem(f"{name} is too large ({len(content)} bytes, the limit is {limit}).")
            continue
        if hashes.get(name) != hashlib.sha256(content).hexdigest():
            problem(f"{name} does not match its recorded SHA-256 (it was changed).")
        if not _file_type_ok(kind, content):
            problem(f"{name} is not a real {kind} file.")
            continue
        data[key] = content
    return data, named


def _check_image(
    content: bytes | None, capture: dict[str, Any], problem: _Reasons
) -> tuple[int, int] | None:
    """The image's own size must be `image_px`, and the viewport times its scale."""
    if content is None:
        return None
    try:
        with Image.open(io.BytesIO(content)) as image:
            width, height = image.size
    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ):
        problem("The image cannot be read.")
        return None
    if width * height > MAX_IMAGE_PIXELS:
        problem("The image has too many pixels.")
        return None
    image_px = capture.get("image_px")
    if (
        not isinstance(image_px, list)
        or len(image_px) != 2
        or not all(isinstance(v, int) and not isinstance(v, bool) for v in image_px)
        or image_px != [width, height]
    ):
        problem(f"image_px {shown(image_px)} is not the image's real size [{width}, {height}].")
        return None
    viewport = capture.get("viewport")
    if viewport is not None:
        try:
            expected = [
                viewport["width"] * viewport["device_scale"],
                viewport["height"] * viewport["device_scale"],
            ]
        except (KeyError, TypeError):
            problem("viewport must have width, height and device_scale.")
            return None
        if expected != [width, height]:
            problem(f"The image is {width}x{height}, but the viewport says {expected}.")
            return None
    return width, height


def _check_context_box(box: object, problem: _Reasons) -> list[float] | None:
    if box is None:
        return None
    if (
        not isinstance(box, list)
        or len(box) != 4
        or not all(_is_number(v) for v in box)
        or box[0] < -EPSILON
        or box[1] < -EPSILON
        or box[2] <= 0
        or box[3] <= 0
        or box[0] + box[2] > 1 + EPSILON
        or box[1] + box[3] > 1 + EPSILON
    ):
        problem("context_box is not [x, y, width, height] inside the context image.")
        return None
    return [float(v) for v in box]


# --- Check 3: the quote ------------------------------------------------------------------------


def _check_quote(
    kind: object, quote: str, capture: dict[str, Any], data: dict[str, bytes], problem: _Reasons
) -> int | None:
    """Finds the quote in the source's text. Returns the PDF page (None for a web capture)."""
    wanted = evidence_text.normalise(quote)
    if kind == "web":
        if "text_copy" not in data:
            problem("A web capture needs its text copy to check the quote.")
        elif not evidence_text.quote_in_text(data["text_copy"].decode("utf-8"), wanted):
            problem("The quote is not in the text copy.")
        return None
    if kind != "pdf":
        problem("The quote was not checked because the kind is not valid.")
        return None
    page = capture.get("page")
    if "source_copy" not in data:
        problem("A PDF capture needs its source copy to check the quote.")
        return None
    try:
        document = evidence_text.open_pdf(data["source_copy"])
    except evidence_text.PdfRefused as error:
        problem(str(error))
        return None
    try:
        if not isinstance(page, int) or isinstance(page, bool) or not 1 <= page <= len(document):
            problem(f"page {shown(page)} is not a page of the PDF (1 to {len(document)}).")
            return None
        raw = evidence_text.page_text(document, page - 1)
    finally:
        document.close()
    if not evidence_text.quote_in_pdf_text(raw, wanted):
        problem(f"The quote is not on page {page} of the PDF.")
        return None
    return page


# --- Check 4: rectangles -----------------------------------------------------------------------


def _check_rects(rects: object, problem: _Reasons) -> list[list[float]] | None:
    if not isinstance(rects, list) or not rects:
        problem("rects is empty or missing.")
        return None
    if len(rects) > MAX_RECTS:
        problem(f"{len(rects)} rectangles, the limit is {MAX_RECTS}.")
        return None
    good: list[list[float]] = []
    valid = True
    for number, rect in enumerate(rects, start=1):
        if not isinstance(rect, list) or len(rect) != 4 or not all(_is_number(v) for v in rect):
            problem(f"Rectangle {number} is not [x, y, width, height].")
            valid = False
            continue
        x, y, w, h = rect
        if w <= 0 or h <= 0:
            problem(f"Rectangle {number} is empty.")
            valid = False
        elif x < -EPSILON or y < -EPSILON or x + w > 1 + EPSILON or y + h > 1 + EPSILON:
            problem(f"Rectangle {number} is outside the image.")
            valid = False
        else:
            good.append([float(x), float(y), float(w), float(h)])
    return good if valid else None


# --- A video's own details (SB-006) -------------------------------------------------------------


def _check_video_capture(capture: dict[str, Any], problem: _Reasons) -> None:
    """The details the capture tool wrote for a video, as its `validate` checks them: the video
    id, the licence, the dates, the window in the video, where the quote is in it, and the size.
    The media itself (codec, streams, length) is probed by the import (`evidence_import`).
    """
    video_id = capture.get("video_id")
    if not (isinstance(video_id, str) and VIDEO_ID.match(video_id)):
        problem("capture.video_id must be 11 characters.")
    if capture.get("licence") not in LICENCES:
        problem(f"capture.licence must be one of: {', '.join(LICENCES)}.")
    upload_date = capture.get("upload_date")
    if upload_date is not None:
        try:
            if not (isinstance(upload_date, str) and DATE_TEXT.match(upload_date)):
                raise ValueError
            date.fromisoformat(upload_date)
        except ValueError:
            problem("capture.upload_date must be a date written YYYY-MM-DD, or null.")
    for key in ("channel", "channel_id"):
        value = capture.get(key)
        if value is not None and not (isinstance(value, str) and len(value) <= 200):
            problem(f"capture.{key} is not text or is too long.")
    for key in ("role", "venue"):
        line = capture.get(key)
        if line is not None and not (
            isinstance(line, str) and 0 < len(line) <= LINE_MAX_CHARS and line.isprintable()
        ):
            problem(
                f"capture.{key} must be one printable line of at most "
                f"{LINE_MAX_CHARS} characters, or null."
            )

    duration = capture.get("duration_s")
    window = capture.get("window")
    if not _is_number(duration) or duration <= 0:
        problem("capture.duration_s must be a number above 0.")
        return
    if (
        not isinstance(window, dict)
        or not _is_number(window.get("start_s"))
        or not _is_number(window.get("end_s"))
    ):
        problem("capture.window must have start_s and end_s.")
        return
    start, end = window["start_s"], window["end_s"]
    if not 0 <= start < end:
        problem("the window must start at 0 or later and end after it starts.")
        return
    if end > duration + EPSILON:
        problem(f"the window ends at {end} s, after the video ends ({duration} s).")
    if end - start > MAX_WINDOW_S + EPSILON:
        problem(f"the window is {end - start:.1f} s long, the limit is {MAX_WINDOW_S:.0f} s.")
    at = capture.get("quote_at_s")
    if (
        not isinstance(at, dict)
        or not _is_number(at.get("start"))
        or not _is_number(at.get("end"))
        or not at["start"] < at["end"]
    ):
        problem("capture.quote_at_s must have a start and a later end.")
    elif at["start"] < start - EPSILON or at["end"] > end + EPSILON:
        problem("capture.quote_at_s is outside the window.")
    size = capture.get("video_px")
    if (
        not isinstance(size, list)
        or len(size) != 2
        or not all(isinstance(v, int) and not isinstance(v, bool) and v > 0 for v in size)
    ):
        problem("capture.video_px must be [width, height].")
    elif size[1] > MAX_VIDEO_HEIGHT:
        problem(f"the video is {size[1]} px high, the limit is {MAX_VIDEO_HEIGHT}.")


# --- Strips of a web page (CNT-005) ------------------------------------------------------------


class _StripRefused(Exception):
    """Why a strip is not used, in a few words, for a sentence."""


_READ_ERRORS: Final = (
    UnidentifiedImageError,
    OSError,
    Image.DecompressionBombError,
    Image.DecompressionBombWarning,
)


def _check_strips(
    examined: list[Any], pieces: list[PieceCheck], files: dict[str, FileRead]
) -> None:
    """Keeps the strips of each usable web piece that pass the checks the capture tool's
    `validate` makes, with the junction measured again from the files (`PieceCheck.strips`). A
    strip that fails is dropped with a warning on its piece; the piece itself is not affected.
    """
    partners = {
        piece.evidence_id: piece for piece in pieces if piece.usable and piece.kind == "web"
    }
    for item, piece in zip(examined, pieces, strict=True):
        capture = item.get("capture") if isinstance(item, dict) else None
        raw = capture.get("strips") if isinstance(capture, dict) else None
        if raw is None or not piece.usable:
            continue
        assert isinstance(capture, dict)
        if piece.kind != "web" or not isinstance(raw, list) or not raw:
            piece.warnings.append(
                {
                    "code": STRIP_DROPPED,
                    "message": "The strips are not used: only a web piece has a list of them.",
                }
            )
            continue
        hashes = capture.get("sha256") if isinstance(capture.get("sha256"), dict) else {}
        seen: set[str] = set()
        for strip in raw:
            partner_id = strip.get("partner") if isinstance(strip, dict) else None
            label = (
                partner_id if isinstance(partner_id, str) and EVIDENCE_ID.match(partner_id) else "?"
            )
            try:
                piece.strips.append(_check_strip(strip, piece, partners, hashes, files, seen))
            except _StripRefused as error:
                piece.warnings.append(
                    {
                        "code": STRIP_DROPPED,
                        "message": f"The strip with {label} is not used: {error}.",
                    }
                )


def _check_strip(
    strip: object,
    piece: PieceCheck,
    partners: dict[str, PieceCheck],
    hashes: dict[str, Any],
    files: dict[str, FileRead],
    seen: set[str],
) -> StripCheck:
    """One strip of `piece`, checked. Raises _StripRefused."""
    if not isinstance(strip, dict):
        raise _StripRefused("it is not an object")
    partner_id = strip.get("partner")
    if not isinstance(partner_id, str) or not EVIDENCE_ID.match(partner_id):
        raise _StripRefused("it has no valid partner")
    if partner_id == piece.evidence_id or partner_id in seen:
        raise _StripRefused("it names the piece itself or is listed twice")
    seen.add(partner_id)

    # The partner: a usable web piece of this claim, of the same page and screen size.
    partner = partners.get(partner_id)
    if partner is None:
        raise _StripRefused(f"{partner_id} is not a usable web piece of this claim")
    own_capture = piece.capture or {}
    viewport = own_capture.get("viewport")
    if (partner.source or {}).get("final_url") != (piece.source or {}).get("final_url") or (
        partner.capture or {}
    ).get("viewport") != viewport:
        raise _StripRefused(f"{partner_id} is not of the same page and screen size")
    try:
        scale = viewport["device_scale"]
        width = viewport["width"] * scale
        screen = viewport["height"] * scale
        if not all(
            isinstance(v, int) and not isinstance(v, bool) and v > 0 for v in (scale, width, screen)
        ):
            raise TypeError
    except (KeyError, TypeError):
        raise _StripRefused("the piece has no viewport") from None
    partner_sha = strip.get("partner_image_sha256")
    if (
        not isinstance(partner_sha, str)
        or not SHA256_TEXT.match(partner_sha)
        or partner_sha != partner.files["image"][1]
    ):
        raise _StripRefused(f"{partner_id}'s image changed after the strip was made")

    # The file.
    name = strip.get("image")
    if name != f"{piece.evidence_id}-strip-{partner_id}.png":
        raise _StripRefused(f"its image must be {piece.evidence_id}-strip-{partner_id}.png")
    content = files.get(name)
    if content is None:
        raise _StripRefused(f"{name} was not read")
    if isinstance(content, FileProblem):
        raise _StripRefused(f"{name} {content.reason}")
    if len(content) > MAX_IMAGE_BYTES:
        raise _StripRefused(f"{name} is too large (the limit is {MAX_IMAGE_BYTES} bytes)")
    sha256 = hashlib.sha256(content).hexdigest()
    if hashes.get(name) != sha256:
        raise _StripRefused(f"{name} does not match its recorded SHA-256 (it was changed)")
    if not content.startswith(PNG_SIGNATURE):
        raise _StripRefused(f"{name} is not a real png file")

    # Its size and the two screens in it.
    try:
        with Image.open(io.BytesIO(content)) as opened:
            real = opened.size
            if real[0] * real[1] > MAX_IMAGE_PIXELS:
                raise _StripRefused(f"{name} has too many pixels")
            grey = opened.convert("L")
    except _READ_ERRORS:
        raise _StripRefused(f"{name} cannot be read") from None
    if strip.get("image_px") != list(real):
        raise _StripRefused(f"image_px is not the strip's real size {list(real)}")
    if real[0] != width:
        raise _StripRefused(f"the strip is {real[0]} pixels wide, the viewport says {width}")
    # The tool cuts a strip at whole CSS pixels, so it may be up to 2 of them taller.
    if not screen <= real[1] <= (STRIP_MAX_SCREENS * viewport["height"] + 2) * scale:
        raise _StripRefused(f"the strip is not 1 to {STRIP_MAX_SCREENS} screens tall")
    box = _strip_box(strip.get("box"), screen, real[1])
    partner_box = _strip_box(strip.get("partner_box"), screen, real[1])
    if box is None or partner_box is None:
        raise _StripRefused("a box is not one screen [0, y, 1, height] inside the strip")
    recorded = strip.get("partner_diff")
    if not _is_number(recorded) or not 0 <= recorded <= JOIN_MAX_DIFF:
        raise _StripRefused(f"partner_diff must be a number from 0 to {JOIN_MAX_DIFF:g}")

    # The junction, measured again: both pieces' own images against their screens in the strip.
    for who, owner, at in ((piece.evidence_id, piece, box), (partner_id, partner, partner_box)):
        image = files.get(owner.files["image"][0])
        assert isinstance(image, bytes)  # a usable piece's image was read
        diff = _screen_diff(grey, image, at)
        if diff > JOIN_MAX_DIFF:
            raise _StripRefused(
                f"{who}'s image differs from its screen in the strip by {diff:.1f} "
                f"(the limit is {JOIN_MAX_DIFF:g})"
            )
    return StripCheck(
        name=name,
        sha256=sha256,
        partner=partner_id,
        image_px=(real[0], real[1]),
        box=box,
        partner_box=partner_box,
        partner_diff=float(recorded),
    )


def _strip_box(
    box: object, screen: int, strip_height: int
) -> tuple[float, float, float, float] | None:
    """`[0, y, 1, h]` inside the strip, with `h` one screen tall (to a pixel), or None."""
    if not isinstance(box, list) or len(box) != 4 or not all(_is_number(v) for v in box):
        return None
    x, y, w, h = (float(v) for v in box)
    if (
        abs(x) <= EPSILON
        and abs(w - 1) <= EPSILON
        and y >= -EPSILON
        and y + h <= 1 + EPSILON
        and abs(h * strip_height - screen) <= 1
    ):
        return (x, y, w, h)
    return None


def _screen_diff(
    strip: Image.Image, picture: bytes, box: tuple[float, float, float, float]
) -> float:
    """The mean difference, from 0 to 255, of a grey `strip` cut at `box`'s row and a screenshot
    as wide as the strip (the capture tool's measure). Raises _StripRefused."""
    try:
        with Image.open(io.BytesIO(picture)) as opened:
            wanted = opened.convert("L")
    except _READ_ERRORS:
        raise _StripRefused("an image cannot be read") from None
    top = round(box[1] * strip.height)
    if wanted.width != strip.width or top < 0 or top + wanted.height > strip.height:
        raise _StripRefused("a screen is not inside the strip")
    cut = strip.crop((0, top, strip.width, top + wanted.height))
    return float(ImageStat.Stat(ImageChops.difference(cut, wanted)).mean[0])


# --- The stored values -------------------------------------------------------------------------


def _tidy_video_capture(capture: dict[str, Any]) -> dict[str, Any]:
    """The `capture` block of a video as stored: what the review (SB-007) and the render (SB-009)
    draw from. File names and hashes are left out (they are columns of the item).
    """
    window = capture["window"]
    at = capture["quote_at_s"]
    version = capture.get("tool_version")
    return {
        "tool": TOOL_NAME,
        "tool_version": version if isinstance(version, str) and len(version) <= 20 else None,
        "video_id": capture["video_id"],
        "channel": capture.get("channel"),
        "channel_id": capture.get("channel_id"),
        "upload_date": capture.get("upload_date"),
        "licence": capture["licence"],
        "role": capture.get("role"),
        "venue": capture.get("venue"),
        "duration_s": float(capture["duration_s"]),
        "window": {"start_s": float(window["start_s"]), "end_s": float(window["end_s"])},
        "quote_at_s": {"start": float(at["start"]), "end": float(at["end"])},
        "video_px": list(capture["video_px"]),
    }


def _tidy_capture(
    capture: dict[str, Any],
    kind: str | None,
    image_size: tuple[int, int] | None,
    context_box: list[float] | None,
    page: int | None,
    rects: list[list[float]] | None,
) -> dict[str, Any]:
    """The `capture` block as stored: what EVD-007 and EVD-008 draw from. File names and hashes
    are left out (the stored paths and hashes are columns of the item).
    """
    viewport = capture.get("viewport")
    tidy_viewport = None
    if isinstance(viewport, dict):
        tidy_viewport = {
            key: viewport[key] for key in ("width", "height", "device_scale") if key in viewport
        }
    scale = capture.get("render_scale")
    version = capture.get("tool_version")
    return {
        "tool": TOOL_NAME,
        "tool_version": version if isinstance(version, str) and len(version) <= 20 else None,
        "image_px": list(image_size) if image_size is not None else None,
        "context_box": context_box,
        "page": page if kind == "pdf" else None,
        "viewport": tidy_viewport,
        "render_scale": float(scale) if _is_number(scale) else None,
        "rects": rects,
    }


def _item_key(claim_id: str, *, piece_values: dict[str, Any], unusable_id: str | None) -> str:
    """What tells an item that did not change from one import to the next: the claim, the kind,
    the relation, the quote (normalised), the page, the rectangles and the real hashes of the
    files. The piece's own id is left out, so renumbering keeps the owner's decisions. A piece
    that is not usable gets its id as well, so its key never equals a usable piece's.
    """
    rects = piece_values.get("rects")
    quote = piece_values.get("quote")
    hashes = piece_values.get("hashes") or {}
    # The slots of a web page or PDF are the same list as before sound bites, so the key of
    # such a piece (and the owner's decisions that name it) does not change.
    order = VIDEO_SLOT_ORDER if piece_values.get("kind") == "video" else SLOT_ORDER
    payload: dict[str, Any] = {
        "claim": claim_id,
        "kind": piece_values.get("kind"),
        "relation": piece_values.get("relation"),
        "quote": evidence_text.normalise(quote) if isinstance(quote, str) else None,
        "page": piece_values.get("page"),
        "rects": [[round(v, 6) for v in rect] for rect in rects] if rects else None,
        "files": [hashes.get(slot) for slot in order],
    }
    if unusable_id is not None:
        payload["unusable"] = unusable_id
    text = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=True)
    return hashlib.sha256(text.encode("ascii")).hexdigest()
