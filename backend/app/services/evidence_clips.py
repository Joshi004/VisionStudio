"""The evidence clip: the video of one piece of evidence, zoomed to its quote (EVD-008,
`Evidence_layer_implementation_phases.md` §4.7).

EVD-008 made the **preview** (`evidence_clip.purpose = 'preview'`): from the review screen the
owner asks for a short video of an accepted piece, and watches how it will look. EVD-009 makes the
**shot clips** (`purpose = 'shot'`): one clip for each evidence shot of the cut plan, at the exact
length of the shot, with the same job and the same layout. EVD-011 makes the **card clips**
(`purpose = 'card'`): `card_state` and `queue_card_clip`, for the cards that `evidence_cards` places
over presenter and B-roll shots, drawn by the same job as a transparent ProRes clip at the card's
own size. OVL-007 makes the **split clips** (`purpose = 'split'`): `split_state` and
`queue_split_clip`, one for each piece of evidence drawn beside a graphic overlay, a full-frame clip
with the evidence in its half of the frame.

- `queue_preview` makes the `evidence_clip` row and the `render_evidence_clip` job for one accepted
  piece. A second press while one is waiting or running returns the same job.
- `shot_state` is where the clips of the evidence shots stand, scene by scene (EVD-009), and
  `queue_shot_clip` makes one. A clip is current when it shows the piece the shot names, has the
  shot's frame count and was made with the project's size and accent now: it does not depend on
  the plan's row, so a new plan that keeps a shot as it was keeps its clip.
- `previews_for` reads the newest preview of each piece, by `item_key`, so that a preview survives
  a re-import that did not change the piece.
- `accent_for` is the colour of the highlight: the graphics look's accent when the project has one,
  else the callout plan's accent (the colour of the captions' highlight), else the captions'
  highlight colour.
- `resolved_for` is the `resolved` of the motion service's request. The geometry is in
  `evidence_clip_layout.py`.

The agent's text (publisher, date) reaches the video only as text on a badge, cut short.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from typing import Any, Final, Literal
from urllib.parse import urlparse

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import EvidenceClip, EvidenceItem, EvidenceStrip, Job, Project
from app.db.state_memo import memoized_state
from app.jobs import store
from app.services import (
    callout_plan,
    caption_plan,
    evidence_cards,
    evidence_claims,
    evidence_clip_layout,
    evidence_continuity,
    evidence_import,
    evidence_layout,
    evidence_review,
    evidence_rounds,
    evidence_source_lines,
    frame_counts,
    graphic_theme,
    graphics_lab,
    scene_timeline,
    shot_plans,
    soundbite_render,
    split_stretches,
)

JOB_TYPE: Final = "render_evidence_clip"
# `job.input` is `{evidence_clip_id, preview_item_id}`. Two presses on one piece make one job.
CLIP_KEY: Final = "evidence_clip_id"
DEDUPE_KEY: Final = "preview_item_id"

PURPOSE_PREVIEW: Final = "preview"
# The clip of an evidence shot (EVD-009). Its job's input is `{evidence_clip_id, shot_clip_ref}`,
# and two presses on one shot make one job.
PURPOSE_SHOT: Final = "shot"
SHOT_DEDUPE_KEY: Final = "shot_clip_ref"
# The clip of an evidence card (EVD-011): a transparent clip laid over presenter and B-roll shots.
# Its job's input is `{evidence_clip_id, card_clip_ref}`, and two presses on one card make one job.
PURPOSE_CARD: Final = "card"
# The layout of an evidence shot drawn together with a callout (EVD-016); the others are full.
LAYOUT_SPLIT: Final = "split"
CARD_DEDUPE_KEY: Final = "card_clip_ref"
# The clip of the evidence beside a graphic overlay (OVL-007): a full-frame clip with the evidence
# drawn in its half of the frame, like a split evidence shot. Its job's input is
# `{evidence_clip_id, split_clip_ref}`, and two presses on one segment make one job.
PURPOSE_SPLIT: Final = "split"
SPLIT_DEDUPE_KEY: Final = "split_clip_ref"
# The clip of a sound bite shot (SB-009): the owner's cut of the downloaded video, at the output
# size, with its own sound, the lower third and the source credit. Its job's input is
# `{evidence_clip_id, soundbite_clip_ref}`, and two presses on one shot make one job. The review's
# preview of a sound bite clip is the same clip with `purpose` `preview`.
PURPOSE_SOUNDBITE: Final = "soundbite"
SOUNDBITE_DEDUPE_KEY: Final = "soundbite_clip_ref"
# Recorded on every clip. A change to the composition or the layout rules that changes how a clip
# looks raises it, so the previews made before read as out of date.
CLIP_VERSION: Final = 1
FPS: Final = graphics_lab.FPS
# What shows around the screenshot when the camera goes past its edge and the context.
BACKGROUND: Final = "#14181F"

SOURCE_THEME: Final = "graphic_theme"
SOURCE_CALLOUT_PLAN: Final = "callout_plan"
SOURCE_DEFAULT: Final = "default"

NOT_ACCEPTED_MESSAGE: Final = "Only an accepted piece of evidence can be previewed."
UNKNOWN_ITEM_MESSAGE: Final = "There is no such piece of evidence in the newest import."
NO_PICTURE_MESSAGE: Final = "This piece of evidence has no picture to draw."
NO_VIDEO_MESSAGE: Final = "This clip has no video file."
NO_SOUNDBITE_DETAILS_MESSAGE: Final = "Accept the clip with its details first."

_COLOUR: Final = re.compile(r"#[0-9A-Fa-f]{6}")
_MONTHS: Final = (
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
)
_PUBLISHER_MAX_CHARS: Final = 60
_DATE_MAX_CHARS: Final = 20


# --- What a clip is made from (pure) -------------------------------------------------------


def _colour(value: object) -> str | None:
    return value.upper() if isinstance(value, str) and _COLOUR.fullmatch(value) else None


def _clean(value: object, limit: int) -> str | None:
    """One line of printable text, cut to `limit` characters, or None. The agent's text is never
    trusted further than this."""
    if not isinstance(value, str):
        return None
    text = " ".join("".join(char for char in value if char.isprintable() or char.isspace()).split())
    return text[:limit].rstrip() or None


def format_date(value: object) -> str | None:
    """A publication date as `3 Oct 2026` when it is an ISO date, else the text cut short."""
    text = _clean(value, _DATE_MAX_CHARS)
    if text is None:
        return None
    try:
        parsed = date.fromisoformat(text)
    except ValueError:
        return text
    return f"{parsed.day} {_MONTHS[parsed.month - 1]} {parsed.year}"


def badge_of(item: EvidenceItem) -> dict[str, Any]:
    """The source badge: `{publisher, date, page}`. The publisher falls back to the address's
    host, then to "Source". The page is for a PDF."""
    source = item.source if isinstance(item.source, dict) else {}
    publisher = _clean(source.get("publisher"), _PUBLISHER_MAX_CHARS)
    if publisher is None:
        for key in ("final_url", "url"):
            address = source.get(key)
            host = urlparse(address).hostname if isinstance(address, str) else None
            if host:
                publisher = _clean(host.removeprefix("www."), _PUBLISHER_MAX_CHARS)
                break
    capture = item.capture if isinstance(item.capture, dict) else {}
    page = capture.get("page")
    return {
        "publisher": publisher or "Source",
        "date": format_date(source.get("published")),
        "page": page if item.kind == "pdf" and isinstance(page, int) and page > 0 else None,
    }


def resolved_for(
    plan: evidence_clip_layout.ClipPlan,
    *,
    accent: str,
    badge: dict[str, Any],
    context_box: evidence_clip_layout.Box | None,
    partner_context_box: evidence_clip_layout.Box | None = None,
    lead_page: int | None = None,
) -> dict[str, Any]:
    """The `resolved` of the motion service's request for an evidence clip. `context_box` is where
    the (cropped) context image sits in the world, or None when it is not sent; for a follow-on
    clip, `partner_context_box` is where the lead clip's own context crop sits, and `lead_page`
    the page of the lead's piece (used only for pieces on neighbouring pages, CNT-006). Pure."""
    geometry = plan.geometry
    if plan.panel is not None and plan.safe is not None:
        # A split shot (EVD-016): the picture lives in the evidence panel's own pixels.
        safe = plan.safe
        caption = plan.caption or {"top": plan.height, "bottom": plan.height}
    elif plan.card:
        # A card has its own canvas and no captions in it (EVD-011).
        safe = evidence_clip_layout.card_safe(plan.width, plan.height)
        caption = {"top": plan.height, "bottom": plan.height}
    else:
        safe, caption = evidence_clip_layout.safe_and_caption(plan.width, plan.height)
    line = plan.timeline
    resolved: dict[str, Any] = {
        "width": plan.width,
        "height": plan.height,
        "fps": plan.fps,
        "frames": plan.frames,
        "accent": accent,
        "background": BACKGROUND,
        "fonts": dict(graphics_lab.FONTS),
        "safe_area": safe,
        "caption_zone": caption,
        "image_box": [0, 0, geometry.image_w, geometry.image_h],
        "context_box": list(context_box) if context_box is not None else None,
        "start": list(plan.start),
        "end": list(plan.end),
        "rects": [list(rect) for rect in geometry.rects],
        "timeline": {
            "zoom_start": line.zoom_start,
            "zoom_end": line.zoom_end,
            "sweep_start": line.sweep_start,
            "sweep_end": line.sweep_end,
        },
        "badge_box": list(plan.badge),
        "badge": badge,
    }
    if plan.panel is not None:
        resolved["panel"] = {
            "x": plan.panel[0],
            "y": plan.panel[1],
            "width": plan.panel[2],
            "height": plan.panel[3],
            "edge": plan.panel_edge,
        }
    if plan.card:
        resolved["card"] = {
            "radius": plan.card_radius,
            "fade_frames": evidence_clip_layout.card_fade_frames(plan.fps),
        }
    if plan.full is not None:
        # A split clip whose evidence is also alone (TRN-004): the full-frame shape, and every
        # frame of each move between it and the panel.
        resolved["first_layout"] = plan.first_layout
        resolved["full"] = {
            "start": list(plan.full.start),
            "end": list(plan.full.end),
            "badge_box": list(plan.full.badge),
        }
        resolved["moves"] = [
            {
                "start_frame": planned.move.start_frame,
                "frames": planned.move.frames,
                "to": planned.move.to_layout,
                "steps": [
                    {
                        "rect": list(step.rect),
                        "camera": list(step.camera),
                        "badge_box": list(step.badge),
                        "edge": step.edge_opacity,
                    }
                    for step in planned.steps
                ],
            }
            for planned in plan.moves
        ]
    if plan.follow is not None:
        # A follow-on clip (CNT-002): every camera of the move, and the lead's last picture that
        # fades out.
        resolved["follow"] = {
            "cameras": [list(camera) for camera in plan.follow.cameras],
            "partner_box": list(plan.follow.partner_box),
            "partner_rects": [list(rect) for rect in plan.follow.partner_rects],
            "partner_context_box": (
                list(partner_context_box) if partner_context_box is not None else None
            ),
            "fade_frames": plan.follow.fade_frames,
        }
        if plan.follow.page_frame is not None and lead_page is not None:
            # Two pieces on neighbouring pages (CNT-006): the badge shows the lead's page until
            # `page_frame`.
            resolved["follow"]["lead_page"] = lead_page
            resolved["follow"]["page_frame"] = plan.follow.page_frame
        if plan.follow.backdrop is not None:
            resolved["follow"]["lead_backdrop"] = list(plan.follow.backdrop)
        if plan.follow.cover is not None:
            resolved["follow"]["page_cover"] = list(plan.follow.cover)
    return resolved


