"""The `legal_contracts` judge (§4.7, CL-005): reading the answer, each field kind and result
with its why, format problems, and the quote check. Two answers are the real ones from CL-004's
one-call check (2026-12-19), against the real expected answers of `cuad-049` and `cuad-019`.
"""

from __future__ import annotations

import json
from typing import Any

import pytest

from app.core.textmatch import normalise
from app.families.base import CaseData, ItemVerdict, JudgeResult
from app.families.legal_contracts.judge import (
    EMPTY,
    NOT_JSON,
    NOT_OBJECT,
    judge_answer,
    parse_answer,
    quote_found,
)

CONTRACT = (
    'This Endorsement Agreement ("Agreement") is made this 14th day of March, 2016 '
    '("Effective Date") by and between Lifeway Foods, Inc. ("Lifeway") and Ludmila Smolyansky. '
    "This Agreement will be construed and governed in accordance with the laws of the State of "
    "Illinois, without regard to conflict of laws principles."
)

# cuad-049's expected answers, as imported (CL-002).
CUAD_049: dict[str, Any] = {
    "parties": {"status": "stated", "value": ["Lifeway Foods, Inc.", "Ludmila Smolyansky"]},
    "agreement_date": {"status": "stated", "value": "2016-03-14"},
    "governing_law": {"status": "stated", "value": "Illinois"},
    "effective_date": {"status": "stated", "value": "2016-03-14"},
    "expiration_date": {"status": "unlabelled", "reason": "CUAD has no answer for this field."},
    "renewal_term": {
        "status": "not_stated",
        "value": None,
        "reason": "CUAD found no renewal term.",
    },
    "notice_period": {"status": "not_stated", "value": None, "reason": "No notice period."},
    "termination_for_convenience": {"status": "stated", "value": False},
    "cap_on_liability": {"status": "stated", "value": False},
    "notice_deadline": {"status": "not_stated", "value": None, "reason": "Does not renew."},
}

# GLM-5.3 Flash's real answer to cuad-049 (attempt 4), quotes shortened.
ANSWER_049 = {
    "parties": {
        "value": ["Lifeway Foods, Inc.", "Ludmila Smolyansky"],
        "quote": 'by and between Lifeway Foods, Inc. ("Lifeway") and Ludmila Smolyansky',
    },
    "agreement_date": {
        "value": "2016-03-14",
        "quote": 'This Endorsement Agreement ("Agreement") is made this 14th day of March, 2016',
    },
    "effective_date": {
        "value": "2016-03-14",
        "quote": 'is made this 14th day of March, 2016 ("Effective Date")',
    },
    "governing_law": {
        "value": "Illinois",
        "quote": "governed in accordance with the laws of the State of Illinois",
    },
    "expiration_date": {"value": "perpetual", "quote": "have an unlimited, perpetual right"},
    "renewal_term": {"value": None, "quote": None},
    "notice_period": {"value": None, "quote": None},
    "termination_for_convenience": {"value": False, "quote": None},
    "cap_on_liability": {"value": False, "quote": None},
    "notice_deadline": {"value": None, "quote": None},
}

# cuad-019, and Qwen3.8's real answer (attempt 6).
CUAD_019: dict[str, Any] = {
    "parties": {
        "status": "stated",
        "value": ["INSTITUTE OF GRASSLAND AND ENVIRONMENTAL RESEARCH", "CERES, INC."],
    },
    "agreement_date": {"status": "stated", "value": "2007-04-01"},
    "governing_law": {"status": "stated", "value": "New York"},
    "effective_date": {"status": "stated", "value": "2007-04-01"},
    "expiration_date": {"status": "stated", "value": "2022-04-01"},
    "renewal_term": {"status": "not_stated", "value": None, "reason": "No renewal term."},
    "notice_period": {"status": "not_stated", "value": None, "reason": "No notice period."},
    "termination_for_convenience": {"status": "stated", "value": True},
    "cap_on_liability": {"status": "stated", "value": True},
    "notice_deadline": {"status": "not_stated", "value": None, "reason": "Does not renew."},
}
ANSWER_019 = {
    "parties": {"value": ["Institute of Grassland and Environmental Research", "Ceres, Inc."]},
    "agreement_date": {"value": "2007-04-01", "quote": None},
    "effective_date": {"value": "2007-04-01", "quote": None},
    "governing_law": {"value": "New York", "quote": None},
    "expiration_date": {"value": "2022-04-01", "quote": None},
    "renewal_term": {"value": None, "quote": None},
    "notice_period": {"value": None, "quote": None},
    "termination_for_convenience": {"value": False, "quote": None},
    "cap_on_liability": {"value": False, "quote": None},
    "notice_deadline": {"value": None, "quote": None},
}


