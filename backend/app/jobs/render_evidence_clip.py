"""The `render_evidence_clip` job: the video of one piece of evidence, zoomed to its quote (EVD-008,
`Evidence_layer_implementation_phases.md` §4.7).

The input is `{evidence_clip_id, preview_item_id}` (a shot clip: `shot_clip_ref`, a card:
`card_clip_ref`). The `evidence_clip` row says what is drawn: the
piece (`item_id`), the size, frame rate and length (`inputs`) and the highlight's colour. EVD-009
makes the exact-length clips of evidence shots with this same job.

1. The camera, the stage and the timeline are worked out from the capture's rectangles
   (`services/evidence_clip_layout.py`), and the source badge from the piece's source.
2. The stored screenshot is sent as it is. The context image is sent only when the camera goes past
   the screenshot's edge, and then only the part of it that is ever on screen, shrunk to at most
   1.5 times the output size. Both go inside the request as base64 to the motion service's
   `/evidence-renders` route: the motion service gets no volume, no internet and no secrets.
3. The motion service draws the video, and it is downloaded.
4. `ffprobe` checks it: the exact frame count, the size, the frame rate, H.264 and `yuv420p`. Any
   difference fails the job. The file is not kept. An evidence card (EVD-011, `purpose` `card`) is
   drawn at the card's own size as a transparent ProRes 4444 clip instead, and checked for an
   alpha channel. A split evidence shot (EVD-016, `inputs.layout` `split`) is planned for its
   evidence panel (`inputs.panel`) and drawn inside it, on the full frame. With `inputs.moves`
   (TRN-004) it is full screen while its evidence is alone, and its panel eases between the two.
   A follow-on clip (CNT-003, `inputs.follows`) starts on the last picture of the clip of the
   evidence shot before it, a piece of the same PDF page, and moves over the page to its own quote.
   For two web pieces of one page (CNT-005, `follows.strip`) the context is their stored strip,
   and the camera moves over it. For two PDF pieces on neighbouring pages (CNT-006, source
   `pdf_pages`) the context is a stack of their two stored page images with a gap of the
   background between them, and the badge's page number changes halfway through the move.
5. The file is stored, and the clip gets its path, its SHA-256, its frame count, its metrics (the
   quote's text height on the frame among them) and its warnings (`small_text` when the quote is
   too small to read).

A local job: nothing is paid for and no model is asked. A restart makes the clip again from the
start. Stored files, the screenshots included, are never deleted here. Logs hold the job id, never
the words.
"""

from __future__ import annotations

import base64
import io
import logging
import math
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Final

import anyio.to_thread
from PIL import Image
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import settings as settings_service
from app.db.models import EvidenceClip, EvidenceItem, EvidenceStrip
from app.db.session import SessionLocal
from app.jobs import motion_draw, phase_writer, phases, store
from app.jobs.handlers import JobHandler
from app.jobs.render_story import TRIM_TIMEOUT_S, RenderFailed, run_ffmpeg
from app.providers import motion_renderer
from app.services import (
    evidence_clip_layout,
    evidence_clips,
    evidence_continuity,
    evidence_layout,
    ffmpeg,
    graphics_lab,
    graphics_render,
    render_commands,
    soundbite_clips,
    soundbite_render,
)
from app.services.storage import Storage, StorageError, get_storage

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = evidence_clips.JOB_TYPE
ENGINE: Final = "evidence_clip"
# The composition of `motion/src/Root.tsx` that draws it.
COMPOSITION: Final = "Evidence"

# The pictures of one request, as base64, at most. The motion service's own limit for the body is
# 32 MiB; the rest is the other fields.
MAX_PICTURES_BASE64_BYTES: Final = 30 * 1024 * 1024
# The context image is shrunk to this many times the output size, never enlarged.
CONTEXT_MAX_SCALE: Final = 1.5
# A follow-on clip's context that is too large as a PNG is sent as a JPEG of this quality.
CONTEXT_JPEG_QUALITY: Final = 90


class VideoMismatch(RenderFailed):
    """The drawn file is not the clip that was asked for. `metrics` says what it is."""

    def __init__(self, message: str, metrics: dict[str, Any]) -> None:
        super().__init__(message)
        self.metrics = metrics


@dataclass
class _Plan:
    """What one job draws: the clip's size and length, the piece and the colour."""

    clip_id: int
    project_id: int
    width: int
    height: int
    fps: int
    frames: int
    accent: str
    capture: Any
    badge: dict[str, Any]
    image_path: str
    context_path: str | None
    # An evidence card (EVD-011): `width` and `height` are the card's own size, and `frame` is the
    # output frame it is laid on. None for a preview and a shot clip.
    frame: tuple[int, int] | None = None
    # A split evidence shot (EVD-016): the evidence panel on the output frame, `(x, y, width,
    # height)`. `width` and `height` stay the output frame's size, which the video has.
    panel: tuple[int, int, int, int] | None = None
    # The panel's moves between full screen and the panel (TRN-004), only with a panel.
    moves: tuple[evidence_clip_layout.PanelMove, ...] = ()
    # A follow-on clip (CNT-003): the lead's piece, its pictures and its capture. None for any
    # other clip.
    partner: _Partner | None = None
    partner_capture: Any = None
    # A follow-on clip of two web pieces (CNT-005): the strip they are placed through, which is
    # then `context_path`.
    strip: _Strip | None = None
    # The source of a follow-on clip (`evidence_continuity.SOURCES`), None for any other clip.
    follow_source: str | None = None

    @property
    def card(self) -> bool:
        return self.frame is not None