def small_text_warning(plan: evidence_clip_layout.ClipPlan) -> dict[str, str] | None:
    """The `small_text` warning of a clip whose quote is too small to read, or None. Pure."""
    if plan.readable:
        return None
    return {
        "code": "small_text",
        "message": (
            f"The quote's text is {plan.text_height_px:.0f} px tall on the {plan.width} x "
            f"{plan.height} frame; at least {plan.min_text_height_px:.0f} px is needed to read it."
        ),
    }


# --- The accent ----------------------------------------------------------------------------


async def accent_for(session: AsyncSession, project: Project) -> tuple[str, str]:
    """The highlight's colour and where it came from: the graphics look's accent, else the callout
    plan's accent, else the captions' highlight colour."""
    if graphic_theme.wanted(project):
        theme = await graphic_theme.latest(session, project.id)
        content = theme.content if theme is not None else None
        inner = content.get("theme") if isinstance(content, dict) else None
        accent = _colour(inner.get("accent")) if isinstance(inner, dict) else None
        if accent is not None:
            return accent, SOURCE_THEME
    if project.callouts:
        plan = await callout_plan.latest(session, project.id)
        content = plan.content if plan is not None else None
        raw = content.get("accent") if isinstance(content, dict) else None
        accent = _colour(raw.get("colour") if isinstance(raw, dict) else raw)
        if accent is not None:
            return accent, SOURCE_CALLOUT_PLAN
    return caption_plan.HIGHLIGHT_COLOUR, SOURCE_DEFAULT


def preview_frames() -> int:
    return round(evidence_clip_layout.PREVIEW_S * FPS)


async def current_look(
    session: AsyncSession,
    project: Project,
    frames: int | None = None,
    *,
    split: bool = False,
    panel: tuple[int, int, int, int] | None = None,
    follows: evidence_continuity.Join | None = None,
) -> dict[str, Any]:
    """What a clip made now would be made with: a preview's length, or the `frames` of an evidence
    shot. A stored clip that differs is out of date. `split` is a shot drawn split with a callout
    (EVD-016): the look then names the layout and the panel the picture is drawn in. `panel` is
    that panel when it is not the callout's one (the evidence beside a graphic, OVL-007).
    `follows` is the lead of a follow-on shot (CNT-003): the look then names it and its piece.
    """
    accent, source = await accent_for(session, project)
    layout: dict[str, Any] = (
        {
            "layout": LAYOUT_SPLIT,
            "panel": list(
                panel
                if panel is not None
                else evidence_clip_layout.split_panel(project.out_width, project.out_height)
            ),
        }
        if split or panel is not None
        else {}
    )
    look: dict[str, Any] = {
        **layout,
        "width": project.out_width,
        "height": project.out_height,
        "fps": FPS,
        "frames": preview_frames() if frames is None else frames,
        "accent": accent,
        "accent_source": source,
        "clip_version": CLIP_VERSION,
    }
    if follows is not None:
        look["follows"] = {
            "lead_shot_id": follows.lead_shot_id,
            "partner_item_key": follows.partner_item_key,
            "source": follows.source,
            # The strip of a web pair (CNT-005), by its file's SHA-256.
            **({"strip": follows.strip_id} if follows.strip_id is not None else {}),
        }
    return look


_SOUNDBITE_LOOK_KEYS: Final = (
    "in_s",
    "out_s",
    "speaker",
    "role",
    "venue",
    "recorded",
    "channel",
    "video_sha256",
)
_LOOK_KEYS: Final = (
    "width",
    "height",
    "fps",
    "frames",
    "accent",
    "clip_version",
    "frame",
    # Only in the look of a sound bite clip and of the preview of one (SB-009): the cut, the
    # lower third's words and the file the cut is made from.
    *_SOUNDBITE_LOOK_KEYS,
)
# The layout of a split shot (EVD-016) is compared whether or not the look has it: a clip drawn
# split is out of date once its shot is not split any more, and the other way round. A clip made
# before the layout existed has neither, which equals a look without. `moves` is only in the look
# of a split clip whose panel moves (TRN-004), and `follows` only in that of a follow-on shot's
# clip (CNT-003).
_LAYOUT_KEYS: Final = ("layout", "panel", "moves", "follows")


# --- The look of a sound bite clip (SB-009) ---------------------------------------------------


def soundbite_frames(details: dict[str, Any]) -> int:
    """The frames of a sound bite clip made from the owner's cut: the cut's length on the frame
    grid, and one spare frame as for any drawn shot. A plan's shot has the same count
    (`ShotSpan.clip_frames`); this is for the preview, which has no shot."""
    return round((float(details["out_s"]) - float(details["in_s"])) * FPS) + 1


