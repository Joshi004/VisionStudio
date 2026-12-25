"""Graphic suggestions: words of the story the owner would like to see as a graphic.

Only a continuous explainer with graphics on has them. A suggestion is drawn over the shots under
its words (`Graphic_overlays_implementation_phases.md`); it is never given to the shot planner, so
adding, changing or removing one changes no shot plan (OVL-002).

A suggestion is `{id, start, end, text, note?}`. `start` and `end` are character positions in the
project's `script_text` (`start` included, `end` not), and `text` is `script_text[start:end]`.
The ranges are whole words, never overlap, and are in story order. Ids are `g1`, `g2`, ... in
that order. `note` is the owner's note on what the graphic should show (REV-009), only present
when there is one; it is given to the brief writer of the graphic's overlay as data. When two
suggestions are joined, their notes are joined with " / ".

- `normalise` checks what the owner sent and gives the list that is stored.
- `reanchor` keeps the list correct when the story text is edited.
- `take_suggestions` finds which words of a scene's voice take each suggestion covers.
- `scene_suggestions` does the same for one scene of the story, with a sound bite's words taken out.

Everything here is pure, so nothing is read from or written to the database.
"""

from __future__ import annotations

import hashlib
import json
import re
from collections.abc import Sequence
from typing import Any, Final

from app.services.script_ranges import nearest_occurrence, snap_to_words

# The most suggestions a project may have.
MAX_SUGGESTIONS: Final = 100

# The longest note on a suggestion (REV-009), as the note for the research.
MAX_NOTE_CHARS: Final = 300
_NOTE_JOIN: Final = " / "

# How far ahead in the scene's text a word of the take is looked for. The scene's text may hold
# words no speech event covers (a heading, for instance), which are skipped over.
_LOOKAHEAD_WORDS: Final = 30

_WORD = re.compile(r"\S+")
_NOT_ALNUM = re.compile(r"[\W_]+")

NOT_FOR_PROJECT_MESSAGE: Final = (
    "Graphic suggestions are only for an explainer with a continuous voice and graphics on."
)
NO_STORY_MESSAGE: Final = "Save the story before suggesting graphics."
# Why a suggestion has no words left: a sound bite plays over all of them (SB-008).
SOUNDBITE_REASON: Final = "These words are a sound bite: the clip plays there."


class GraphicSuggestionError(ValueError):
    """A list of suggestions that breaks a rule. The message is meant to be shown to the user."""


# --- Checking what the owner sent ---------------------------------------------------------


def _note(value: object, position: int) -> str:
    """The note of an entry the owner sent, stripped: empty when there is none."""
    if value is None:
        return ""
    if not isinstance(value, str):
        raise GraphicSuggestionError(f"The note of suggestion {position} must be text.")
    note = value.strip()
    if len(note) > MAX_NOTE_CHARS:
        raise GraphicSuggestionError(
            f"The note of suggestion {position} is longer than {MAX_NOTE_CHARS} characters."
        )
    return note


def _stored_note(entry: dict[str, Any]) -> str:
    """The note of a stored suggestion: empty when it has none."""
    note = entry.get("note")
    return note.strip() if isinstance(note, str) else ""


def _merge(
    story: str, ranges: list[tuple[int, int, str]], *, cap_notes: bool
) -> list[dict[str, Any]]:
    """The ranges in story order, those that overlap or touch joined, as suggestions with ids.

    Each range carries its note (empty for none). The distinct notes of joined ranges are joined
    with " / ". A joined note longer than MAX_NOTE_CHARS raises GraphicSuggestionError, or is cut
    to it when `cap_notes` (a story edit, which cannot be refused).
    """
    merged: list[list[Any]] = []
    for start, end, note in sorted(ranges, key=lambda item: (item[0], item[1])):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
            if note and note not in merged[-1][2]:
                merged[-1][2].append(note)
        else:
            merged.append([start, end, [note] if note else []])
    result: list[dict[str, Any]] = []
    for number, (start, end, notes) in enumerate(merged, start=1):
        entry: dict[str, Any] = {
            "id": f"g{number}",
            "start": start,
            "end": end,
            "text": story[start:end],
        }
        note = _NOTE_JOIN.join(notes)
        if len(note) > MAX_NOTE_CHARS:
            if not cap_notes:
                raise GraphicSuggestionError(
                    "These words join another graphic, and their two notes together are longer "
                    f"than {MAX_NOTE_CHARS} characters. Shorten one of them."
                )
            note = note[:MAX_NOTE_CHARS].rstrip()
        if note:
            entry["note"] = note
        result.append(entry)
    return result


def normalise(story: str, entries: Sequence[dict[str, Any]]) -> list[dict[str, Any]]:
    """The suggestions to store, from what the owner sent: `[{start, end, text, note?}]`.

    Each range must lie inside the story and must hold the text that was sent with it, which
    catches a story that changed under the owner's feet. Ranges are moved out to whole words,
    then those that overlap or touch are joined. Raises GraphicSuggestionError.
    """
    if len(entries) > MAX_SUGGESTIONS:
        raise GraphicSuggestionError(f"There can be at most {MAX_SUGGESTIONS} suggestions.")
    ranges: list[tuple[int, int, str]] = []
    for position, entry in enumerate(entries, start=1):
        start, end, text = entry.get("start"), entry.get("end"), entry.get("text")
        if (
            isinstance(start, bool)
            or isinstance(end, bool)
            or not isinstance(start, int)
            or not isinstance(end, int)
            or not isinstance(text, str)
        ):
            raise GraphicSuggestionError(f"Suggestion {position} is not a range with its text.")
        if not 0 <= start < end <= len(story):
            raise GraphicSuggestionError(f"Suggestion {position} is outside the story.")
        if story[start:end] != text:
            raise GraphicSuggestionError(
                f"Suggestion {position} does not match the story. The story may have changed: "
                "reload it and mark the words again."
            )
        note = _note(entry.get("note"), position)
        snapped = snap_to_words(story, start, end)
        if snapped[0] < snapped[1]:
            ranges.append((snapped[0], snapped[1], note))
    return _merge(story, ranges, cap_notes=False)


