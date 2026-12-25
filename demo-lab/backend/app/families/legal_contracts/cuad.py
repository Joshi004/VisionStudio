"""The `cuad_v1` importer: builds the suite `contracts_cuad_v1` from CUAD v1
(Demo_lab_mvp_implementation_phases.md §2.6 and CL-002).

1. **The zip.** `datasets/cuad_v1/CUAD_v1.zip` in the data folder, checked against Zenodo's size
   and md5. When it is not there it is downloaded through the lab's outbound, which never follows
   redirects. When the download fails, the task says how to place the file by hand.
2. **Unpacking**, guarded (`app/core/unpack.py`), into `datasets/cuad_v1/unpacked/`, once.
3. **Checking.** `master_clauses.csv` has 510 rows, and every row has a PDF and a text.
4. **Measuring** every contract: characters, estimated tokens (characters ÷ 4), PDF pages, text
   layer, and a test for garbled text.
5. **Expected answers** for every row (`expected.py`), and which contracts can be used: a filing
   date in the file name, readable text, short enough for every model.
6. **Choosing** the 100 and the quick 10 with a fixed seed (`selection.py`).

Running it again reuses the zip and the unpacked files. The engine (`app/engine/suites.py`)
copies each chosen contract's text and PDF into the suite's folder and saves the suite.
"""

from __future__ import annotations

import asyncio
import csv
import hashlib
import json
import re
import statistics
import unicodedata
import uuid
import zipfile
from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Any
from urllib.parse import quote

import pypdfium2 as pdfium

from app.core import outbound
from app.core.outbound import OutboundError
from app.core.pdf import pdf_facts
from app.core.unpack import UnpackError, UnpackLimits, remove_tree, safe_unzip
from app.db.types import utcnow
from app.engine.models import MVP_MODELS, ModelInfo, max_contract_tokens
from app.engine.tasks import TaskFailed
from app.families.base import CaseDraft, FileCopy, ImportContext, SuiteDraft
from app.families.legal_contracts.expected import BuiltCase, build_expected
from app.families.legal_contracts.fields import CUAD_COLUMNS, DEFAULT_AS_OF
from app.families.legal_contracts.normalise import filing_date
from app.families.legal_contracts.overrides import (
    LabelFix,
    OverrideError,
    apply_fixes,
    load_overrides,
)
from app.families.legal_contracts.prompt import PROMPT_VERSION, USER_TEMPLATE, system_text
from app.families.legal_contracts.review import Review, load_reviews
from app.families.legal_contracts.selection import (
    Candidate,
    choose_quick,
    choose_suite,
    quick_problems,
)

FAMILY_KEY = "legal_contracts"
SUITE_KEY = "contracts_cuad_v1"
SUITE_TITLE = "CUAD v1 contracts"
SEED = 20261216
CREDIT = "Contracts: CUAD, The Atticus Project, CC BY 4.0"

# Zenodo record 4595826, read 2026-12-17: one file, served without a redirect.
ZENODO_RECORD_URL = "https://zenodo.org/records/4595826"
DOI = "10.5281/zenodo.4595826"
ZIP_URL = "https://zenodo.org/records/4595826/files/CUAD_v1.zip?download=1"
ZIP_NAME = "CUAD_v1.zip"
ZIP_SIZE = 105_883_672
ZIP_MD5 = "c38f490a984420b8a62600db401fafd5"
EXPECTED_ROWS = 510
# The same files, one by one, for a person or a tool to open a contract's PDF. Hugging Face
# answers with a redirect to its file store, which a browser follows.
PUBLIC_PDF_BASE = (
    "https://huggingface.co/datasets/theatticusproject/cuad/resolve/main/CUAD_v1/full_contract_pdf/"
)

DATASET_DIR = "datasets/cuad_v1"
UNPACKED_DIR = "unpacked"
UNPACKED_MARKER = ".unpacked.json"
ZIP_INFO = "CUAD_v1.zip.json"

# Length buckets, in estimated tokens: under the first edge, between edges, over the last.
# Set after measuring all 510 (CL-002): each bucket then holds contracts that renew and contracts
# that do not. 5K/15K/40K left the top bucket with almost no renewing contracts.
DEFAULT_BUCKET_EDGES = (4_000, 10_000, 25_000)
BUCKET_KEYS = ("short", "medium", "long", "very_long")
TOKEN_ESTIMATE = "characters ÷ 4"

