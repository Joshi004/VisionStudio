"""The builder's review of every derived deadline (Demo_lab_mvp_implementation_phases.md §4.4).

A deadline worked out from CUAD's three answers is only kept when the contract's own words say:

- it renews **automatically** unless notice is given;
- the notice is **counted back from the end of the term**;
- the renewals **repeat without a limit** (otherwise the as-of date may fall after the last one).

A `problem` (for example an unclear notice period) also stops it being used.

The builder reads CUAD's clause text for `Renewal Term` and `Notice Period To Terminate Renewal`
in every candidate and writes the decision into `data/deadline_review.json`, keyed by CUAD's file
name. The file is part of the code, so building the suite again gives the same answers. A
candidate with no entry is `unlabelled` ("not reviewed"), and the import lists it.
"""

from __future__ import annotations

import json
from collections.abc import Mapping
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

REVIEW_FILE = Path(__file__).parent / "data" / "deadline_review.json"
_REQUIRED = ("automatic", "counted_from_end", "unlimited", "note")


@dataclass(frozen=True)
class Review:
    automatic: bool
    counted_from_end: bool
    unlimited: bool
    note: str
    problem: str | None = None

    @property
    def keep(self) -> bool:
        return self.automatic and self.counted_from_end and self.unlimited and not self.problem

    def why_not(self) -> str:
        """For a deadline that is not kept: which condition failed, then the note."""
        failed = [
            label
            for ok, label in (
                (self.automatic, "it does not renew automatically unless notice is given"),
                (self.counted_from_end, "the notice is not counted back from the end of the term"),
                (self.unlimited, "it renews only a limited number of times"),
            )
            if not ok
        ]
        if self.problem:
            failed.append(self.problem.rstrip("."))
        return f"Not used: {'; '.join(failed)}. {self.note}".strip()


def parse_reviews(data: Mapping[str, Any]) -> dict[str, Review]:
    reviews: dict[str, Review] = {}
    for filename, entry in data.items():
        if filename.startswith("_"):
            continue  # notes about the file itself
        missing = [key for key in _REQUIRED if key not in entry]
        if missing:
            raise ValueError(f"The review of {filename} has no {', '.join(missing)}.")
        reviews[filename] = Review(
            automatic=bool(entry["automatic"]),
            counted_from_end=bool(entry["counted_from_end"]),
            unlimited=bool(entry["unlimited"]),
            note=str(entry.get("note", "")),
            problem=entry.get("problem") or None,
        )
    return reviews


@lru_cache
def load_reviews(path: Path = REVIEW_FILE) -> dict[str, Review]:
    return parse_reviews(json.loads(path.read_text(encoding="utf-8")))
