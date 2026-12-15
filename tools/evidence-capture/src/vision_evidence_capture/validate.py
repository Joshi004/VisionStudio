"""`validate`: checks 1 to 4 of §4.6 for every result of a round, so the agent can fix problems
before the owner imports. The import (EVD-006) applies the same checks again and does not
trust this one.
"""

from __future__ import annotations

import hashlib
import io
import json
import re
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Any, Final

from PIL import Image, UnidentifiedImageError

from . import (
    JOIN_MAX_DIFF,
    KINDS,
    LICENCES,
    MAX_CAPTIONS_BYTES,
    MAX_IMAGE_BYTES,
    MAX_LEADS,
    MAX_PDF_BYTES,
    MAX_RECTS,
    MAX_TEXT_BYTES,
    MAX_VIDEO_BYTES,
    MAX_WINDOW_S,
    RELATIONS,
    RESULT_SCHEMAS,
    RESULT_VERSION,
    STATUSES,
    STATUSES_WITH_EVIDENCE,
    STRIP_MAX_SCREENS,
    TIERS,
    TOOL_NAME,
    TOOL_NAMES,
)
from .pdf import find_in_text, open_pdf, page_text
from .rounds import (
    DATE_TEXT,
    EVIDENCE_ID,
    LEAD_ID,
    Refused,
    Round,
    capture_file,
    strip_name,
    words_in,
)
from .text import normalise, normalise_with_map
from .video import LINE_MAX_CHARS, media_problems, probe_video
from .youtube import (
    MIN_QUOTE_WORDS,
    VIDEO_ID,
    find_quote_in_captions,
    parse_json3,
    quote_word_count,
)

PNG_SIGNATURE: Final = b"\x89PNG\r\n\x1a\n"
SHA256_TEXT: Final = re.compile(r"^[0-9a-f]{64}$")
MAX_IMAGE_PIXELS: Final = 40_000_000
EPSILON: Final = 1e-5
# How far from `quote_at_s` the stored captions may put the quote, in seconds.
QUOTE_AT_TOLERANCE_S: Final = 1.0


@dataclass
class Report:
    problems: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    rows: list[tuple[str, str, str]] = field(default_factory=list)  # claim, status, sources

    @property
    def ok(self) -> bool:
        return not self.problems


class _Claim:
    """Collects the problems of one claim under its id."""

    def __init__(self, report: Report, claim_id: str) -> None:
        self.report = report
        self.claim_id = claim_id

    def problem(self, text: str) -> None:
        self.report.problems.append(f"{self.claim_id}: {text}")

    def warn(self, text: str) -> None:
        self.report.warnings.append(f"{self.claim_id}: {text}")


def validate_round(rnd: Round) -> Report:
    report = Report()
    results = rnd.results_dir
    known = set(rnd.claim_ids)
    if results.is_dir() and not results.is_symlink():
        for folder in sorted(results.iterdir()):
            if folder.name not in known:
                report.warnings.append(
                    f"results/{folder.name} is not a claim of this round and will be ignored."
                )
    for claim_id in rnd.claim_ids:
        _validate_claim(rnd, claim_id, report)
    return report


