"""The judge's self-test (Demo_lab_mvp_implementation_phases.md §4.7, CL-005).

It proves the judge on the suite itself, with no model calls:

1. **The true answers.** For every case, an answer holding exactly the expected values (null
   where the contract does not say) must be fully right.
2. **Broken answers.** For every case where it applies, one field of the true answer is broken
   in a known way, and the judge must catch it with the right result and why, while every other
   scored field stays right.

Each kind of check is reported with how many cases it was applied to and how many were caught,
with the first failures, so a judge bug shows which rule broke.
"""

from __future__ import annotations

import json
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

from app.families.base import SCORED_STATUSES, CaseData, ItemResult, JudgeResult, SelfTestResult
from app.families.legal_contracts.fields import FIELDS
from app.families.legal_contracts.normalise import normalise_jurisdiction, party_words_match

MAX_FAILURES = 20

Judge = Callable[[CaseData, str], JudgeResult]
Answer = dict[str, dict[str, Any]]


@dataclass(frozen=True)
class Broken:
    """One broken answer: which field, and the result and why the judge must give."""

    item: str | None  # None for a broken whole answer (invalid JSON)
    text: str
    result: ItemResult | None
    why_has: str
    format_problem: bool = False


def true_answer(case: CaseData) -> Answer:
    """The expected values as a model answer: null where the contract does not say."""
    answer: Answer = {}
    for field in FIELDS:
        entry = case.expected.get(field.id) or {}
        stated = entry.get("status") in ("stated", "derived")
        answer[field.id] = {"value": entry.get("value") if stated else None, "quote": None}
    return answer


def _status(case: CaseData, item: str) -> str | None:
    return (case.expected.get(item) or {}).get("status")


def _value(case: CaseData, item: str) -> Any:
    return (case.expected.get(item) or {}).get("value")


def _with(case: CaseData, item: str, value: Any) -> str:
    answer = true_answer(case)
    answer[item] = {"value": value, "quote": None}
    return json.dumps(answer)


def _first(case: CaseData, items: tuple[str, ...], test: Callable[[Any], bool]) -> str | None:
    for item in items:
        if _status(case, item) in ("stated", "derived") and test(_value(case, item)):
            return item
    return None


_DATE_ITEMS = ("agreement_date", "effective_date", "expiration_date", "notice_deadline")


def _is_date(value: Any) -> bool:
    return isinstance(value, str) and value != "perpetual"


def date_moved(case: CaseData) -> Broken | None:
    item = _first(case, _DATE_ITEMS, _is_date)
    if item is None:
        return None
    moved = (date.fromisoformat(_value(case, item)) + timedelta(days=1)).isoformat()
    return Broken(item, _with(case, item, moved), "wrong", "1 day later")


def yes_no_swapped(case: CaseData) -> Broken | None:
    item = _first(case, ("termination_for_convenience", "cap_on_liability"), lambda v: True)
    if item is None:
        return None
    return Broken(item, _with(case, item, not _value(case, item)), "wrong", "The model said")


def other_jurisdiction(case: CaseData) -> Broken | None:
    if _status(case, "governing_law") != "stated":
        return None
    stated = normalise_jurisdiction(_value(case, "governing_law"))
    other = "Texas" if stated == "delaware" else "Delaware"
    return Broken(
        "governing_law", _with(case, "governing_law", other), "wrong", "Different jurisdiction"
    )


def renewal_doubled(case: CaseData) -> Broken | None:
    if _status(case, "renewal_term") != "stated":
        return None
    months = int(_value(case, "renewal_term")["months"]) * 2
    return Broken(
        "renewal_term", _with(case, "renewal_term", {"months": months}), "wrong", "The model said"
    )


def notice_changed(case: CaseData) -> Broken | None:
    if _status(case, "notice_period") != "stated":
        return None
    notice = _value(case, "notice_period")
    amount = int(notice["amount"])
    changed = amount * 2 // 3 if amount >= 3 else amount + 1  # 90 days → 60 days
    value = {"amount": changed, "unit": notice["unit"]}
    return Broken("notice_period", _with(case, "notice_period", value), "wrong", "The model said")


def party_removed(case: CaseData) -> Broken | None:
    """Drops a party that no other listed name stands for (with "Hyde Park Bancorp, Inc." and
    "Hyde Park Bancorp, MHC", the first is matched by the second, so it is not used).
    """
    if _status(case, "parties") != "stated":
        return None
    names = list(_value(case, "parties"))
    for name in reversed(names):
        rest = [other for other in names if other is not name]
        if rest and not any(party_words_match(name, other) for other in rest):
            return Broken("parties", _with(case, "parties", rest), "wrong", "Missing party")
    return None


_MADE_UP_VALUES: Mapping[str, Any] = {
    "names": ["Someone Else Inc."],
    "date": "2020-01-01",
    "date_or_perpetual": "2020-01-01",
    "jurisdiction": "Delaware",
    "months": {"months": 12},
    "duration": {"amount": 30, "unit": "day"},
    "bool": True,
}


