"""The derived notice deadline and its steps (§4.4)."""

from __future__ import annotations

from datetime import date

import pytest

from app.families.legal_contracts.deadline import add_months, notice_deadline, subtract_notice

AS_OF = date(2026, 12, 16)
RAW = {"expiration": "12/31/16", "renewal": "successive 1 year", "notice": "90 days"}


def test_worked_example_of_the_plan() -> None:
    deadline = notice_deadline(date(2016, 12, 31), 12, {"amount": 90, "unit": "day"}, AS_OF, RAW)
    assert deadline.value == date(2027, 10, 2)
    assert deadline.calculation == (
        'Expiration date: 2016-12-31 (CUAD "Expiration Date-Answer" = "12/31/16")',
        'Renews every 12 months (CUAD "Renewal Term-Answer" = "successive 1 year")',
        'Notice: 90 days (CUAD "Notice Period To Terminate Renewal- Answer" = "90 days")',
        "Renewal dates: 2017-12-31, 2018-12-31, …, 2026-12-31, 2027-12-31",
        "2026-12-31 − 90 days = 2026-10-02, which is before 2026-12-16: too late",
        "2027-12-31 − 90 days = 2027-10-02, the first on or after 2026-12-16",
        "→ Answer: 2027-10-02",
    )


@pytest.mark.parametrize(
    ("day", "months", "want"),
    [
        (date(2015, 1, 31), 1, date(2015, 2, 28)),
        (date(2016, 1, 31), 1, date(2016, 2, 29)),
        (date(2015, 1, 31), 2, date(2015, 3, 31)),
        (date(2015, 3, 31), -1, date(2015, 2, 28)),
        (date(2016, 2, 29), 12, date(2017, 2, 28)),
        (date(2016, 2, 29), 48, date(2020, 2, 29)),
        (date(2015, 12, 15), 1, date(2016, 1, 15)),
        (date(2015, 1, 15), -1, date(2014, 12, 15)),
    ],
)
def test_add_months(day: date, months: int, want: date) -> None:
    assert add_months(day, months) == want


def test_month_end_does_not_drift() -> None:
    """Counted from E₀: 31 Jan, 28 Feb, 31 Mar, 30 Apr (not 28 Feb, 28 Mar, 28 Apr)."""
    deadline = notice_deadline(
        date(2015, 1, 31),
        1,
        {"amount": 1, "unit": "month"},
        date(2015, 3, 15),
        {"expiration": "1/31/15", "renewal": "successive 1 month", "notice": "1 month"},
    )
    assert deadline.value == date(2015, 3, 30)
    assert "Renewal dates: 2015-02-28, 2015-03-31, 2015-04-30" in deadline.calculation


def test_29_february() -> None:
    """Every renewal is counted from 29 Feb 2016: leap years land on the 29th again, and
    one year back from 29 Feb 2028 is 28 Feb 2027.
    """
    deadline = notice_deadline(
        date(2016, 2, 29),
        12,
        {"amount": 1, "unit": "year"},
        AS_OF,
        {"expiration": "2/29/16", "renewal": "successive 1 year", "notice": "1 year"},
    )
    assert deadline.value == date(2027, 2, 28)
    assert "2028-02-29 − 1 year = 2027-02-28, the first on or after 2026-12-16" in (
        deadline.calculation
    )
    assert "2027-02-28 − 1 year = 2026-02-28, which is before 2026-12-16: too late" in (
        deadline.calculation
    )


def test_a_deadline_on_the_as_of_date_counts() -> None:
    deadline = notice_deadline(
        date(2020, 12, 31),
        12,
        {"amount": 15, "unit": "day"},
        AS_OF,
        {"expiration": "12/31/20", "renewal": "successive 1 year", "notice": "15 days"},
    )
    assert deadline.value == AS_OF


def test_no_renewal_needed() -> None:
    deadline = notice_deadline(
        date(2027, 6, 30),
        12,
        {"amount": 30, "unit": "day"},
        AS_OF,
        {"expiration": "6/30/27", "renewal": "1 year", "notice": "30 days"},
    )
    assert deadline.value == date(2027, 5, 31)
    assert deadline.calculation[3] == (
        "No renewal needed: the first deadline is counted from the expiration date."
    )
    assert not any("too late" in step for step in deadline.calculation)


@pytest.mark.parametrize(
    ("notice", "want"),
    [
        ({"amount": 6, "unit": "week"}, date(2026, 11, 19)),
        ({"amount": 1, "unit": "year"}, date(2025, 12, 31)),
        ({"amount": 3, "unit": "month"}, date(2026, 9, 30)),
        ({"amount": 1, "unit": "day"}, date(2026, 12, 30)),
    ],
)
def test_subtract_notice(notice: dict[str, int | str], want: date) -> None:
    assert subtract_notice(date(2026, 12, 31), notice) == want


def test_long_lists_are_shortened() -> None:
    deadline = notice_deadline(
        date(2000, 1, 31),
        1,
        {"amount": 10, "unit": "day"},
        AS_OF,
        {"expiration": "1/31/00", "renewal": "successive 1 month", "notice": "10 days"},
    )
    assert deadline.value == date(2026, 12, 21)
    renewal_line = deadline.calculation[3]
    assert renewal_line == "Renewal dates: 2000-02-29, 2000-03-31, …, 2026-11-30, 2026-12-31"


def test_a_renewal_of_zero_months_is_refused() -> None:
    with pytest.raises(ValueError):
        notice_deadline(date(2020, 1, 1), 0, {"amount": 1, "unit": "day"}, AS_OF, RAW)
