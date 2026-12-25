"""Prices and the cost of an attempt (Demo_lab_mvp_implementation_phases.md §4.8, CD-16).

Cost = units × a dated price. Costs are never typed in by hand: an attempt saves its calculation
(`attempt.cost`) with the price it used, so the proof view shows the real figures and old runs can
be re-priced (CL-005).

For text models the units are tokens. Reasoning tokens are inside the completion tokens. Cached
prompt tokens use the cached price when the price has one; otherwise they cost the same as other
prompt tokens. Later kinds of model (images, seconds, ...) get their own formula here.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping
from datetime import date
from typing import Any

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Attempt, Price, Run
from app.db.session import SessionLocal
from app.engine.price_list import PRICE_LIST

UNIT_KINDS = ("tokens",)  # later images, seconds, characters, gpu_hours
PER_M = 1_000_000
# Costs are kept to a billionth of a dollar, so float noise does not show.
_DIGITS = 9

_logger = logging.getLogger(__name__)


def usd(value: float) -> float:
    return round(value, _DIGITS)


def rates_problem(unit_kind: str, rates: Mapping[str, Any]) -> str | None:
    """A sentence saying what is wrong with `rates`, or None when they are usable."""
    if unit_kind not in UNIT_KINDS:
        return f"Only {', '.join(UNIT_KINDS)} prices are supported for now, not {unit_kind!r}."
    allowed = {"input_per_m", "output_per_m", "cached_input_per_m"}
    unknown = set(rates) - allowed
    if unknown:
        return f"Unknown rate(s): {', '.join(sorted(unknown))}."
    for name in ("input_per_m", "output_per_m"):
        value = rates.get(name)
        if isinstance(value, bool) or not isinstance(value, int | float) or value < 0:
            return f"{name} must be a number of dollars per 1M tokens, 0 or more."
    cached = rates.get("cached_input_per_m")
    if cached is not None and (
        isinstance(cached, bool) or not isinstance(cached, int | float) or cached < 0
    ):
        return "cached_input_per_m must be empty or a number of dollars per 1M tokens, 0 or more."
    return None


async def price_for(session: AsyncSession, provider: str, model: str, on: date) -> Price | None:
    """The price valid on `on`: the one with the latest `valid_from` on or before it."""
    return await session.scalar(
        select(Price)
        .where(Price.provider == provider, Price.model == model, Price.valid_from <= on)
        .order_by(Price.valid_from.desc(), Price.id.desc())
        .limit(1)
    )


def cost_of(
    price_id: int | None,
    unit_kind: str,
    rates: Mapping[str, Any],
    counts: Mapping[str, int | None],
    *,
    estimated: bool,
) -> dict[str, Any]:
    """The cost calculation for some token counts, as saved on an attempt (§4.8)."""
    if unit_kind != "tokens":
        raise ValueError(f"No cost formula for {unit_kind!r} prices yet.")
    prompt = int(counts.get("prompt_tokens") or 0)
    completion = int(counts.get("completion_tokens") or 0)
    cached = min(int(counts.get("cached_tokens") or 0), prompt)
    input_per_m = float(rates["input_per_m"])
    output_per_m = float(rates["output_per_m"])
    cached_per_m = rates.get("cached_input_per_m")

    if cached and cached_per_m is not None:
        input_usd = (prompt - cached) * input_per_m / PER_M
        cached_usd = cached * float(cached_per_m) / PER_M
    else:  # no cached price: every prompt token costs the input price
        input_usd = prompt * input_per_m / PER_M
        cached_usd = 0.0
    output_usd = completion * output_per_m / PER_M
    return {
        "price_id": price_id,
        "unit_kind": unit_kind,
        "prompt_tokens": prompt,
        "cached_tokens": cached,
        "input_per_m": input_per_m,
        "cached_input_per_m": float(cached_per_m) if cached_per_m is not None else None,
        "input_usd": usd(input_usd),
        "cached_input_usd": usd(cached_usd),
        "completion_tokens": completion,
        "reasoning_tokens": counts.get("reasoning_tokens"),
        "output_per_m": output_per_m,
        "output_usd": usd(output_usd),
        "total_usd": usd(input_usd + cached_usd + output_usd),
        "estimated": estimated,
    }


def attempt_cost(
    price: Price, counts: Mapping[str, int | None], *, estimated: bool
) -> dict[str, Any]:
    return cost_of(price.id, price.unit_kind, price.rates, counts, estimated=estimated)


def call_usd(rates: Mapping[str, Any], prompt_tokens: int, completion_tokens: int) -> float:
    """The estimated cost of one call (no cached tokens are assumed)."""
    counts = {"prompt_tokens": prompt_tokens, "completion_tokens": completion_tokens}
    return float(cost_of(None, "tokens", rates, counts, estimated=True)["total_usd"])


async def price_in_use(session: AsyncSession, price_id: int) -> bool:
    """Whether a run uses this price (a target's `price_id`) or an attempt's cost was worked out
    with it. Such a price is never changed: a new dated row is added instead.
    """
    used_by_attempt = await session.scalar(
        select(Attempt.id)
        .where(
            and_(
                Attempt.cost.is_not(None),
                func.json_extract(Attempt.cost, "$.price_id") == price_id,
            )
        )
        .limit(1)
    )
    if used_by_attempt is not None:
        return True
    for targets in await session.scalars(select(Run.targets)):
        if any(target.get("price_id") == price_id for target in targets or []):
            return True
    return False


async def seed_prices() -> int:
    """Adds the listed prices that are missing (§4.8). Returns how many were added."""
    added = 0
    async with SessionLocal() as session:
        for listed in PRICE_LIST:
            exists = await session.scalar(
                select(Price.id)
                .where(
                    Price.provider == listed.provider,
                    Price.model == listed.model,
                    Price.valid_from == listed.valid_from,
                )
                .limit(1)
            )
            if exists is not None:
                continue
            session.add(
                Price(
                    provider=listed.provider,
                    model=listed.model,
                    unit_kind=listed.unit_kind,
                    rates=listed.rates,
                    valid_from=listed.valid_from,
                    source_url=listed.source_url,
                    read_on=listed.read_on,
                    note=listed.note,
                    confirmed_at=None,
                )
            )
            added += 1
        await session.commit()
    if added:
        _logger.info("prices: added %d listed price(s), unconfirmed", added)
    return added