def soundbite_look_keys(item: EvidenceItem, details: dict[str, Any]) -> dict[str, Any]:
    """What a sound bite clip is made from besides the frame: the cut, the lower third's words,
    the channel of the credit and the file of the video. A stored clip that differs is out of
    date."""
    capture = item.capture if isinstance(item.capture, dict) else {}
    return {
        "in_s": float(details["in_s"]),
        "out_s": float(details["out_s"]),
        "speaker": details["speaker"],
        "role": details["role"],
        "venue": details["venue"],
        "recorded": details["recorded"],
        "channel": capture.get("channel"),
        "video_sha256": item.video_sha256,
    }


def soundbite_inputs(item_key: str, claim_id: str, details: dict[str, Any]) -> dict[str, Any]:
    """The `inputs` of a sound bite clip that are not part of its look: which clip, which claim,
    and the positions of the cut's words among the heard words."""
    return {
        "item_key": item_key,
        "claim_id": claim_id,
        "first_word": details["first_word"],
        "last_word": details["last_word"],
    }


async def soundbite_look(
    session: AsyncSession,
    project: Project,
    item: EvidenceItem,
    details: dict[str, Any],
    frames: int,
) -> dict[str, Any]:
    """What a sound bite clip of `frames` frames made now would be made with."""
    return {
        **await current_look(session, project, frames),
        **soundbite_look_keys(item, details),
    }


# --- Starting a preview --------------------------------------------------------------------


async def queue_preview(session: AsyncSession, project: Project, item_key: str) -> Job:
    """Queues the preview of one accepted piece of the newest import, and commits. If a preview of
    that piece is already waiting or running, its job is returned. Raises EvidenceReviewError
    (with the reason) when the piece cannot be previewed, and ImportRunningError while an import
    is going on.
    """
    view = await evidence_review.view(session, project)
    if view.import_id is None:
        raise evidence_review.EvidenceReviewError(
            view.blocked_reason or evidence_review.NO_IMPORT_MESSAGE
        )
    found: tuple[evidence_review.ReviewClaim, EvidenceItem] | None = None
    for claim in view.claims:
        for item in claim.items:
            if item.item_key == item_key:
                found = (claim, item)
    if found is None:
        raise evidence_review.EvidenceReviewError(UNKNOWN_ITEM_MESSAGE)
    claim, item = found
    if not item.usable or claim.decision.verdicts.get(item_key) != evidence_review.ACCEPTED:
        raise evidence_review.EvidenceReviewError(NOT_ACCEPTED_MESSAGE)
    details: dict[str, Any] | None = None
    if item.kind == "video":
        # A sound bite clip (SB-009): its preview is the clip as the render will play it.
        details = claim.decision.soundbites.get(item_key)
        if details is None:
            raise evidence_review.EvidenceReviewError(NO_SOUNDBITE_DETAILS_MESSAGE)
        if not item.video_path:
            raise evidence_review.EvidenceReviewError(NO_VIDEO_MESSAGE)
    elif not item.image_path:
        raise evidence_review.EvidenceReviewError(NO_PICTURE_MESSAGE)
    import_job = await store.latest_job(session, project.id, evidence_import.JOB_TYPE)
    if import_job is not None and import_job.status in store.ACTIVE_STATUSES:
        raise evidence_review.ImportRunningError(evidence_review.IMPORT_RUNNING_MESSAGE)

    if details is not None:
        look = await soundbite_look(session, project, item, details, soundbite_frames(details))
    else:
        look = await current_look(session, project)
    # The job first: when one for this piece is already active it is the answer, and nothing else
    # is written. The clip's id is put in the job's input once the clip exists, in the same
    # transaction, so the dispatcher never sees a job without it.
    job, created = await store.create_job(
        session,
        project_id=project.id,
        type=JOB_TYPE,
        provider="local",
        input={DEDUPE_KEY: item.id},
        commit=False,
        dedupe_key=DEDUPE_KEY,
    )
    if not created:
        return job
    clip = EvidenceClip(
        project_id=project.id,
        purpose=PURPOSE_PREVIEW,
        item_id=item.id,
        inputs={
            "items": [item_key],
            "item_ids": [item.id],
            "orientation": project.orientation,
            "length_s": (
                evidence_clip_layout.PREVIEW_S
                if details is None
                else round(look["frames"] / FPS, 3)
            ),
            **({} if details is None else soundbite_inputs(item_key, claim.entry["id"], details)),
            **look,
        },
    )
    session.add(clip)
    await session.flush()
    job.input = {CLIP_KEY: clip.id, DEDUPE_KEY: item.id}
    clip.render_job_id = job.id
    await session.commit()
    return job


# --- Reading previews ----------------------------------------------------------------------


@dataclass(frozen=True)
class Preview:
    """The newest preview of a piece, as the review screen shows it."""

    clip_id: int
    job_id: int | None
    # `queued`, `running`, `succeeded`, `failed` or `cancelled`.
    status: str
    error: str | None
    media_path: str | None
    warnings: list[str]
    out_of_date: bool
    # The size the video was made at, which can differ from the project's size now.
    width: int
    height: int


def _warning_messages(warnings: Any) -> list[str]:
    return [
        entry["message"]
        for entry in (warnings if isinstance(warnings, list) else [])
        if isinstance(entry, dict) and isinstance(entry.get("message"), str)
    ]


def _is_out_of_date(clip: EvidenceClip, look: dict[str, Any]) -> bool:
    inputs = clip.inputs if isinstance(clip.inputs, dict) else {}
    # `frame` is only in the look of a card.
    return any(inputs.get(key) != look[key] for key in _LOOK_KEYS if key in look) or any(
        inputs.get(key) != look.get(key) for key in _LAYOUT_KEYS
    )


async def previews_for(
    session: AsyncSession,
    project: Project,
    item_keys: list[str],
    clips: dict[str, tuple[EvidenceItem, dict[str, Any]]] | None = None,
) -> dict[str, Preview]:
    """The newest preview of each piece that has one, by `item_key`. `clips` holds, for each
    accepted sound bite clip (SB-009), its row and the owner's details: a clip's preview is out of
    date when its cut, its lower third or its video is not the one the preview was made from."""
    if not item_keys:
        return {}
    statement = (
        select(EvidenceClip, EvidenceItem.item_key, Job.status, Job.error)
        .join(EvidenceItem, EvidenceClip.item_id == EvidenceItem.id)
        .outerjoin(Job, EvidenceClip.render_job_id == Job.id)
        .where(
            EvidenceClip.project_id == project.id,
            EvidenceClip.purpose == PURPOSE_PREVIEW,
            EvidenceItem.item_key.in_(item_keys),
        )
        .order_by(EvidenceClip.id.desc())
    )
    rows = (await session.execute(statement)).all()
    if not rows:
        return {}
    look = await current_look(session, project)
    found: dict[str, Preview] = {}
    for clip, item_key, job_status, job_error in rows:
        if item_key in found:
            continue
        if job_status is None:
            job_status = "succeeded" if clip.media_path else "failed"
        expected = look
        if clips is not None and item_key in clips:
            item, details = clips[item_key]
            expected = {
                **look,
                "frames": soundbite_frames(details),
                **soundbite_look_keys(item, details),
            }
        found[item_key] = Preview(
            clip_id=clip.id,
            job_id=clip.render_job_id,
            status=job_status,
            error=clip.last_error or job_error,
            media_path=clip.media_path if job_status == "succeeded" else None,
            warnings=_warning_messages(clip.warnings),
            out_of_date=_is_out_of_date(clip, expected),
            width=int(clip.inputs.get("width", look["width"])),
            height=int(clip.inputs.get("height", look["height"])),
        )
    return found


# --- The clips of the evidence shots (EVD-009) -----------------------------------------------

UNKNOWN_SHOT_MESSAGE: Final = "There is no such evidence shot in the newest shot plan."
SHOT_PLAN_OUT_OF_DATE_MESSAGE: Final = (
    "The shots of this scene are out of date. Plan them again first."
)
PIECE_GONE_MESSAGE: Final = (
    "This piece of evidence is not in the newest import any more. Plan the shots again."
)
NO_LENGTH_MESSAGE: Final = "The length of this shot is not known yet."
ALREADY_MADE_MESSAGE: Final = "The clip of this shot is already made."

