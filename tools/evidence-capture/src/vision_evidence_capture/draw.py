"""`draw`: a debug picture with the rectangles drawn over the screenshot, to see by eye that they
sit on the quote. Written under the system temporary folder, never in the round.
"""

from __future__ import annotations

import tempfile
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw

from .rounds import EVIDENCE_ID, Refused, Round, capture_file

DEBUG_FOLDER = "vision-evidence-debug"


def draw_debug(rnd: Round, claim_id: str, evidence_id: str) -> list[Path]:
    """Write `<round>-<claim>-<evidence>.png` (the rectangles on the image), when there is a
    context image `...-context.png` (the image's place in it), and for each strip
    `...-strip-<partner>.png` (both screens and quotes in it). Returns the paths.
    """
    result = rnd.load_result(claim_id)
    item = next(
        (e for e in (result["evidence"] if result else []) if e.get("id") == evidence_id), None
    )
    if item is None:
        raise Refused(f"Claim {claim_id} has no evidence {evidence_id}.")
    if item.get("kind") == "video":
        raise Refused(f"Evidence {evidence_id} is a video: it has no rectangles to draw.")
    capture = item.get("capture") or {}
    folder = rnd.claim_dir(claim_id, create=False)
    try:
        image_path = capture_file(folder, capture.get("image"), root=rnd.root)
    except ValueError as error:
        raise Refused(f"The image cannot be drawn: {error}.") from error

    out_dir = Path(tempfile.gettempdir()) / DEBUG_FOLDER
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = f"{rnd.round_id}-{claim_id}-{evidence_id}"
    written: list[Path] = []

    with Image.open(image_path) as source:
        image = source.convert("RGBA")
    width, height = image.size
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    painter = ImageDraw.Draw(overlay)
    line = max(2, round(min(width, height) / 300))
    for x, y, w, h in capture.get("rects") or []:
        box = (x * width, y * height, (x + w) * width, (y + h) * height)
        painter.rectangle(box, fill=(255, 220, 0, 70), outline=(255, 0, 0, 255), width=line)
    path = out_dir / f"{stem}.png"
    Image.alpha_composite(image, overlay).convert("RGB").save(path)
    written.append(path)

    context_name = capture.get("context_image")
    box = capture.get("context_box")
    if context_name and box:
        try:
            context_path = capture_file(folder, context_name, root=rnd.root)
        except ValueError as error:
            raise Refused(f"The context image cannot be drawn: {error}.") from error
        with Image.open(context_path) as source:
            context = source.convert("RGB")
        cw, ch = context.size
        painter = ImageDraw.Draw(context)
        painter.rectangle(
            (box[0] * cw, box[1] * ch, (box[0] + box[2]) * cw, (box[1] + box[3]) * ch),
            outline=(255, 0, 0),
            width=max(3, round(min(cw, ch) / 200)),
        )
        context_out = out_dir / f"{stem}-context.png"
        context.save(context_out)
        written.append(context_out)

    others = {e.get("id"): e for e in result["evidence"] if isinstance(e, dict)}
    for strip in capture.get("strips") or []:
        written.append(_draw_strip(rnd, folder, out_dir, stem, capture, strip, others))
    return written


def _draw_strip(
    rnd: Round,
    folder: Path,
    out_dir: Path,
    stem: str,
    capture: dict[str, Any],
    strip: dict[str, Any],
    others: dict[Any, dict[str, Any]],
) -> Path:
    """`...-strip-<partner>.png`: the strip with this piece's screen and quote in red, and the
    partner's screen in blue, with its quote when the partner is still in the claim.
    """
    partner_id = strip.get("partner") if isinstance(strip, dict) else None
    if not isinstance(partner_id, str) or not EVIDENCE_ID.match(partner_id):
        raise Refused("A strip has no valid partner, so it cannot be drawn.")
    try:
        strip_path = capture_file(folder, strip.get("image"), root=rnd.root)
    except ValueError as error:
        raise Refused(f"The strip with {partner_id} cannot be drawn: {error}.") from error
    with Image.open(strip_path) as source:
        picture = source.convert("RGBA")
    width, height = picture.size
    overlay = Image.new("RGBA", picture.size, (0, 0, 0, 0))
    painter = ImageDraw.Draw(overlay)
    line = max(3, round(width / 300))
    partner = others.get(partner_id) or {}
    partner_rects = (partner.get("capture") or {}).get("rects") or []
    for box, rects, colour in (
        (strip.get("box"), capture.get("rects") or [], (255, 0, 0, 255)),
        (strip.get("partner_box"), partner_rects, (0, 90, 255, 255)),
    ):
        if not box:
            continue
        bx, by, bw, bh = box[0] * width, box[1] * height, box[2] * width, box[3] * height
        painter.rectangle((bx, by, bx + bw, by + bh), outline=colour, width=line)
        for x, y, w, h in rects:
            painter.rectangle(
                (bx + x * bw, by + y * bh, bx + (x + w) * bw, by + (y + h) * bh),
                fill=(255, 220, 0, 70),
                outline=colour,
                width=max(2, line // 2),
            )
    path = out_dir / f"{stem}-strip-{partner_id}.png"
    Image.alpha_composite(picture, overlay).convert("RGB").save(path)
    return path