class RenderEvidenceClipHandler(JobHandler):
    job_type = JOB_TYPE
    provider = "local"
    restart_rule = "start_again"

    async def concurrency_limit(self, session: AsyncSession) -> int:
        return await settings_service.get_int(session, settings_service.GRAPHICS_MAX_RENDERS_KEY)

    async def start(self, job_id: int) -> None:
        storage = get_storage()
        temp_paths: list[Path] = []
        clip_id: int | None = None
        try:
            async with SessionLocal() as session:
                job = await store.get_job(session, job_id)
                await session.commit()
            if job is None or job.status != "running":
                return
            recorded = job.input if isinstance(job.input, dict) else {}
            value = recorded.get(evidence_clips.CLIP_KEY)
            clip_id = value if isinstance(value, int) and not isinstance(value, bool) else None
            if clip_id is None:
                raise RenderFailed("The job names no evidence clip.")
            await self._render(job_id, clip_id, storage, temp_paths)
        except VideoMismatch as exc:
            await _fail(job_id, clip_id, str(exc), metrics=exc.metrics)
        except (
            RenderFailed,
            motion_draw.MotionRenderFailed,
            motion_renderer.MotionServiceError,
        ) as exc:
            await _fail(job_id, clip_id, str(exc))
        except StorageError as exc:
            await _fail(job_id, clip_id, f"A file could not be stored: {exc}")
        finally:
            for path in temp_paths:
                storage.discard(path)

    async def _render(
        self, job_id: int, clip_id: int, storage: Storage, temp_paths: list[Path]
    ) -> None:
        started = time.monotonic()
        bite = await _soundbite_plan(clip_id)
        if bite is not None:
            await _render_soundbite(job_id, bite, storage, temp_paths, started)
            return
        plan = await _plan(clip_id)
        geometry = evidence_clip_layout.geometry_of(plan.capture)
        if geometry is None:
            raise RenderFailed("The piece of evidence has no usable position of its quote.")
        # The partner's page in this world, for two pieces on neighbouring pages (CNT-006).
        partner_page: evidence_clip_layout.Box | None = None
        if plan.panel is not None:
            # The picture is planned for the evidence panel and drawn inside it (EVD-016).
            try:
                layout = evidence_clip_layout.plan(
                    geometry,
                    plan.panel[2],
                    plan.panel[3],
                    plan.fps,
                    plan.frames,
                    frame=(plan.width, plan.height),
                    panel=plan.panel,
                    panel_edge=evidence_layout.panels(plan.width, plan.height).edge,
                    moves=plan.moves,
                )
            except ValueError as exc:
                raise RenderFailed(f"The split clip's moves do not fit it: {exc}") from None
        elif plan.partner is not None:
            layout, partner_page = _follow_layout(plan, geometry)
        else:
            layout = evidence_clip_layout.plan(
                geometry,
                plan.width,
                plan.height,
                plan.fps,
                plan.frames,
                card=plan.card,
                frame=plan.frame,
            )

        # The service's versions go with the metrics, and an unreachable service is reported
        # now, before anything else is done.
        async with SessionLocal() as session:
            base_url = await settings_service.get_str(session, settings_service.MOTION_URL_KEY)
        health = await motion_renderer.health(base_url)
        versions = {"remotion": health.get("remotion"), "chrome": health.get("chrome")}

        await phase_writer.note(job_id, phases.PREPARING_EVIDENCE)
        pictures = await anyio.to_thread.run_sync(
            _prepare_pictures, storage, plan, layout, plan.partner, partner_page
        )
        resolved = evidence_clips.resolved_for(
            layout,
            accent=plan.accent,
            badge=plan.badge,
            context_box=pictures.context_box,
            partner_context_box=pictures.partner_context_box,
            lead_page=_page_of(plan.partner_capture),
        )

        # A card is a transparent ProRes clip, like a callout; everything else is H.264.
        extension = "mov" if plan.card else "mp4"
        video = storage.new_temp_path(extension)
        temp_paths.append(video)
        body = graphics_render.render_body(
            ENGINE,
            width=plan.width,
            height=plan.height,
            fps=plan.fps,
            frames=plan.frames,
            resolved=resolved,
            input=_request_input(pictures),
            code=None,
            encoding=graphics_render.CALLOUT_ENCODING if plan.card else None,
        )
        render_s = await motion_draw.draw_in_motion(
            job_id,
            base_url,
            body,
            video,
            path=motion_renderer.EVIDENCE_RENDERS_PATH,
            start_timeout_s=motion_renderer.EVIDENCE_START_TIMEOUT_S,
        )

        await phase_writer.note(job_id, phases.CHECKING_GRAPHIC)
        probe = await ffmpeg.probe_video(video)
        if probe is None or probe.frame_count is None:
            raise RenderFailed("The rendered video could not be read.")
        checks, mismatches = graphics_render.check_probe(
            probe,
            width=plan.width,
            height=plan.height,
            fps=plan.fps,
            frames=plan.frames,
            transparent=plan.card,
        )
        metrics: dict[str, Any] = {
            "engine": ENGINE,
            "composition": COMPOSITION,
            "text_height_px": layout.text_height_px,
            "min_text_height_px": layout.min_text_height_px,
            "layout": evidence_clips.LAYOUT_SPLIT if plan.panel is not None else "full",
            "moves": len(plan.moves),
            "follow": layout.follow is not None,
            "zoom": round(layout.zoom, 4),
            "picture_bytes": pictures.base64_bytes,
            "context_sent": pictures.context is not None,
            "render_s": render_s,
            "job_s": round(time.monotonic() - started, 3),
            "size_bytes": video.stat().st_size,
            "frames": probe.frame_count,
            "width": probe.width,
            "height": probe.height,
            "fps": probe.fps,
            "codec": probe.codec_name,
            "pix_fmt": probe.pix_fmt,
            "checks": checks,
            "encoding": dict(
                graphics_render.CALLOUT_ENCODING if plan.card else graphics_render.ENCODING
            ),
            "versions": versions,
        }
        if mismatches:
            raise VideoMismatch(" ".join(mismatches), metrics)

        warning = evidence_clips.small_text_warning(layout)
        warnings = [warning] if warning is not None else []
        await phase_writer.note(job_id, phases.SAVING_GRAPHIC)
        temp = await storage.describe_temp(video)
        stored = await storage.save(temp, plan.project_id, extension)
        await _save(
            job_id,
            plan.clip_id,
            stored.relative_path,
            temp.sha256,
            probe.frame_count,
            metrics,
            warnings,
        )


