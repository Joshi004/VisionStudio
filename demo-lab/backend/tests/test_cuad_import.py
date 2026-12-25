"""The CUAD importer and saving its suite, on a small fake CUAD zip (`cuad_fake.py`)."""

from __future__ import annotations

import json
import shutil
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

import httpx
import pytest
from sqlalchemy import select, update

from app.core import outbound
from app.db.models import Suite, TestCase
from app.db.session import SessionLocal
from app.engine.suites import save_suite, to_case_data, to_suite_data
from app.engine.tasks import TaskFailed
from app.families.base import ImportContext, SuiteDraft
from app.families.legal_contracts.cuad import DATASET_DIR, ZIP_NAME
from app.families.legal_contracts.family import LegalContracts
from app.families.legal_contracts.review import Review
from tests import cuad_fake

pytestmark = pytest.mark.anyio


@pytest.fixture(scope="session")
def fake_zip(tmp_path_factory: pytest.TempPathFactory) -> tuple[Path, int, str]:
    path = tmp_path_factory.mktemp("cuad") / ZIP_NAME
    size, md5 = cuad_fake.build_zip(path)
    return path, size, md5


@pytest.fixture
async def zenodo(fake_zip: tuple[Path, int, str]) -> AsyncIterator[dict[str, Any]]:
    """A fake Zenodo on the outbound client. Set `mode` to ok, redirect or junk."""
    state: dict[str, Any] = {"mode": "ok", "calls": 0}

    def handle(request: httpx.Request) -> httpx.Response:
        state["calls"] += 1
        if state["mode"] == "redirect":
            return httpx.Response(302, headers={"location": "https://files.zenodo.test/x"})
        if state["mode"] == "junk":
            return httpx.Response(200, content=b"not a zip")
        return httpx.Response(200, content=fake_zip[0].read_bytes())

    outbound.start(outbound.new_client(transport=httpx.MockTransport(handle)))
    yield state
    await outbound.close()


async def _progress(step: str, done: int | None, total: int | None) -> None:
    return None


def _ctx(data_dir: Path) -> ImportContext:
    return ImportContext(data_dir=data_dir, data_host_dir=None, progress=_progress)


async def _run(fake_zip: tuple[Path, int, str], data_dir: Path, **changes: Any) -> SuiteDraft:
    _, size, md5 = fake_zip
    return await cuad_fake.importer(size, md5, **changes).run(_ctx(data_dir))


def _place_zip(fake_zip: tuple[Path, int, str], data_dir: Path) -> None:
    folder = data_dir / DATASET_DIR
    folder.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(fake_zip[0], folder / ZIP_NAME)


