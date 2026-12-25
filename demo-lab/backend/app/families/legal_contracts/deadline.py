"""The derived `notice_deadline` and its steps (Demo_lab_mvp_implementation_phases.md §4.4).

E₀ is the expiration date, and the k-th renewal ends at Eₖ = E₀ + k·R months, always counted from
E₀: counting from the previous date would drift at month ends (31 Jan → 29 Feb → 29 Mar). A day
that does not exist in the target month becomes that month's last day. For each Eₖ the deadline is
Dₖ = Eₖ − the notice period (months and years as calendar months, days and weeks as days). The
answer is the first Dₖ on or after the suite's as-of date.
"""

from __future__ import annotations

import calendar
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, timedelta

# Renewals looked at before giving up. Every Dₖ is later than the one before, so this is only
# reached with a broken input.
MAX_RENEWALS = 1200
# Renewal dates listed in full; a longer list shows its first two and last two.
_LIST_IN_FULL = 4

_DAYS_PER_UNIT = {"day": 1, "week": 7}


@dataclass(frozen=True)
class Deadline:
    value: date
    calculation: tuple[str, ...]


def add_months(day: date, months: int) -> date:
    """Calendar months (negative to go back). Clamped to the target month's last day."""
    years, month_index = divmod(day.month - 1 + months, 12)
    year = day.year + years
    month = month_index + 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def subtract_notice(day: date, notice: Mapping[str, int | str]) -> date:
    amount = int(notice["amount"])
    unit = str(notice["unit"])
    if unit == "month":
        return add_months(day, -amount)
    if unit == "year":
        return add_months(day, -12 * amount)
    return day - timedelta(days=amount * _DAYS_PER_UNIT[unit])


def notice_shown(notice: Mapping[str, int | str]) -> str:
    amount = int(notice["amount"])
    return f"{amount} {notice['unit']}{'' if amount == 1 else 's'}"


def _dates_shown(dates: list[date]) -> str:
    shown = [d.isoformat() for d in dates]
    if len(shown) > _LIST_IN_FULL:
        shown = [*shown[:2], "…", *shown[-2:]]
    return ", ".join(shown)


def notice_deadline(
    expiration: date,
    renewal_months: int,
    notice: Mapping[str, int | str],
    as_of: date,
    raw: Mapping[str, str],
) -> Deadline:
    """The deadline and the steps the screens show. `raw` holds CUAD's three answers, word for
    word, under "expiration", "renewal" and "notice".
    """
    if renewal_months < 1:
        raise ValueError("The renewal term must be at least one month.")
    notice_text = notice_shown(notice)
    steps = [
        f'Expiration date: {expiration.isoformat()} (CUAD "Expiration Date-Answer" = '
        f'"{raw["expiration"]}")',
        f'Renews every {renewal_months} months (CUAD "Renewal Term-Answer" = "{raw["renewal"]}")',
        f'Notice: {notice_text} (CUAD "Notice Period To Terminate Renewal- Answer" = '
        f'"{raw["notice"]}")',
    ]
    as_of_text = as_of.isoformat()
    previous: tuple[date, date] | None = None
    for k in range(MAX_RENEWALS + 1):
        end = add_months(expiration, k * renewal_months)
        deadline = subtract_notice(end, notice)
        if deadline >= as_of:
            break
        previous = (end, deadline)
    else:
        raise ValueError("No deadline found within the renewal limit.")

    if k == 0:
        steps.append("No renewal needed: the first deadline is counted from the expiration date.")
    else:
        renewals = [add_months(expiration, i * renewal_months) for i in range(1, k + 1)]
        steps.append(f"Renewal dates: {_dates_shown(renewals)}")
    if previous is not None:
        end_before, deadline_before = previous
        steps.append(
            f"{end_before.isoformat()} − {notice_text} = {deadline_before.isoformat()}, which is "
            f"before {as_of_text}: too late"
        )
    steps.append(
        f"{end.isoformat()} − {notice_text} = {deadline.isoformat()}, the first on or after "
        f"{as_of_text}"
    )
    steps.append(f"→ Answer: {deadline.isoformat()}")
    return Deadline(deadline, tuple(steps))
