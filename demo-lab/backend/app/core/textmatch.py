"""Finding a passage in a document's text, whatever its spacing
(Demo_lab_mvp_implementation_phases.md §4.12, CL-003).

A passage (CUAD's clause text, later a model's quote) is looked for in a text whose spaces, line
breaks, quote marks and ligatures may differ from the passage's. Both are normalised one character
at a time, and every normalised character keeps a pointer back to where it came from: a
`(page, char index)` in a PDF, or an offset in a plain text. A match is then turned back into
boxes on a page, or a span of the text.

Spaces are dropped altogether, not only collapsed: PDF text often breaks words across lines or
runs words together, and on the 100 CUAD contracts this finds 9 more passages. CUAD joins pieces
that are far apart with `<omitted>`, so each piece is looked for on its own. A piece that is not
found whole is looked for by its first `PREFIX_CHARS` characters (a page header in the middle of
a long clause, for example), and the match then counts as not exact.

Family-neutral: no knowledge of contracts here.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass

# How many normalised characters of a piece are looked for when the whole piece is not found.
PREFIX_CHARS = 60

_OMITTED = re.compile(r"<omitted>", re.IGNORECASE)

_REPLACE = {
    "‘": "'",
    "’": "'",
    "‚": "'",
    "‛": "'",
    "′": "'",
    "“": '"',
    "”": '"',
    "„": '"',
    "‟": '"',
    "″": '"',
    "‐": "-",
    "‑": "-",
    "‒": "-",
    "–": "-",
    "—": "-",
    "―": "-",
    "−": "-",
    "ﬀ": "ff",
    "ﬁ": "fi",
    "ﬂ": "fl",
    "ﬃ": "ffi",
    "ﬄ": "ffl",
    "…": "...",
}
# Dropped: soft hyphens (pdfium gives \x02 for a hyphen at a line end), zero-width characters,
# the byte order mark and NUL.
_DROP = frozenset("\x00\x02­​‌‍⁠﻿")


def normalise_char(char: str) -> str:
    """The normalised form of one character: often itself in lower case, sometimes nothing
    (spaces, soft hyphens) or several characters (ligatures).
    """
    if char in _DROP or char.isspace():
        return ""
    return _REPLACE.get(char, char).lower()


def normalise(text: str) -> str:
    return "".join(normalise_char(char) for char in text)


@dataclass(frozen=True)
class IndexedText[P]:
    """A normalised text, and for each of its characters where it came from."""

    text: str
    pointers: tuple[P, ...]

    @classmethod
    def build(cls, chars: Iterable[tuple[str, P]]) -> IndexedText[P]:
        parts: list[str] = []
        pointers: list[P] = []
        for char, pointer in chars:
            normal = normalise_char(char)
            if normal:
                parts.append(normal)
                pointers.extend([pointer] * len(normal))
        return cls("".join(parts), tuple(pointers))

    def pointers_of(self, span: tuple[int, int]) -> tuple[P, ...]:
        start, end = span
        return self.pointers[start:end]


@dataclass(frozen=True)
class Match:
    """Where a passage was found, as spans of the normalised text (start, end), in the order of
    the passage's pieces. `exact` is true when every piece was found whole.
    """

    spans: tuple[tuple[int, int], ...]
    exact: bool
    pieces_found: int
    pieces_total: int


def index_text(text: str) -> IndexedText[int]:
    """A plain text, each character pointing to its offset."""
    return IndexedText.build((char, offset) for offset, char in enumerate(text))


def pieces(text: str) -> list[str]:
    """The passage's pieces, split on CUAD's `<omitted>`, normalised, empty ones dropped."""
    return [normal for piece in _OMITTED.split(text) if (normal := normalise(piece))]


def find[P](indexed: IndexedText[P], text: str) -> Match | None:
    """Looks for each piece of `text`: whole first, then by its start. The first occurrence
    is used. None when no piece is found at all.
    """
    wanted = pieces(text)
    spans: list[tuple[int, int]] = []
    whole = 0
    for piece in wanted:
        at = indexed.text.find(piece)
        if at >= 0:
            spans.append((at, at + len(piece)))
            whole += 1
            continue
        if len(piece) > PREFIX_CHARS:
            prefix = piece[:PREFIX_CHARS]
            at = indexed.text.find(prefix)
            if at >= 0:
                spans.append((at, at + len(prefix)))
    if not spans:
        return None
    return Match(
        spans=tuple(spans),
        exact=whole == len(wanted),
        pieces_found=len(spans),
        pieces_total=len(wanted),
    )


def text_spans(indexed: IndexedText[int], match: Match) -> list[tuple[int, int]]:
    """A match in a plain text as offsets (start, end) in the original text, sorted, with
    overlapping spans joined.
    """
    found: list[tuple[int, int]] = []
    for span in match.spans:
        pointers = indexed.pointers_of(span)
        if pointers:
            found.append((pointers[0], pointers[-1] + 1))
    found.sort()
    joined: list[tuple[int, int]] = []
    for start, end in found:
        if joined and start <= joined[-1][1]:
            joined[-1] = (joined[-1][0], max(end, joined[-1][1]))
        else:
            joined.append((start, end))
    return joined
