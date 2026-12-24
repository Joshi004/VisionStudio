"""CUAD's short answers read into the family's format (§4.4). The cases are CUAD v1's own distinct
values (`master_clauses.csv`, read 2026-12-17), plus edge cases of each rule.
"""

from __future__ import annotations

from datetime import date
from typing import Any

import pytest

from app.families.legal_contracts.normalise import (
    filing_date,
    normalise_jurisdiction,
    normalise_party_name,
    parse_cuad_date,
    parse_expiration,
    parse_governing_law,
    parse_notice,
    parse_renewal,
    parse_yes_no,
    party_words_match,
    split_parties,
)

# Every distinct non-empty `Renewal Term-Answer` in CUAD v1: (months, limit), or None.
RENEWALS: list[tuple[str, tuple[int, int | None] | None]] = [
    ("successive 1 year", (12, None)),
    ("1 year", (12, None)),
    ("perpetual", None),
    ("successive 5 years", (60, None)),
    ("successive 2 years", (24, None)),
    ("3 years", (36, None)),
    ("2 years", (24, None)),
    ("successive 1 month", (1, None)),
    ("Successive 1 year", (12, None)),
    ("successive 3 years", (36, None)),
    ("12 months", (12, None)),
    ("5 years", (60, None)),
    ("10 years", (120, None)),
    ("successive 6 months", (6, None)),
    ("succesive 1 year", (12, None)),
    ("successive 12 months", (12, None)),
    ("perpetual, 11/15/2014", None),
    ("7/22/2019; 7/22/2022", None),
    ("successive 5 year", (60, None)),
    ("three (3) years", (36, None)),
    ("3 successive 1 year", (12, 3)),
    ("5 years; 2 years", None),
    ("successive 10 years", (120, None)),
    ("4 years, 6 months", None),
    ("24 months", (24, None)),
    ("Perpetual", None),
    ("0.5 year", (6, None)),
    ("1 month", (1, None)),
    ("successine 1 year", (12, None)),
    ("2 successive 5 years", (60, 2)),
    ("12 Months", (12, None)),
    ("successive 12 months; successive 6 months;", None),
    ("2 5 years", (60, 2)),
    ("four successive 10 years", (120, 4)),
    ("successive [] years", None),
    ("successive []", None),
    ("succsive 1 year", (12, None)),
    ("10 1 years", (12, 10)),
    ("30 days", None),
    ("6 months", (6, None)),
    ("2 successive 10 years", (120, 2)),
    ("sucessive 1 year", (12, None)),
    ("7 years", (84, None)),
    ("10 successive 1 year", (12, 10)),
]


@pytest.mark.parametrize(("raw", "want"), RENEWALS)
def test_renewal(raw: str, want: tuple[int, int | None] | None) -> None:
    renewal = parse_renewal(raw)
    if want is None:
        assert renewal.parsed.status == "unlabelled"
        assert renewal.parsed.reason
    else:
        assert renewal.parsed.status == "stated"
        assert renewal.parsed.value == {"months": want[0]}
        assert renewal.limit == want[1]


def test_renewal_empty_is_not_stated() -> None:
    renewal = parse_renewal("  ")
    assert renewal.parsed.status == "not_stated"
    assert renewal.parsed.value is None


# Every distinct non-empty `Notice Period To Terminate Renewal- Answer` in CUAD v1.
NOTICES: list[tuple[str, dict[str, Any] | None]] = [
    ("30 days", {"amount": 30, "unit": "day"}),
    ("90 days", {"amount": 90, "unit": "day"}),
    ("60 days", {"amount": 60, "unit": "day"}),
    ("6 months", {"amount": 6, "unit": "month"}),
    ("180 days", {"amount": 180, "unit": "day"}),
    ("12 months", {"amount": 12, "unit": "month"}),
    ("120 days", {"amount": 120, "unit": "day"}),
    ("3 months", {"amount": 3, "unit": "month"}),
    ("1 year", {"amount": 1, "unit": "year"}),
    ("180 days / 6 months", None),
    ("60) days", {"amount": 60, "unit": "day"}),
    ("5 days", {"amount": 5, "unit": "day"}),
    ("15 days", {"amount": 15, "unit": "day"}),
    ("(6) months", {"amount": 6, "unit": "month"}),
    ("3 Months", {"amount": 3, "unit": "month"}),
    ("6 months; 12 months", None),
    ("60 days; 180 days", None),
    ("65 days", {"amount": 65, "unit": "day"}),
    ("1 month", {"amount": 1, "unit": "month"}),
    ("[]", None),
    ("6 weeks", {"amount": 6, "unit": "week"}),
]


