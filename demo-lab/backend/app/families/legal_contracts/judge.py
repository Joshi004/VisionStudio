"""The code judge of the `legal_contracts` family (Demo_lab_mvp_implementation_phases.md §4.7,
CL-005).

For one attempt it reads the model's JSON, then gives each of the ten fields a result with a
sentence saying why:

- `skipped`: the field is `unlabelled`, so it is not scored;
- `missed`: the model gave null where the contract states (or lets us work out) a value;
- `made_up`: the model gave a value where the contract does not say;
- `right` / `wrong`: the model's value against the expected one, by the field's kind.

**Format is strict** (owner decision, 2026-12-19): a value not in the form the prompt asks for
(a date not written YYYY-MM-DD, "Yes" for true, "1 year" for {"months": 12}) is never right; it
is marked `format_problem`, so results can tell a format slip from a misreading. A field that is
missing, or not an object with a "value", is wrong for the same reason. Only trivial variants
are read: "Perpetual" in any case, a unit written "days" or "Day", 12.0 for 12. An empty string
or an empty list counts as null.

If the answer is not a JSON object (a Markdown code fence around it is allowed, nothing else),
every scored field is wrong and `parse_failed` is set.

The model's quote is looked for in the contract text with the same normalising as the PDF
viewer (`app/core/textmatch.py`); "..." in a quote splits it into pieces, each of which must be
found whole. The result is reported, and never changes a field's result.
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import date
from typing import Any

from app.core.textmatch import normalise
from app.families.base import (
    SCORED_STATUSES,
    CaseData,
    ItemResult,
    ItemVerdict,
    JudgeResult,
)
from app.families.legal_contracts.fields import FIELDS, Field
from app.families.legal_contracts.normalise import (
    normalise_jurisdiction,
    normalise_party_name,
    party_words_match,
)
from app.families.legal_contracts.shown import plain_value_shown, value_shown

# How many days a notice unit is, to compare "3 months" with "90 days" (§4.4).
UNIT_DAYS = {"day": 1, "week": 7, "month": 30, "year": 365}

ASKED_FORM = '{"value": …, "quote": …}'
NOT_JSON = "The answer was not valid JSON."
EMPTY = "The answer was empty."
NOT_OBJECT = "The answer was valid JSON, but not an object with the ten fields."
PARSE_FAILED_KEY = "parse_failed"

_FENCE = re.compile(r"```(?:json|JSON)?[ \t]*\n?(.*?)\n?[ \t]*```", re.DOTALL)
_ISO_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
_SHOWN_MAX = 200

ContractText = Callable[[], str | None]


class ParseFailure(Exception):
    """The answer cannot be read; the message is the why shown for every field."""


def parse_answer(output_text: str) -> dict[str, Any]:
    """The model's answer as a JSON object. A Markdown code fence around it is allowed."""
    text = output_text.strip()
    if not text:
        raise ParseFailure(EMPTY)
    fenced = _FENCE.fullmatch(text)
    if fenced:
        text = fenced[1].strip()
    try:
        data = json.loads(text)
    except ValueError:
        raise ParseFailure(NOT_JSON) from None
    if not isinstance(data, dict):
        raise ParseFailure(NOT_OBJECT)
    return data


# ---------------------------------------------------------------------------------------------
# Reading one field's value


@dataclass(frozen=True)
class Read:
    """One field of the answer, read for its kind.

    `in_form` is false when the field is missing or not {"value": …, "quote": …}. `null` when
    the model gave null (or "" or []). Otherwise either `value` (normalised to the expected
    format) or `problem` (why it is not in the asked form).
    """

    in_form: bool
    raw: Any = None
    quote: str | None = None
    null: bool = False
    value: Any = None
    problem: str | None = None


def _shown_raw(raw: Any) -> str:
    text = json.dumps(raw, ensure_ascii=False)
    return text if len(text) <= _SHOWN_MAX else text[: _SHOWN_MAX - 1] + "…"


def _whole_number(raw: Any) -> int | None:
    if isinstance(raw, bool):
        return None
    if isinstance(raw, int):
        return raw
    if isinstance(raw, float) and raw.is_integer():
        return int(raw)
    return None