ShotClipStatus = Literal["none", "working", "ready", "failed", "out_of_date"]


class EvidenceClipError(ValueError):
    """A shot clip that cannot be made. The message is meant to be shown to the user."""


@dataclass(frozen=True)
class ShotClipEntry:
    """One evidence shot of a scene's newest plan and where its clip stands."""

    shot: dict[str, Any]
    plan_id: int
    claim_id: str
    piece: int
    item_key: str
    # The piece's row in the newest import, or None when it is not there (any more).
    item: EvidenceItem | None
    # The clip's length: the shot's frames on the timeline, or None when it has no timeline.
    frames: int | None
    status: ShotClipStatus
    # The newest clip of this shot, whatever its state, and its job.
    clip: EvidenceClip | None
    job: Job | None
    last_error: str | None
    # Why the clip cannot be made now, or None.
    blocked_reason: str | None
    # The shot is drawn split with the callouts of this list (EVD-016); empty for a full shot.
    split_callouts: tuple[str, ...] = ()
    # The lead this shot continues (CNT-003), and the lead's piece in the newest import. None for
    # a shot drawn on its own.
    follows: evidence_continuity.Join | None = None
    partner: EvidenceItem | None = None
    # Why a shot right after another evidence shot does not continue it (an
    # `evidence_continuity` reason), or None.
    join_note: str | None = None

    @property
    def done(self) -> bool:
        return self.status == "ready"

    @property
    def split(self) -> bool:
        return bool(self.split_callouts)

    @property
    def ref(self) -> str:
        return shot_ref(self.shot["scene_id"], self.shot["id"])


@dataclass(frozen=True)
class SceneShotClips:
    """The evidence shots of one scene, in the plan's order. Only scenes that have some."""

    item: dict[str, Any]
    shots: list[ShotClipEntry]


@dataclass(frozen=True)
class ShotClipsState:
    """What the `evidence_clips` step reads. `wanted` is False for a project without evidence."""

    wanted: bool
    entries: list[SceneShotClips]


def shot_ref(scene_id: str, shot_id: str) -> str:
    return f"{scene_id}/{shot_id}"


def _is_current(clip: EvidenceClip, item_key: str, look: dict[str, Any]) -> bool:
    """The clip shows the piece the shot names and was made with the look and length of now."""
    inputs = clip.inputs if isinstance(clip.inputs, dict) else {}
    return inputs.get("item_key") == item_key and not _is_out_of_date(clip, look)


def _clip_status(
    clip: EvidenceClip | None, job: Job | None, item_key: str, look: dict[str, Any]
) -> tuple[ShotClipStatus, str | None]:
    """`(status, last error)` of the newest clip of a shot. Pure."""
    if clip is None:
        return "none", None
    if job is not None and job.status in store.ACTIVE_STATUSES:
        return "working", None
    if not _is_current(clip, item_key, look):
        return ("out_of_date" if clip.media_path else "none"), None
    succeeded = job is None or job.status == "succeeded"
    if clip.media_path and succeeded:
        return "ready", None
    error = clip.last_error or (job.error if job is not None else None)
    return "failed", error or "The clip could not be drawn."


async def _newest_shot_clips(
    session: AsyncSession, project: Project
) -> dict[tuple[str, str], tuple[EvidenceClip, Job | None]]:
    """The newest clip of each evidence shot of the project, by `(scene_id, shot_id)`."""
    statement = (
        select(EvidenceClip, Job)
        .outerjoin(Job, EvidenceClip.render_job_id == Job.id)
        .where(EvidenceClip.project_id == project.id, EvidenceClip.purpose == PURPOSE_SHOT)
        .order_by(EvidenceClip.id.desc())
        .execution_options(populate_existing=True)
    )
    found: dict[tuple[str, str], tuple[EvidenceClip, Job | None]] = {}
    for clip, job in (await session.execute(statement)).all():
        if clip.scene_id is None or clip.shot_id is None:
            continue
        found.setdefault((clip.scene_id, clip.shot_id), (clip, job))
    return found


async def _newest_pieces(session: AsyncSession, project: Project) -> dict[str, EvidenceItem]:
    """The usable pieces of the newest import of each round that covers a claim (OVL-006), by
    `item_key`. A key names its claim, so pieces of different rounds never meet."""
    current = await evidence_rounds.state(session, project)
    found: dict[str, EvidenceItem] = {}
    for round_id in sorted({row.id for row in current.covered.values()}):
        mine = {claim for claim, row in current.covered.items() if row.id == round_id}
        record = await evidence_import.latest_import(session, round_id)
        if record is None:
            continue
        for item in await evidence_import.items_of(session, record.id):
            if item.usable and item.claim_id in mine:
                found[item.item_key] = item
    return found


def _span_frames(entry: shot_plans.SceneEntry, shot_id: str) -> int | None:
    if entry.timeline is None:
        return None
    for span in entry.timeline.shots:
        if span.shot_id == shot_id:
            return span.clip_frames
    return None


def _blocked_reason(
    entry: shot_plans.SceneEntry, item: EvidenceItem | None, frames: int | None
) -> str | None:
    if entry.status != "planned":
        return SHOT_PLAN_OUT_OF_DATE_MESSAGE
    if item is None:
        return PIECE_GONE_MESSAGE
    if not item.image_path:
        return NO_PICTURE_MESSAGE
    if frames is None:
        return NO_LENGTH_MESSAGE
    return None


async def _strips_of(
    session: AsyncSession, pieces: dict[str, EvidenceItem]
) -> dict[int, list[evidence_continuity.Strip]]:
    """The strips of these pieces (CNT-005) whose partner is one of them too, by the id of the
    piece they are stored with."""
    keys = {item.id: key for key, item in pieces.items()}
    if not keys:
        return {}
    statement = (
        select(EvidenceStrip).where(EvidenceStrip.item_id.in_(keys)).order_by(EvidenceStrip.id)
    )
    found: dict[int, list[evidence_continuity.Strip]] = {}
    for row in (await session.execute(statement)).scalars().all():
        partner_key = keys.get(row.partner_item_id)
        strip = strip_of(row, partner_key) if partner_key is not None else None
        if strip is not None:
            found.setdefault(row.item_id, []).append(strip)
    return found


def _box_of(value: object) -> tuple[float, float, float, float] | None:
    if (
        isinstance(value, list)
        and len(value) == 4
        and all(isinstance(n, int | float) and not isinstance(n, bool) for n in value)
    ):
        return (float(value[0]), float(value[1]), float(value[2]), float(value[3]))
    return None


def strip_of(row: EvidenceStrip, partner_key: str) -> evidence_continuity.Strip | None:
    """A stored strip seen from the piece it is stored with, or None when its values are not
    usable."""
    box, partner_box = _box_of(row.box), _box_of(row.partner_box)
    size = row.image_px
    if (
        box is None
        or partner_box is None
        or not isinstance(size, list)
        or len(size) != 2
        or not all(isinstance(n, int) and not isinstance(n, bool) for n in size)
    ):
        return None
    return evidence_continuity.Strip(
        partner_item_key=partner_key,
        sha256=row.sha256,
        image_px=(size[0], size[1]),
        box=box,
        partner_box=partner_box,
    )


def _continuity_piece(
    item: EvidenceItem, strips: Sequence[evidence_continuity.Strip] = ()
) -> evidence_continuity.Piece:
    source = item.source if isinstance(item.source, dict) else {}
    final_url = source.get("final_url")
    return evidence_continuity.Piece(
        item_key=item.item_key,
        kind=item.kind,
        capture=item.capture,
        pdf_sha256=item.pdf_sha256,
        final_url=final_url if isinstance(final_url, str) else None,
        strips=tuple(strips),
    )


