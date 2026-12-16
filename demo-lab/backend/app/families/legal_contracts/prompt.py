"""The prompt, version p1 (Demo_lab_mvp_implementation_phases.md §4.5).

The suite stores the exact system message (`suite.prompt_text`, with the as-of date written in)
and the user message template (`suite.settings["user_template"]`). Requests are built from what the
suite stores, never from these constants, so a frozen suite sends exactly what the owner approved.
A changed prompt is a new version (p2), never an edit to p1.
"""

from __future__ import annotations

PROMPT_VERSION = "p1"

# `{contract_text}` is replaced with the contract, as it is (str.replace, not str.format, so
# braces in a contract need no escaping).
USER_TEMPLATE = "Contract:\n<<<\n{contract_text}\n>>>"
CONTRACT_PLACEHOLDER = "{contract_text}"

_SYSTEM_P1 = """\
You read a commercial contract and fill in ten fields about it.

Answer with one JSON object and nothing else. It has exactly these ten keys, and each key holds \
an object with "value" and "quote":

{
  "parties":                     {"value": ["..."], "quote": "..."},
  "agreement_date":              {"value": "YYYY-MM-DD", "quote": "..."},
  "effective_date":              {"value": "YYYY-MM-DD", "quote": "..."},
  "governing_law":               {"value": "...", "quote": "..."},
  "expiration_date":             {"value": "YYYY-MM-DD", "quote": "..."},
  "renewal_term":                {"value": {"months": 12}, "quote": "..."},
  "notice_period":               {"value": {"amount": 90, "unit": "day"}, "quote": "..."},
  "termination_for_convenience": {"value": true, "quote": "..."},
  "cap_on_liability":            {"value": false, "quote": "..."},
  "notice_deadline":             {"value": "YYYY-MM-DD", "quote": null}
}

The fields:
- parties: the legal names of the parties to the contract, as a list of strings. Leave out role \
labels such as "Distributor" or "the Company".
- agreement_date: the date of the contract (the date it is made, dated or signed).
- effective_date: the date the contract takes effect.
- governing_law: the jurisdiction whose law governs the contract, for example "New York" or \
"England and Wales".
- expiration_date: the date the first term ends, or "perpetual" when the contract has no end date.
- renewal_term: when the contract renews, the length of each renewal in months, as \
{"months": n}. null when the contract does not renew.
- notice_period: how much notice must be given so that the contract does not renew, as \
{"amount": n, "unit": "day"}, where the unit is "day", "week", "month" or "year".
- termination_for_convenience: true when a party may end the contract without a reason (for \
convenience), with or without notice; otherwise false.
- cap_on_liability: true when the contract limits the amount a party must pay for liability; \
otherwise false.
- notice_deadline: counting from {as_of}, the last day a party can send a notice so that the \
contract does not renew. Work it out like this: start from the expiration date; each renewal \
ends one renewal term later than the date before it (count every date from the expiration date, \
adding the renewal term once, twice, and so on); from each of these dates, subtract the notice \
period; the answer is the first of these results that is on or after {as_of}. Add and subtract \
months and years as calendar months; when the day does not exist in that month, use the \
month's last day. null when the contract does not renew automatically, or when the dates needed \
are not stated.

Rules:
- When the contract does not say, the value is null.
- Write every date as YYYY-MM-DD.
- "quote" holds the exact words from the contract that support the value, copied character for \
character, at most 300 characters. It is null when the value is null, and for notice_deadline, \
which is calculated.
- Answer with the JSON object only: no Markdown and no explanation.
"""


def system_text(as_of: str) -> str:
    """The exact system message of p1, with the as-of date written in."""
    return _SYSTEM_P1.replace("{as_of}", as_of)