# --- Keeping the suggestions right when the story is edited -------------------------------


def reanchor(
    new_story: str | None, entries: Sequence[dict[str, Any]]
) -> tuple[list[dict[str, Any]], int]:
    """The suggestions after the story changed to `new_story`, and how many were dropped.

    A suggestion whose text is still at its place stays. Otherwise it moves to the occurrence of
    its text closest to the old place, and when the text is gone it is dropped. Suggestions that
    end up overlapping are joined, which is not counted as a drop. Notes follow their
    suggestion; a note joined over the limit is cut to it.
    """
    if not new_story or not entries:
        return [], len(entries)
    ranges: list[tuple[int, int, str]] = []
    dropped = 0
    for entry in entries:
        start, end, text = int(entry["start"]), int(entry["end"]), str(entry["text"])
        if new_story[start:end] != text:
            found = nearest_occurrence(new_story, text, start)
            if found is None:
                dropped += 1
                continue
            start, end = found, found + len(text)
        snapped = snap_to_words(new_story, start, end)
        if snapped[0] < snapped[1]:
            ranges.append((snapped[0], snapped[1], _stored_note(entry)))
        else:
            dropped += 1
    return _merge(new_story, ranges, cap_notes=True), dropped


# --- Finding the words of a scene's take --------------------------------------------------


def _key(word: str) -> str:
    """A word compared the way the event stage compares them: case, punctuation and quote style
    are ignored.
    """
    return _NOT_ALNUM.sub("", word.casefold())


def take_suggestions(
    scene_text: str,
    scene_start: int,
    take_words: Sequence[dict[str, Any]],
    entries: Sequence[dict[str, Any]],
) -> list[dict[str, Any]]:
    """The suggestions that cover words of a scene's voice take, as `[{id, text, words}]`.

    `scene_text` is the scene's slice of the story and `scene_start` where that slice begins
    in it. `take_words` are the take's words in order (`{text, ...}`), and `words` of a result
    are positions (from 0) in them.

    The take's words are the scene's words, but a heading or similar text may be missing from
    them, and case and punctuation may differ. So the two are walked forward together, and a
    take word that is not found is left out; nothing is raised. A suggestion that covers no
    word of the take is not returned.
    """
    if not entries or not take_words:
        return []
    tokens = [
        (match.start(), match.end(), _key(match.group())) for match in _WORD.finditer(scene_text)
    ]
    covered: dict[str, list[int]] = {}
    cursor = 0
    for position, word in enumerate(take_words):
        wanted = _key(str(word["text"]))
        if not wanted:
            continue
        for index in range(cursor, min(cursor + _LOOKAHEAD_WORDS, len(tokens))):
            begin, stop, key = tokens[index]
            if key != wanted:
                continue
            cursor = index + 1
            for entry in entries:
                if scene_start + begin < entry["end"] and scene_start + stop > entry["start"]:
                    covered.setdefault(entry["id"], []).append(position)
                    break
            break
    return [
        {"id": entry["id"], "text": entry["text"], "words": covered[entry["id"]]}
        for entry in entries
        if entry["id"] in covered
    ]


def scene_suggestions(
    story: str | None,
    scene_item: dict[str, Any],
    take_words: Sequence[dict[str, Any]],
    entries: Sequence[dict[str, Any]],
    soundbite_words: set[int],
) -> list[dict[str, Any]]:
    """The suggestions that cover words of one scene's take: `[{id, text, words}]`, the positions
    (from 0) counted in `take_words`. Empty when there are none.

    They are placed with the scene's position in the story, so they are left out when `story` is
    no longer the one the scene was found in. A sound bite wins over a suggestion (SB-008):
    `soundbite_words` (the positions in the take that a sound bite replaces) are taken out of
    each suggestion; one that lost some words has `trimmed: True`. One left with no words stays in
    the list, with a `reason` that code wrote.
    """
    if not entries or story is None:
        return []
    start, end = scene_item["start"], scene_item["end"]
    if story[start:end] != scene_item["text"]:
        return []
    marked = take_suggestions(scene_item["text"], start, take_words, entries)
    if not soundbite_words:
        return marked
    result: list[dict[str, Any]] = []
    for suggestion in marked:
        kept = [position for position in suggestion["words"] if position not in soundbite_words]
        if len(kept) == len(suggestion["words"]):
            result.append(suggestion)
        elif kept:
            # `trimmed` tells a suggestion cut down by a sound bite from one the owner marked
            # short: placing a one-word leftover is pointless (OVL-003).
            result.append({**suggestion, "words": kept, "trimmed": True})
        else:
            result.append({**suggestion, "words": [], "reason": SOUNDBITE_REASON})
    return result


def fingerprint(suggestions: Sequence[dict[str, Any]]) -> str | None:
    """A short hash of a scene's `take_suggestions`, or None when it has none. A change of the
    words marked, or of the words they cover, changes it.
    """
    if not suggestions:
        return None
    text = json.dumps(list(suggestions), sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()
