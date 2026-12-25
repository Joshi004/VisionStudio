"""The figure focus of a page or a PDF page: one box around a chart, a table or a picture.

A figure is found from words that name it (its title, caption or a label in the page's text):
- on a web page, `FIND_FIGURE_JS` climbs from those words to the nearest chart-like element
  (`figure`, `img`, `picture`, `svg`, `canvas`, `table`, `video`, `[role=img]`);
- anywhere, the researcher may give the box by hand with `--region L,T,R,B`, fractions of the
  picture the tool captures (after looking at that picture).

The words always stay in `focus_text`, so the focus can be checked against the page's text like a
text focus. Pure helpers here; the captures are in `page.py` and `pdf_page.py`.
"""

from __future__ import annotations

from collections.abc import Sequence

from ..geometry import Rect
from . import (
    FIGURE_CAPTION_REACH,
    FIGURE_MIN_AREA,
    FIGURE_MIN_H_PX,
    FIGURE_MIN_W_PX,
    FIGURE_SEARCH_DEPTH,
)
from .rounds import Refused

# The nearest chart-like element to the text at code point `start` (see `web._JS_COLLECT`), as
# viewport pixels, or null. Each parent of the words' element is tried in turn, up to the depth
# given: the parent itself when it is a `figure` or a `table`, else the chart-like element inside
# it whose box is nearest (above or below) to the words.
FIND_FIGURE_JS = f"""
([start]) => {{
  const hit = window.__vecNodes.find((n) => start >= n.cpStart && start < n.cpStart + n.cpLen);
  if (!hit || !hit.node.parentElement) return null;
  const selector = 'figure, img, picture, svg, canvas, table, video, [role="img"]';
  const big = (el) => {{
    const r = el.getBoundingClientRect();
    return r.width >= {FIGURE_MIN_W_PX} && r.height >= {FIGURE_MIN_H_PX} ? r : null;
  }};
  const words = hit.node.parentElement.getBoundingClientRect();
  const gap = (r) => Math.max(0, r.top - words.bottom, words.top - r.bottom);
  const box = (el, r) => ({{ x: r.left, y: r.top, w: r.width, h: r.height,
                             tag: el.tagName.toLowerCase() }});
  let el = hit.node.parentElement;
  for (let depth = 0; el && el !== document.body && depth < {FIGURE_SEARCH_DEPTH}; depth += 1) {{
    if (el.matches('figure, table')) {{
      const own = big(el);
      if (own) return box(el, own);
    }}
    let best = null;
    for (const candidate of el.querySelectorAll(selector)) {{
      if (candidate.contains(hit.node)) continue;
      const r = big(candidate);
      if (!r) continue;
      if (!best || gap(r) < gap(best.r)) best = {{ el: candidate, r }};
    }}
    if (best) return box(best.el, best.r);
    el = el.parentElement;
  }}
  return null;
}}
"""


def parse_region(text: str) -> tuple[float, float, float, float]:
    """`L,T,R,B` as fractions of the picture: left, top, right and bottom edges."""
    parts = [part.strip() for part in text.split(",")]
    if len(parts) != 4:
        raise Refused("--region is four numbers: L,T,R,B (for example 0.05,0.31,0.95,0.58).")
    try:
        left, top, right, bottom = (float(part) for part in parts)
    except ValueError as error:
        raise Refused("--region is four numbers from 0 to 1: L,T,R,B.") from error
    if not all(0.0 <= value <= 1.0 for value in (left, top, right, bottom)):
        raise Refused("--region values are fractions of the picture, from 0 to 1.")
    if right <= left or bottom <= top:
        raise Refused("--region needs L < R and T < B (left, top, right, bottom).")
    check_area((right - left) * (bottom - top))
    return left, top, right, bottom


def check_area(share: float) -> None:
    if share < FIGURE_MIN_AREA:
        raise Refused(
            f"The figure box covers {share:.1%} of the picture, under the "
            f"{FIGURE_MIN_AREA:.0%} a chart needs. Give a box around the whole chart."
        )


def region_rect(region: tuple[float, float, float, float], width: float, height: float) -> Rect:
    """A region as a rectangle in the units of a picture `width` x `height`."""
    left, top, right, bottom = region
    return (left * width, top * height, (right - left) * width, (bottom - top) * height)


def union(rects: Sequence[Rect]) -> Rect:
    left = min(r[0] for r in rects)
    top = min(r[1] for r in rects)
    right = max(r[0] + r[2] for r in rects)
    bottom = max(r[1] + r[3] for r in rects)
    return (left, top, right - left, bottom - top)


def with_caption(figure: Rect, caption: Sequence[Rect]) -> Rect:
    """The figure's box, grown to take in its caption lines when they are close to it (a title
    just above, a source line just below). Lines further away are left out."""
    _, top, _, height = figure
    reach = FIGURE_CAPTION_REACH * height
    near = [
        line
        for line in caption
        if line[1] + line[3] >= top - reach and line[1] <= top + height + reach
    ]
    return union([figure, *near]) if near else figure


def clip_to(rect: Rect, width: float, height: float) -> Rect:
    """A rectangle cut to the picture `width` x `height`."""
    left = max(0.0, rect[0])
    top = max(0.0, rect[1])
    right = min(width, rect[0] + rect[2])
    bottom = min(height, rect[1] + rect[3])
    if right <= left or bottom <= top:
        raise Refused("The figure lies outside the captured picture.")
    return (left, top, right - left, bottom - top)