def _read_date(raw: Any) -> tuple[Any, str | None]:
    if isinstance(raw, str) and _ISO_DATE.fullmatch(raw.strip()):
        try:
            return date.fromisoformat(raw.strip()).isoformat(), None
        except ValueError:
            return None, f"Not a real date: {_shown_raw(raw)}."
    return None, f"Not a date in the form YYYY-MM-DD: {_shown_raw(raw)}."


def _read_value(kind: str, raw: Any) -> tuple[Any, str | None]:
    """(value, None) in the expected format, or (None, problem)."""
    if kind == "names":
        if isinstance(raw, list) and all(isinstance(name, str) for name in raw):
            return [name.strip() for name in raw if name.strip()], None
        return None, f"Not a list of names: {_shown_raw(raw)}."
    if kind == "date":
        return _read_date(raw)
    if kind == "date_or_perpetual":
        if isinstance(raw, str) and raw.strip().casefold() == "perpetual":
            return "perpetual", None
        value, problem = _read_date(raw)
        if problem:
            problem = f'Not a date in the form YYYY-MM-DD or "perpetual": {_shown_raw(raw)}.'
        return value, problem
    if kind == "jurisdiction":
        if isinstance(raw, str):
            return raw.strip(), None
        return None, f"Not the name of a jurisdiction: {_shown_raw(raw)}."
    if kind == "months":
        months = _whole_number(raw.get("months")) if isinstance(raw, dict) else None
        if months is not None and months >= 1:
            return {"months": months}, None
        return None, f'Not a renewal in the form {{"months": n}}: {_shown_raw(raw)}.'
    if kind == "duration":
        if isinstance(raw, dict):
            amount = _whole_number(raw.get("amount"))
            unit = raw.get("unit")
            unit = unit.strip().casefold().removesuffix("s") if isinstance(unit, str) else None
            if amount is not None and amount >= 1 and unit in UNIT_DAYS:
                return {"amount": amount, "unit": unit}, None
        return None, (
            'Not a notice period in the form {"amount": n, "unit": "day", "week", "month" or '
            f'"year"}}: {_shown_raw(raw)}.'
        )
    if kind == "bool":
        if isinstance(raw, bool):
            return raw, None
        return None, f"Not true or false: {_shown_raw(raw)}."
    raise ValueError(f"Unknown value kind {kind!r}")


def read_field(data: Mapping[str, Any], field: Field) -> Read:
    entry = data.get(field.id)
    if not isinstance(entry, dict) or "value" not in entry:
        return Read(in_form=False, raw=entry)
    raw = entry["value"]
    quote = entry.get("quote")
    quote = quote.strip() if isinstance(quote, str) and quote.strip() else None
    if raw is None or (isinstance(raw, str | list) and not raw):
        return Read(in_form=True, raw=raw, quote=quote, null=True)
    if isinstance(raw, str) and not raw.strip():
        return Read(in_form=True, raw=raw, quote=quote, null=True)
    value, problem = _read_value(field.value_kind, raw)
    if problem is None and field.value_kind == "names" and not value:
        return Read(in_form=True, raw=raw, quote=quote, null=True)
    return Read(in_form=True, raw=raw, quote=quote, value=value, problem=problem)


def answer_key(field: Field, read: Read) -> str:
    """The answer in a normalised form: equal keys are answers the judge treats as the same."""
    if not read.in_form:
        return "missing"
    if read.null:
        return "null"
    if read.problem:
        return "invalid:" + json.dumps(read.raw, sort_keys=True, ensure_ascii=False)[:_SHOWN_MAX]
    kind, value = field.value_kind, read.value
    if kind == "names":
        return json.dumps(sorted({normalise_party_name(name) for name in value}))
    if kind == "jurisdiction":
        return normalise_jurisdiction(value)
    if kind == "months":
        return f"{value['months']} months"
    if kind == "duration":
        # In days, with a year as 12 months, so answers the judge treats as the same (3 months
        # and 90 days, 1 year and 12 months) mostly share a key.
        days = value["amount"] * (360 if value["unit"] == "year" else UNIT_DAYS[value["unit"]])
        return f"{days} days"
    if kind == "bool":
        return "true" if value else "false"
    return str(value)  # dates and "perpetual"