def follow_placement(
    partner: evidence_continuity.Piece, piece: evidence_continuity.Piece
) -> evidence_clip_layout.Placement | None:
    """The partner placed in the piece's world for a follow-on clip: through their strip for two
    web pieces (CNT-005), through their page for two PDF pieces of one page, and through the
    stack of their pages for two PDF pieces on neighbouring pages (CNT-006). None when they
    cannot be."""
    if piece.kind == "web":
        strip = evidence_continuity.strip_between(partner, piece)
        if strip is None:
            return None
        return evidence_clip_layout.web_strip_placement(
            partner.capture, piece.capture, strip.box, strip.partner_box
        )
    if evidence_continuity.pdf_source(partner, piece) == evidence_continuity.PDF_PAGES:
        return evidence_clip_layout.pdf_pages_placement(partner.capture, piece.capture)
    return evidence_clip_layout.pdf_page_placement(partner.capture, piece.capture)


def _room_test(width: int, height: int) -> evidence_continuity.Room:
    """The `no_room` test of `evidence_continuity`: the follow-on clip of the pair, on a frame of
    this size, keeps its camera on the page or the strip (`evidence_clip_layout.follow_plan`)."""

    def fits(
        lead: evidence_continuity.Shot,
        shot: evidence_continuity.Shot,
        partner: evidence_continuity.Piece,
        piece: evidence_continuity.Piece,
    ) -> bool:
        geometry = evidence_clip_layout.geometry_of(piece.capture)
        partner_geometry = evidence_clip_layout.geometry_of(partner.capture)
        placement = follow_placement(partner, piece)
        if geometry is None or partner_geometry is None or placement is None or shot.frames is None:
            return False
        try:
            found = evidence_clip_layout.follow_plan(
                geometry, partner_geometry, placement, width, height, FPS, shot.frames
            )
        except ValueError:
            return False
        return found is not None

    return fits


def _scene_joins(
    entry: shot_plans.SceneEntry,
    pieces: dict[str, evidence_continuity.Piece],
    room: evidence_continuity.Room,
) -> dict[str, evidence_continuity.Join | evidence_continuity.NoJoin]:
    """Which evidence shots of one scene continue the evidence shot before them (CNT-001), by
    shot id. Empty for a scene without a timeline."""
    if entry.timeline is None or entry.row is None or not isinstance(entry.row.content, dict):
        return {}
    spans = {span.shot_id: span for span in entry.timeline.shots}
    split = set(entry.splits) | {
        shot_id for stretch in entry.stretches for shot_id in stretch.shot_ids
    }
    shots: list[evidence_continuity.Shot] = []
    for shot in entry.row.content.get("shots", []):
        shot_id = str(shot.get("id"))
        span = spans.get(shot_id)
        if span is None:
            continue
        about = shot.get("evidence")
        item_key = (
            about["item_key"]
            if shot.get("type") == scene_timeline.EVIDENCE_SHOT_TYPE
            and isinstance(about, dict)
            and isinstance(about.get("item_key"), str)
            else None
        )
        shots.append(
            evidence_continuity.Shot(
                shot_id=shot_id,
                start_s=span.start_s,
                end_s=span.end_s,
                frames=span.clip_frames,
                item_key=item_key,
                split=shot_id in split,
            )
        )
    return {found.shot_id: found for found in evidence_continuity.decide(shots, pieces, FPS, room)}


@memoized_state
async def shot_state(session: AsyncSession, project: Project) -> ShotClipsState:
    """The clips of the evidence shots of the newest plans, scene by scene. Worked out on every
    read; nothing here is stored but the clips. An evidence shot that continues the one before it
    (CNT-003) names its lead in its look, so its clip is drawn as a follow-on clip.
    """
    if not evidence_claims.wanted(project):
        return ShotClipsState(wanted=False, entries=[])
    plans = await shot_plans.state(session, project)
    pieces = await _newest_pieces(session, project)
    newest = await _newest_shot_clips(session, project)
    looks: dict[tuple[int, bool, evidence_continuity.Join | None], dict[str, Any]] = {}
    # A piece with no picture cannot be drawn, so it is never a lead.
    drawn = {key: item for key, item in pieces.items() if item.image_path}
    strips = await _strips_of(session, drawn)
    continuity_pieces = {
        key: _continuity_piece(item, strips.get(item.id, ())) for key, item in drawn.items()
    }
    room = _room_test(project.out_width, project.out_height)

    scenes: list[SceneShotClips] = []
    for entry in plans.entries:
        if entry.row is None or not isinstance(entry.row.content, dict):
            continue
        joins = _scene_joins(entry, continuity_pieces, room)
        shots: list[ShotClipEntry] = []
        for shot in entry.row.content.get("shots", []):
            if shot.get("type") != scene_timeline.EVIDENCE_SHOT_TYPE:
                continue
            about = shot.get("evidence")
            if not isinstance(about, dict) or not isinstance(about.get("item_key"), str):
                continue
            item_key = about["item_key"]
            item = pieces.get(item_key)
            frames = _span_frames(entry, shot["id"])
            clip, job = newest.get((entry.item["id"], shot["id"]), (None, None))
            look = {}
            split_callouts = entry.splits.get(str(shot["id"]), ())
            decided = joins.get(str(shot["id"]))
            follows = decided if isinstance(decided, evidence_continuity.Join) else None
            if frames is not None:
                key = (frames, bool(split_callouts), follows)
                if key not in looks:
                    looks[key] = await current_look(
                        session, project, frames, split=bool(split_callouts), follows=follows
                    )
                look = looks[key]
            status, error = _clip_status(clip, job, item_key, look) if look else ("none", None)
            shots.append(
                ShotClipEntry(
                    shot={**shot, "scene_id": entry.item["id"]},
                    plan_id=entry.row.id,
                    claim_id=str(about.get("claim_id")),
                    piece=int(about.get("piece") or 1),
                    item_key=item_key,
                    item=item,
                    frames=frames,
                    status=status,
                    clip=clip,
                    job=job,
                    last_error=error,
                    blocked_reason=_blocked_reason(entry, item, frames),
                    split_callouts=split_callouts,
                    follows=follows,
                    partner=pieces.get(follows.partner_item_key) if follows is not None else None,
                    join_note=(
                        decided.reason if isinstance(decided, evidence_continuity.NoJoin) else None
                    ),
                )
            )
        if shots:
            scenes.append(SceneShotClips(item=entry.item, shots=shots))
    return ShotClipsState(wanted=True, entries=scenes)


async def queue_shot_clip(
    session: AsyncSession, project: Project, scene_id: str, shot_id: str
) -> Job:
    """Queues the clip of one evidence shot, at the shot's exact length, and commits. A clip
    that is already waiting or running gives its job. Raises EvidenceClipError (with the reason)
    when the clip cannot be made now or is already made.
    """
    state = await shot_state(session, project)
    found = next(
        (
            shot
            for scene in state.entries
            for shot in scene.shots
            if shot.shot["scene_id"] == scene_id and shot.shot["id"] == shot_id
        ),
        None,
    )
    if found is None:
        raise EvidenceClipError(UNKNOWN_SHOT_MESSAGE)
    if found.status == "working" and found.job is not None:
        return found.job
    if found.status == "ready":
        raise EvidenceClipError(ALREADY_MADE_MESSAGE)
    if found.blocked_reason is not None:
        raise EvidenceClipError(found.blocked_reason)
    assert found.item is not None and found.frames is not None  # the refusal made sure

    look = await current_look(
        session, project, found.frames, split=found.split, follows=found.follows
    )
    # A follow-on clip (CNT-003) draws its lead's piece too: it is the second of `items`.
    partner = found.partner if found.follows is not None else None
    items = [found.item_key] + ([partner.item_key] if partner is not None else [])
    item_ids = [found.item.id] + ([partner.id] if partner is not None else [])
    job, created = await store.create_job(
        session,
        project_id=project.id,
        type=JOB_TYPE,
        provider="local",
        input={SHOT_DEDUPE_KEY: found.ref},
        commit=False,
        dedupe_key=SHOT_DEDUPE_KEY,
    )
    if not created:
        return job
    clip = EvidenceClip(
        project_id=project.id,
        purpose=PURPOSE_SHOT,
        item_id=found.item.id,
        scene_id=scene_id,
        shot_id=shot_id,
        shot_plan_id=found.plan_id,
        attempt=(found.clip.attempt + 1) if found.clip is not None else 1,
        inputs={
            "items": items,
            "item_ids": item_ids,
            "item_key": found.item_key,
            "claim_id": found.claim_id,
            "piece": found.piece,
            "orientation": project.orientation,
            "length_s": round(found.frames / FPS, 3),
            **({"callouts": list(found.split_callouts)} if found.split else {}),
            **look,
        },
    )
    session.add(clip)
    await session.flush()
    job.input = {CLIP_KEY: clip.id, SHOT_DEDUPE_KEY: found.ref}
    clip.render_job_id = job.id
    await session.commit()
    return job