def value_made_up(case: CaseData) -> Broken | None:
    for field in FIELDS:
        if _status(case, field.id) == "not_stated":
            value = _MADE_UP_VALUES[field.value_kind]
            return Broken(field.id, _with(case, field.id, value), "made_up", "does not say this")
    return None


def value_removed(case: CaseData) -> Broken | None:
    item = _first(case, tuple(field.id for field in FIELDS), lambda v: True)
    if item is None:
        return None
    return Broken(item, _with(case, item, None), "missed", "")


def date_wrong_form(case: CaseData) -> Broken | None:
    item = _first(case, _DATE_ITEMS, _is_date)
    if item is None:
        return None
    day = date.fromisoformat(_value(case, item))
    written = f"{day:%B} {day.day}, {day.year}"  # "March 14, 2016"
    return Broken(item, _with(case, item, written), "wrong", "YYYY-MM-DD", format_problem=True)


def invalid_json(case: CaseData) -> Broken | None:
    return Broken(None, json.dumps(true_answer(case))[:-1], None, "not valid JSON")


# (key, what it checks, how the broken answer is made)
BROKEN_KINDS: tuple[tuple[str, str, Callable[[CaseData], Broken | None]], ...] = (
    ("date_moved", "A date moved by one day", date_moved),
    ("yes_no_swapped", "Yes swapped for no", yes_no_swapped),
    ("other_jurisdiction", "Another jurisdiction", other_jurisdiction),
    ("renewal_doubled", "A renewal twice as long (24 months instead of 12)", renewal_doubled),
    ("notice_changed", "Another notice period (60 days instead of 90)", notice_changed),
    ("party_removed", "A party left out", party_removed),
    ("value_made_up", "A value where the contract does not say", value_made_up),
    ("value_removed", "null where the contract states a value", value_removed),
    ("date_wrong_form", "A date not written YYYY-MM-DD", date_wrong_form),
    ("invalid_json", "An answer that is not valid JSON", invalid_json),
)


def _others_right(result: JudgeResult, item: str | None) -> bool:
    return all(
        verdict.result == "right"
        for verdict in result.items
        if verdict.item != item and verdict.result != "skipped"
    )


def _problem(broken: Broken, result: JudgeResult) -> str | None:
    """None when the judge caught the broken answer as it must; else what went wrong."""
    if broken.item is None:
        scored = [v for v in result.items if v.expected_status in SCORED_STATUSES]
        if not result.parse_failed:
            return "not marked as a parse failure"
        if any(v.result != "wrong" or broken.why_has not in v.why for v in scored):
            return "a scored field is not wrong with the parse failure's why"
        return None
    verdict = next(v for v in result.items if v.item == broken.item)
    if verdict.result != broken.result:
        return f"{broken.item} was {verdict.result}, not {broken.result} ({verdict.why})"
    if broken.why_has not in verdict.why:
        return f"{broken.item}'s why does not say '{broken.why_has}': {verdict.why}"
    if verdict.format_problem != broken.format_problem:
        return f"{broken.item}'s format_problem is {verdict.format_problem}"
    if result.passed:
        return "the answer still passed"
    if not _others_right(result, broken.item):
        wrong = [
            v.item
            for v in result.items
            if v.item != broken.item and v.result not in ("right", "skipped")
        ]
        return f"other fields were not right: {', '.join(wrong)}"
    return None


def selftest(cases: list[CaseData], judge: Judge) -> SelfTestResult:
    checks: list[dict[str, Any]] = []

    failures: list[dict[str, Any]] = []
    for case in cases:
        result = judge(case, json.dumps(true_answer(case)))
        bad = [v for v in result.items if v.result not in ("right", "skipped")]
        if not result.passed or bad:
            failures.append(
                {
                    "case_key": case.case_key,
                    "item": bad[0].item if bad else None,
                    "problem": bad[0].why if bad else "did not pass",
                }
            )
    checks.append(_check("true_answers", "The true answers score 100%", len(cases), failures))

    for key, label, make in BROKEN_KINDS:
        applied = 0
        failures = []
        for case in cases:
            broken = make(case)
            if broken is None:
                continue
            applied += 1
            problem = _problem(broken, judge(case, broken.text))
            if problem is not None:
                failures.append(
                    {"case_key": case.case_key, "item": broken.item, "problem": problem}
                )
        checks.append(_check(key, label, applied, failures))

    passed = all(check["passed"] for check in checks)
    return SelfTestResult(passed=passed, checks=tuple(checks))


def _check(key: str, label: str, applied: int, failures: list[dict[str, Any]]) -> dict[str, Any]:
    """One kind of check. `cases` is 0 when the suite has no case it applies to."""
    return {
        "key": key,
        "label": label,
        "cases": applied,
        "caught": applied - len(failures),
        "passed": not failures,
        "failures": failures[:MAX_FAILURES],
    }