def _validate_claim(rnd: Round, claim_id: str, report: Report) -> None:
    claim = _Claim(report, claim_id)
    try:
        result = rnd.load_result(claim_id)
    except Refused as error:
        claim.problem(str(error))
        report.rows.append((claim_id, "invalid", ""))
        return
    if result is None:
        claim.problem("there is no result yet.")
        report.rows.append((claim_id, "no result", ""))
        return

    # Check 1: shape.
    if result.get("schema") not in RESULT_SCHEMAS or result.get("version") != RESULT_VERSION:
        claim.problem("result.json is not a version 1 evidence result.")
    if result.get("round_id") != rnd.round_id:
        claim.problem(f"round_id is {result.get('round_id')!r}, not {rnd.round_id!r}.")
    status = result.get("status")
    if status is None:
        claim.problem("the status is not set. Run the report command.")
    elif status not in STATUSES:
        claim.problem(f"status {status!r} is not one of: {', '.join(STATUSES)}.")
    summary = result.get("summary")
    if not isinstance(summary, str) or not summary.strip():
        claim.problem("the summary is empty. Run the report command.")
    attempts = result["attempts"]
    for attempt in attempts:
        if not (
            isinstance(attempt, dict)
            and isinstance(attempt.get("what"), str)
            and isinstance(attempt.get("outcome"), str)
        ):
            claim.problem("an attempt is not {what, outcome}.")
            break
    evidence = result["evidence"]
    if status in STATUSES_WITH_EVIDENCE and not evidence:
        claim.problem(f"status {status} needs at least one piece of evidence.")
    if status in ("not_found", "blocked") and evidence:
        claim.problem(f"status {status} means no evidence, but there is some.")
    if status == "not_found" and not attempts:
        claim.problem("not_found needs at least one attempt.")
    if len(evidence) > rnd.max_evidence:
        claim.problem(f"{len(evidence)} pieces of evidence, the limit is {rnd.max_evidence}.")

    folder = rnd.claim_dir(claim_id, create=False)
    named: set[str] = {"result.json"}
    seen: set[str] = set()
    sources: list[str] = []
    for position, item in enumerate(evidence, start=1):
        label = f"evidence #{position}"
        if not isinstance(item, dict) or not isinstance(item.get("id"), str):
            claim.problem(f"{label} has no id.")
            continue
        evidence_id = item["id"]
        label = f"evidence {evidence_id}"
        if not EVIDENCE_ID.match(evidence_id) or evidence_id in seen:
            claim.problem(f"{label}: the id is not valid or is used twice.")
        seen.add(evidence_id)
        _validate_evidence(rnd, folder, item, label, claim, named)
        source = item.get("source")
        if isinstance(source, dict) and isinstance(source.get("publisher"), str):
            sources.append(source["publisher"])
    pieces = {
        item["id"]: item
        for item in evidence
        if isinstance(item, dict) and isinstance(item.get("id"), str)
    }
    for item in pieces.values():
        capture = item.get("capture")
        if isinstance(capture, dict) and "strips" in capture:
            _check_strips(rnd, folder, item, pieces, claim, named)
    if status in ("found", "partial") and not any(
        isinstance(item, dict) and item.get("relation") in ("supports", "partly_supports")
        for item in evidence
    ):
        claim.warn(f"status {status} but no evidence supports the claim.")
    if status == "contradicted" and not any(
        isinstance(item, dict) and item.get("relation") == "contradicts" for item in evidence
    ):
        claim.warn("status contradicted but no evidence contradicts the claim.")

    leads = _check_leads(rnd, claim_id, result, claim)
    if leads:
        sources.append(f"+{leads} chart lead{'s' if leads != 1 else ''}")

    for path in sorted(folder.iterdir()):
        if path.is_symlink():
            claim.problem(f"{path.name} is a link. Links are never allowed in a claim folder.")
        elif path.name not in named and not path.name.startswith("."):
            claim.warn(f"{path.name} is not used by the result and will be ignored.")
    report.rows.append((claim_id, str(status), ", ".join(sources)))


