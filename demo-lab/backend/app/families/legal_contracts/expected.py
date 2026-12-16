"""A case's expected answers, built from one row of CUAD's `master_clauses.csv`
(Demo_lab_mvp_implementation_phases.md §4.4).

Each field gets a status:

- `stated`: the contract states it; `value` is the right answer;
- `not_stated`: the contract does not say; the right answer is `null`;
- `derived`: worked out from stated values, with the steps in `calculation`;
- `unlabelled`: no reliable answer; not scored.

Every `not_stated` and `unlabelled` entry carries a `reason` the screens show.
"""

from __future__ import annotations

import ast
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date
from typing import Any, Literal

from app.families.legal_contracts.deadline import notice_deadline
from app.families.legal_contracts.fields import CUAD_COLUMNS, FIELDS_BY_ID
from app.families.legal_contracts.normalise import (
    Parsed,
    parse_cuad_date,
    parse_expiration,
    parse_governing_law,
    parse_notice,
    parse_renewal,
    parse_yes_no,
    split_parties,
)
from app.families.legal_contracts.review import Review

Group = Literal["derived", "renews", "no_renewal", "other"]
ReviewState = Literal["kept", "not_kept", "not_reviewed"]


@dataclass(frozen=True)
class BuiltCase:
    expected: dict[str, dict[str, Any]]
    labels_raw: dict[str, Any]
    # For choosing the 100: a derived deadline, renewal and notice both stated, no renewal.
    group: Group
    # Set when the three answers give a deadline, so the builder must review it.
    review_state: ReviewState | None


def _answer(field_id: str) -> str:
    column = FIELDS_BY_ID[field_id].answer_column
    assert column is not None
    return column


def clause_passages(raw: str) -> list[str] | str:
    """CUAD's clause columns hold a Python-style list of quoted passages. Returned as a list, or
    as the raw text when it is not one.
    """
    text = raw.strip()
    if not text:
        return []
    try:
        value = ast.literal_eval(text)
    except (ValueError, SyntaxError, MemoryError, RecursionError):
        return raw
    if isinstance(value, list) and all(isinstance(item, str) for item in value):
        return value
    return raw


def _entry(parsed: Parsed) -> dict[str, Any]:
    if parsed.status == "stated":
        return {"status": "stated", "value": parsed.value}
    if parsed.status == "not_stated":
        return {"status": "not_stated", "value": None, "reason": parsed.reason}
    return {"status": "unlabelled", "reason": parsed.reason}


def _unlabelled(reason: str) -> dict[str, Any]:
    return {"status": "unlabelled", "reason": reason}


def build_expected(
    row: Mapping[str, str],
    filename: str,
    filing: date | None,
    reviews: Mapping[str, Review],
    as_of: date,
) -> BuiltCase:
    filing_year = filing.year if filing is not None else None
    labels_raw: dict[str, Any] = {}
    for column in CUAD_COLUMNS:
        raw = row.get(column, "")
        labels_raw[column] = raw if column.endswith("Answer") else clause_passages(raw)

    expected: dict[str, dict[str, Any]] = {
        "parties": _entry(split_parties(row[_answer("parties")])),
        "agreement_date": _entry(
            parse_cuad_date(row[_answer("agreement_date")], filing_year, "agreement")
        ),
        "governing_law": _entry(parse_governing_law(row[_answer("governing_law")])),
        "effective_date": _entry(
            parse_cuad_date(row[_answer("effective_date")], filing_year, "effective")
        ),
    }
    expiration = parse_expiration(row[_answer("expiration_date")], filing_year)
    expected["expiration_date"] = _entry(expiration)

    renewal = parse_renewal(row[_answer("renewal_term")])
    expected["renewal_term"] = _entry(renewal.parsed)
    if renewal.limit is not None:
        expected["renewal_term"]["limit"] = renewal.limit

    notice = parse_notice(row[_answer("notice_period")])
    if notice is None:
        if renewal.parsed.status == "not_stated":
            notice = Parsed(
                "not_stated",
                None,
                "CUAD found no notice period, and the contract does not renew.",
            )
        else:
            notice = Parsed(
                "unlabelled",
                None,
                "CUAD found no notice period, though the contract renews.",
            )
    expected["notice_period"] = _entry(notice)

    expected["termination_for_convenience"] = _entry(
        parse_yes_no(row[_answer("termination_for_convenience")])
    )
    expected["cap_on_liability"] = _entry(parse_yes_no(row[_answer("cap_on_liability")]))

    deadline_entry, review_state = _deadline(
        row, filename, expiration, renewal.parsed, renewal.limit, notice, reviews, as_of
    )
    expected["notice_deadline"] = deadline_entry

    if deadline_entry["status"] == "derived":
        group: Group = "derived"
    elif renewal.parsed.status == "stated" and notice.status == "stated":
        group = "renews"
    elif renewal.parsed.status == "not_stated" and notice.status == "not_stated":
        group = "no_renewal"
    else:
        group = "other"
    return BuiltCase(expected, labels_raw, group, review_state)


def _deadline(
    row: Mapping[str, str],
    filename: str,
    expiration: Parsed,
    renewal: Parsed,
    limit: int | None,
    notice: Parsed,
    reviews: Mapping[str, Review],
    as_of: date,
) -> tuple[dict[str, Any], ReviewState | None]:
    if renewal.status == "not_stated":
        if notice.status == "stated":
            return _unlabelled("CUAD labels a notice period but no renewal term."), None
        return {
            "status": "not_stated",
            "value": None,
            "reason": "The contract does not renew (CUAD found no renewal term), so there is "
            "no deadline.",
        }, None
    if renewal.status != "stated":
        return _unlabelled("The renewal term is unlabelled."), None
    if limit is not None:
        return _unlabelled(
            f"The contract renews at most {limit} times (CUAD: "
            f'"{row[_answer("renewal_term")].strip()}"), so the as-of date may fall after the '
            "last renewal."
        ), None
    if expiration.status != "stated" or expiration.value == "perpetual":
        return _unlabelled("There is no full expiration date to count from."), None
    if notice.status != "stated":
        return _unlabelled("The notice period is unlabelled."), None

    review = reviews.get(filename)
    if review is None:
        return _unlabelled(
            "Not reviewed yet: the renewal and notice clauses must be read before this deadline "
            "is used."
        ), "not_reviewed"
    if not review.keep:
        return _unlabelled(review.why_not()), "not_kept"
    deadline = notice_deadline(
        date.fromisoformat(expiration.value),
        renewal.value["months"],
        notice.value,
        as_of,
        {
            "expiration": row[_answer("expiration_date")].strip(),
            "renewal": row[_answer("renewal_term")].strip(),
            "notice": row[_answer("notice_period")].strip(),
        },
    )
    return {
        "status": "derived",
        "value": deadline.value.isoformat(),
        "calculation": list(deadline.calculation),
        "review": review.note,
    }, "kept"
