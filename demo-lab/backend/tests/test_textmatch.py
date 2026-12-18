"""Finding passages whatever their spacing (app/core/textmatch.py)."""

from __future__ import annotations

from app.core.textmatch import (
    PREFIX_CHARS,
    IndexedText,
    find,
    index_text,
    normalise,
    pieces,
    text_spans,
)


def test_normalise_drops_spaces_and_evens_out_marks() -> None:
    assert normalise("The  Parties’\n“Term”") == 'theparties\'"term"'
    assert normalise("deﬁned – beneﬁt") == "defined-benefit"
    assert normalise("soft\x02hy­phen") == "softhyphen"


def test_pieces_split_on_omitted() -> None:
    assert pieces("First part<omitted>Second  part<omitted> ") == ["firstpart", "secondpart"]
    assert pieces("   ") == []


def test_a_passage_is_found_across_line_breaks_and_quotes() -> None:
    text = "Intro.\nThe parties' rights continue\r\nuntil the end of the Term."
    indexed = index_text(text)
    match = find(indexed, "The parties’ rights continue until the end")
    assert match is not None and match.exact
    [(start, end)] = text_spans(indexed, match)
    assert text[start:end] == "The parties' rights continue\r\nuntil the end"


def test_each_omitted_piece_is_found_on_its_own() -> None:
    text = "Alpha one. Middle text. Beta two."
    indexed = index_text(text)
    match = find(indexed, "Alpha one<omitted>Beta two")
    assert match is not None and match.exact
    assert match.pieces_found == match.pieces_total == 2
    assert [text[s:e] for s, e in text_spans(indexed, match)] == ["Alpha one", "Beta two"]


def test_a_piece_not_found_whole_is_found_by_its_start() -> None:
    start = "x" * PREFIX_CHARS
    indexed = index_text(f"{start} PAGE 3 rest of the clause")
    match = find(indexed, f"{start} rest of the clause")
    assert match is not None
    assert not match.exact
    [(s, e)] = text_spans(indexed, match)
    assert e - s == PREFIX_CHARS


def test_a_short_piece_has_no_prefix_fallback() -> None:
    assert find(index_text("abc def"), "abc xyz") is None


def test_part_of_a_passage_is_not_exact() -> None:
    match = find(index_text("Alpha one."), "Alpha one<omitted>Gamma three")
    assert match is not None
    assert not match.exact
    assert (match.pieces_found, match.pieces_total) == (1, 2)


def test_nothing_found() -> None:
    assert find(index_text("Some text."), "not there") is None
    assert find(index_text("Some text."), "") is None
    assert find(index_text(""), "text") is None


def test_pointers_follow_expanded_characters() -> None:
    indexed = IndexedText.build([("ﬁ", 7), (" ", 8), ("x", 9)])
    assert indexed.text == "fix"
    assert indexed.pointers == (7, 7, 9)


def test_overlapping_spans_are_joined() -> None:
    text = "one two three"
    indexed = index_text(text)
    match = find(indexed, "one two<omitted>two three")
    assert match is not None
    assert text_spans(indexed, match) == [(0, len(text))]