def _check_leads(rnd: Round, claim_id: str, result: dict[str, Any], claim: _Claim) -> int:
    """The chart leads of a claim (`lead`): their shape, ids and words. Returns how many."""
    leads = result.get("leads")
    if leads is None:
        return 0
    if not isinstance(leads, list):
        claim.problem("leads must be a list.")
        return 0
    if len(leads) > MAX_LEADS:
        claim.problem(f"{len(leads)} chart leads, the limit is {MAX_LEADS}.")
    claim_text = str(rnd.claim(claim_id).get("text", ""))
    seen: set[str] = set()
    for position, lead in enumerate(leads, start=1):
        if not isinstance(lead, dict):
            claim.problem(f"chart lead #{position} is not an object.")
            continue
        lead_id = lead.get("id")
        label = f"chart lead {lead_id}" if isinstance(lead_id, str) else f"chart lead #{position}"
        if not isinstance(lead_id, str) or not LEAD_ID.match(lead_id) or lead_id in seen:
            claim.problem(f"{label}: the id is not l1 to l{MAX_LEADS}, or is used twice.")
        else:
            seen.add(lead_id)
        for key in ("url", "image_url"):
            value = lead.get(key)
            if value is None and key == "image_url":
                continue
            if not isinstance(value, str) or not value.lower().startswith(("http://", "https://")):
                claim.problem(f"{label}: {key} must start with http:// or https://.")
        for key in ("figure", "why", "words"):
            if not _is_text(lead.get(key)):
                claim.problem(f"{label}: {key} is empty.")
        words = lead.get("words")
        if _is_text(words) and not words_in(claim_text, str(words)):
            claim.problem(f"{label}: words are not whole words of the claim's text.")
        page = lead.get("page")
        if page is not None and (not isinstance(page, int) or isinstance(page, bool) or page < 1):
            claim.problem(f"{label}: page must be a page number from 1, or null.")
    return len(leads)


def _is_text(value: object, *, allow_empty: bool = False) -> bool:
    return isinstance(value, str) and (allow_empty or bool(value.strip()))


def _validate_evidence(
    rnd: Round,
    folder: Path,
    item: dict[str, Any],
    label: str,
    claim: _Claim,
    named: set[str],
) -> None:
    def problem(text: str) -> None:
        claim.problem(f"{label}: {text}")

    # Check 1: shape.
    if item.get("kind") not in KINDS:
        problem(f"kind must be one of: {', '.join(KINDS)}.")
    if item.get("relation") not in RELATIONS:
        problem(f"relation must be one of: {', '.join(RELATIONS)}.")
    if item.get("source_tier") not in TIERS:
        problem(f"source_tier must be one of: {', '.join(TIERS)}.")
    source = item.get("source")
    if not isinstance(source, dict):
        problem("source is missing.")
    else:
        for key in ("url", "final_url", "publisher", "retrieved_at"):
            if not _is_text(source.get(key)):
                problem(f"source.{key} is missing.")
        published = source.get("published")
        if published is not None:
            try:
                valid = isinstance(published, str) and DATE_TEXT.match(published)
                if not valid:
                    raise ValueError
                date.fromisoformat(published)
            except ValueError:
                problem("source.published must be a date written YYYY-MM-DD, or null.")
    quote = item.get("quote")
    if not _is_text(quote):
        problem("quote is missing.")
    if not _is_text(item.get("what_it_says")):
        problem("what_it_says is missing.")
    capture = item.get("capture")
    if not isinstance(capture, dict):
        problem("capture is missing.")
        return
    if capture.get("tool") not in TOOL_NAMES:
        problem(f"the capture was not made by {TOOL_NAME} (coordinates are never written by hand).")

    if item.get("kind") == "video":
        _validate_video(rnd, folder, item, capture, named, problem)
        return

    # Check 2: files.
    hashes = capture.get("sha256")
    if not isinstance(hashes, dict):
        problem("capture.sha256 is missing.")
        hashes = {}
    data: dict[str, bytes] = {}
    for key, kind, limit in (
        ("image", "png", MAX_IMAGE_BYTES),
        ("context_image", "png", MAX_IMAGE_BYTES),
        ("text_copy", "text", MAX_TEXT_BYTES),
        ("source_copy", "pdf", MAX_PDF_BYTES),
    ):
        name = capture.get(key)
        if name is None:
            if key == "image":
                problem("capture.image is missing.")
            continue
        try:
            path = capture_file(folder, name, root=rnd.root)
        except ValueError as error:
            problem(f"capture.{key}: {error}.")
            continue
        named.add(name)
        size = path.stat().st_size
        if size > limit:
            problem(f"{name} is too large ({size} bytes, the limit is {limit}).")
            continue
        content = path.read_bytes()
        data[key] = content
        if hashes.get(name) != hashlib.sha256(content).hexdigest():
            problem(f"{name} does not match its recorded SHA-256 (it was changed).")
        if not _file_type_ok(kind, content):
            problem(f"{name} is not a real {kind} file.")
            data.pop(key, None)

    image_px = capture.get("image_px")
    if "image" in data:
        _check_image_size(data["image"], image_px, capture, problem)
    if "context_image" in data:
        _check_context_box(capture.get("context_box"), problem)

    # Check 3: the quote is in the source.
    if _is_text(quote):
        _check_quote(item.get("kind"), str(quote), capture, data, problem)

    # Check 4: rectangles.
    _check_rects(capture.get("rects"), problem)