# --- The clips of the evidence cards (EVD-011) -----------------------------------------------

UNKNOWN_CARD_MESSAGE: Final = "There is no such evidence card in the newest shot plan."
CARD_ALREADY_MADE_MESSAGE: Final = "The clip of this card is already made."


def card_ref(scene_id: str, card_id: str) -> str:
    return f"{scene_id}/{card_id}"


def card_frames(start_s: float, end_s: float) -> int:
    """The frames of a card's clip: its own length, and one spare frame as for a drawn shot."""
    return frame_counts.target_frames(start_s, end_s, frame_counts.H3_FPS) + 1


async def card_look(
    session: AsyncSession, project: Project, frames: int, box: tuple[int, int, int, int]
) -> dict[str, Any]:
    """What a card made now would be made with: the size of its box, the frame it is laid on, and
    its frames. A stored clip that differs is out of date."""
    look = await current_look(session, project, frames)
    look["width"], look["height"] = box[2], box[3]
    look["frame"] = [project.out_width, project.out_height]
    return look


@dataclass(frozen=True)
class CardClipEntry:
    """One card of a scene's newest plan and where its clip stands."""

    scene_id: str
    plan_id: int
    card: evidence_cards.Card
    item: EvidenceItem | None
    # The card's box on the output frame, `(x, y, width, height)`.
    box: tuple[int, int, int, int]
    frames: int
    status: ShotClipStatus
    clip: EvidenceClip | None
    job: Job | None
    last_error: str | None
    blocked_reason: str | None

    @property
    def done(self) -> bool:
        return self.status == "ready"

    @property
    def ref(self) -> str:
        return card_ref(self.scene_id, self.card.card_id)


def source_line_text(item: EvidenceItem) -> str:
    """The words of a source line (EVD-012): "Source: Reuters, 3 Oct 2026". The publisher and the
    date are cut short and cleaned like the badge's. Pure."""
    badge = badge_of(item)
    return "Source: " + ", ".join(part for part in (badge["publisher"], badge["date"]) if part)


@dataclass(frozen=True)
class SceneCardClips:
    """What one scene of the newest plans has beside its evidence shots: its cards with their
    clips, the pieces that got no room for a card, and its source lines (with their words, by
    claim id)."""

    item: dict[str, Any]
    cards: list[CardClipEntry]
    unplaced: tuple[evidence_cards.Unplaced, ...]
    source_lines: tuple[evidence_source_lines.SourceLine, ...]
    line_texts: dict[str, str]


@dataclass(frozen=True)
class CardClipsState:
    """What the `evidence_clips` step reads for cards. `wanted` is False without evidence."""

    wanted: bool
    entries: list[SceneCardClips]


async def _newest_clips_by(
    session: AsyncSession, project: Project, purpose: str, key: str
) -> dict[tuple[str, str], tuple[EvidenceClip, Job | None]]:
    """The newest clip of this purpose for each `(scene_id, inputs[key])` of the project."""
    statement = (
        select(EvidenceClip, Job)
        .outerjoin(Job, EvidenceClip.render_job_id == Job.id)
        .where(EvidenceClip.project_id == project.id, EvidenceClip.purpose == purpose)
        .order_by(EvidenceClip.id.desc())
        .execution_options(populate_existing=True)
    )
    found: dict[tuple[str, str], tuple[EvidenceClip, Job | None]] = {}
    for clip, job in (await session.execute(statement)).all():
        inputs = clip.inputs if isinstance(clip.inputs, dict) else {}
        ref = inputs.get(key)
        if clip.scene_id is None or not isinstance(ref, str):
            continue
        found.setdefault((clip.scene_id, ref), (clip, job))
    return found


async def _newest_card_clips(
    session: AsyncSession, project: Project
) -> dict[tuple[str, str], tuple[EvidenceClip, Job | None]]:
    """The newest clip of each card of the project, by `(scene_id, card_id)`."""
    return await _newest_clips_by(session, project, PURPOSE_CARD, "card_id")


def _card_blocked(entry: shot_plans.SceneEntry, item: EvidenceItem | None) -> str | None:
    if entry.status != "planned":
        return SHOT_PLAN_OUT_OF_DATE_MESSAGE
    if item is None:
        return PIECE_GONE_MESSAGE
    if not item.image_path:
        return NO_PICTURE_MESSAGE
    return None


@memoized_state
async def card_state(session: AsyncSession, project: Project) -> CardClipsState:
    """The cards of the newest plans, scene by scene, with where each clip stands. Worked out on
    every read; nothing here is stored but the clips."""
    if not evidence_claims.wanted(project):
        return CardClipsState(wanted=False, entries=[])
    plans = await shot_plans.state(session, project)
    pieces = await _newest_pieces(session, project)
    newest = await _newest_card_clips(session, project)
    box = evidence_clip_layout.card_box(project.out_width, project.out_height)
    looks: dict[int, dict[str, Any]] = {}

    scenes: list[SceneCardClips] = []
    for entry in plans.entries:
        if not (entry.cards or entry.unplaced_cards or entry.source_lines):
            continue
        cards: list[CardClipEntry] = []
        for card in entry.cards:
            frames = card_frames(card.start_s, card.end_s)
            if frames not in looks:
                looks[frames] = await card_look(session, project, frames, box)
            item = pieces.get(card.item_key)
            clip, job = newest.get((entry.item["id"], card.card_id), (None, None))
            status, error = _clip_status(clip, job, card.item_key, looks[frames])
            cards.append(
                CardClipEntry(
                    scene_id=entry.item["id"],
                    plan_id=entry.row.id if entry.row is not None else 0,
                    card=card,
                    item=item,
                    box=box,
                    frames=frames,
                    status=status,
                    clip=clip,
                    job=job,
                    last_error=error,
                    blocked_reason=_card_blocked(entry, item),
                )
            )
        scenes.append(
            SceneCardClips(
                item=entry.item,
                cards=cards,
                unplaced=entry.unplaced_cards,
                source_lines=entry.source_lines,
                line_texts={
                    line.claim_id: source_line_text(found)
                    for line in entry.source_lines
                    if (found := pieces.get(line.item_key)) is not None
                },
            )
        )
    return CardClipsState(wanted=True, entries=scenes)


async def queue_card_clip(
    session: AsyncSession, project: Project, scene_id: str, card_id: str
) -> Job:
    """Queues the clip of one card, at its exact length, and commits. A clip that is already
    waiting or running gives its job. Raises EvidenceClipError (with the reason) when the clip
    cannot be made now or is already made."""
    state = await card_state(session, project)
    found = next(
        (
            card
            for scene in state.entries
            for card in scene.cards
            if card.scene_id == scene_id and card.card.card_id == card_id
        ),
        None,
    )
    if found is None:
        raise EvidenceClipError(UNKNOWN_CARD_MESSAGE)
    if found.status == "working" and found.job is not None:
        return found.job
    if found.status == "ready":
        raise EvidenceClipError(CARD_ALREADY_MADE_MESSAGE)
    if found.blocked_reason is not None:
        raise EvidenceClipError(found.blocked_reason)
    assert found.item is not None  # the refusal made sure

    look = await card_look(session, project, found.frames, found.box)
    job, created = await store.create_job(
        session,
        project_id=project.id,
        type=JOB_TYPE,
        provider="local",
        input={CARD_DEDUPE_KEY: found.ref},
        commit=False,
        dedupe_key=CARD_DEDUPE_KEY,
    )
    if not created:
        return job
    card = found.card
    clip = EvidenceClip(
        project_id=project.id,
        purpose=PURPOSE_CARD,
        item_id=found.item.id,
        scene_id=scene_id,
        shot_id=card.shot_ids[0] if card.shot_ids else None,
        shot_plan_id=found.plan_id or None,
        attempt=(found.clip.attempt + 1) if found.clip is not None else 1,
        inputs={
            "items": [card.item_key],
            "item_ids": [found.item.id],
            "item_key": card.item_key,
            "claim_id": card.claim_id,
            "piece": card.piece,
            "card_id": card.card_id,
            "box": list(found.box),
            "orientation": project.orientation,
            "length_s": round(found.frames / FPS, 3),
            **look,
        },
    )
    session.add(clip)
    await session.flush()
    job.input = {CLIP_KEY: clip.id, CARD_DEDUPE_KEY: found.ref}
    clip.render_job_id = job.id
    await session.commit()
    return job


