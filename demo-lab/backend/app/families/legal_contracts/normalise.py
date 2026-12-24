"""Reading CUAD's short answers into the family's format, and normalising names for matching
(Demo_lab_mvp_implementation_phases.md §4.4).

Every reader returns a `Parsed`: `stated` with its value, `not_stated`, or `unlabelled` when there
is no reliable answer, always with a reason a person can read. CUAD's answers are written by hand,
so the readers accept the variants found in the real data (misspelt "successive", counts of
renewals, numbers in brackets, ...) and refuse anything else rather than guess.

The judge (CL-005) reuses `normalise_party_name` and `normalise_jurisdiction`.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from datetime import date
from typing import Any, Literal

ParsedStatus = Literal["stated", "not_stated", "unlabelled"]
DateKind = Literal["agreement", "effective", "expiration"]

# Agreement and effective dates further than this from the filing year are not believed.
MAX_YEARS_FROM_FILING = 50

_NUMBER_WORDS = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
}
_NUMBER = r"\d+(?:\.\d+)?|" + "|".join(_NUMBER_WORDS)


@dataclass(frozen=True)
class Parsed:
    status: ParsedStatus
    value: Any = None
    reason: str | None = None


def _unlabelled(reason: str) -> Parsed:
    return Parsed("unlabelled", None, reason)


def clean_text(raw: str) -> str:
    """NFKC (which also turns non-breaking spaces into spaces), spaces collapsed, trimmed."""
    return " ".join(unicodedata.normalize("NFKC", raw).split())


def _number(text: str) -> float:
    return float(_NUMBER_WORDS.get(text, text))


# ---------------------------------------------------------------------------------------------
# Filing dates, from CUAD's file names

_FILING_COMPACT = re.compile(r"_((?:19|20)\d{2})(\d{2})(\d{2})_")  # Name_20140520_10-Q_...
_FILING_SPLIT = re.compile(r"_(\d{2})_(\d{2})_((?:19|20)\d{2})-")  # NAME_05_27_2020-EX-...


def filing_date(filename: str) -> date | None:
    """The filing date written in a CUAD file name, or None (27 names carry no date)."""
    match = _FILING_COMPACT.search(filename)
    if match:
        year, month, day = (int(part) for part in match.groups())
    else:
        match = _FILING_SPLIT.search(filename)
        if not match:
            return None
        month, day, year = (int(part) for part in match.groups())
    try:
        return date(year, month, day)
    except ValueError:
        return None


# ---------------------------------------------------------------------------------------------
# Dates

_CUAD_DATE = re.compile(r"(\d{1,2})/(\d{1,2})/(\d{2}|\d{4})")


def _century(two_digits: int, filing_year: int, kind: DateKind) -> int | None:
    candidates = [century + two_digits for century in (1900, 2000, 2100)]
    if kind == "expiration":
        # The year between filing year − 20 and filing year + 79: exactly one candidate.
        fitting = [year for year in candidates if filing_year - 20 <= year <= filing_year + 79]
        return fitting[0] if fitting else None
    # Agreement and effective dates: nearest the filing year, and not after filing year + 1.
    fitting = [year for year in candidates if year <= filing_year + 1]
    if not fitting:
        return None
    year = min(fitting, key=lambda candidate: abs(candidate - filing_year))
    return year if abs(year - filing_year) <= MAX_YEARS_FROM_FILING else None


def parse_cuad_date(raw: str, filing_year: int | None, kind: DateKind) -> Parsed:
    """CUAD writes dates as M/D/YY (sometimes M/D/YYYY). Two-digit years get their century from
    the filing year. An empty answer, a partial date or two dates → unlabelled.
    """
    text = clean_text(raw)
    if not text:
        return _unlabelled("CUAD has no answer for this field.")
    if ";" in text:
        return _unlabelled(f"CUAD gives more than one date ({text}).")
    if "[]" in text:
        if re.fullmatch(r"\[\]/\[\]/\d{4}", text):
            return _unlabelled(f"CUAD gives only the year ({text}).")
        return _unlabelled(f"CUAD gives only part of the date ({text}).")
    match = _CUAD_DATE.fullmatch(text)
    if not match:
        return _unlabelled(f"CUAD's answer is not a date ({text}).")
    month, day, year_text = match.groups()
    year = int(year_text)
    if len(year_text) == 2:
        if filing_year is None:
            return _unlabelled(
                f"CUAD gives a two-digit year ({text}) and the filing year is unknown, so the "
                "century is unclear."
            )
        century_year = _century(year, filing_year, kind)
        if century_year is None:
            return _unlabelled(
                f"The century of {text} is unclear (the contract was filed in {filing_year})."
            )
        year = century_year
    try:
        value = date(year, int(month), int(day))
    except ValueError:
        return _unlabelled(f"CUAD's answer is not a real date ({text}).")
    return Parsed("stated", value.isoformat())


def parse_expiration(raw: str, filing_year: int | None) -> Parsed:
    """A date, or "perpetual" in any case."""
    if clean_text(raw).casefold() == "perpetual":
        return Parsed("stated", "perpetual")
    return parse_cuad_date(raw, filing_year, "expiration")


# ---------------------------------------------------------------------------------------------
# Durations

_SUCCESSIVE = re.compile(r"\bsu\w*c\w*\b")  # successive, succesive, successine, sucessive, ...
_RENEWAL = re.compile(
    rf"(?:(?P<count>{_NUMBER})\s+)?(?:successive\s+)?(?P<n>{_NUMBER})(?:\s*\(\d+\))?"
    r"\s+(?P<unit>years?|months?|weeks?|days?)"
)
_NOTICE = re.compile(rf"(?P<n>{_NUMBER})\s+(?P<unit>days?|weeks?|months?|years?)")


@dataclass(frozen=True)
class Renewal:
    parsed: Parsed
    # How many renewals CUAD says there can be, e.g. 3 in "3 successive 1 year"; None when
    # CUAD gives no limit.
    limit: int | None = None


def parse_renewal(raw: str) -> Renewal:
    """The length of each renewal, in whole months. Empty → not_stated (no renewal). A count in
    front ("3 successive 1 year") is kept as `limit`. Days, weeks, dates, "perpetual" and more
    than one value → unlabelled.
    """
    text = clean_text(raw).casefold()
    if not text:
        return Renewal(Parsed("not_stated", None, "CUAD found no renewal term."))
    if "[]" in text:
        return Renewal(_unlabelled(f"CUAD gives no number ({raw.strip()})."))
    if "perpetual" in text:
        return Renewal(_unlabelled(f"CUAD's answer is not a length ({raw.strip()})."))
    if any(mark in text for mark in (";", ",", "/")):
        return Renewal(_unlabelled(f"CUAD gives more than one value ({raw.strip()})."))
    text = _SUCCESSIVE.sub("successive", text)
    match = _RENEWAL.fullmatch(text)
    if not match:
        return Renewal(_unlabelled(f"CUAD's answer is not a plain length ({raw.strip()})."))
    unit = match["unit"].rstrip("s")
    if unit in ("day", "week"):
        return Renewal(
            _unlabelled(f"CUAD gives the renewal in {unit}s, not whole months ({raw.strip()}).")
        )
    months = _number(match["n"]) * (12 if unit == "year" else 1)
    if months < 1 or months != int(months):
        return Renewal(_unlabelled(f"The renewal is not a whole number of months ({raw.strip()})."))
    limit = int(_number(match["count"])) if match["count"] else None
    return Renewal(Parsed("stated", {"months": int(months)}), limit)


def parse_notice(raw: str) -> Parsed | None:
    """The notice period as {"amount": n, "unit": "day"|"week"|"month"|"year"}. None when CUAD
    has no answer: the caller decides between not_stated and unlabelled.
    """
    text = clean_text(raw).casefold()
    if not text:
        return None
    if "[]" in text:
        return _unlabelled(f"CUAD gives no number ({raw.strip()}).")
    if any(mark in text for mark in (";", "/", ",")):
        return _unlabelled(f"CUAD gives more than one value ({raw.strip()}).")
    text = " ".join(text.replace("(", " ").replace(")", " ").split())
    match = _NOTICE.fullmatch(text)
    if not match:
        return _unlabelled(f"CUAD's answer is not a plain length ({raw.strip()}).")
    amount = _number(match["n"])
    if amount < 1 or amount != int(amount):
        return _unlabelled(f"The notice is not a whole number ({raw.strip()}).")
    return Parsed("stated", {"amount": int(amount), "unit": match["unit"].rstrip("s")})


# ---------------------------------------------------------------------------------------------
# Yes / no, governing law


def parse_yes_no(raw: str) -> Parsed:
    text = clean_text(raw).casefold()
    if text == "yes":
        return Parsed("stated", True)
    if text == "no":
        return Parsed("stated", False)
    if not text:
        return _unlabelled("CUAD has no answer for this field.")
    return _unlabelled(f"CUAD's answer is not Yes or No ({raw.strip()}).")


def parse_governing_law(raw: str) -> Parsed:
    text = clean_text(raw)
    if not text:
        return Parsed("not_stated", None, "CUAD found no governing law clause.")
    if ";" in text:
        # Usually a different law for each party or each matter: no single right answer.
        return _unlabelled(f"CUAD gives more than one governing law ({text}).")
    return Parsed("stated", text)


# ---------------------------------------------------------------------------------------------
# Parties

_DOUBLE_QUOTES = '"“”„«»'
_ROLE_LABEL = re.compile(r"\(([^()]*)\)")
_DEFINED_TERM = re.compile(r"[\"“”'‘’].*[\"“”'‘’]")
_NOT_A_NAME = ("referred to as", "hereinafter")


def _is_role_label(inner: str) -> bool:
    stripped = inner.strip()
    return any(mark in stripped for mark in _DOUBLE_QUOTES) or stripped[:1] in ("'", "‘")


def split_parties(raw: str) -> Parsed:
    """CUAD's `Parties-Answer`, e.g. `Ingram Micro ("Distributor"); NETGEAR, Inc. ("NETGEAR")`,
    as a list of names. Role labels (brackets holding a quote mark) are removed; other brackets
    ("formerly known as ...") stay. Fewer than two names → unlabelled.
    """
    text = clean_text(raw)
    if not text:
        return _unlabelled("CUAD has no answer for this field.")
    names: list[str] = []
    seen: set[str] = set()
    for part in text.split(";"):
        name = _ROLE_LABEL.sub(lambda m: "" if _is_role_label(m[1]) else m[0], part)
        name = " ".join(name.split()).strip(" ,")
        if not name or _DEFINED_TERM.fullmatch(name):
            continue
        if any(phrase in name.casefold() for phrase in _NOT_A_NAME):
            continue
        folded = name.casefold()
        if folded not in seen:
            seen.add(folded)
            names.append(name)
    if len(names) < 2:
        return _unlabelled(f"CUAD lists fewer than two parties ({text}).")
    return Parsed("stated", names)


# ---------------------------------------------------------------------------------------------
# Normalising for matching (the judge, CL-005)

_LEGAL_SUFFIXES = frozenset(
    {"inc", "incorporated", "corp", "corporation", "ltd", "limited", "llc", "co", "company"}
)


def normalise_party_name(name: str) -> str:
    """Lower case, no punctuation or quotes, and legal suffixes at the end dropped, so
    "NETGEAR, Inc." and "Netgear Incorporated" both become "netgear".
    """
    text = unicodedata.normalize("NFKC", name).casefold().replace("&", " and ")
    text = re.sub(r"\bl\.\s*l\.\s*c\b\.?", "llc", text)
    words = re.sub(r"[^\w\s]", " ", text).split()
    while len(words) > 1 and words[-1] in _LEGAL_SUFFIXES:
        words.pop()
    return " ".join(words)


_JURISDICTION_PREFIXES = (
    "the laws of ",
    "laws of ",
    "internal laws of ",
    "federal laws of ",
    "the state of ",
    "state of ",
    "province of ",
    "commonwealth of ",
    "the ",
)
# A country after a comma, dropped when something comes before it: "Ontario, Canada" is
# Ontario, and "England and Wales, UK" is England and Wales (CL-005).
_TRAILING_COUNTRY = re.compile(
    r",\s*(?:canada|uk|u\.k\.|united kingdom|usa|u\.s\.a\.?|us|u\.s\.?"
    r"|united states(?: of america)?)\s*\.?$"
)
_JURISDICTION_ALIASES = {
    "ny": "new york",
    "england": "england and wales",
    "prc": "people's republic of china",
    "china": "people's republic of china",
    "uk": "united kingdom",
    "federal republic of germany": "germany",
    "republic of kazakhstan": "kazakhstan",
    "hong kong sar": "hong kong",
    "hong kong special administrative region": "hong kong",
    "washington state": "washington",
}


def normalise_jurisdiction(text: str) -> str:
    """Lower case; "the", "state of", "laws of", "province of", "commonwealth of", a trailing
    country after a comma, and punctuation dropped; a few aliases. "the State of New York",
    "New York, USA" and "NY" all become "new york".
    """
    value = unicodedata.normalize("NFKC", text).casefold().replace("’", "'").strip()
    stripped = _TRAILING_COUNTRY.sub("", value)
    if stripped.strip(" ,."):
        value = stripped
    value = value.replace(".", "")
    value = " ".join(re.sub(r"[^\w\s']", " ", value).split())
    changed = True
    while changed:
        changed = False
        for prefix in _JURISDICTION_PREFIXES:
            if value.startswith(prefix):
                value = value[len(prefix) :]
                changed = True
    return _JURISDICTION_ALIASES.get(value, value)


def party_words_match(expected: str, given: str) -> bool:
    """Whether two party names are the same party: after `normalise_party_name`, the words of
    one appear as consecutive words of the other. Whole words only, so "Co" never matches
    "Cooper". "NETGEAR, Inc." matches "Netgear" and "NETGEAR Inc. (Delaware)".
    """
    a = normalise_party_name(expected).split()
    b = normalise_party_name(given).split()
    if not a or not b:
        return False
    short, long = (a, b) if len(a) <= len(b) else (b, a)
    return any(
        long[start : start + len(short)] == short for start in range(len(long) - len(short) + 1)
    )