def _file_type_ok(kind: str, content: bytes) -> bool:
    if kind == "png":
        return content.startswith(PNG_SIGNATURE)
    if kind == "pdf":
        return b"%PDF-" in content[:1024]
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        return False
    return "\x00" not in text


def _check_image_size(content: bytes, image_px: object, capture: dict[str, Any], problem) -> None:
    try:
        with Image.open(io.BytesIO(content)) as image:
            width, height = image.size
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        problem("the image cannot be read.")
        return
    if width * height > MAX_IMAGE_PIXELS:
        problem("the image has too many pixels.")
    if (
        not isinstance(image_px, list)
        or len(image_px) != 2
        or image_px != [width, height]
        or not all(isinstance(value, int) for value in image_px)
    ):
        problem(f"image_px {image_px!r} is not the image's real size [{width}, {height}].")
        return
    viewport = capture.get("viewport")
    if viewport is not None:
        try:
            expected = [
                viewport["width"] * viewport["device_scale"],
                viewport["height"] * viewport["device_scale"],
            ]
        except (KeyError, TypeError):
            problem("viewport must have width, height and device_scale.")
            return
        if expected != [width, height]:
            problem(f"the image is {width}x{height}, but the viewport says {expected}.")


def _check_context_box(box: object, problem) -> None:
    if box is None:
        return
    if (
        not isinstance(box, list)
        or len(box) != 4
        or not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in box)
        or box[0] < -EPSILON
        or box[1] < -EPSILON
        or box[2] <= 0
        or box[3] <= 0
        or box[0] + box[2] > 1 + EPSILON
        or box[1] + box[3] > 1 + EPSILON
    ):
        problem("context_box is not [x, y, width, height] inside the context image.")


def _check_quote(
    kind: object, quote: str, capture: dict[str, Any], data: dict[str, bytes], problem
) -> None:
    wanted = normalise(quote)
    if kind == "web":
        if "text_copy" not in data:
            problem("a web capture needs its text copy to check the quote.")
            return
        source = normalise_with_map(data["text_copy"].decode("utf-8"))
        if wanted not in source.text:
            problem("the quote is not in the text copy.")
    elif kind == "pdf":
        page = capture.get("page")
        if "source_copy" not in data:
            problem("a PDF capture needs its source copy to check the quote.")
            return
        try:
            document = open_pdf(data["source_copy"])
        except Refused as error:
            problem(str(error))
            return
        try:
            if (
                not isinstance(page, int)
                or isinstance(page, bool)
                or not 1 <= page <= len(document)
            ):
                problem(f"page {page!r} is not a page of the PDF (1 to {len(document)}).")
            elif find_in_text(page_text(document, page - 1), wanted) is None:
                problem(f"the quote is not on page {page} of the PDF.")
        finally:
            document.close()