def answer_shown(field: Field, read: Read) -> str:
    if not read.in_form:
        return "No answer" if read.raw is None else _shown_raw(read.raw)
    if read.null:
        return "Not stated"
    if read.problem:
        return _shown_raw(read.raw)
    return plain_value_shown(field.value_kind, read.value)


# ---------------------------------------------------------------------------------------------
# Comparing a well-formed value with the expected one


def _compare(
    field: Field, expected: Any, given: Any, expected_txt: str, given_txt: str
) -> tuple[bool, str]:
    kind = field.value_kind
    if kind == "names":
        return _compare_names(expected, given)
    if kind == "date":
        return _compare_dates(expected, given, expected_txt)
    if kind == "date_or_perpetual":
        if expected == "perpetual" and given == "perpetual":
            return True, "Both say perpetual (no end date)."
        if given == "perpetual":
            return False, f"The model said perpetual; the expected answer is {expected_txt}."
        if expected == "perpetual":
            return False, (
                f"The model gave {given_txt}; the expected answer is perpetual (no end date)."
            )
        return _compare_dates(expected, given, expected_txt)
    if kind == "jurisdiction":
        if normalise_jurisdiction(expected) != normalise_jurisdiction(given):
            return False, (
                f"Different jurisdiction: the model said {given}; the expected answer is "
                f"{expected}."
            )
        if given.casefold() == str(expected).casefold():
            return True, "Same jurisdiction."
        return True, f"Same jurisdiction after normalising ('{given}' = '{expected}')."
    if kind == "months":
        if int(expected["months"]) == given["months"]:
            return True, f"Same: {given_txt}."
        return False, f"The model said {given_txt}; the expected answer is {expected_txt}."
    if kind == "duration":
        return _compare_notice(expected, given, expected_txt, given_txt)
    if kind == "bool":
        if bool(expected) == given:
            return True, f"Same answer ({given_txt})."
        return False, f"The model said {given_txt}; the expected answer is {expected_txt}."
    raise ValueError(f"Unknown value kind {kind!r}")


def _compare_dates(expected: str, given: str, expected_txt: str) -> tuple[bool, str]:
    days = (date.fromisoformat(given) - date.fromisoformat(expected)).days
    if days == 0:
        return True, "Same date."
    word = "later" if days > 0 else "earlier"
    count = abs(days)
    return False, (
        f"Dates differ: the model's date is {count} day{'' if count == 1 else 's'} {word} than "
        f"the expected {expected_txt}."
    )


def _compare_names(expected: list[str], given: list[str]) -> tuple[bool, str]:
    missing = [name for name in expected if not any(party_words_match(name, g) for g in given)]
    extra = [g for g in given if not any(party_words_match(name, g) for name in expected)]
    if missing:
        found = len(expected) - len(missing)
        label = "Missing party" if len(missing) == 1 else "Missing parties"
        return False, (f"{label}: {'; '.join(missing)} ({found} of {len(expected)} parties named).")
    why = f"All {len(expected)} parties named."
    if extra:
        why += f" The model also named: {'; '.join(extra)}."
    return True, why


def _months(notice: Mapping[str, Any]) -> int | None:
    unit = str(notice["unit"])
    if unit == "month":
        return int(notice["amount"])
    if unit == "year":
        return int(notice["amount"]) * 12
    return None


def same_notice(expected: Mapping[str, Any], given: Mapping[str, Any]) -> bool:
    """The same amount and unit, the same number of days (day 1, week 7, month 30, year 365),
    or the same number of months (a year is 12), so "1 year" = "12 months" (§4.4, CL-005).
    """
    if int(expected["amount"]) == int(given["amount"]) and expected["unit"] == given["unit"]:
        return True
    days = int(expected["amount"]) * UNIT_DAYS[str(expected["unit"])]
    if days == int(given["amount"]) * UNIT_DAYS[str(given["unit"])]:
        return True
    months = _months(expected)
    return months is not None and months == _months(given)


def _compare_notice(
    expected: Mapping[str, Any], given: Mapping[str, Any], expected_txt: str, given_txt: str
) -> tuple[bool, str]:
    if int(expected["amount"]) == given["amount"] and expected["unit"] == given["unit"]:
        return True, f"Same: {given_txt}."
    if same_notice(expected, given):
        return True, f"Same length: {given_txt} = {expected_txt}."
    return False, f"The model said {given_txt}; the expected answer is {expected_txt}."