@dataclass(frozen=True)
class _Partner:
    """The stored pictures of a follow-on clip's partner (CNT-002)."""

    image_path: str
    context_path: str | None


@dataclass(frozen=True)
class _Strip:
    """The stored strip of a web follow-on clip (CNT-005): this piece's screen is at `box` and the
    partner's at `partner_box`, as fractions of the strip."""

    path: str
    box: evidence_clip_layout.Box
    partner_box: evidence_clip_layout.Box


@dataclass(frozen=True)
class _Pictures:
    """The request's pictures, and where the context's crop sits in the world. Only for a
    follow-on clip (CNT-002): `partner` is the partner's own screenshot, and `partner_context`
    the lead clip's own context crop, at `partner_context_box` in this world."""

    image: dict[str, str]
    context: dict[str, str] | None
    context_box: evidence_clip_layout.Box | None
    base64_bytes: int
    partner: dict[str, str] | None = None
    partner_context: dict[str, str] | None = None
    partner_context_box: evidence_clip_layout.Box | None = None


def _request_input(pictures: _Pictures) -> dict[str, Any]:
    """The request's `input`: the partner's pictures are there only for a follow-on clip."""
    found: dict[str, Any] = {"image": pictures.image, "context": pictures.context}
    if pictures.partner is not None:
        found["partner"] = pictures.partner
        found["partner_context"] = pictures.partner_context
    return found


def _cut_context(
    storage: Storage,
    path: str,
    crop: evidence_clip_layout.Box,
    world: evidence_clip_layout.Box,
    limit: tuple[int, int],
) -> tuple[Image.Image, evidence_clip_layout.Box]:
    """The part of a stored context image that a crop box of the world covers, shrunk to fit
    `limit`, and the world box it covers."""
    with Image.open(storage.get_path(path)) as source:
        source.load()
        return _cut_picture(source, crop, world, limit)


def _cut_picture(
    source: Image.Image,
    crop: evidence_clip_layout.Box,
    world: evidence_clip_layout.Box,
    limit: tuple[int, int],
) -> tuple[Image.Image, evidence_clip_layout.Box]:
    """The part of a picture placed at `world` that a crop box of the world covers, shrunk to fit
    `limit`, and the world box it covers."""
    size = source.size
    pixels = evidence_clip_layout.context_crop_pixels(crop, world, size)
    box = evidence_clip_layout.world_box_of_pixels(pixels, world, size)
    cut = source.crop(pixels).convert("RGB")
    # `thumbnail` only ever shrinks.
    cut.thumbnail(limit)
    return cut, box