SUITE_SIZE = 100
QUICK_SIZE = 10
QUICK_MIN_DERIVED = 3
QUICK_MIN_NO_RENEWAL = 3

# A CSV file name whose file is not found by `name_key` alone: the file's real name on disk.
FILE_ALIASES: dict[str, dict[str, str]] = {
    "HarpoonTherapeuticsInc_20200312_10-K_EX-10.18_12051356_EX-10.18_Development Agreement.PDF": {
        "pdf": "HarpoonTherapeuticsInc_20200312_10-K_EX-10.18_12051356_EX-10.18_"
        "Development Agreement_Option Agreement.pdf",
    },
    "NETGEAR,INC_04_21_2003-EX-10.16-AMENDMENT TO THE DISTRIBUTOR AGREEMENT BETWEEN INGRAM MICRO "
    "AND NETGEAR-.pdf": {
        "txt": "NETGEAR,INC_04_21_2003-EX-10.16-AMENDMENT TO THE DISTRIBUTOR AGREEMENT BETWEEN "
        "INGRAM MICRO AND NETGEAR.txt",
    },
}

# The test for unusable (too short or garbled) text. On CUAD v1 only the length rule removes
# anything: the lowest share of plain words is 80%, and no text has unreadable characters.
MIN_CHARACTERS = 1_000
MAX_UNREADABLE_SHARE = 0.05
MIN_PLAIN_WORD_SHARE = 0.70
_PLAIN_WORD = re.compile(r"[(\[\"“‘']?[A-Za-z][A-Za-z'’-]{0,19}[.,;:!?)\]\"”’']*")
_UNREADABLE_CATEGORIES = frozenset({"Cc", "Co", "Cn", "Cs"})

_MEASURE_CHUNK = 25
_FILING_SPLIT_PREFIX = re.compile(r"^(.*?)_\d{2}_\d{2}_(?:19|20)\d{2}-")


def name_key(name: str) -> str:
    """A file name as CUAD's CSV and its folders can both be matched on: no extension, no
    trailing quote, `&` and `'` as `_` (as on disk), spaces collapsed, case ignored.
    """
    text = unicodedata.normalize("NFC", name).strip().rstrip("'")
    text = re.sub(r"\.(pdf|txt)$", "", text, flags=re.IGNORECASE)
    text = text.replace("&", "_").replace("'", "_")
    return " ".join(text.split()).casefold()


def garbled_reason(text: str) -> str | None:
    """Why a contract's text is too broken to use, or None."""
    stripped = text.strip()
    if len(stripped) < MIN_CHARACTERS:
        return f"shorter than {MIN_CHARACTERS:,} characters"
    visible = [char for char in stripped if not char.isspace()]
    unreadable = sum(
        1 for char in visible if char == "�" or unicodedata.category(char) in _UNREADABLE_CATEGORIES
    )
    if unreadable / len(visible) > MAX_UNREADABLE_SHARE:
        return f"{unreadable / len(visible):.0%} of its characters are unreadable"
    tokens = stripped.split()
    plain = sum(1 for token in tokens if _PLAIN_WORD.fullmatch(token))
    if plain / len(tokens) < MIN_PLAIN_WORD_SHARE:
        return f"only {plain / len(tokens):.0%} of its words are plain words"
    return None


def bucket_list(edges: tuple[int, ...]) -> list[dict[str, Any]]:
    def k(tokens: int) -> str:
        return f"{tokens / 1000:g}K"

    bounds = [None, *edges, None]
    buckets = []
    for index, key in enumerate(BUCKET_KEYS):
        low, high = bounds[index], bounds[index + 1]
        if low is None:
            label = f"under {k(high)} tokens"
        elif high is None:
            label = f"over {k(low)} tokens"
        else:
            label = f"{k(low)}–{k(high)} tokens"
        buckets.append({"key": key, "label": label, "max_tokens": high})
    return buckets


def bucket_of(tokens: int, edges: tuple[int, ...]) -> str:
    for key, edge in zip(BUCKET_KEYS, edges, strict=False):
        if tokens < edge:
            return key
    return BUCKET_KEYS[len(edges)]