async def test_download_and_build(
    tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    draft = await _run(fake_zip, tmp_path)

    folder = tmp_path / DATASET_DIR
    assert (folder / ZIP_NAME).is_file()
    assert not (folder / f"{ZIP_NAME}.part").exists()
    assert json.loads((folder / "CUAD_v1.zip.json").read_text())["origin"] == "downloaded"
    assert (folder / "unpacked" / "CUAD_v1" / "master_clauses.csv").is_file()
    source = (folder / "SOURCE.md").read_text()
    assert "CC BY 4.0" in source
    assert "Undated Corp - SUPPLY AGREEMENT.PDF`: no filing date in its file name" in source
    assert "unusable text: shorter than 1,000 characters" in source

    assert draft.key == "contracts_cuad_v1"
    assert [case.case_key for case in draft.cases] == [f"cuad-{n:03d}" for n in range(1, 9)]
    assert len(draft.quick_case_keys) == 4
    assert draft.settings["as_of_date"] == "2026-12-16"
    assert "2026-12-16" in draft.prompt_text
    assert draft.report["deadline_reviews"] == {"kept": 4, "not_kept": 4, "not_reviewed": []}
    assert draft.report["quick"]["problems"] == []
    assert len(draft.files) == 16


async def test_the_chosen_cases_follow_the_rules(
    tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    draft = await _run(fake_zip, tmp_path)
    groups = [case.meta["group"] for case in draft.cases]
    assert groups.count("derived") == 4
    assert groups.count("no_renewal") == 4
    buckets = sorted(case.meta["bucket"] for case in draft.cases)
    assert buckets == sorted(["short", "medium", "long", "very_long"] * 2)
    names = {case.source_ref for case in draft.cases}
    assert "Undated Corp - SUPPLY AGREEMENT.PDF" not in names
    assert "TINYCORP_03_04_2016-EX-10.1-SUPPLY AGREEMENT.PDF" not in names

    quick = [case for case in draft.cases if case.case_key in draft.quick_case_keys]
    assert sorted(case.meta["bucket"] for case in quick) == sorted(
        ["short", "medium", "long", "very_long"]
    )
    assert any(case.meta["group"] == "derived" for case in quick)
    assert any(case.meta["group"] == "no_renewal" for case in quick)

    derived = next(case for case in draft.cases if case.meta["group"] == "derived")
    deadline = derived.expected["notice_deadline"]
    assert deadline["status"] == "derived"
    assert deadline["value"] == "2027-10-02"
    assert deadline["review"] == "Renews automatically."
    no_renewal = next(case for case in draft.cases if case.meta["group"] == "no_renewal")
    assert no_renewal.expected["notice_deadline"]["status"] == "not_stated"
    assert no_renewal.expected["renewal_term"]["status"] == "not_stated"


async def test_same_seed_same_suite(
    tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    first = await _run(fake_zip, tmp_path / "a")
    second = await _run(fake_zip, tmp_path / "b")
    assert first.cases == second.cases
    assert first.quick_case_keys == second.quick_case_keys
    assert first.settings == second.settings
    assert zenodo["calls"] == 2


async def test_a_redirect_fails_with_the_manual_step(
    tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    zenodo["mode"] = "redirect"
    with pytest.raises(TaskFailed) as failed:
        await _run(fake_zip, tmp_path)
    message = str(failed.value)
    assert "redirect" in message
    assert f"curl -fL -o '{tmp_path}/{DATASET_DIR}/{ZIP_NAME}' '{cuad_fake.ZIP_URL}'" in message
    assert not (tmp_path / DATASET_DIR / f"{ZIP_NAME}.part").exists()

    # The owner places the file; the next import reads it without calling Zenodo.
    _place_zip(fake_zip, tmp_path)
    calls = zenodo["calls"]
    draft = await _run(fake_zip, tmp_path)
    assert len(draft.cases) == 8
    assert zenodo["calls"] == calls
    info = json.loads((tmp_path / DATASET_DIR / "CUAD_v1.zip.json").read_text())
    assert info["origin"] == "placed by the owner"


async def test_a_wrong_download_is_removed(
    tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    zenodo["mode"] = "junk"
    with pytest.raises(TaskFailed, match="not CUAD v1"):
        await _run(fake_zip, tmp_path)
    assert not any((tmp_path / DATASET_DIR).glob(f"{ZIP_NAME}*"))


async def test_a_wrong_zip_in_place_is_not_touched(
    tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    folder = tmp_path / DATASET_DIR
    folder.mkdir(parents=True)
    (folder / ZIP_NAME).write_bytes(b"something else")
    with pytest.raises(TaskFailed, match="Remove it"):
        await _run(fake_zip, tmp_path)
    assert (folder / ZIP_NAME).read_bytes() == b"something else"
    assert zenodo["calls"] == 0


async def test_a_missing_row_count_fails(
    tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    with pytest.raises(TaskFailed, match="has 18 rows, not 510"):
        await _run(fake_zip, tmp_path, expected_rows=510)


# -- saving -----------------------------------------------------------------------------------


def _mtimes(folder: Path) -> dict[str, int]:
    return {str(p.relative_to(folder)): p.stat().st_mtime_ns for p in folder.rglob("*")}


async def _save(draft: SuiteDraft, data_dir: Path) -> tuple[str, int]:
    async with SessionLocal() as session:
        saved = await save_suite(session, draft, data_dir)
    return saved.outcome, saved.files_written


async def _rows() -> list[tuple[int, str, str, dict[str, Any]]]:
    async with SessionLocal() as session:
        cases = await session.scalars(select(TestCase).order_by(TestCase.id))
        return [(c.id, c.case_key, c.source_ref, c.expected) for c in cases]


async def test_running_again_changes_nothing(
    db: None, tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    assert await _save(await _run(fake_zip, tmp_path), tmp_path) == ("created", 16)
    case_dir = tmp_path / "suites" / "contracts_cuad_v1" / "cases"
    assert sorted(p.name for p in case_dir.iterdir()) == [f"cuad-{n:03d}" for n in range(1, 9)]
    assert (case_dir / "cuad-001" / "contract.txt").read_text().startswith("Co")
    rows_before = await _rows()
    files_before = _mtimes(tmp_path)

    assert await _save(await _run(fake_zip, tmp_path), tmp_path) == ("unchanged", 0)
    assert await _rows() == rows_before
    assert _mtimes(tmp_path) == files_before


async def test_a_draft_follows_a_changed_review(
    db: None, tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    await _save(await _run(fake_zip, tmp_path), tmp_path)
    ids_before = {key: case_id for case_id, key, _, _ in await _rows()}

    # The builder now rejects every deadline: those contracts move to "renews".
    rejected = {
        name: Review(review.automatic, False, review.unlimited, "changed")
        for name, review in cuad_fake.reviews().items()
    }
    draft = await _run(fake_zip, tmp_path, reviews=rejected)
    assert all(case.meta["group"] != "derived" for case in draft.cases)
    outcome, _ = await _save(draft, tmp_path)
    assert outcome == "updated"
    after = await _rows()
    assert {key: case_id for case_id, key, _, _ in after} == ids_before  # ids stay
    statuses = {expected["notice_deadline"]["status"] for *_, expected in after}
    assert statuses == {"unlabelled", "not_stated"}


async def test_a_frozen_suite_cannot_change(
    db: None, tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    draft = await _run(fake_zip, tmp_path)
    await _save(draft, tmp_path)
    async with SessionLocal() as session:
        await session.execute(update(Suite).values(status="frozen"))
        await session.commit()

    assert await _save(draft, tmp_path) == ("unchanged", 0)
    async with SessionLocal() as session:  # a label fix moved the version on (CL-005)
        await session.execute(update(Suite).values(version="1.1"))
        await session.commit()
    assert await _save(draft, tmp_path) == ("unchanged", 0)
    changed = await _run(fake_zip, tmp_path, seed=7)
    with pytest.raises(TaskFailed, match="frozen"):
        await _save(changed, tmp_path)


async def test_the_family_reads_a_saved_case(
    db: None, tmp_path: Path, fake_zip: tuple[Path, int, str], zenodo: dict[str, Any]
) -> None:
    await _save(await _run(fake_zip, tmp_path), tmp_path)
    async with SessionLocal() as session:
        suite_row = await session.scalar(select(Suite))
        assert suite_row is not None
        case_rows = list(await session.scalars(select(TestCase).order_by(TestCase.position)))
    suite = to_suite_data(suite_row)
    family = LegalContracts()
    derived = next(to_case_data(c) for c in case_rows if c.meta["group"] == "derived")

    request = family.build_request(suite, derived, tmp_path)
    system, user = request.messages
    assert system == {"role": "system", "content": suite.prompt_text}
    text = (tmp_path / derived.inputs["text"]).read_text()
    assert user["content"] == f"Contract:\n<<<\n{text}\n>>>"
    assert request.json_output is True

    view = {entry.item: entry for entry in family.expected_view(suite, derived)}
    assert list(view) == [item.id for item in family.items(suite)]
    assert view["parties"].value == ["Acme Corp", "Beta Inc."]
    assert view["agreement_date"].value_shown == "2 January 2015"
    assert view["effective_date"].status == "unlabelled"
    assert view["effective_date"].scored is False
    assert view["renewal_term"].value_shown == "12 months"
    assert view["notice_period"].value_shown == "90 days"
    assert view["cap_on_liability"].value_shown == "Yes"
    deadline = view["notice_deadline"]
    assert deadline.value_shown == "2 October 2027"
    assert deadline.calculation is not None and deadline.calculation[-1] == "→ Answer: 2027-10-02"
    assert [source.label for source in deadline.sources] == [
        'CUAD "Expiration Date-Answer"',
        'CUAD "Renewal Term-Answer"',
        'CUAD "Notice Period To Terminate Renewal- Answer"',
    ]
    assert "renews for successive one year periods" in deadline.passages

    units = family.estimate_units(suite, derived)
    assert units["prompt_tokens"] > derived.meta["estimated_tokens"]
