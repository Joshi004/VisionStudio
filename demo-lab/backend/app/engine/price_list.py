"""The prices the lab starts with, read from Bitdeer's public price page (§4.8, CL-004).

`seed_prices()` (`engine/pricing.py`) adds each row at startup when no price exists yet for the
same provider, model and `valid_from`, so an owner's edit is never overwritten. Every row starts
unconfirmed; the owner confirms it on the Prices screen (CL-006). A new price is a new row with a
later `valid_from`, never an edit to an old one, so old runs keep their own prices.

**How the figures were read (2026-12-18).** https://www.bitdeer.ai/en/pricing/ai-models fills its
table from `POST https://www.bitdeer.ai/api/model/v1/ListPublicModelPricings` with `{}`. That
endpoint gives US **cents** per 1M tokens; the page's own code shows `$` + value ÷ 100. The values
below are in dollars. Most are discounts, and the note keeps the full price, so a change when a
discount ends can be seen. A row read on another day carries its own dates (GLM-5.4: 2026-12-24).

**Read again on 2026-12-27 (CL-006):** two prices had changed, DeepSeek 1214 and GLM-5.4, so each
has a second row. The other five were the same.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

BITDEER_PRICES_URL = "https://www.bitdeer.ai/en/pricing/ai-models"
READ_ON = date(2026, 12, 18)
READ_AGAIN_ON = date(2026, 12, 27)


@dataclass(frozen=True)
class ListedPrice:
    provider: str
    model: str
    input_per_m: float
    output_per_m: float
    cached_input_per_m: float | None
    note: str
    valid_from: date = READ_ON
    read_on: date = READ_ON
    source_url: str = BITDEER_PRICES_URL
    unit_kind: str = "tokens"

    @property
    def rates(self) -> dict[str, float | None]:
        return {
            "input_per_m": self.input_per_m,
            "cached_input_per_m": self.cached_input_per_m,
            "output_per_m": self.output_per_m,
        }


PRICE_LIST: tuple[ListedPrice, ...] = (
    ListedPrice(
        "bitdeer",
        "deepseek-ai/DeepSeek-V4.1-Flash-1017",
        0.144,
        0.576,
        0.0029,
        "52% off the full price ($0.30 in, $1.20 out, $0.006 cached).",
    ),
    ListedPrice(
        "bitdeer",
        "deepseek-ai/DeepSeek-V4.1-Flash-1214",
        0.10,
        0.40,
        0.002,
        "67% off the full price ($0.30 in, $1.20 out, $0.006 cached). On the price page, though "
        "not yet in Bitdeer's model catalog (developers.bitdeer.ai, read 2026-12-18).",
    ),
    ListedPrice(
        "bitdeer",
        "deepseek-ai/DeepSeek-V4.1-Flash-1214",
        0.09,
        0.36,
        0.0018,
        "70% off the full price ($0.30 in, $1.20 out, $0.006 cached); it was 67% off on "
        "2026-12-18.",
        valid_from=READ_AGAIN_ON,
        read_on=READ_AGAIN_ON,
    ),
    ListedPrice(
        "bitdeer",
        "zai-org/GLM-5.3",
        0.63,
        1.98,
        0.117,
        "55% off the full price ($1.40 in, $4.40 out, $0.26 cached).",
    ),
    ListedPrice(
        "bitdeer",
        "zai-org/GLM-5.4",
        1.40,
        4.40,
        0.18,
        "Full price in and out; cached is 31% off ($0.26). An optional extra model.",
        valid_from=date(2026, 12, 24),
        read_on=date(2026, 12, 24),
    ),
    ListedPrice(
        "bitdeer",
        "zai-org/GLM-5.4",
        1.12,
        4.40,
        0.18,
        "20% off the full price in ($1.40), full price out; cached is 31% off ($0.26). An "
        "optional extra model.",
        valid_from=READ_AGAIN_ON,
        read_on=READ_AGAIN_ON,
    ),
    ListedPrice(
        "bitdeer",
        "zai-org/GLM-5.3-Flash",
        0.0825,
        0.275,
        0.0165,
        "45% off the full price ($0.15 in, $0.50 out, $0.03 cached).",
    ),
    ListedPrice(
        "bitdeer",
        "Qwen/Qwen3.8-27B",
        0.40,
        2.40,
        0.08,
        "20% off the full price ($0.50 in, $3.00 out, $0.10 cached).",
    ),
    ListedPrice(
        "bitdeer",
        "nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B",
        0.10,
        0.40,
        0.08,
        "Full price (no discount listed). An optional extra model (CD-10).",
    ),
)