def estimate_tokens(characters: int) -> int:
    return -(-characters // 4)


@dataclass(frozen=True)
class Contract:
    filename: str  # as in the CSV
    row: Mapping[str, str]
    pdf: Path
    pdf_rel: str  # inside full_contract_pdf/, with / separators
    text: str
    text_file: Path | None  # None when the text came from CUAD_v1.json
    characters: int = 0
    tokens: int = 0
    pages: int = 0
    text_layer: bool = False
    garbled: str | None = None


@dataclass(frozen=True)
class Dataset:
    contracts: list[Contract]
    aliases_used: list[str]
    texts_from_json: list[str]


@dataclass
class CuadImporter:
    """The `cuad_v1` importer. Tests make small suites by changing the defaults."""

    key: str = "cuad_v1"
    title: str = "CUAD v1 (The Atticus Project)"
    suite_key: str = SUITE_KEY
    zip_url: str = ZIP_URL
    zip_size: int = ZIP_SIZE
    zip_md5: str = ZIP_MD5
    expected_rows: int = EXPECTED_ROWS
    suite_size: int = SUITE_SIZE
    quick_size: int = QUICK_SIZE
    quick_min_derived: int = QUICK_MIN_DERIVED
    quick_min_no_renewal: int = QUICK_MIN_NO_RENEWAL
    seed: int = SEED
    bucket_edges: tuple[int, ...] = DEFAULT_BUCKET_EDGES
    models: tuple[ModelInfo, ...] = field(default_factory=lambda: MVP_MODELS)
    reviews: Mapping[str, Review] | None = None  # None: data/deadline_review.json
    # The owner's label fixes, by CUAD file name and field. None: data/label_overrides.json
    overrides: Mapping[str, Mapping[str, LabelFix]] | None = None
    as_of: str = DEFAULT_AS_OF
    unpack_limits: UnpackLimits = field(default_factory=UnpackLimits)

    async def run(self, ctx: ImportContext) -> SuiteDraft:
        folder = ctx.data_dir / DATASET_DIR
        await ctx.progress("Getting the CUAD zip", None, None)
        zip_info = await self._ensure_zip(ctx, folder)

        await ctx.progress("Unpacking CUAD", None, None)
        base = await asyncio.to_thread(self._ensure_unpacked, folder)

        await ctx.progress("Checking CUAD's files", None, None)
        dataset = await asyncio.to_thread(self._load, base)

        total = len(dataset.contracts)
        measured: list[Contract] = []
        for start in range(0, total, _MEASURE_CHUNK):
            await ctx.progress("Measuring the contracts", start, total)
            chunk = dataset.contracts[start : start + _MEASURE_CHUNK]
            measured += await asyncio.to_thread(lambda c=chunk: [_measure(x) for x in c])
        await ctx.progress("Measuring the contracts", total, total)

        await ctx.progress("Working out the expected answers and choosing the cases", None, None)
        draft, source_md = self._build(measured, dataset, zip_info)
        await asyncio.to_thread(_write_if_changed, folder / "SOURCE.md", source_md)
        return draft

    # -- the zip ----------------------------------------------------------------------------

    def _manual_step(self, ctx: ImportContext) -> str:
        folder = f"{ctx.data_host_dir or ctx.data_dir}/{DATASET_DIR}"
        return (
            "To place the file by hand, run this on the Mac, then start the import again: "
            f"mkdir -p '{folder}' && curl -fL -o '{folder}/{ZIP_NAME}' '{self.zip_url}'"
        )

    async def _ensure_zip(self, ctx: ImportContext, folder: Path) -> dict[str, Any]:
        await asyncio.to_thread(folder.mkdir, parents=True, exist_ok=True)
        zip_path = folder / ZIP_NAME
        info_path = folder / ZIP_INFO
        if zip_path.exists():
            size, md5, sha256 = await asyncio.to_thread(_hash_file, zip_path)
            if size != self.zip_size or md5 != self.zip_md5:
                raise TaskFailed(
                    f"{ctx.data_host_dir or ctx.data_dir}/{DATASET_DIR}/{ZIP_NAME} is not CUAD v1: "
                    "its size or checksum is not Zenodo's. Remove it and start the import again."
                )
            info = await asyncio.to_thread(_read_json, info_path)
            if info is None or info.get("md5") != md5:
                info = {
                    "origin": "placed by the owner",
                    "at": utcnow().date().isoformat(),
                    "url": self.zip_url,
                    "size": size,
                    "md5": md5,
                    "sha256": sha256,
                }
                await asyncio.to_thread(_write_if_changed, info_path, _json_text(info))
            return info

        part = folder / f"{ZIP_NAME}.part"
        await asyncio.to_thread(part.unlink, True)
        await ctx.progress(
            f"Downloading CUAD v1 from Zenodo ({self.zip_size / 1e6:.0f} MB)", None, None
        )
        try:
            result = await outbound.download_to_file(self.zip_url, part)
        except OutboundError as exc:
            raise TaskFailed(f"The download failed: {exc} {self._manual_step(ctx)}") from None
        if result.status_code != 200:
            raise TaskFailed(
                f"Zenodo answered {result.status_code} instead of the file. "
                f"{self._manual_step(ctx)}"
            )
        size, md5, sha256 = await asyncio.to_thread(_hash_file, part)
        if size != self.zip_size or md5 != self.zip_md5:
            await asyncio.to_thread(part.unlink, True)
            raise TaskFailed(
                f"The downloaded file is not CUAD v1 (size or checksum differs). "
                f"{self._manual_step(ctx)}"
            )
        await asyncio.to_thread(part.rename, zip_path)
        info = {
            "origin": "downloaded",
            "at": utcnow().date().isoformat(),
            "url": self.zip_url,
            "size": size,
            "md5": md5,
            "sha256": sha256,
        }
        await asyncio.to_thread(_write_if_changed, info_path, _json_text(info))
        return info

    def _ensure_unpacked(self, folder: Path) -> Path:
        target = folder / UNPACKED_DIR
        marker = folder / UNPACKED_MARKER
        done = _read_json(marker)
        if done is not None and done.get("zip_md5") == self.zip_md5 and target.is_dir():
            return target
        for stale in folder.glob(".unpack-*"):
            remove_tree(stale)
        work = folder / f".unpack-{uuid.uuid4().hex}"
        work.mkdir()
        try:
            files = safe_unzip(folder / ZIP_NAME, work, self.unpack_limits)
        except (UnpackError, zipfile.BadZipFile, OSError) as exc:
            remove_tree(work)
            raise TaskFailed(f"CUAD's zip could not be unpacked: {exc}") from None
        marker.unlink(missing_ok=True)
        if target.exists():
            old = folder / f".unpack-old-{uuid.uuid4().hex}"
            target.rename(old)
            remove_tree(old)
        work.rename(target)
        marker.write_text(_json_text({"zip_md5": self.zip_md5, "files": files}), encoding="utf-8")
        return target

    # -- the files --------------------------------------------------------------------------

    def _load(self, base: Path) -> Dataset:
        found = sorted(base.rglob("master_clauses.csv"))
        if len(found) != 1:
            raise TaskFailed(f"Expected one master_clauses.csv in CUAD, found {len(found)}.")
        cuad = found[0].parent
        csv.field_size_limit(16 * 1024 * 1024)
        with found[0].open(encoding="utf-8-sig", newline="") as file:
            reader = csv.DictReader(file)
            rows = list(reader)
            columns = reader.fieldnames or []
        missing_columns = [c for c in ("Filename", *CUAD_COLUMNS) if c not in columns]
        if missing_columns:
            raise TaskFailed(
                f"master_clauses.csv lacks these columns: {', '.join(missing_columns)}."
            )
        if len(rows) != self.expected_rows:
            raise TaskFailed(f"master_clauses.csv has {len(rows)} rows, not {self.expected_rows}.")

        pdf_root = cuad / "full_contract_pdf"
        pdfs = _index(pdf_root, ".pdf")
        texts = _index(cuad / "full_contract_txt", ".txt")
        json_texts: dict[str, str] | None = None

        contracts: list[Contract] = []
        problems: list[str] = []
        aliases_used: list[str] = []
        from_json: list[str] = []
        for row in rows:
            filename = row["Filename"]
            alias = FILE_ALIASES.get(filename, {})
            if alias:
                aliases_used.append(filename)
            pdf = pdfs.get(name_key(alias.get("pdf", filename)))
            text_file = texts.get(name_key(alias.get("txt", filename)))
            text: str | None = None
            if text_file is not None:
                text = text_file.read_text(encoding="utf-8")
            else:
                if json_texts is None:
                    json_texts = _json_texts(cuad / "CUAD_v1.json")
                text = json_texts.get(name_key(filename))
                if text is not None:
                    from_json.append(filename)
            if pdf is None or text is None:
                missing = " and ".join(
                    what
                    for what, ok in (("PDF", pdf is not None), ("text", text is not None))
                    if not ok
                )
                problems.append(f"{filename} (no {missing})")
                continue
            contracts.append(
                Contract(
                    filename=filename,
                    row=row,
                    pdf=pdf,
                    pdf_rel=pdf.relative_to(pdf_root).as_posix(),
                    text=text,
                    text_file=text_file,
                )
            )
        if problems:
            shown = "; ".join(problems[:5])
            more = f" and {len(problems) - 5} more" if len(problems) > 5 else ""
            raise TaskFailed(
                f"{len(problems)} rows of master_clauses.csv have no file: {shown}{more}."
            )
        return Dataset(contracts, aliases_used, from_json)

    # -- the suite --------------------------------------------------------------------------

    def _build(
        self, contracts: list[Contract], dataset: Dataset, zip_info: Mapping[str, Any]
    ) -> tuple[SuiteDraft, str]:
        reviews = self.reviews if self.reviews is not None else load_reviews()
        try:
            overrides = self.overrides if self.overrides is not None else load_overrides()
        except OverrideError as exc:
            raise TaskFailed(f"{exc} Fix label_overrides.json, then import again.") from None
        as_of = date.fromisoformat(self.as_of)
        limit = max_contract_tokens(self.models)

        built: dict[str, BuiltCase] = {}
        left_out: dict[str, str] = {}
        candidates: list[Candidate] = []
        for contract in contracts:
            filing = filing_date(contract.filename)
            case = build_expected(contract.row, contract.filename, filing, reviews, as_of)
            built[contract.filename] = case
            if filing is None:
                left_out[contract.filename] = "no filing date in its file name"
            elif contract.garbled:
                left_out[contract.filename] = f"unusable text: {contract.garbled}"
            elif contract.tokens > limit:
                left_out[contract.filename] = (
                    f"too long: {contract.tokens:,} estimated tokens (the limit is {limit:,})"
                )
            else:
                candidates.append(
                    Candidate(
                        contract.filename, bucket_of(contract.tokens, self.bucket_edges), case.group
                    )
                )

        chosen = choose_suite(candidates, size=self.suite_size, seed=self.seed, buckets=BUCKET_KEYS)
        quick = choose_quick(
            chosen,
            size=self.quick_size,
            seed=self.seed,
            buckets=BUCKET_KEYS,
            min_derived=self.quick_min_derived,
            min_no_renewal=self.quick_min_no_renewal,
        )
        problems = quick_problems(
            quick,
            size=self.quick_size,
            buckets=BUCKET_KEYS,
            min_derived=self.quick_min_derived,
            min_no_renewal=self.quick_min_no_renewal,
        )

        by_name = {contract.filename: contract for contract in contracts}
        keys = {c.name: f"cuad-{index:03d}" for index, c in enumerate(chosen, start=1)}
        cases: list[CaseDraft] = []
        files: list[FileCopy] = []
        fixes_applied: list[dict[str, str]] = []
        for position, candidate in enumerate(chosen, start=1):
            contract = by_name[candidate.name]
            case_key = keys[candidate.name]
            folder = f"suites/{self.suite_key}/cases/{case_key}"
            inputs = {"text": f"{folder}/contract.txt", "pdf": f"{folder}/contract.pdf"}
            files.append(
                FileCopy(dest=inputs["text"], source=contract.text_file)
                if contract.text_file is not None
                else FileCopy(dest=inputs["text"], content=contract.text.encode("utf-8"))
            )
            files.append(FileCopy(dest=inputs["pdf"], source=contract.pdf))
            case = built[candidate.name]
            expected: Mapping[str, Any] = case.expected
            fixes = overrides.get(candidate.name)
            if fixes:
                expected = apply_fixes(case.expected, fixes)
                fixes_applied += [
                    {"case": case_key, "item": item, "reason": fix.reason}
                    for item, fix in fixes.items()
                ]
            cases.append(
                CaseDraft(
                    case_key=case_key,
                    position=position,
                    source="cuad_v1",
                    source_ref=contract.filename,
                    source_url=PUBLIC_PDF_BASE + quote(contract.pdf_rel),
                    inputs=inputs,
                    meta=_meta(contract, candidate),
                    expected=expected,
                    labels_raw=case.labels_raw,
                )
            )

        candidate_names = {c.name for c in candidates}
        review_states = {
            name: case.review_state
            for name, case in built.items()
            if name in candidate_names and case.review_state is not None
        }
        tokens = sorted(contract.tokens for contract in contracts)
        report = {
            "rows": len(contracts),
            "usable": len(candidates),
            "left_out": dict(Counter(reason.split(":")[0] for reason in left_out.values())),
            "pool": dict(Counter(c.group for c in candidates)),
            "deadline_reviews": {
                "kept": sum(1 for s in review_states.values() if s == "kept"),
                "not_kept": sum(1 for s in review_states.values() if s == "not_kept"),
                "not_reviewed": sorted(n for n, s in review_states.items() if s == "not_reviewed"),
            },
            "chosen": {
                "cases": len(chosen),
                "by_group": dict(Counter(c.group for c in chosen)),
                "by_bucket": {b: sum(1 for c in chosen if c.bucket == b) for b in BUCKET_KEYS},
            },
            "quick": {
                "cases": len(quick),
                "by_group": dict(Counter(c.group for c in quick)),
                "by_bucket": {b: sum(1 for c in quick if c.bucket == b) for b in BUCKET_KEYS},
                "problems": problems,
            },
            "label_fixes": {
                "applied": fixes_applied,
                "unused": sorted(set(overrides) - {c.name for c in chosen}),
            },
            "tokens": _spread(tokens),
            "max_contract_tokens": limit,
            "bucket_edges": list(self.bucket_edges),
        }
        prompt = system_text(self.as_of)
        draft = SuiteDraft(
            key=self.suite_key,
            family_key=FAMILY_KEY,
            version="1",
            title=SUITE_TITLE,
            prompt_version=PROMPT_VERSION,
            prompt_text=prompt,
            settings={
                "as_of_date": self.as_of,
                "user_template": USER_TEMPLATE,
                "buckets": bucket_list(self.bucket_edges),
                "token_estimate": TOKEN_ESTIMATE,
                "max_contract_tokens": limit,
                "context_windows": [model.as_dict() for model in self.models],
                "source": {
                    "importer": self.key,
                    "dataset": "CUAD v1",
                    "url": self.zip_url,
                    "record": ZENODO_RECORD_URL,
                    "doi": DOI,
                    "md5": self.zip_md5,
                },
                "credit": CREDIT,
            },
            seed=self.seed,
            quick_case_keys=tuple(keys[c.name] for c in quick),
            cases=tuple(cases),
            files=tuple(files),
            report=report,
        )
        source_md = _source_md(zip_info, dataset, contracts, left_out, limit, self)
        return draft, source_md


def _measure(contract: Contract) -> Contract:
    try:
        facts = pdf_facts(contract.pdf)
        pages, text_layer = facts.pages, facts.text_layer
    except pdfium.PdfiumError:
        pages, text_layer = 0, False
    characters = len(contract.text)
    return Contract(
        filename=contract.filename,
        row=contract.row,
        pdf=contract.pdf,
        pdf_rel=contract.pdf_rel,
        text=contract.text,
        text_file=contract.text_file,
        characters=characters,
        tokens=estimate_tokens(characters),
        pages=pages,
        text_layer=text_layer,
        garbled=garbled_reason(contract.text) or (None if pages else "the PDF cannot be read"),
    )


def _meta(contract: Contract, candidate: Candidate) -> dict[str, Any]:
    filing = filing_date(contract.filename)
    name = contract.filename
    form = None
    if re.search(r"_(?:19|20)\d{6}_", name):
        parts = name.split("_")
        filer, form = parts[0], parts[2]
    elif match := _FILING_SPLIT_PREFIX.match(name):
        filer = match[1]
    else:
        filer = name.split(" - ")[0].strip()
    contract_type = contract.pdf_rel.split("/")[-2] if "/" in contract.pdf_rel else ""
    return {
        "contract_type": contract_type.replace("_", " ").strip(),
        "filer": filer,
        "filing_date": filing.isoformat() if filing else None,
        "form": form,
        "pages": contract.pages,
        "characters": contract.characters,
        "estimated_tokens": contract.tokens,
        "bucket": candidate.bucket,
        "pdf_text_layer": contract.text_layer,
        "group": candidate.group,
        "text_from": "full_contract_txt" if contract.text_file is not None else "CUAD_v1.json",
    }


def _index(folder: Path, suffix: str) -> dict[str, Path]:
    index: dict[str, Path] = {}
    for path in sorted(folder.rglob("*")):
        if path.is_file() and path.suffix.lower() == suffix:
            key = name_key(path.name)
            if key in index:
                raise TaskFailed(f"Two CUAD files have the same name: {path.name}.")
            index[key] = path
    return index


def _json_texts(path: Path) -> dict[str, str]:
    if not path.is_file():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    return {
        name_key(document["title"]): document["paragraphs"][0]["context"]
        for document in data.get("data", [])
        if document.get("paragraphs")
    }


def _hash_file(path: Path) -> tuple[int, str, str]:
    md5 = hashlib.md5(usedforsecurity=False)
    sha256 = hashlib.sha256()
    size = 0
    with path.open("rb") as file:
        while chunk := file.read(1024 * 1024):
            size += len(chunk)
            md5.update(chunk)
            sha256.update(chunk)
    return size, md5.hexdigest(), sha256.hexdigest()


def _read_json(path: Path) -> dict[str, Any] | None:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def _json_text(data: Mapping[str, Any]) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


def _write_if_changed(path: Path, text: str) -> None:
    """Writes `text` unless the file already holds exactly it (so its date stays)."""
    try:
        if path.read_text(encoding="utf-8") == text:
            return
    except OSError:
        pass
    temporary = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
    temporary.write_text(text, encoding="utf-8")
    temporary.replace(path)


def _spread(values: list[int]) -> dict[str, int]:
    if not values:
        return {}

    def at(share: float) -> int:
        return values[round(share * (len(values) - 1))]

    return {
        "min": values[0],
        "p25": at(0.25),
        "median": int(statistics.median(values)),
        "p75": at(0.75),
        "p90": at(0.9),
        "max": values[-1],
    }


def _source_md(
    zip_info: Mapping[str, Any],
    dataset: Dataset,
    contracts: list[Contract],
    left_out: Mapping[str, str],
    limit: int,
    importer: CuadImporter,
) -> str:
    lines = [
        "# CUAD v1: where these files come from",
        "",
        "Written by the Demo lab's `cuad_v1` importer "
        "(demo-lab/backend/app/families/legal_contracts/cuad.py). The files in this folder are "
        "CUAD as published; the lab never changes them.",
        "",
        "| | |",
        "|---|---|",
        "| Dataset | Contract Understanding Atticus Dataset (CUAD) v1, The Atticus Project |",
        f"| Record | {ZENODO_RECORD_URL} (DOI {DOI}) |",
        f"| File | `{ZIP_NAME}`, {zip_info.get('size', 0):,} bytes |",
        f"| md5 | `{zip_info.get('md5', '')}` |",
        f"| sha256 | `{zip_info.get('sha256', '')}` |",
        f"| Address | {zip_info.get('url', importer.zip_url)} |",
        f"| How it got here | {zip_info.get('origin', '')}, {zip_info.get('at', '')} (UTC) |",
        "| Licence | CC BY 4.0 |",
        f"| Credit | {CREDIT} |",
        "",
        "## What the importer found",
        "",
        f"- `master_clauses.csv`: {len(contracts)} rows, each with a PDF and a text.",
        f"- Texts read from `CUAD_v1.json` (no file in `full_contract_txt/`): "
        f"{len(dataset.texts_from_json)}.",
        f"- Contracts longer than {limit:,} estimated tokens ({TOKEN_ESTIMATE}) are left out: "
        "the smallest context window of the compared models, minus 20,000 tokens.",
    ]
    lines.append("")
    lines.append("### File names matched by hand")
    lines.append("")
    lines.append(
        "On disk, `&` and `'` in a name are `_`, which the importer allows for. These need an "
        "explicit entry (`FILE_ALIASES`):"
    )
    lines.append("")
    for filename in dataset.aliases_used:
        targets = ", ".join(f"{kind}: `{name}`" for kind, name in FILE_ALIASES[filename].items())
        lines.append(f"- `{filename}` → {targets}")
    lines.append("")
    lines.append("### Contracts that cannot be used")
    lines.append("")
    if not left_out:
        lines.append("None.")
    for filename in sorted(left_out):
        lines.append(f"- `{filename}`: {left_out[filename]}")
    lines.append("")
    return "\n".join(lines)