def _page_stack(
    storage: Storage,
    page_path: str,
    partner_path: str,
    page_box: evidence_clip_layout.Box,
    partner_page: evidence_clip_layout.Box,
) -> tuple[Image.Image, evidence_clip_layout.Box]:
    """Two neighbouring pages of one PDF (CNT-006) as one picture, from their stored page images,
    and its box in the world. This page keeps exactly the place and the pixel size its own clip
    gives it (`page_box`); the partner's page is put at its rows (`partner_page`), scaled to this
    page's width only when its image is not that wide already, and the rest is background."""
    with Image.open(storage.get_path(page_path)) as source:
        page = source.convert("RGB")
    with Image.open(storage.get_path(partner_path)) as source:
        partner = source.convert("RGB")
    unit_x = page_box[2] / page.width
    unit_y = page_box[3] / page.height
    partner_top = round((partner_page[1] - page_box[1]) / unit_y)
    partner_size = (page.width, max(1, round(partner_page[3] / unit_y)))
    if partner.size != partner_size:
        partner = partner.resize(partner_size, Image.Resampling.LANCZOS)
    first = min(0, partner_top)
    last = max(page.height, partner_top + partner_size[1])
    stack = Image.new("RGB", (page.width, last - first), evidence_clips.BACKGROUND)
    stack.paste(page, (0, -first))
    stack.paste(partner, (0, partner_top - first))
    box = (page_box[0], page_box[1] + first * unit_y, page.width * unit_x, (last - first) * unit_y)
    return stack, box


def _page_of(capture: Any) -> int | None:
    page = capture.get("page") if isinstance(capture, dict) else None
    return page if isinstance(page, int) and not isinstance(page, bool) and page > 0 else None


def _encode(data: bytes, mime: str) -> dict[str, str]:
    return {"mime": mime, "base64": base64.b64encode(data).decode("ascii")}


def _encode_picture(picture: Image.Image, fmt: str) -> dict[str, str]:
    buffer = io.BytesIO()
    if fmt == "JPEG":
        picture.save(buffer, "JPEG", quality=CONTEXT_JPEG_QUALITY)
        return _encode(buffer.getvalue(), "image/jpeg")
    picture.save(buffer, "PNG")
    return _encode(buffer.getvalue(), "image/png")


def _context_limit(
    plan: _Plan, layout: evidence_clip_layout.ClipPlan, crop: evidence_clip_layout.Box
) -> tuple[int, int]:
    """The largest size of the context's crop. A follow-on clip (CNT-002) keeps at most
    `CONTEXT_MAX_SCALE` context pixels for each output pixel of its widest camera, so a page it
    travels over stays sharp; any other clip fits the whole crop in that many times the output."""
    if layout.follow is None:
        return _plain_context_limit(plan)
    per_world_px = CONTEXT_MAX_SCALE * plan.width / layout.follow.widest
    return max(1, math.ceil(crop[2] * per_world_px)), max(1, math.ceil(crop[3] * per_world_px))


def _plain_context_limit(plan: _Plan) -> tuple[int, int]:
    return round(CONTEXT_MAX_SCALE * plan.width), round(CONTEXT_MAX_SCALE * plan.height)


def _prepare_pictures(
    storage: Storage,
    plan: _Plan,
    layout: evidence_clip_layout.ClipPlan,
    partner: _Partner | None = None,
    partner_page: evidence_clip_layout.Box | None = None,
) -> _Pictures:
    """Reads the stored screenshot, and cuts and shrinks the context image when the camera needs
    it. A follow-on clip also sends the partner's screenshot and the lead clip's own context crop,
    cut exactly as the lead clip cut it, and its own context is sent as a JPEG when a PNG would
    make the request too large. With `partner_page` (two pieces on neighbouring pages, CNT-006)
    the context is cut from the stack of both pages. Blocking: run it in a thread. Raises
    RenderFailed when the request would be too large and StorageError for a path that is not a
    stored file's.
    """
    image = _encode(storage.get_path(plan.image_path).read_bytes(), "image/png")
    partner_image: dict[str, str] | None = None
    partner_context: dict[str, str] | None = None
    partner_context_box: evidence_clip_layout.Box | None = None
    follow = layout.follow
    if partner is not None and follow is not None:
        partner_image = _encode(storage.get_path(partner.image_path).read_bytes(), "image/png")
        if (
            follow.partner_context_crop is not None
            and follow.partner_context is not None
            and partner.context_path is not None
        ):
            cut, box = _cut_context(
                storage,
                partner.context_path,
                follow.partner_context_crop,
                follow.partner_context,
                _plain_context_limit(plan),
            )
            partner_context = _encode_picture(cut, "PNG")
            partner_context_box = evidence_clip_layout.placed(box, follow.origin, follow.scale)
    fixed = sum(
        len(picture["base64"])
        for picture in (image, partner_image, partner_context)
        if picture is not None
    )
    context: dict[str, str] | None = None
    context_box: evidence_clip_layout.Box | None = None
    world = layout.geometry.context
    if layout.context_crop is not None and plan.context_path is not None and world is not None:
        limit = _context_limit(plan, layout, layout.context_crop)
        if partner_page is not None:
            page_geometry = evidence_clip_layout.geometry_of(plan.capture)
            if (
                partner is None
                or partner.context_path is None
                or page_geometry is None
                or page_geometry.context is None
            ):
                raise RenderFailed("A follow-on clip over two pages needs both pages' pictures.")
            stack, stack_box = _page_stack(
                storage,
                plan.context_path,
                partner.context_path,
                page_geometry.context,
                partner_page,
            )
            crop, context_box = _cut_picture(stack, layout.context_crop, stack_box, limit)
        else:
            crop, context_box = _cut_context(
                storage, plan.context_path, layout.context_crop, world, limit
            )
        context = _encode_picture(crop, "PNG")
        if follow is not None and fixed + len(context["base64"]) > MAX_PICTURES_BASE64_BYTES:
            context = _encode_picture(crop, "JPEG")
    total = fixed + (len(context["base64"]) if context is not None else 0)
    if total > MAX_PICTURES_BASE64_BYTES:
        raise RenderFailed(
            f"The pictures are too large to send to the motion service "
            f"({total // (1024 * 1024)} MB; the limit is "
            f"{MAX_PICTURES_BASE64_BYTES // (1024 * 1024)} MB)."
        )
    return _Pictures(
        image=image,
        context=context,
        context_box=context_box,
        base64_bytes=total,
        partner=partner_image,
        partner_context=partner_context,
        partner_context_box=partner_context_box,
    )


