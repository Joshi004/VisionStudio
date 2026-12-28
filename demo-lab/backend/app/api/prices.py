"""Prices (§4.8): `GET /api/prices`, `POST /api/prices`, `PUT /api/prices/{id}` and
`POST /api/prices/{id}/confirm`.

A price is dated. The rows start from Bitdeer's public page (`engine/price_list.py`) and stay
unconfirmed until the owner confirms them (CL-006); a run refuses unconfirmed prices unless it is
created with `allow_unconfirmed_prices`. A price a run or an attempt uses is never changed (409):
a new row with a later `valid_from` is added instead, so old costs stay traceable. Changing a
price clears its confirmation.

`current` marks the row a run started today would use, and `default_target` the MVP's models
(CD-10): the Prices and New run screens (CL-006) read both, so neither works them out itself.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.db.models import Price
from app.db.session import SessionDep
from app.db.types import utcnow
from app.engine.models import MVP_MODELS
from app.engine.pricing import price_for, price_in_use, rates_problem
from app.engine.runs import model_label
from app.providers.registry import PROVIDERS

router = APIRouter(tags=["prices"])

_DEFAULT_TARGETS = {(model.provider, model.model) for model in MVP_MODELS}


class PriceOut(BaseModel):
    id: int
    provider: str
    model: str
    label: str
    unit_kind: str
    rates: dict[str, Any]
    valid_from: date
    source_url: str | None
    read_on: date | None
    note: str | None
    confirmed_at: datetime | None
    created_at: datetime
    in_use: bool  # a run or an attempt uses it, so it cannot change
    current: bool  # the price a run started today would use
    default_target: bool  # one of the models New run starts with


class PriceIn(BaseModel):
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1, max_length=200)
    unit_kind: str = "tokens"
    rates: dict[str, Any]
    valid_from: date
    source_url: str | None = Field(default=None, max_length=2000)
    read_on: date | None = None
    note: str | None = Field(default=None, max_length=2000)


class PriceChange(BaseModel):
    rates: dict[str, Any] | None = None
    valid_from: date | None = None
    source_url: str | None = Field(default=None, max_length=2000)
    read_on: date | None = None
    note: str | None = Field(default=None, max_length=2000)


async def _price_out(session: SessionDep, row: Price) -> PriceOut:
    # The same day and rule as the estimate (`engine/runs.py`).
    today = await price_for(session, row.provider, row.model, utcnow().date())
    return PriceOut(
        id=row.id,
        provider=row.provider,
        model=row.model,
        label=model_label(row.provider, row.model),
        unit_kind=row.unit_kind,
        rates=row.rates,
        valid_from=row.valid_from,
        source_url=row.source_url,
        read_on=row.read_on,
        note=row.note,
        confirmed_at=row.confirmed_at,
        created_at=row.created_at,
        in_use=await price_in_use(session, row.id),
        current=today is not None and today.id == row.id,
        default_target=(row.provider, row.model) in _DEFAULT_TARGETS,
    )


async def _price_or_404(session: SessionDep, price_id: int) -> Price:
    row = await session.get(Price, price_id)
    if row is None:
        raise HTTPException(status_code=404, detail="No such price.")
    return row


def _check_rates(unit_kind: str, rates: dict[str, Any]) -> dict[str, Any]:
    problem = rates_problem(unit_kind, rates)
    if problem is not None:
        raise HTTPException(status_code=422, detail=problem)
    return {
        "input_per_m": rates["input_per_m"],
        "cached_input_per_m": rates.get("cached_input_per_m"),
        "output_per_m": rates["output_per_m"],
    }


async def _check_unique(
    session: SessionDep, provider: str, model: str, valid_from: date, other_than: int | None
) -> None:
    found = await session.scalar(
        select(Price.id).where(
            Price.provider == provider, Price.model == model, Price.valid_from == valid_from
        )
    )
    if found is not None and found != other_than:
        raise HTTPException(
            status_code=409,
            detail=f"{model} already has a price valid from {valid_from}. Change that one, "
            "or choose another date.",
        )


@router.get("/prices", response_model=list[PriceOut])
async def list_prices(
    session: SessionDep, provider: str | None = None, model: str | None = None
) -> list[PriceOut]:
    """Every price, by provider, model and newest first."""
    query = select(Price).order_by(Price.provider, Price.model, Price.valid_from.desc())
    if provider is not None:
        query = query.where(Price.provider == provider)
    if model is not None:
        query = query.where(Price.model == model)
    return [await _price_out(session, row) for row in await session.scalars(query)]


@router.post("/prices", response_model=PriceOut, status_code=201)
async def create_price(body: PriceIn, session: SessionDep) -> PriceOut:
    """Adds a dated price, unconfirmed."""
    if body.provider not in PROVIDERS:
        raise HTTPException(status_code=422, detail=f"No provider is called {body.provider!r}.")
    rates = _check_rates(body.unit_kind, body.rates)
    await _check_unique(session, body.provider, body.model, body.valid_from, None)
    row = Price(
        provider=body.provider,
        model=body.model.strip(),
        unit_kind=body.unit_kind,
        rates=rates,
        valid_from=body.valid_from,
        source_url=body.source_url,
        read_on=body.read_on,
        note=body.note,
        confirmed_at=None,
    )
    session.add(row)
    await session.commit()
    return await _price_out(session, row)


@router.put(
    "/prices/{price_id}",
    response_model=PriceOut,
    responses={409: {"description": "A run or an attempt uses this price."}},
)
async def change_price(price_id: int, body: PriceChange, session: SessionDep) -> PriceOut:
    """Changes a price no run uses yet. The change clears its confirmation."""
    row = await _price_or_404(session, price_id)
    if await price_in_use(session, row.id):
        raise HTTPException(
            status_code=409,
            detail="A run uses this price, so it cannot change. Add a new price with a later "
            "valid-from date instead.",
        )
    changes = body.model_dump(exclude_unset=True)
    if "rates" in changes:
        row.rates = _check_rates(row.unit_kind, changes.pop("rates") or {})
    if "valid_from" in changes:
        valid_from = changes.pop("valid_from")
        if valid_from is None:
            raise HTTPException(status_code=422, detail="valid_from cannot be empty.")
        await _check_unique(session, row.provider, row.model, valid_from, row.id)
        row.valid_from = valid_from
    for name, value in changes.items():
        setattr(row, name, value)
    row.confirmed_at = None
    await session.commit()
    return await _price_out(session, row)


@router.post("/prices/{price_id}/confirm", response_model=PriceOut)
async def confirm_price(price_id: int, session: SessionDep) -> PriceOut:
    """The owner confirms the price. Confirming it again keeps the first date."""
    row = await _price_or_404(session, price_id)
    if row.confirmed_at is None:
        row.confirmed_at = utcnow()
        await session.commit()
    return await _price_out(session, row)