def case_of(expected: dict[str, Any]) -> CaseData:
    return CaseData(
        id=1,
        case_key="cuad-test",
        position=1,
        source="cuad_v1",
        source_ref="test.pdf",
        source_url=None,
        inputs={"text": "contract.txt"},
        meta={},
        expected=expected,
        labels_raw={},
    )


def judge(expected: dict[str, Any], answer: Any, text: str | None = CONTRACT) -> JudgeResult:
    output = answer if isinstance(answer, str) else json.dumps(answer)
    normalised = normalise(text) if text is not None else None
    return judge_answer(case_of(expected), output, lambda: normalised)


def verdict(result: JudgeResult, item: str) -> ItemVerdict:
    return next(v for v in result.items if v.item == item)


# --- Real answers ------------------------------------------------------------------------------


def test_a_real_answer_that_is_fully_right() -> None:
    result = judge(CUAD_049, ANSWER_049)
    assert result.passed and not result.parse_failed
    results = {v.item: v.result for v in result.items}
    assert results.pop("expiration_date") == "skipped"
    assert set(results.values()) == {"right"}
    assert verdict(result, "parties").why == "All 2 parties named."
    assert verdict(result, "renewal_term").why == (
        "The contract does not say this, and the model gave null."
    )
    assert verdict(result, "expiration_date").why == (
        "Not scored: CUAD has no answer for this field."
    )
    # Quotes: found, and none given.
    assert verdict(result, "agreement_date").quote_found is True
    assert verdict(result, "governing_law").quote_found is True
    assert verdict(result, "expiration_date").quote_found is False  # not in this short text
    assert verdict(result, "renewal_term").quote_found is None


def test_a_real_answer_with_two_wrong_fields() -> None:
    result = judge(CUAD_019, ANSWER_019)
    assert not result.passed
    wrong = {v.item for v in result.items if v.result != "right"}
    assert wrong == {"termination_for_convenience", "cap_on_liability"}
    tfc = verdict(result, "termination_for_convenience")
    assert (tfc.expected_shown, tfc.answer_shown) == ("Yes", "No")
    assert tfc.why == "The model said No; the expected answer is Yes."
    # Upper case against title case, and "CERES, INC." against "Ceres, Inc.".
    assert verdict(result, "parties").result == "right"
    # A field with no "quote" key is still in the asked form.
    assert verdict(result, "parties").quote is None


# --- Reading the answer -----------------------------------------------------------------------


def test_a_code_fence_is_allowed() -> None:
    fenced = "```json\n" + json.dumps(ANSWER_049) + "\n```"
    assert judge(CUAD_049, fenced).passed
    assert parse_answer("```\n{}\n```") == {}


@pytest.mark.parametrize(
    ("output", "why"),
    [
        ("Here is the JSON: " + json.dumps(ANSWER_049), NOT_JSON),
        (json.dumps(ANSWER_049)[:-1], NOT_JSON),  # cut off
        ("[1, 2]", NOT_OBJECT),
        ("   ", EMPTY),
        ("", EMPTY),
    ],
)
def test_an_answer_that_cannot_be_read(output: str, why: str) -> None:
    result = judge(CUAD_049, output)
    assert result.parse_failed and not result.passed
    for item in result.items:
        if item.item == "expiration_date":
            assert item.result == "skipped"
        else:
            assert (item.result, item.why, item.answer_key) == ("wrong", why, "parse_failed")


def test_a_missing_field_is_a_format_problem() -> None:
    answer = dict(ANSWER_049)
    del answer["governing_law"]
    answer["cap_on_liability"] = False  # a bare value, not {"value": ...}
    result = judge(CUAD_049, answer)
    law = verdict(result, "governing_law")
    assert (law.result, law.format_problem, law.answer_shown) == ("wrong", True, "No answer")
    assert law.why == (
        'The answer has no governing_law field in the asked form ({"value": …, "quote": …}).'
    )
    cap = verdict(result, "cap_on_liability")
    assert (cap.result, cap.format_problem, cap.answer_shown) == ("wrong", True, "false")
    # A field missing where the contract does not say is also wrong (strict format).
    del answer["renewal_term"]
    assert verdict(judge(CUAD_049, answer), "renewal_term").result == "wrong"


# --- Each kind, result and why -----------------------------------------------------------------

