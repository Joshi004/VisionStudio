"""Declarative base and the naming convention every model shares.

Copied from Vision AI STD's `backend/app/db/base.py`. Every constraint and index gets a
predictable name, which a later migration needs in SQLite's "batch" mode (create a new table,
copy rows, drop the old one) to refer to an existing constraint.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import REAL, MetaData, Text
from sqlalchemy.orm import DeclarativeBase

from app.db.types import UTCDateTime

NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    """Shared declarative base. `str` always means TEXT, `float` SQLite's REAL, and `datetime`
    naive UTC in the database, timezone-aware UTC in Python (`app/db/types.py`).
    """

    metadata = MetaData(naming_convention=NAMING_CONVENTION)
    type_annotation_map = {
        str: Text,
        float: REAL,
        datetime: UTCDateTime,
    }
