"""`draw`: a picture of a page or PDF piece with its focus drawn on it, to see by eye that a
figure box holds the whole chart (or that the focus lines sit on the words). Written under the
system temporary folder, never in the round.
"""

from __future__ import annotations

import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

from ..rounds import capture_file
from . import FOCUS_FIGURE
from .rounds import FootageRound, Refused

DEBUG_FOLDER = "vision-footage-debug"
# The picture written is at most this wide, so the file reading tool shows it whole.
MAX_WIDTH_PX = 1600


def draw_focus(rnd: FootageRound, mark_id: str, piece_id: str) -> Path:
    """Write `<round>-<mark>-<piece>.png`: the piece's picture with its focus in red (a figure box
    as an outline, text lines filled). Returns the path."""
    result = rnd.load_result(mark_id)
    piece = next((p for p in (result["pieces"] if result else []) if p.get("id") == piece_id), None)
    if piece is None:
        raise Refused(f"Mark {mark_id} has no piece {piece_id}.")
    if piece.get("kind") not in ("page", "pdf"):
        raise Refused(
            f"Piece {piece_id} is a {piece.get('kind')}: only a page or a PDF has a focus."
        )
    capture = piece.get("capture") or {}
    folder = rnd.mark_dir(mark_id, create=False)
    try:
        image_path = capture_file(folder, capture.get("image"), root=rnd.root)
    except ValueError as error:
        raise Refused(f"The picture cannot be drawn: {error}.") from error

    with Image.open(image_path) as source:
        image = source.convert("RGBA")
    if image.width > MAX_WIDTH_PX:
        scale = MAX_WIDTH_PX / image.width
        image = image.resize((MAX_WIDTH_PX, max(1, round(image.height * scale))))
    width, height = image.size
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    painter = ImageDraw.Draw(overlay)
    figure = capture.get("focus_kind") == FOCUS_FIGURE
    line = max(3, round(min(width, height) / 150))
    for x, y, w, h in capture.get("focus_rects") or []:
        box = (x * width, y * height, (x + w) * width, (y + h) * height)
        if figure:
            painter.rectangle(box, outline=(255, 0, 0, 255), width=line)
        else:
            painter.rectangle(box, fill=(255, 220, 0, 70), outline=(255, 0, 0, 255), width=2)

    out_dir = Path(tempfile.gettempdir()) / DEBUG_FOLDER
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / f"{rnd.round_id}-{mark_id}-{piece_id}.png"
    Image.alpha_composite(image, overlay).convert("RGB").save(path)
    return path