async def _plan(clip_id: int) -> _Plan:
    """Reads what the job draws. Raises RenderFailed."""
    async with SessionLocal() as session:
        clip = await session.get(EvidenceClip, clip_id)
        if clip is None:
            raise RenderFailed("The evidence clip this job was made for is gone.")
        item = await session.get(EvidenceItem, clip.item_id) if clip.item_id is not None else None
        if item is None:
            raise RenderFailed("The piece of evidence this clip shows is gone.")
        inputs = clip.inputs if isinstance(clip.inputs, dict) else {}
        accent = inputs.get("accent")
        frame: tuple[int, int] | None = None
        if clip.purpose == evidence_clips.PURPOSE_CARD:
            size = inputs.get("frame")
            if (
                not isinstance(size, list)
                or len(size) != 2
                or not all(isinstance(n, int) and not isinstance(n, bool) and n > 0 for n in size)
            ):
                raise RenderFailed("The evidence card does not say the frame it is laid on.")
            frame = (size[0], size[1])
        panel: tuple[int, int, int, int] | None = None
        if inputs.get("layout") == evidence_clips.LAYOUT_SPLIT:
            raw_panel = inputs.get("panel")
            if (
                not isinstance(raw_panel, list)
                or len(raw_panel) != 4
                or not all(
                    isinstance(n, int) and not isinstance(n, bool) and n >= 0 for n in raw_panel
                )
                or raw_panel[2] < 1
                or raw_panel[3] < 1
            ):
                raise RenderFailed("The split evidence shot does not say its panel.")
            panel = (raw_panel[0], raw_panel[1], raw_panel[2], raw_panel[3])
        moves = _moves(inputs.get("moves"), panel is not None)
        if not item.usable or not item.image_path:
            raise RenderFailed("The piece of evidence has no picture to draw.")
        partner, partner_capture, strip, follow_source = await _follow_partner(
            session, inputs, item, full=panel is None and frame is None
        )
        try:
            plan = _Plan(
                clip_id=clip.id,
                project_id=clip.project_id,
                width=int(inputs["width"]),
                height=int(inputs["height"]),
                fps=int(inputs["fps"]),
                frames=int(inputs["frames"]),
                accent=accent if isinstance(accent, str) else "",
                capture=item.capture,
                badge=evidence_clips.badge_of(item),
                image_path=item.image_path,
                context_path=strip.path if strip is not None else item.context_path,
                frame=frame,
                panel=panel,
                moves=moves,
                partner=partner,
                partner_capture=partner_capture,
                strip=strip,
                follow_source=follow_source,
            )
        except (KeyError, TypeError, ValueError):
            raise RenderFailed("The evidence clip does not say its size and length.") from None
        await session.commit()
    return plan