PARTIES = {"status": "stated", "value": ["NETGEAR, Inc.", "Ingram Micro"]}
DATE = {"status": "stated", "value": "2027-10-02"}
DERIVED = {"status": "derived", "value": "2027-10-02", "calculation": ["…"]}
NOT_STATED = {"status": "not_stated", "value": None, "reason": "CUAD found nothing."}
PERPETUAL = {"status": "stated", "value": "perpetual"}
LAW = {"status": "stated", "value": "New York"}
MONTHS = {"status": "stated", "value": {"months": 12}}
NOTICE = {"status": "stated", "value": {"amount": 90, "unit": "day"}}
YES = {"status": "stated", "value": True}
UNLABELLED = {"status": "unlabelled", "reason": "CUAD gives only the year ([]/[]/2020)."}

CASES: list[tuple[str, dict[str, Any], Any, str, str, bool]] = [
    # (item, expected entry, model value, result, why, format problem)
    ("parties", PARTIES, ["Netgear", "Ingram Micro Inc."], "right", "All 2 parties named.", False),
    (
        "parties",
        PARTIES,
        ["NETGEAR", "Ingram Micro", "Acme Corp"],
        "right",
        "All 2 parties named. The model also named: Acme Corp.",
        False,
    ),
    (
        "parties",
        PARTIES,
        ["NETGEAR, Inc."],
        "wrong",
        "Missing party: Ingram Micro (1 of 2 parties named).",
        False,
    ),
    ("parties", PARTIES, [], "missed", "The model said the contract does not say this", False),
    ("parties", PARTIES, "NETGEAR and Ingram", "wrong", "Not a list of names", True),
    ("agreement_date", DATE, "2027-10-02", "right", "Same date.", False),
    (
        "agreement_date",
        DATE,
        "2027-09-30",
        "wrong",
        "Dates differ: the model's date is 2 days earlier than the expected 2 October 2027.",
        False,
    ),
    (
        "agreement_date",
        DATE,
        "2027-10-03",
        "wrong",
        "the model's date is 1 day later than the expected 2 October 2027.",
        False,
    ),
    (
        "agreement_date",
        DATE,
        "October 2, 2027",
        "wrong",
        'Not a date in the form YYYY-MM-DD: "October 2, 2027".',
        True,
    ),
    ("agreement_date", DATE, "2027-02-30", "wrong", "Not a real date", True),
    ("agreement_date", DATE, None, "missed", "it does (expected 2 October 2027).", False),
    ("agreement_date", DATE, "", "missed", "The model said the contract does not say", False),
    ("agreement_date", UNLABELLED, "2020-01-01", "skipped", "Not scored: CUAD gives only", False),
    ("notice_deadline", DERIVED, None, "missed", "worked out from the contract's dates", False),
    ("notice_deadline", NOT_STATED, None, "right", "the model gave null", False),
    (
        "notice_deadline",
        NOT_STATED,
        "2027-01-01",
        "made_up",
        "The contract does not say this, but the model gave 1 January 2027.",
        False,
    ),
    (
        "notice_deadline",
        NOT_STATED,
        "soon",
        "made_up",
        "but the model gave a value. Not a date in the form YYYY-MM-DD",
        True,
    ),
    ("expiration_date", PERPETUAL, "Perpetual", "right", "Both say perpetual", False),
    (
        "expiration_date",
        PERPETUAL,
        "2030-01-01",
        "wrong",
        "the expected answer is perpetual (no end date).",
        False,
    ),
    (
        "expiration_date",
        DATE,
        "perpetual",
        "wrong",
        "The model said perpetual; the expected answer is 2 October 2027.",
        False,
    ),
    ("governing_law", LAW, "New York", "right", "Same jurisdiction.", False),
    (
        "governing_law",
        LAW,
        "the State of New York, USA",
        "right",
        "Same jurisdiction after normalising ('the State of New York, USA' = 'New York').",
        False,
    ),
    (
        "governing_law",
        LAW,
        "Delaware",
        "wrong",
        "Different jurisdiction: the model said Delaware; the expected answer is New York.",
        False,
    ),
    ("governing_law", LAW, 7, "wrong", "Not the name of a jurisdiction", True),
    ("renewal_term", MONTHS, {"months": 12}, "right", "Same: 12 months.", False),
    ("renewal_term", MONTHS, {"months": 12.0}, "right", "Same: 12 months.", False),
    (
        "renewal_term",
        MONTHS,
        {"months": 24},
        "wrong",
        "The model said 24 months; the expected answer is 12 months.",
        False,
    ),
    ("renewal_term", MONTHS, "1 year", "wrong", 'Not a renewal in the form {"months": n}', True),
    ("renewal_term", MONTHS, {"years": 1}, "wrong", "Not a renewal in the form", True),
    ("notice_period", NOTICE, {"amount": 90, "unit": "day"}, "right", "Same: 90 days.", False),
    ("notice_period", NOTICE, {"amount": 90, "unit": "Days"}, "right", "Same: 90 days.", False),
    (
        "notice_period",
        NOTICE,
        {"amount": 3, "unit": "month"},
        "right",
        "Same length: 3 months = 90 days.",
        False,
    ),
    (
        "notice_period",
        {"status": "stated", "value": {"amount": 12, "unit": "month"}},
        {"amount": 1, "unit": "year"},
        "right",
        "Same length: 1 year = 12 months.",
        False,
    ),
    (
        "notice_period",
        {"status": "stated", "value": {"amount": 2, "unit": "week"}},
        {"amount": 14, "unit": "day"},
        "right",
        "Same length: 14 days = 2 weeks.",
        False,
    ),
    (
        "notice_period",
        {"status": "stated", "value": {"amount": 6, "unit": "month"}},
        {"amount": 26, "unit": "week"},
        "wrong",
        "The model said 26 weeks; the expected answer is 6 months.",
        False,
    ),
    (
        "notice_period",
        NOTICE,
        {"amount": 60, "unit": "day"},
        "wrong",
        "The model said 60 days; the expected answer is 90 days.",
        False,
    ),
    ("notice_period", NOTICE, "90 days", "wrong", "Not a notice period in the form", True),
    ("notice_period", NOTICE, {"amount": 90, "unit": "fortnight"}, "wrong", "Not a notice", True),
    ("termination_for_convenience", YES, True, "right", "Same answer (Yes).", False),
    (
        "termination_for_convenience",
        YES,
        False,
        "wrong",
        "The model said No; the expected answer is Yes.",
        False,
    ),
    ("termination_for_convenience", YES, "Yes", "wrong", 'Not true or false: "Yes".', True),
    ("termination_for_convenience", YES, 1, "wrong", "Not true or false: 1.", True),
]