@pytest.mark.parametrize(("raw", "want"), NOTICES)
def test_notice(raw: str, want: dict[str, Any] | None) -> None:
    parsed = parse_notice(raw)
    assert parsed is not None
    if want is None:
        assert parsed.status == "unlabelled"
        assert parsed.reason
    else:
        assert (parsed.status, parsed.value) == ("stated", want)


def test_notice_empty_is_left_to_the_caller() -> None:
    assert parse_notice("") is None


@pytest.mark.parametrize(
    ("raw", "filing_year", "kind", "want"),
    [
        ("5/8/14", 2014, "agreement", "2014-05-08"),
        ("7/11/06", 2007, "effective", "2006-07-11"),
        ("12/31/2020", None, "agreement", "2020-12-31"),  # four digits need no filing year
        ("1/1/99", 2000, "agreement", "1999-01-01"),
        ("1/1/01", 2000, "agreement", "2001-01-01"),  # filing year + 1 is allowed
        ("1/1/02", 2000, "agreement", None),  # 2002 is too late, and 1902 is 98 years off
        ("12/1/50", 2000, "agreement", "1950-12-01"),  # 50 years from filing: still believed
        ("12/1/49", 2000, "agreement", None),  # 51 years
        ("1/1/36", 2019, "expiration", "2036-01-01"),
        ("6/1/00", 1999, "expiration", "2000-06-01"),
        ("12/31/98", 1999, "expiration", "1998-12-31"),
        ("12/31/79", 1999, "expiration", "1979-12-31"),  # filing year − 20
        ("12/31/78", 1999, "expiration", "2078-12-31"),  # filing year + 79
        ("5/8/14", None, "agreement", None),  # two digits, no filing year
        ("2/30/14", 2014, "agreement", None),
        ("[]/[]/2020", 2020, "agreement", None),
        ("09/[]/2019", 2019, "agreement", None),
        ("04/30/[]", 2019, "agreement", None),
        ("[]/[]/[]", 2019, "expiration", None),
        ("09/01/2006; 8/31/2007", 2007, "effective", None),
        ("", 2014, "agreement", None),
        ("May 8, 2014", 2014, "agreement", None),
    ],
)
def test_cuad_date(raw: str, filing_year: int | None, kind: Any, want: str | None) -> None:
    parsed = parse_cuad_date(raw, filing_year, kind)
    if want is None:
        assert parsed.status == "unlabelled"
        assert parsed.reason
    else:
        assert (parsed.status, parsed.value) == ("stated", want)


def test_year_only_reason() -> None:
    assert parse_cuad_date("[]/[]/2020", 2020, "agreement").reason == (
        "CUAD gives only the year ([]/[]/2020)."
    )


@pytest.mark.parametrize("raw", ["perpetual", "Perpetual", " PERPETUAL "])
def test_perpetual(raw: str) -> None:
    assert parse_expiration(raw, 2014).value == "perpetual"


def test_expiration_date() -> None:
    assert parse_expiration("12/31/14", 2014).value == "2014-12-31"


@pytest.mark.parametrize(
    ("filename", "want"),
    [
        (
            "CybergyHoldingsInc_20140520_10-Q_EX-10.27_8605784_EX-10.27_Affiliate Agreement.pdf",
            date(2014, 5, 20),
        ),
        ("SLINGERBAGINC_05_27_2020-EX-10.7-CONSULTING AGREEMENT.PDF", date(2020, 5, 27)),
        ("MACY'S,INC_05_11_2020-EX-99.4-JOINT FILING AGREEMENT.PDF", date(2020, 5, 11)),
        ("Sonos, Inc. - Manufacturing Agreement .PDF", None),
        ("LECLANCHÉ S.A. - JOINT DEVELOPMENT AND MARKETING AGREEMENT.PDF", None),
    ],
)
def test_filing_date(filename: str, want: date | None) -> None:
    assert filing_date(filename) == want