def _whole(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _moves(raw: object, split: bool) -> tuple[evidence_clip_layout.PanelMove, ...]:
    """The panel moves of a split clip (`inputs.moves`, TRN-004), or none. Their order and fit
    in the clip are checked when the clip is planned. Raises RenderFailed."""
    if raw is None:
        return ()
    layouts = (evidence_clip_layout.LAYOUT_SPLIT, evidence_clip_layout.LAYOUT_ALONE)
    if (
        not split
        or not isinstance(raw, list)
        or not raw
        or not all(
            isinstance(entry, dict)
            and _whole(entry.get("start_frame"))
            and _whole(entry.get("frames"))
            and entry["start_frame"] >= 0
            and entry["frames"] >= 0
            and entry.get("to") in layouts
            for entry in raw
        )
    ):
        raise RenderFailed("The split evidence clip does not say its moves.")
    return tuple(
        evidence_clip_layout.PanelMove(entry["start_frame"], entry["frames"], entry["to"])
        for entry in raw
    )


async def _follow_partner(
    session: AsyncSession, inputs: dict[str, Any], item: EvidenceItem, *, full: bool
) -> tuple[_Partner | None, Any, _Strip | None, str | None]:
    """The lead's piece of a follow-on clip (`inputs.follows`, CNT-003), the second of
    `item_ids`, as its pictures and its capture, for two web pieces their strip (CNT-005), and
    the source; `(None, None, None, None)` for any other clip. Only a full screen clip of two
    pieces of one PDF page, of two PDF pieces on neighbouring pages with both page pictures
    (CNT-006), or of two web pieces with a strip, continues another. Raises RenderFailed."""
    follows = inputs.get("follows")
    if follows is None:
        return None, None, None, None
    item_ids = inputs.get("item_ids")
    source = follows.get("source") if isinstance(follows, dict) else None
    if (
        not full
        or not isinstance(follows, dict)
        or source not in evidence_continuity.SOURCES
        or not isinstance(follows.get("lead_shot_id"), str)
        or not isinstance(follows.get("partner_item_key"), str)
        or not isinstance(item_ids, list)
        or len(item_ids) != 2
        or not _whole(item_ids[1])
    ):
        raise RenderFailed("The follow-on clip does not say which piece it continues.")
    partner = await session.get(EvidenceItem, item_ids[1])
    if partner is None or partner.item_key != follows["partner_item_key"]:
        raise RenderFailed("The piece this follow-on clip continues is gone.")
    if source == evidence_continuity.PDF_PAGE:
        kind, what = "pdf", "two pieces of one PDF page"
    elif source == evidence_continuity.PDF_PAGES:
        kind, what = "pdf", "two pieces of neighbouring pages of one PDF"
    else:
        kind, what = "web", "two pieces of one web page"
    if item.kind != kind or partner.kind != kind or not partner.usable or not partner.image_path:
        raise RenderFailed(f"A follow-on clip needs {what} with their pictures.")
    if source == evidence_continuity.PDF_PAGES and (
        not item.context_path or not partner.context_path
    ):
        raise RenderFailed(f"A follow-on clip needs {what} with their pictures.")
    strip = None
    if source == evidence_continuity.WEB_STRIP:
        strip = await _follow_strip(session, item, partner, follows.get("strip"))
    return _Partner(partner.image_path, partner.context_path), partner.capture, strip, source


async def _follow_strip(
    session: AsyncSession, item: EvidenceItem, partner: EvidenceItem, sha256: object
) -> _Strip:
    """The stored strip of two web pieces (CNT-005), stored with either of them, whose file has
    this SHA-256, seen from `item`. Raises RenderFailed."""
    if not isinstance(sha256, str):
        raise RenderFailed("The follow-on clip does not say which strip it moves over.")
    statement = (
        select(EvidenceStrip)
        .where(
            EvidenceStrip.sha256 == sha256,
            or_(
                and_(EvidenceStrip.item_id == item.id, EvidenceStrip.partner_item_id == partner.id),
                and_(EvidenceStrip.item_id == partner.id, EvidenceStrip.partner_item_id == item.id),
            ),
        )
        .order_by(EvidenceStrip.id)
        .limit(1)
    )
    row = (await session.execute(statement)).scalars().first()
    found = evidence_clips.strip_of(row, partner.item_key) if row is not None else None
    if row is None or found is None:
        raise RenderFailed(
            "The strip this follow-on clip moves over is gone. Import the round again, then "
            "plan the shots again."
        )
    if row.item_id == item.id:
        return _Strip(row.path, found.box, found.partner_box)
    return _Strip(row.path, found.partner_box, found.box)


def _follow_layout(
    plan: _Plan, geometry: evidence_clip_layout.Geometry
) -> tuple[evidence_clip_layout.ClipPlan, evidence_clip_layout.Box | None]:
    """The plan of a follow-on clip (CNT-002): from the lead's last picture over the page (or the
    web strip, CNT-005, or the stack of two neighbouring pages, CNT-006) to this quote, and the
    partner's page in this world for a stack (else None). Raises RenderFailed when the two pieces
    no longer fit it."""
    partner = evidence_clip_layout.geometry_of(plan.partner_capture)
    if plan.strip is not None:
        placement = evidence_clip_layout.web_strip_placement(
            plan.partner_capture, plan.capture, plan.strip.box, plan.strip.partner_box
        )
        surface = "strip"
        unplaced = "The two pieces of this follow-on clip do not fit their strip any more."
    elif plan.follow_source == evidence_continuity.PDF_PAGES:
        placement = evidence_clip_layout.pdf_pages_placement(plan.partner_capture, plan.capture)
        surface = "pages"
        unplaced = (
            "The two pieces of this follow-on clip are not crops of neighbouring pages any more."
        )
    else:
        placement = evidence_clip_layout.pdf_page_placement(plan.partner_capture, plan.capture)
        surface = "page"
        unplaced = "The two pieces of this follow-on clip are not crops of one page any more."
    if partner is None or placement is None:
        raise RenderFailed(f"{unplaced} Plan the shots again.")
    try:
        layout = evidence_clip_layout.follow_plan(
            geometry, partner, placement, plan.width, plan.height, plan.fps, plan.frames
        )
    except ValueError as exc:
        raise RenderFailed(str(exc)) from None
    if layout is None:
        raise RenderFailed(
            f"The move to this quote would leave the {surface}. Plan the shots again."
        )
    return layout, placement.partner_page


# --- A sound bite clip (SB-009) ---------------------------------------------------------------

OVERLAY_ENGINE: Final = "soundbite_overlay"
OVERLAY_COMPOSITION: Final = "SoundbiteOverlay"


@dataclass
class _BitePlan:
    """What one job makes of a sound bite: the owner's cut of the downloaded video at the output
    size, with the lower third and the credit over it. `purpose` is `soundbite` (the clip the
    render plays: a MOV with PCM sound) or `preview` (the review's copy: an MP4 a browser plays)."""

    clip_id: int
    project_id: int
    purpose: str
    width: int
    height: int
    fps: int
    frames: int
    accent: str
    video_path: str
    in_s: float
    out_s: float
    speaker: str
    role: str
    venue: str
    recorded: str
    channel: object
    first_word: int
    last_word: int
    heard: list[tuple[str, float, float]]


async def _soundbite_plan(clip_id: int) -> _BitePlan | None:
    """Reads what the job makes when the clip shows a `video` piece, or None for any other clip.
    Raises RenderFailed for a sound bite clip whose record is not complete."""
    async with SessionLocal() as session:
        clip = await session.get(EvidenceClip, clip_id)
        if clip is None:
            raise RenderFailed("The evidence clip this job was made for is gone.")
        item = await session.get(EvidenceItem, clip.item_id) if clip.item_id is not None else None
        if item is None:
            raise RenderFailed("The piece of evidence this clip shows is gone.")
        await session.commit()
        if item.kind != "video":
            return None
        inputs = clip.inputs if isinstance(clip.inputs, dict) else {}
        if not item.video_path:
            raise RenderFailed("The sound bite clip has no video file.")
        accent = inputs.get("accent")
        try:
            return _BitePlan(
                clip_id=clip.id,
                project_id=clip.project_id,
                purpose=clip.purpose,
                width=int(inputs["width"]),
                height=int(inputs["height"]),
                fps=int(inputs["fps"]),
                frames=int(inputs["frames"]),
                accent=accent if isinstance(accent, str) else "",
                video_path=item.video_path,
                in_s=float(inputs["in_s"]),
                out_s=float(inputs["out_s"]),
                speaker=str(inputs["speaker"]),
                role=str(inputs["role"]),
                venue=str(inputs["venue"]),
                recorded=str(inputs["recorded"]),
                channel=inputs.get("channel"),
                first_word=int(inputs["first_word"]),
                last_word=int(inputs["last_word"]),
                heard=[
                    (word.text, word.start, word.end)
                    for word in soundbite_clips.words_of(item.heard_words)
                ],
            )
        except (KeyError, TypeError, ValueError):
            raise RenderFailed("The sound bite clip does not say its cut and its size.") from None


async def _render_soundbite(
    job_id: int,
    plan: _BitePlan,
    storage: Storage,
    temp_paths: list[Path],
    started: float,
) -> None:
    """Makes the clip: the motion service draws the overlay (a transparent ProRes clip), then
    ffmpeg cuts the video window at the cut's start, frames the picture, lays the overlay over it
    and writes the file. The sound is the cut's own, unchanged."""
    if plan.frames < 2 or plan.out_s <= plan.in_s:
        raise RenderFailed("The sound bite clip has no length.")
    source = storage.get_path(plan.video_path)
    probe = await ffmpeg.probe_video(source)
    if probe is None or probe.width is None or probe.height is None:
        raise RenderFailed("The downloaded video could not be read.")
    if probe.audio is None:
        raise RenderFailed("The downloaded video has no sound, so it cannot be a sound bite.")
    framing = soundbite_render.framing_for((probe.width, probe.height), (plan.width, plan.height))

    name, detail = soundbite_render.lower_third_lines(
        {"speaker": plan.speaker, "role": plan.role, "venue": plan.venue, "recorded": plan.recorded}
    )
    credit = soundbite_render.credit_text(plan.channel)
    safe, caption = evidence_clip_layout.safe_and_caption(plan.width, plan.height)
    resolved = soundbite_render.overlay_resolved(
        width=plan.width,
        height=plan.height,
        fps=plan.fps,
        accent=plan.accent,
        fonts=graphics_lab.FONTS,
        safe=safe,
        caption=caption,
        name=name,
        detail=detail,
        credit=credit,
        last_word_start_s=soundbite_render.last_word_start(plan.heard, plan.last_word, plan.in_s),
    )
    warnings: list[dict[str, str]] = []
    if resolved["lower_third"] is None:
        warnings.append(
            {
                "code": "no_lower_third",
                "message": "The clip is too short for a lower third, so it has none.",
            }
        )
    overlay: Path | None = None
    versions: dict[str, Any] = {}
    render_s: float | None = None
    if resolved["lower_third"] is not None or resolved["credit"] is not None:
        async with SessionLocal() as session:
            base_url = await settings_service.get_str(session, settings_service.MOTION_URL_KEY)
        health = await motion_renderer.health(base_url)
        versions = {"remotion": health.get("remotion"), "chrome": health.get("chrome")}
        await phase_writer.note(job_id, phases.PREPARING_EVIDENCE)
        overlay = storage.new_temp_path("mov")
        temp_paths.append(overlay)
        body = graphics_render.render_body(
            OVERLAY_ENGINE,
            width=plan.width,
            height=plan.height,
            fps=plan.fps,
            frames=plan.frames,
            resolved=resolved,
            input=None,
            code=None,
            encoding=graphics_render.CALLOUT_ENCODING,
        )
        render_s = await motion_draw.draw_in_motion(job_id, base_url, body, overlay)
        drawn = await ffmpeg.probe_video(overlay)
        if drawn is None or drawn.frame_count is None:
            raise RenderFailed("The rendered overlay could not be read.")
        _, overlay_problems = graphics_render.check_probe(
            drawn,
            width=plan.width,
            height=plan.height,
            fps=plan.fps,
            frames=plan.frames,
            transparent=True,
        )
        if overlay_problems:
            raise RenderFailed(" ".join(overlay_problems))

    for_browser = plan.purpose == evidence_clips.PURPOSE_PREVIEW
    extension = "mp4" if for_browser else "mov"
    video = storage.new_temp_path(extension)
    temp_paths.append(video)
    graph = soundbite_render.compose_graph(
        framing,
        width=plan.width,
        height=plan.height,
        fps=plan.fps,
        frames=plan.frames,
        audio_s=plan.out_s - plan.in_s,
        channel_filters=render_commands.stereo_filters(probe.audio.channels),
        with_overlay=overlay is not None,
    )
    await phase_writer.note(job_id, phases.CHECKING_GRAPHIC)
    await run_ffmpeg(
        render_commands.soundbite_clip_args(
            source,
            overlay,
            video,
            start_s=plan.in_s,
            graph=graph,
            frames=plan.frames,
            fps=plan.fps,
            for_browser=for_browser,
        ),
        TRIM_TIMEOUT_S,
        "cutting the sound bite clip",
    )
    made = await ffmpeg.probe_video(video)
    if made is None or made.frame_count is None:
        raise RenderFailed("The sound bite clip could not be read after it was made.")
    checks, mismatches = graphics_render.check_probe(
        made, width=plan.width, height=plan.height, fps=plan.fps, frames=plan.frames
    )
    if made.audio is None:
        mismatches.append("The sound bite clip has no sound.")
    lufs = await ffmpeg.measure_loudness(
        video, pre_filters=render_commands.stereo_filters(made.audio.channels if made.audio else 2)
    )
    metrics: dict[str, Any] = {
        "engine": OVERLAY_ENGINE,
        "composition": OVERLAY_COMPOSITION,
        "framing": framing.kind,
        "source_px": [probe.width, probe.height],
        "lower_third": resolved["lower_third"] is not None,
        "credit": resolved["credit"] is not None,
        "speech_lufs": None if lufs is None else round(lufs, 1),
        "render_s": render_s,
        "job_s": round(time.monotonic() - started, 3),
        "size_bytes": video.stat().st_size,
        "frames": made.frame_count,
        "width": made.width,
        "height": made.height,
        "fps": made.fps,
        "codec": made.codec_name,
        "pix_fmt": made.pix_fmt,
        "checks": checks,
        "versions": versions,
    }
    if mismatches:
        raise VideoMismatch(" ".join(mismatches), metrics)
    await phase_writer.note(job_id, phases.SAVING_GRAPHIC)
    temp = await storage.describe_temp(video)
    stored = await storage.save(temp, plan.project_id, extension)
    await _save(
        job_id, plan.clip_id, stored.relative_path, temp.sha256, made.frame_count, metrics, warnings
    )


async def _save(
    job_id: int,
    clip_id: int,
    path: str,
    sha256: str,
    frame_count: int,
    metrics: dict[str, Any],
    warnings: list[dict[str, str]],
) -> None:
    """Saves the video on the clip and finishes the job in one transaction."""
    async with SessionLocal() as session:
        clip = await session.get(EvidenceClip, clip_id)
        if clip is None:
            await session.rollback()
            _logger.warning("job %d: video stored but the clip is gone: %s", job_id, path)
            return
        clip.media_path = path
        clip.sha256 = sha256
        clip.frame_count = frame_count
        clip.metrics = metrics
        clip.warnings = warnings
        clip.last_error = None
        output = {
            "path": path,
            "size_bytes": metrics["size_bytes"],
            "metrics": metrics,
            "warnings": warnings,
            "evidence_clip_id": clip_id,
        }
        if not await store.finish_job(session, job_id, output):
            await session.rollback()
            # Stored files are never deleted here.
            _logger.warning("job %d: video stored but the job is gone: %s", job_id, path)
            return
        await session.commit()
    _logger.info("job %d: evidence clip rendered (%d frames)", job_id, frame_count)


async def _fail(
    job_id: int, clip_id: int | None, message: str, *, metrics: dict[str, Any] | None = None
) -> None:
    """Fails the job and puts the message on the clip, so the review screen shows it. A job that
    was cancelled meanwhile leaves the clip alone."""
    async with SessionLocal() as session:
        job = await store.get_job(session, job_id)
        clip = await session.get(EvidenceClip, clip_id) if clip_id is not None else None
        if job is not None and job.status == "running" and clip is not None:
            if metrics is not None:
                clip.metrics = metrics
            clip.last_error = message[: store.ERROR_MAX_CHARS]
        await store.fail_job(session, job_id, message)