# ---------------------------------------------------------------------------------------------
# Quotes


def quote_found(quote: str | None, contract_text: ContractText) -> bool | None:
    """Whether the quote is in the contract: each piece between "..." must be found whole,
    after normalising spaces, quote marks and dashes. None when there is no quote or no text.
    """
    if not quote:
        return None
    text = contract_text()
    if text is None:
        return None
    pieces = [piece.strip("[]()") for piece in normalise(quote).split("...")]
    pieces = [piece for piece in pieces if piece]
    if not pieces:
        return None
    return all(piece in text for piece in pieces)


# ---------------------------------------------------------------------------------------------
# One field, and the whole answer


def judge_field(
    field: Field, entry: Mapping[str, Any], read: Read, contract_text: ContractText
) -> ItemVerdict:
    status = entry.get("status", "unlabelled")
    expected = entry.get("value")
    expected_txt = value_shown(field, entry)
    given_txt = answer_shown(field, read)
    found = quote_found(read.quote, contract_text) if read.in_form else None
    result: ItemResult
    format_problem = False

    if status not in SCORED_STATUSES:
        result = "skipped"
        reason = str(entry.get("reason") or "There is no reliable expected answer.")
        why = f"Not scored: {reason}"
    elif not read.in_form:
        result, format_problem = "wrong", True
        why = f"The answer has no {field.id} field in the asked form ({ASKED_FORM})."
    elif read.null:
        if status == "not_stated":
            result = "right"
            why = "The contract does not say this, and the model gave null."
        else:
            result = "missed"
            if status == "derived":
                why = (
                    "The model gave no value; the expected value, worked out from the "
                    f"contract's dates, is {expected_txt}."
                )
            else:
                why = (
                    "The model said the contract does not say this; it does (expected "
                    f"{expected_txt})."
                )
    elif read.problem:
        format_problem = True
        if status == "not_stated":
            result = "made_up"
            why = f"The contract does not say this, but the model gave a value. {read.problem}"
        else:
            result = "wrong"
            why = read.problem
    elif status == "not_stated":
        result = "made_up"
        why = f"The contract does not say this, but the model gave {given_txt}."
    else:
        right, why = _compare(field, expected, read.value, expected_txt, given_txt)
        result = "right" if right else "wrong"

    return ItemVerdict(
        item=field.id,
        result=result,
        expected=expected,
        answer=read.raw if read.in_form else None,
        expected_shown=expected_txt,
        answer_shown=given_txt,
        why=why,
        quote_found=found,
        expected_status=status,
        quote=read.quote,
        format_problem=format_problem,
        answer_key=answer_key(field, read),
    )


def _parse_failed(case: CaseData, why: str) -> JudgeResult:
    items = []
    for field in FIELDS:
        entry = case.expected.get(field.id) or {"status": "unlabelled", "reason": "Missing."}
        status = entry.get("status", "unlabelled")
        scored = status in SCORED_STATUSES
        items.append(
            ItemVerdict(
                item=field.id,
                result="wrong" if scored else "skipped",
                expected=entry.get("value"),
                answer=None,
                expected_shown=value_shown(field, entry),
                answer_shown="No answer",
                why=why if scored else f"Not scored: {entry.get('reason') or why}",
                quote_found=None,
                expected_status=status,
                quote=None,
                format_problem=False,
                answer_key=PARSE_FAILED_KEY,
            )
        )
    return JudgeResult(items=tuple(items), passed=False, parse_failed=True)


def judge_answer(case: CaseData, output_text: str, contract_text: ContractText) -> JudgeResult:
    """Judges one answer against the case's expected answers. `contract_text` gives the
    normalised contract text when a quote needs checking (None when it cannot be read).
    """
    try:
        data = parse_answer(output_text)
    except ParseFailure as failure:
        return _parse_failed(case, str(failure))
    items = []
    for field in FIELDS:
        entry = case.expected.get(field.id) or {"status": "unlabelled", "reason": "Missing."}
        items.append(judge_field(field, entry, read_field(data, field), contract_text))
    scored = [item for item in items if item.result != "skipped"]
    passed = all(item.result == "right" for item in scored)
    return JudgeResult(items=tuple(items), passed=passed, parse_failed=False)