def _check_rects(rects: object, problem) -> None:
    if not isinstance(rects, list) or not rects:
        problem("rects is empty or missing.")
        return
    if len(rects) > MAX_RECTS:
        problem(f"{len(rects)} rectangles, the limit is {MAX_RECTS}.")
    for number, rect in enumerate(rects, start=1):
        if (
            not isinstance(rect, list)
            or len(rect) != 4
            or not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in rect)
        ):
            problem(f"rectangle {number} is not [x, y, width, height].")
            continue
        x, y, w, h = rect
        if w <= 0 or h <= 0:
            problem(f"rectangle {number} is empty.")
        elif x < -EPSILON or y < -EPSILON or x + w > 1 + EPSILON or y + h > 1 + EPSILON:
            problem(f"rectangle {number} is outside the image.")


def _is_number(value: object) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _check_strips(
    rnd: Round,
    folder: Path,
    item: dict[str, Any],
    pieces: dict[str, dict[str, Any]],
    claim: _Claim,
    named: set[str],
) -> None:
    """The strips of a web piece (CNT-004). Only the tool writes them, so anything wrong in a
    strip is a problem. A partner that is gone or has changed is only a warning: the strip is
    then not used, and the piece itself is not affected.
    """
    evidence_id = item["id"]
    capture = item["capture"]

    def problem(text: str) -> None:
        claim.problem(f"evidence {evidence_id}: {text}")

    def warn(text: str) -> None:
        claim.warn(f"evidence {evidence_id}: {text}")

    strips = capture["strips"]
    if item.get("kind") != "web":
        problem("only a web piece can have strips.")
        return
    if not isinstance(strips, list) or not strips:
        problem("capture.strips must be a list of one or more strips.")
        return
    viewport = capture.get("viewport")
    try:
        scale = viewport["device_scale"]
        width = viewport["width"] * scale
        screen = viewport["height"] * scale
        if not all(isinstance(v, int) and v > 0 for v in (scale, width, screen)):
            raise TypeError
    except (KeyError, TypeError):
        problem("a piece with strips needs its viewport.")
        return
    hashes = capture.get("sha256") if isinstance(capture.get("sha256"), dict) else {}
    seen: set[str] = set()
    for strip in strips:
        partner_id = strip.get("partner") if isinstance(strip, dict) else None
        if not isinstance(partner_id, str) or not EVIDENCE_ID.match(partner_id):
            problem("a strip has no valid partner.")
            continue
        label = f"the strip with {partner_id}"
        if partner_id == evidence_id or partner_id in seen:
            problem(f"{label} names the piece itself or is listed twice.")
            continue
        seen.add(partner_id)

        # The file.
        name = strip.get("image")
        if name != strip_name(evidence_id, partner_id):
            problem(f"{label}: its image must be {strip_name(evidence_id, partner_id)}.")
            continue
        try:
            path = capture_file(folder, name, root=rnd.root)
        except ValueError as error:
            problem(f"{label}: {error}.")
            continue
        named.add(name)
        size = path.stat().st_size
        if size > MAX_IMAGE_BYTES:
            problem(f"{name} is too large ({size} bytes, the limit is {MAX_IMAGE_BYTES}).")
            continue
        content = path.read_bytes()
        if hashes.get(name) != hashlib.sha256(content).hexdigest():
            problem(f"{name} does not match its recorded SHA-256 (it was changed).")
        if not content.startswith(PNG_SIGNATURE):
            problem(f"{name} is not a real png file.")
            continue
        try:
            with Image.open(io.BytesIO(content)) as image:
                real = list(image.size)
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
            problem(f"{name} cannot be read.")
            continue

        # The size and the two screens in it.
        if real[0] * real[1] > MAX_IMAGE_PIXELS:
            problem(f"{name} has too many pixels.")
        if strip.get("image_px") != real:
            problem(f"{label}: image_px {strip.get('image_px')!r} is not the real size {real}.")
        if real[0] != width:
            problem(f"{label}: the strip is {real[0]} pixels wide, the viewport says {width}.")
        # The strip is cut at whole CSS pixels, so it may be up to 2 of them taller.
        if not screen <= real[1] <= (STRIP_MAX_SCREENS * viewport["height"] + 2) * scale:
            problem(f"{label}: the strip is not 1 to {STRIP_MAX_SCREENS} screens tall.")
            continue
        for key in ("box", "partner_box"):
            if not _strip_box_ok(strip.get(key), screen, real[1]):
                problem(f"{label}: {key} is not one screen [0, y, 1, height] inside the strip.")
        diff = strip.get("partner_diff")
        if not _is_number(diff) or not 0 <= diff <= JOIN_MAX_DIFF:
            problem(f"{label}: partner_diff must be a number from 0 to {JOIN_MAX_DIFF:g}.")
        partner_sha = strip.get("partner_image_sha256")
        if not isinstance(partner_sha, str) or not SHA256_TEXT.match(partner_sha):
            problem(f"{label}: partner_image_sha256 is not a SHA-256.")
            continue

        # The partner. Gone or changed: the strip is only not used.
        partner = pieces.get(partner_id)
        if partner is None:
            warn(f"{label}: {partner_id} is not in the claim any more, so the strip is not used.")
            continue
        own_source = item.get("source") if isinstance(item.get("source"), dict) else {}
        partner_source = partner.get("source") if isinstance(partner.get("source"), dict) else {}
        partner_capture = partner.get("capture") if isinstance(partner.get("capture"), dict) else {}
        if (
            partner.get("kind") != "web"
            or partner_source.get("final_url") != own_source.get("final_url")
            or partner_capture.get("viewport") != viewport
        ):
            warn(
                f"{label}: {partner_id} is not a web piece of the same page and screen size, so "
                "the strip is not used."
            )
            continue
        try:
            partner_path = capture_file(folder, partner_capture.get("image"), root=rnd.root)
        except ValueError:
            warn(f"{label}: {partner_id}'s image cannot be read, so the strip is not used.")
            continue
        if hashlib.sha256(partner_path.read_bytes()).hexdigest() != partner_sha:
            warn(
                f"{label}: {partner_id}'s image changed after the strip was made, so the strip "
                "is not used."
            )


