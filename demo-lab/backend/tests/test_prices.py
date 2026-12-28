"""Prices: the cost formula, the price valid on a date, seeding, and the endpoints."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.db.types import utcnow
from app.engine.price_list import PRICE_LIST
from app.engine.pricing import call_usd, cost_of, rates_problem
from tests.run_helpers import add_price, make_suite, run_body

MODEL = "test/model-a"


@pytest.fixture
def client(empty_db: None) -> Iterator[TestClient]:
    from app.main import app

    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


def test_cost_of_tokens_with_cached_price() -> None:
    rates = {"input_per_m": 2.0, "cached_input_per_m": 0.5, "output_per_m": 8.0}
    counts = {
        "prompt_tokens": 12_000,
        "cached_tokens": 2_000,
        "completion_tokens": 3_000,
        "reasoning_tokens": 1_000,
    }
    cost = cost_of(7, "tokens", rates, counts, estimated=False)
    # 10,000 × $2/M + 2,000 × $0.5/M + 3,000 × $8/M
    assert cost["input_usd"] == 0.02
    assert cost["cached_input_usd"] == 0.001
    assert cost["output_usd"] == 0.024
    assert cost["total_usd"] == 0.045
    assert cost["price_id"] == 7
    assert cost["reasoning_tokens"] == 1_000
    assert cost["estimated"] is False


def test_cached_tokens_without_a_cached_price_cost_the_input_price() -> None:
    rates = {"input_per_m": 2.0, "cached_input_per_m": None, "output_per_m": 8.0}
    counts = {"prompt_tokens": 1_000_000, "cached_tokens": 400_000, "completion_tokens": 0}
    cost = cost_of(None, "tokens", rates, counts, estimated=True)
    assert cost["input_usd"] == 2.0
    assert cost["cached_input_usd"] == 0.0
    assert cost["total_usd"] == 2.0


def test_call_usd_and_float_noise() -> None:
    rates = {"input_per_m": 0.1, "output_per_m": 0.4}
    assert call_usd(rates, 3, 3) == 0.0000015


@pytest.mark.parametrize(
    ("rates", "ok"),
    [
        ({"input_per_m": 1, "output_per_m": 2}, True),
        ({"input_per_m": 1, "output_per_m": 2, "cached_input_per_m": None}, True),
        ({"input_per_m": -1, "output_per_m": 2}, False),
        ({"input_per_m": 1}, False),
        ({"input_per_m": True, "output_per_m": 2}, False),
        ({"input_per_m": 1, "output_per_m": 2, "per_image": 3}, False),
        ({"input_per_m": 1, "output_per_m": 2, "cached_input_per_m": "x"}, False),
    ],
)
def test_rates_problem(rates: dict[str, object], ok: bool) -> None:
    assert (rates_problem("tokens", rates) is None) is ok


def test_listed_prices_are_seeded_unconfirmed(client: TestClient) -> None:
    prices = client.get("/api/prices").json()
    assert len(prices) == len(PRICE_LIST)
    assert all(price["confirmed_at"] is None for price in prices)
    flash = {
        price["valid_from"]: price
        for price in prices
        if price["model"] == "deepseek-ai/DeepSeek-V4.1-Flash-1214"
    }
    first = flash["2026-12-18"]
    assert first["rates"] == {
        "input_per_m": 0.10,
        "cached_input_per_m": 0.002,
        "output_per_m": 0.40,
    }
    assert first["source_url"] == "https://www.bitdeer.ai/en/pricing/ai-models"
    assert first["read_on"] == "2026-12-18"
    # Read again on 2026-12-27, when the discount had grown: a second row, the first one kept.
    assert flash["2026-12-27"]["rates"] == {
        "input_per_m": 0.09,
        "cached_input_per_m": 0.0018,
        "output_per_m": 0.36,
    }


def test_every_listed_price_has_its_own_date() -> None:
    keys = [(row.provider, row.model, row.valid_from) for row in PRICE_LIST]
    assert len(set(keys)) == len(keys)  # a second row on one date would never be seeded


def test_prices_say_which_is_current_and_which_models_a_run_starts_with(
    client: TestClient,
) -> None:
    from app.engine.models import MVP_MODELS

    today = utcnow().date()
    old = add_price(MODEL, valid_from=today - timedelta(days=30))
    now = add_price(MODEL, valid_from=today)
    later = add_price(MODEL, valid_from=today + timedelta(days=1))
    prices = client.get("/api/prices").json()
    current = {price["id"]: price["current"] for price in prices if price["model"] == MODEL}
    assert current == {old: False, now: True, later: False}

    defaults = {price["model"] for price in prices if price["default_target"]}
    assert defaults == {model.model for model in MVP_MODELS}
    labels = {price["model"]: price["label"] for price in prices}
    assert labels["zai-org/GLM-5.4"] == "GLM-5.4"
    assert labels[MODEL] == MODEL  # a model the lab has no name for keeps its id


def test_seeding_again_adds_nothing_and_keeps_an_edit(client: TestClient) -> None:
    from app.engine.pricing import seed_prices

    price = client.get("/api/prices", params={"model": "zai-org/GLM-5.3"}).json()[0]
    changed = client.put(
        f"/api/prices/{price['id']}",
        json={"rates": {"input_per_m": 1, "output_per_m": 2, "cached_input_per_m": None}},
    )
    assert changed.status_code == 200, changed.text
    assert client.portal is not None
    assert client.portal.call(seed_prices) == 0
    again = client.get("/api/prices", params={"model": "zai-org/GLM-5.3"}).json()
    assert len(again) == 1
    assert again[0]["rates"]["input_per_m"] == 1


def test_create_change_and_confirm(client: TestClient) -> None:
    created = client.post(
        "/api/prices",
        json={
            "provider": "bitdeer",
            "model": MODEL,
            "rates": {"input_per_m": 1, "output_per_m": 4},
            "valid_from": "2026-12-01",
            "source_url": "https://example.org",
            "read_on": "2026-12-01",
        },
    )
    assert created.status_code == 201, created.text
    price = created.json()
    assert price["confirmed_at"] is None
    assert price["rates"] == {"input_per_m": 1, "cached_input_per_m": None, "output_per_m": 4}
    assert price["in_use"] is False

    confirmed = client.post(f"/api/prices/{price['id']}/confirm").json()
    assert confirmed["confirmed_at"] is not None
    again = client.post(f"/api/prices/{price['id']}/confirm").json()
    assert again["confirmed_at"] == confirmed["confirmed_at"]

    changed = client.put(
        f"/api/prices/{price['id']}", json={"rates": {"input_per_m": 2, "output_per_m": 4}}
    ).json()
    assert changed["rates"]["input_per_m"] == 2
    assert changed["confirmed_at"] is None  # a change needs a new confirmation

    duplicate = client.post(
        "/api/prices",
        json={
            "provider": "bitdeer",
            "model": MODEL,
            "rates": {"input_per_m": 1, "output_per_m": 4},
            "valid_from": "2026-12-01",
        },
    )
    assert duplicate.status_code == 409

    bad = client.post(
        "/api/prices",
        json={
            "provider": "bitdeer",
            "model": MODEL,
            "rates": {"input_per_m": -1, "output_per_m": 4},
            "valid_from": "2026-12-02",
        },
    )
    assert bad.status_code == 422
    unknown = client.post(
        "/api/prices",
        json={
            "provider": "nowhere",
            "model": MODEL,
            "rates": {"input_per_m": 1, "output_per_m": 4},
            "valid_from": "2026-12-02",
        },
    )
    assert unknown.status_code == 422
    assert client.put("/api/prices/99999", json={}).status_code == 404


def test_a_price_a_run_uses_cannot_change(client: TestClient, with_marker: object) -> None:
    suite_id, _ = make_suite()
    price_id = add_price(MODEL)
    created = client.post("/api/runs", json=run_body(suite_id, (MODEL,)))
    assert created.status_code == 201, created.text
    client.post(f"/api/runs/{created.json()['id']}/stop")
    assert client.get("/api/prices", params={"model": MODEL}).json()[0]["in_use"] is True
    refused = client.put(
        f"/api/prices/{price_id}", json={"rates": {"input_per_m": 9, "output_per_m": 9}}
    )
    assert refused.status_code == 409
    assert "new price" in refused.json()["detail"]


@pytest.mark.anyio
async def test_price_valid_on_a_date(db: None) -> None:
    from app.db.session import SessionLocal
    from app.engine.pricing import price_for

    old = add_price(MODEL, valid_from=date(2026, 1, 1))
    new = add_price(MODEL, valid_from=date(2026, 6, 1))
    async with SessionLocal() as session:
        assert (await price_for(session, "bitdeer", MODEL, date(2025, 12, 31))) is None
        found = await price_for(session, "bitdeer", MODEL, date(2026, 5, 31))
        assert found is not None and found.id == old
        found = await price_for(session, "bitdeer", MODEL, date(2026, 6, 1))
        assert found is not None and found.id == new
        assert (await price_for(session, "bitdeer", "other", date(2026, 6, 1))) is None
