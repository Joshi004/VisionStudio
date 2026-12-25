"""A small fake CUAD v1 zip for the importer's tests: CUAD's own layout and columns, 18 rows.

Per length bucket (edges 300 / 600 / 900 tokens, i.e. 1,200 / 2,400 / 3,600 characters) it has
one contract with a reviewed, kept deadline, one whose renewal is not kept, and two that do not
renew. Two more cannot be used: one has no filing date in its name, one is too short.
"""

from __future__ import annotations

import csv
import hashlib
import io
import zipfile
from dataclasses import dataclass
from pathlib import Path

import pypdfium2 as pdfium

from app.families.legal_contracts.cuad import CuadImporter
from app.families.legal_contracts.fields import CUAD_COLUMNS
from app.families.legal_contracts.review import Review

BUCKET_EDGES = (300, 600, 900)
# Characters per bucket: each well inside its bucket (÷ 4 = tokens).
LENGTHS = {"short": 1_100, "medium": 1_800, "long": 3_000, "very_long": 4_400}
ZIP_URL = "https://zenodo.test/records/1/files/CUAD_v1.zip"

_WORDS = (
    "This agreement is made between the parties and sets out the terms on which the "
    "supplier will deliver the goods to the buyer during the term of this agreement. "
)


@dataclass(frozen=True)
class FakeRow:
    filename: str
    bucket: str
    kind: str  # kept / not_kept / no_renewal / undated / short


def _text(characters: int, seed: str) -> str:
    text = f"{seed}. "
    while len(text) < characters:
        text += _WORDS
    return text[:characters]


def _pdf_bytes() -> bytes:
    document = pdfium.PdfDocument.new()
    try:
        document.new_page(612, 792)
        buffer = io.BytesIO()
        document.save(buffer)
        return buffer.getvalue()
    finally:
        document.close()


def rows() -> list[FakeRow]:
    found = []
    number = 0
    for bucket in LENGTHS:
        for kind in ("kept", "not_kept", "no_renewal", "no_renewal"):
            number += 1
            found.append(
                FakeRow(
                    f"Co{number:02d}Inc_201501{number:02d}_10-K_EX-10.{number}_{900 + number}"
                    f"_EX-10.{number}_Supply Agreement.pdf",
                    bucket,
                    kind,
                )
            )
    found.append(FakeRow("Undated Corp - SUPPLY AGREEMENT.PDF", "medium", "undated"))
    found.append(FakeRow("TINYCORP_03_04_2016-EX-10.1-SUPPLY AGREEMENT.PDF", "short", "short"))
    return found


def _csv_row(row: FakeRow) -> dict[str, str]:
    renews = row.kind in ("kept", "not_kept")
    values = {column: "" for column in CUAD_COLUMNS}
    values.update(
        {
            "Filename": row.filename,
            "Parties": "['ACME CORP', 'BETA INC.']",
            "Parties-Answer": 'Acme Corp ("Seller"); Beta Inc. ("Buyer")',
            "Agreement Date": "['January 2, 2015']",
            "Agreement Date-Answer": "1/2/15",
            "Governing Law": "['governed by the laws of the State of New York']",
            "Governing Law-Answer": "New York",
            "Expiration Date": "['until December 31, 2016']" if renews else "",
            "Expiration Date-Answer": "12/31/16" if renews else "",
            "Renewal Term": "['renews for successive one year periods']" if renews else "",
            "Renewal Term-Answer": "successive 1 year" if renews else "",
            "Notice Period To Terminate Renewal": "['ninety (90) days before the end']"
            if renews
            else "",
            "Notice Period To Terminate Renewal- Answer": "90 days" if renews else "",
            "Termination For Convenience": "",
            "Termination For Convenience-Answer": "No",
            "Cap On Liability": "['in no event shall liability exceed']",
            "Cap On Liability-Answer": "Yes",
        }
    )
    return values


def build_zip(path: Path) -> tuple[int, str]:
    """Writes the fake zip. Returns its size and md5."""
    pdf = _pdf_bytes()
    found = rows()
    table = io.StringIO()
    writer = csv.DictWriter(table, fieldnames=["Filename", *CUAD_COLUMNS])
    writer.writeheader()
    for row in found:
        writer.writerow(_csv_row(row))
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("CUAD_v1/master_clauses.csv", table.getvalue())
        for row in found:
            stem = row.filename.rsplit(".", 1)[0]
            characters = 400 if row.kind == "short" else LENGTHS[row.bucket]
            archive.writestr(f"CUAD_v1/full_contract_pdf/Part_I/Supply/{row.filename}", pdf)
            archive.writestr(f"CUAD_v1/full_contract_txt/{stem}.txt", _text(characters, stem))
    data = path.read_bytes()
    return len(data), hashlib.md5(data, usedforsecurity=False).hexdigest()


def reviews() -> dict[str, Review]:
    found = {}
    for row in rows():
        if row.kind == "kept":
            found[row.filename] = Review(True, True, True, "Renews automatically.")
        elif row.kind == "not_kept":
            found[row.filename] = Review(False, True, True, "Renews only by agreement.")
    return found


def importer(size: int, md5: str, **changes: object) -> CuadImporter:
    """An importer for the fake zip: a suite of 8, a quick tier of 4."""
    options: dict[str, object] = {
        "zip_url": ZIP_URL,
        "zip_size": size,
        "zip_md5": md5,
        "expected_rows": len(rows()),
        "suite_size": 8,
        "quick_size": 4,
        "quick_min_derived": 1,
        "quick_min_no_renewal": 1,
        "bucket_edges": BUCKET_EDGES,
        "reviews": reviews(),
        "overrides": {},
    }
    options.update(changes)
    return CuadImporter(**options)  # type: ignore[arg-type]