@pytest.mark.parametrize(("item", "entry", "value", "result", "why", "format_problem"), CASES)
def test_each_kind(
    item: str, entry: dict[str, Any], value: Any, result: str, why: str, format_problem: bool
) -> None:
    expected = {item: entry}
    got = verdict(judge(expected, {item: {"value": value, "quote": None}}), item)
    assert got.result == result, got.why
    assert why in got.why
    assert got.format_problem is format_problem
    assert got.expected_status == entry["status"]


def test_items_not_in_the_expected_answers_are_skipped() -> None:
    result = judge({}, ANSWER_049)
    assert {v.result for v in result.items} == {"skipped"}
    assert result.passed  # nothing scored


def test_answer_keys_treat_the_same_answer_the_same() -> None:
    def key(item: str, value: Any) -> str | None:
        answer = {item: {"value": value, "quote": None}}
        return verdict(judge({item: NOT_STATED}, answer), item).answer_key

    assert key("notice_period", {"amount": 3, "unit": "month"}) == key(
        "notice_period", {"amount": 90, "unit": "day"}
    )
    assert key("notice_period", {"amount": 1, "unit": "year"}) == key(
        "notice_period", {"amount": 12, "unit": "month"}
    )
    assert key("parties", ["NETGEAR, Inc.", "Ingram Micro"]) == key(
        "parties", ["ingram micro", "Netgear Inc"]
    )
    assert key("governing_law", "the State of New York") == key("governing_law", "NY")
    assert key("agreement_date", None) == "null"
    assert key("agreement_date", "May 1") != key("agreement_date", "2027-05-01")
    missing = judge({"agreement_date": DATE}, {})
    assert verdict(missing, "agreement_date").answer_key == "missing"


# --- Quotes -----------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("quote", "found"),
    [
        ("made this 14th day of March, 2016", True),
        ("MADE   this 14th day\nof March, 2016", True),  # spaces and case
        ("is made this 14th day of March, 2016 (“Effective Date”)", True),  # curly quotes
        ("This Endorsement Agreement ... laws of the State of Illinois", True),
        ("This Endorsement Agreement … laws of the State of Texas", False),
        ("made this 15th day of March, 2016", False),
        (None, None),
        ("", None),
    ],
)
def test_quote_found(quote: str | None, found: bool | None) -> None:
    text = normalise(CONTRACT)
    assert quote_found(quote, lambda: text) is found


def test_quote_found_without_the_contract_text() -> None:
    assert quote_found("made this 14th day", lambda: None) is None
    result = judge(CUAD_049, ANSWER_049, text=None)
    assert verdict(result, "agreement_date").quote_found is None


def test_the_quote_never_changes_the_result() -> None:
    answer = dict(ANSWER_049)
    answer["agreement_date"] = {"value": "2016-03-14", "quote": "words not in the contract"}
    got = verdict(judge(CUAD_049, answer), "agreement_date")
    assert (got.result, got.quote_found, got.quote) == (
        "right",
        False,
        "words not in the contract",
    )