def _strip_box_ok(box: object, screen: int, strip_height: int) -> bool:
    """`[0, y, 1, h]` inside the strip, with `h` one screen tall (to a pixel)."""
    if not isinstance(box, list) or len(box) != 4 or not all(_is_number(v) for v in box):
        return False
    x, y, w, h = box
    return (
        abs(x) <= EPSILON
        and abs(w - 1) <= EPSILON
        and y >= -EPSILON
        and y + h <= 1 + EPSILON
        and abs(h * strip_height - screen) <= 1
    )


def _video_files(
    rnd: Round,
    folder: Path,
    capture: dict[str, Any],
    named: set[str],
    problem,
) -> dict[str, tuple[Path, bytes]]:
    """Check 2 for a video: the three files are plain, present, not too large, unchanged and of
    the right type. Returns the ones that can be used further.
    """
    hashes = capture.get("sha256")
    if not isinstance(hashes, dict):
        problem("capture.sha256 is missing.")
        hashes = {}
    usable: dict[str, tuple[Path, bytes]] = {}
    for key, kind, limit in (
        ("media", "mp4", MAX_VIDEO_BYTES),
        ("captions", "json", MAX_CAPTIONS_BYTES),
        ("context_text", "text", MAX_TEXT_BYTES),
    ):
        try:
            path = capture_file(folder, capture.get(key), root=rnd.root)
        except ValueError as error:
            problem(f"capture.{key}: {error}.")
            continue
        named.add(path.name)
        size = path.stat().st_size
        if size > limit:
            problem(f"{path.name} is too large ({size} bytes, the limit is {limit}).")
            continue
        content = path.read_bytes()
        if hashes.get(path.name) != hashlib.sha256(content).hexdigest():
            problem(f"{path.name} does not match its recorded SHA-256 (it was changed).")
        if kind == "mp4":
            real = content[4:8] == b"ftyp"
        elif kind == "json":
            try:
                real = isinstance(json.loads(content.decode("utf-8")), dict)
            except ValueError:
                real = False
        else:
            real = _file_type_ok("text", content)
        if not real:
            problem(f"{path.name} is not a real {kind} file.")
            continue
        usable[key] = (path, content)
    return usable


