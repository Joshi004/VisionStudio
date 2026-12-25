"""Every model API the lab calls, by key. The MVP has one, `bitdeer` (§4.6). A new provider is a
module in `app/providers/`, a row in `app/core/outbound.py`'s `PROVIDERS` (its host and key) and
one line here.
"""

from __future__ import annotations

from app.providers.base import Provider
from app.providers.bitdeer import Bitdeer

PROVIDERS: dict[str, Provider] = {provider.key: provider for provider in (Bitdeer(),)}


class UnknownProvider(LookupError):
    pass


def get_provider(key: str) -> Provider:
    try:
        return PROVIDERS[key]
    except KeyError:
        raise UnknownProvider(f"No provider is called {key!r}.") from None
