"""Every task family the lab knows, by key. A new family is a folder under `app/families/` and
one line here; the tables do not change (CD-4).
"""

from __future__ import annotations

from app.families.base import Family
from app.families.legal_contracts.family import LegalContracts

FAMILIES: dict[str, Family] = {family.key: family for family in (LegalContracts(),)}


class UnknownFamily(LookupError):
    pass


def get_family(key: str) -> Family:
    try:
        return FAMILIES[key]
    except KeyError:
        raise UnknownFamily(f"No task family is called {key!r}.") from None