# --- The clips of the evidence beside a graphic overlay (OVL-007) ----------------------------

UNKNOWN_SPLIT_MESSAGE: Final = "There is no such evidence beside a graphic in the newest shot plan."
SPLIT_ALREADY_MADE_MESSAGE: Final = "The clip of this evidence is already made."


def split_ref(scene_id: str, segment_id: str) -> str:
    return f"{scene_id}/{segment_id}"


def split_moves(segment: split_stretches.Segment, frames: int) -> list[dict[str, Any]]:
    """The panel moves of the split clip of an evidence shot whose evidence is also alone
    (TRN-004), as its look keeps them: `{start_frame, frames, to}` in clip frames. Empty for a
    clip that is split all through. Each change is put on the clip's frames by the same rule as
    its length (`card_frames`). Pure."""
    edges = [
        (
            frame_counts.target_frames(segment.draw_start_s, piece.start_s, frame_counts.H3_FPS),
            piece.layout,
        )
        for piece in segment.pieces[1:]
    ]
    return [
        {"start_frame": move.start_frame, "frames": move.frames, "to": move.to_layout}
        for move in evidence_clip_layout.panel_moves(edges, frames, FPS)
    ]


async def split_look(
    session: AsyncSession,
    project: Project,
    frames: int,
    moves: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """What the clip of evidence beside a graphic made now would be made with: the frame, the
    frames and the panel of the evidence of a stretch (`evidence_layout.graphic_split_panels`),
    and the panel's moves when it has some (`split_moves`)."""
    panel = evidence_layout.graphic_split_panels(project.out_width, project.out_height).evidence
    look = await current_look(session, project, frames, panel=panel)
    if moves:
        look["moves"] = moves
    return look


@dataclass(frozen=True)
class SplitClipEntry:
    """One piece of evidence drawn beside a graphic overlay, and where its clip stands."""

    scene_id: str
    plan_id: int
    stretch: split_stretches.Stretch
    segment: split_stretches.Segment
    item: EvidenceItem | None
    # The evidence panel on the output frame, `(x, y, width, height)`.
    panel: tuple[int, int, int, int]
    frames: int
    # The panel's moves (`split_moves`), empty when the clip is split all through.
    moves: list[dict[str, Any]]
    status: ShotClipStatus
    clip: EvidenceClip | None
    job: Job | None
    last_error: str | None
    blocked_reason: str | None

    @property
    def done(self) -> bool:
        return self.status == "ready"

    @property
    def segment_id(self) -> str:
        return self.stretch.segment_id(self.segment)

    @property
    def ref(self) -> str:
        return split_ref(self.scene_id, self.segment_id)


@dataclass(frozen=True)
class SceneSplitClips:
    """The evidence beside graphics in one scene of the newest plans."""

    item: dict[str, Any]
    entries: list[SplitClipEntry]


@dataclass(frozen=True)
class SplitClipsState:
    """What the `evidence_clips` step reads for split stretches. `wanted` is False without
    evidence."""

    wanted: bool
    entries: list[SceneSplitClips]


@memoized_state
async def split_state(session: AsyncSession, project: Project) -> SplitClipsState:
    """The evidence beside graphic overlays in the newest plans, scene by scene, with where each
    clip stands. Each clip covers its segment: a card's lies in a split phase of its stretch
    (TRN-003), and an evidence shot's covers the shot, with its panel moving where the evidence is
    alone (TRN-004). Worked out on every read; nothing here is stored but the clips."""
    if not evidence_claims.wanted(project):
        return SplitClipsState(wanted=False, entries=[])
    plans = await shot_plans.state(session, project)
    if not any(entry.stretches for entry in plans.entries):
        return SplitClipsState(wanted=True, entries=[])
    pieces = await _newest_pieces(session, project)
    newest = await _newest_clips_by(session, project, PURPOSE_SPLIT, "segment_id")
    panel = evidence_layout.graphic_split_panels(project.out_width, project.out_height).evidence
    looks: dict[tuple[int, tuple[tuple[int, int, str], ...]], dict[str, Any]] = {}

    scenes: list[SceneSplitClips] = []
    for plan in plans.entries:
        found: list[SplitClipEntry] = []
        for stretch in plan.stretches:
            for segment in stretch.evidence:
                frames = card_frames(segment.draw_start_s, segment.draw_end_s)
                moves = split_moves(segment, frames)
                key = (
                    frames,
                    tuple((move["start_frame"], move["frames"], move["to"]) for move in moves),
                )
                if key not in looks:
                    looks[key] = await split_look(session, project, frames, moves)
                item_key = segment.item_key or ""
                clip, job = newest.get((plan.item["id"], stretch.segment_id(segment)), (None, None))
                status, error = _clip_status(clip, job, item_key, looks[key])
                item = pieces.get(item_key)
                found.append(
                    SplitClipEntry(
                        scene_id=plan.item["id"],
                        plan_id=plan.row.id if plan.row is not None else 0,
                        stretch=stretch,
                        segment=segment,
                        item=item,
                        panel=panel,
                        frames=frames,
                        moves=moves,
                        status=status,
                        clip=clip,
                        job=job,
                        last_error=error,
                        blocked_reason=_card_blocked(plan, item),
                    )
                )
        if found:
            scenes.append(SceneSplitClips(item=plan.item, entries=found))
    return SplitClipsState(wanted=True, entries=scenes)


async def queue_split_clip(
    session: AsyncSession, project: Project, scene_id: str, segment_id: str
) -> Job:
    """Queues the clip of one piece of evidence beside a graphic, at its exact length, and commits.
    A clip that is already waiting or running gives its job. Raises EvidenceClipError (with the
    reason) when the clip cannot be made now or is already made."""
    state = await split_state(session, project)
    found = next(
        (
            entry
            for scene in state.entries
            for entry in scene.entries
            if entry.scene_id == scene_id and entry.segment_id == segment_id
        ),
        None,
    )
    if found is None:
        raise EvidenceClipError(UNKNOWN_SPLIT_MESSAGE)
    if found.status == "working" and found.job is not None:
        return found.job
    if found.status == "ready":
        raise EvidenceClipError(SPLIT_ALREADY_MADE_MESSAGE)
    if found.blocked_reason is not None:
        raise EvidenceClipError(found.blocked_reason)
    assert found.item is not None  # the refusal made sure

    look = await split_look(session, project, found.frames, found.moves)
    job, created = await store.create_job(
        session,
        project_id=project.id,
        type=JOB_TYPE,
        provider="local",
        input={SPLIT_DEDUPE_KEY: found.ref},
        commit=False,
        dedupe_key=SPLIT_DEDUPE_KEY,
    )
    if not created:
        return job
    segment = found.segment
    clip = EvidenceClip(
        project_id=project.id,
        purpose=PURPOSE_SPLIT,
        item_id=found.item.id,
        scene_id=scene_id,
        shot_id=segment.source_id if segment.kind == split_stretches.KIND_SHOT else None,
        shot_plan_id=found.plan_id or None,
        attempt=(found.clip.attempt + 1) if found.clip is not None else 1,
        inputs={
            "items": [segment.item_key],
            "item_ids": [found.item.id],
            "item_key": segment.item_key,
            "claim_id": segment.claim_id,
            "segment_id": segment_id,
            "stretch_id": found.stretch.stretch_id,
            "orientation": project.orientation,
            "length_s": round(found.frames / FPS, 3),
            **look,
        },
    )
    session.add(clip)
    await session.flush()
    job.input = {CLIP_KEY: clip.id, SPLIT_DEDUPE_KEY: found.ref}
    clip.render_job_id = job.id
    await session.commit()
    return job


# --- The clips of the sound bite shots (SB-009) ----------------------------------------------

UNKNOWN_SOUNDBITE_MESSAGE: Final = "There is no such sound bite shot in the newest shot plan."
SOUNDBITE_ALREADY_MADE_MESSAGE: Final = "The clip of this sound bite is already made."
SOUNDBITE_GONE_MESSAGE: Final = (
    "This sound bite clip is not accepted and shown any more. Plan the shots again."
)


def soundbite_ref(scene_id: str, shot_id: str) -> str:
    return f"{scene_id}/{shot_id}"


@dataclass(frozen=True)
class SoundbiteClipEntry:
    """One sound bite shot of a scene's newest plan and where its clip stands."""

    shot: dict[str, Any]
    plan_id: int
    claim_id: str
    item_key: str
    # The accepted clip and the owner's details, or None when it is not shown any more.
    clip_info: evidence_review.SoundbiteClip | None
    # The clip's length: the shot's frames on the timeline, or None when it has no timeline.
    frames: int | None
    status: ShotClipStatus
    clip: EvidenceClip | None
    job: Job | None
    last_error: str | None
    blocked_reason: str | None

    @property
    def done(self) -> bool:
        return self.status == "ready"

    @property
    def ref(self) -> str:
        return soundbite_ref(self.shot["scene_id"], self.shot["id"])


@dataclass(frozen=True)
class SceneSoundbiteClips:
    """The sound bite shots of one scene, in the plan's order. Only scenes that have some."""

    item: dict[str, Any]
    shots: list[SoundbiteClipEntry]


@dataclass(frozen=True)
class SoundbiteClipsState:
    """What the `evidence_clips` step reads for sound bites. `wanted` is False for a project
    without evidence. `colours` is the caption colour of each speaker of the story, by
    `soundbite_render.speaker_key`."""

    wanted: bool
    entries: list[SceneSoundbiteClips]
    colours: dict[str, str]


async def _newest_soundbite_clips(
    session: AsyncSession, project: Project
) -> dict[tuple[str, str], tuple[EvidenceClip, Job | None]]:
    """The newest clip of each sound bite shot of the project, by `(scene_id, shot_id)`."""
    statement = (
        select(EvidenceClip, Job)
        .outerjoin(Job, EvidenceClip.render_job_id == Job.id)
        .where(EvidenceClip.project_id == project.id, EvidenceClip.purpose == PURPOSE_SOUNDBITE)
        .order_by(EvidenceClip.id.desc())
        .execution_options(populate_existing=True)
    )
    found: dict[tuple[str, str], tuple[EvidenceClip, Job | None]] = {}
    for clip, job in (await session.execute(statement)).all():
        if clip.scene_id is None or clip.shot_id is None:
            continue
        found.setdefault((clip.scene_id, clip.shot_id), (clip, job))
    return found


def _soundbite_blocked(
    entry: shot_plans.SceneEntry,
    info: evidence_review.SoundbiteClip | None,
    frames: int | None,
) -> str | None:
    if entry.status != "planned":
        return SHOT_PLAN_OUT_OF_DATE_MESSAGE
    if info is None:
        return SOUNDBITE_GONE_MESSAGE
    if not info.item.video_path:
        return NO_VIDEO_MESSAGE
    if frames is None:
        return NO_LENGTH_MESSAGE
    return None


def speaker_colours(clips: list[evidence_review.SoundbiteClip]) -> dict[str, str]:
    """The caption colour of each speaker among `clips` (in story order), by speaker key."""
    return soundbite_render.assign_colours([str(clip.details["speaker"]) for clip in clips])


@memoized_state
async def soundbite_state(session: AsyncSession, project: Project) -> SoundbiteClipsState:
    """The clips of the sound bite shots of the newest plans, scene by scene. Worked out on every
    read; nothing here is stored but the clips."""
    if not evidence_claims.wanted(project):
        return SoundbiteClipsState(wanted=False, entries=[], colours={})
    plans = await shot_plans.state(session, project)
    shown = await evidence_review.shown_soundbite_clips(session, project)
    infos = {(clip.id, clip.item_key): clip for clip in shown}
    newest = await _newest_soundbite_clips(session, project)
    looks: dict[tuple[int, str], dict[str, Any]] = {}

    scenes: list[SceneSoundbiteClips] = []
    for entry in plans.entries:
        if entry.row is None or not isinstance(entry.row.content, dict):
            continue
        shots: list[SoundbiteClipEntry] = []
        for shot in entry.row.content.get("shots", []):
            if shot.get("type") != scene_timeline.SOUNDBITE_SHOT_TYPE:
                continue
            about = shot.get("soundbite")
            if not isinstance(about, dict):
                continue
            claim_id, item_key = str(about.get("claim_id")), str(about.get("item_key"))
            info = infos.get((claim_id, item_key))
            frames = _span_frames(entry, shot["id"])
            clip, job = newest.get((entry.item["id"], shot["id"]), (None, None))
            look: dict[str, Any] = {}
            if frames is not None and info is not None:
                key = (frames, item_key)
                if key not in looks:
                    looks[key] = await soundbite_look(
                        session, project, info.item, info.details, frames
                    )
                look = looks[key]
            status, error = _clip_status(clip, job, item_key, look) if look else ("none", None)
            shots.append(
                SoundbiteClipEntry(
                    shot={**shot, "scene_id": entry.item["id"]},
                    plan_id=entry.row.id,
                    claim_id=claim_id,
                    item_key=item_key,
                    clip_info=info,
                    frames=frames,
                    status=status,
                    clip=clip,
                    job=job,
                    last_error=error,
                    blocked_reason=_soundbite_blocked(entry, info, frames),
                )
            )
        if shots:
            scenes.append(SceneSoundbiteClips(item=entry.item, shots=shots))
    return SoundbiteClipsState(wanted=True, entries=scenes, colours=speaker_colours(shown))


async def queue_soundbite_clip(
    session: AsyncSession, project: Project, scene_id: str, shot_id: str
) -> Job:
    """Queues the clip of one sound bite shot, at the shot's exact length, and commits. A clip
    that is already waiting or running gives its job. Raises EvidenceClipError (with the reason)
    when the clip cannot be made now or is already made."""
    state = await soundbite_state(session, project)
    found = next(
        (
            shot
            for scene in state.entries
            for shot in scene.shots
            if shot.shot["scene_id"] == scene_id and shot.shot["id"] == shot_id
        ),
        None,
    )
    if found is None:
        raise EvidenceClipError(UNKNOWN_SOUNDBITE_MESSAGE)
    if found.status == "working" and found.job is not None:
        return found.job
    if found.status == "ready":
        raise EvidenceClipError(SOUNDBITE_ALREADY_MADE_MESSAGE)
    if found.blocked_reason is not None:
        raise EvidenceClipError(found.blocked_reason)
    assert found.clip_info is not None and found.frames is not None  # the refusal made sure

    info = found.clip_info
    look = await soundbite_look(session, project, info.item, info.details, found.frames)
    job, created = await store.create_job(
        session,
        project_id=project.id,
        type=JOB_TYPE,
        provider="local",
        input={SOUNDBITE_DEDUPE_KEY: found.ref},
        commit=False,
        dedupe_key=SOUNDBITE_DEDUPE_KEY,
    )
    if not created:
        return job
    clip = EvidenceClip(
        project_id=project.id,
        purpose=PURPOSE_SOUNDBITE,
        item_id=info.item.id,
        scene_id=scene_id,
        shot_id=shot_id,
        shot_plan_id=found.plan_id,
        attempt=(found.clip.attempt + 1) if found.clip is not None else 1,
        inputs={
            "items": [found.item_key],
            "item_ids": [info.item.id],
            "orientation": project.orientation,
            "length_s": round(found.frames / FPS, 3),
            **soundbite_inputs(found.item_key, found.claim_id, info.details),
            **look,
        },
    )
    session.add(clip)
    await session.flush()
    job.input = {CLIP_KEY: clip.id, SOUNDBITE_DEDUPE_KEY: found.ref}
    clip.render_job_id = job.id
    await session.commit()
    return job