@pytest.mark.parametrize(
    ("raw", "want"),
    [
        (
            'Ingram Micro ("Distributor"); NETGEAR, Inc. ("NETGEAR")',
            ["Ingram Micro", "NETGEAR, Inc."],
        ),
        (
            'Birch First Global Investments Inc. ("Company"); Mount Kowledge Holdings Inc. '
            '("Marketing Affiliate", "MA")',
            ["Birch First Global Investments Inc.", "Mount Kowledge Holdings Inc."],
        ),
        (  # curly quotes and non-breaking spaces
            'CONVERGTV,\xa0INC.\xa0(“ConvergTV”); Fulucai Productions Ltd. ("Producer")',
            ["CONVERGTV, INC.", "Fulucai Productions Ltd."],
        ),
        (  # a bracket without a quote is part of the name
            'RSL COM PrimeCall, Inc. ("PrimeCall"); deltathree.com, Inc. (formerly known as '
            'Delta Three, Inc.) ("DeltaThree")',
            [
                "RSL COM PrimeCall, Inc.",
                "deltathree.com, Inc. (formerly known as Delta Three, Inc.)",
            ],
        ),
        ('Acme Corp; "Company"; Beta LLC', ["Acme Corp", "Beta LLC"]),
        ('Acme Corp; the parties referred to as "Parties"; Beta LLC', ["Acme Corp", "Beta LLC"]),
        ("Acme Corp; ACME CORP; Beta LLC", ["Acme Corp", "Beta LLC"]),
        ("Acme Corp ('Acme'); Beta LLC", ["Acme Corp", "Beta LLC"]),
    ],
)
def test_split_parties(raw: str, want: list[str]) -> None:
    parsed = split_parties(raw)
    assert (parsed.status, parsed.value) == ("stated", want)


@pytest.mark.parametrize("raw", ['Acme Corp ("Acme")', "", 'Acme Corp; "Company"'])
def test_fewer_than_two_parties(raw: str) -> None:
    parsed = split_parties(raw)
    assert parsed.status == "unlabelled"
    assert parsed.reason


@pytest.mark.parametrize(
    ("raw", "want"), [("Yes", True), ("no", False), ("", None), ("Maybe", None)]
)
def test_yes_no(raw: str, want: bool | None) -> None:
    parsed = parse_yes_no(raw)
    if want is None:
        assert parsed.status == "unlabelled"
    else:
        assert (parsed.status, parsed.value) == ("stated", want)


@pytest.mark.parametrize(
    ("name", "want"),
    [
        ("NETGEAR, Inc.", "netgear"),
        ("Netgear Incorporated", "netgear"),
        ("Acme L.L.C.", "acme"),
        ("Fulucai Productions Ltd.", "fulucai productions"),
        ("The Coca-Cola Company", "the coca cola"),
        ("Smith & Sons Co., Ltd.", "smith and sons"),
        ("Corporation", "corporation"),  # a lone suffix stays
    ],
)
def test_normalise_party_name(name: str, want: str) -> None:
    assert normalise_party_name(name) == want


@pytest.mark.parametrize(
    ("text", "want"),
    [
        ("New York", "new york"),
        ("the State of New York", "new york"),
        ("NY", "new york"),
        ("N.Y.", "new york"),
        ("England", "england and wales"),
        ("People’s Republic of China", "people's republic of china"),
        ("PRC", "people's republic of china"),
        ("Commonwealth of Massachusetts", "massachusetts"),
        ("the laws of the State of Delaware", "delaware"),
        # CL-005: a trailing country, more prefixes, more aliases (the suite's real values).
        ("Ontario, Canada", "ontario"),
        ("British Columbia, Canada", "british columbia"),
        ("the Province of British Columbia", "british columbia"),
        ("England and Wales, UK", "england and wales"),
        ("New York, United States of America", "new york"),
        ("Delaware, U.S.A.", "delaware"),
        ("the internal laws of the State of Illinois", "illinois"),
        ("Federal Republic of Germany", "germany"),
        ("Republic of Kazakhstan", "kazakhstan"),
        ("Hong Kong SAR", "hong kong"),
        ("Washington State", "washington"),
        ("United States", "united states"),  # a country alone stays
        (", Canada", "canada"),
    ],
)
def test_normalise_jurisdiction(text: str, want: str) -> None:
    assert normalise_jurisdiction(text) == want


@pytest.mark.parametrize(
    ("expected", "given", "match"),
    [
        ("NETGEAR, Inc.", "Netgear", True),
        ("NETGEAR, Inc.", "NETGEAR Inc. (Delaware)", True),
        ("INSTITUTE OF GRASSLAND AND ENVIRONMENTAL RESEARCH", "Institute of Grassland", True),
        ("Ceres, Inc.", "CERES, INC.", True),
        ("Smith & Sons Co.", "Smith and Sons", True),
        ("Co", "Cooper Industries", False),  # whole words only
        ("Lifeway Foods, Inc.", "Ludmila Smolyansky", False),
        ("Acme", "", False),
        ("", "Acme", False),
    ],
)
def test_party_words_match(expected: str, given: str, match: bool) -> None:
    assert party_words_match(expected, given) is match


def test_governing_law() -> None:
    assert parse_governing_law("New York").value == "New York"
    assert parse_governing_law("").status == "not_stated"
    several = parse_governing_law("Texas; Singapore; Belgium")
    assert several.status == "unlabelled"
    assert several.reason == "CUAD gives more than one governing law (Texas; Singapore; Belgium)."