def _check_window(capture: dict[str, Any], problem) -> float | None:
    """The window and the quote's place in it. Returns the window's length when it is sound."""
    duration = capture.get("duration_s")
    window = capture.get("window")
    at = capture.get("quote_at_s")
    if not _is_number(duration) or duration <= 0:
        problem("capture.duration_s must be a number above 0.")
        return None
    if (
        not isinstance(window, dict)
        or not _is_number(window.get("start_s"))
        or not _is_number(window.get("end_s"))
    ):
        problem("capture.window must have start_s and end_s.")
        return None
    start, end = window["start_s"], window["end_s"]
    sound = True
    if not 0 <= start < end:
        problem("the window must start at 0 or later and end after it starts.")
        sound = False
    elif end > duration + EPSILON:
        problem(f"the window ends at {end} s, after the video ends ({duration} s).")
        sound = False
    if end - start > MAX_WINDOW_S + EPSILON:
        problem(f"the window is {end - start:.1f} s long, the limit is {MAX_WINDOW_S:.0f} s.")
        sound = False
    if (
        not isinstance(at, dict)
        or not _is_number(at.get("start"))
        or not _is_number(at.get("end"))
        or not at["start"] < at["end"]
    ):
        problem("capture.quote_at_s must have a start and a later end.")
    elif at["start"] < start - EPSILON or at["end"] > end + EPSILON:
        problem("capture.quote_at_s is outside the window.")
    return end - start if sound else None


def _validate_video(
    rnd: Round,
    folder: Path,
    item: dict[str, Any],
    capture: dict[str, Any],
    named: set[str],
    problem,
) -> None:
    """Checks 1 to 3 of §4.6 for a `video` piece, as far as the tool can make them: the
    details, the files, the window, the media, and the quote in the stored captions.
    """
    if not (isinstance(capture.get("video_id"), str) and VIDEO_ID.match(capture["video_id"])):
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
    for key in ("role", "venue"):
        line = capture.get(key)
        if line is not None and not (
            isinstance(line, str) and 0 < len(line) <= LINE_MAX_CHARS and line.isprintable()
        ):
            problem(
                f"capture.{key} must be one printable line of at most "
                f"{LINE_MAX_CHARS} characters, or null."
            )

    usable = _video_files(rnd, folder, capture, named, problem)
    length = _check_window(capture, problem)

    if "media" in usable:
        try:
            probe = probe_video(usable["media"][0])
        except Refused as error:
            problem(str(error))
        else:
            if length is not None:
                for text in media_problems(probe, length):
                    problem(f"{usable['media'][0].name}: {text}.")
            if capture.get("video_px") != [probe.width, probe.height]:
                problem(
                    f"video_px {capture.get('video_px')!r} is not the real size "
                    f"[{probe.width}, {probe.height}]."
                )

    # Check 3: the quote is in the stored captions, where quote_at_s says.
    quote = item.get("quote")
    at = capture.get("quote_at_s")
    if "captions" not in usable or not _is_text(quote):
        return
    if quote_word_count(str(quote)) < MIN_QUOTE_WORDS:
        problem(f"the quote has fewer than {MIN_QUOTE_WORDS} words.")
        return
    if not isinstance(at, dict) or not _is_number(at.get("start")):
        return
    captions = parse_json3(json.loads(usable["captions"][1].decode("utf-8")))
    matches = find_quote_in_captions(captions, str(quote), at["start"])
    if not matches or abs(matches[0].start_s - at["start"]) > QUOTE_AT_TOLERANCE_S:
        problem("the quote is not in the captions at the time quote_at_s says.")
