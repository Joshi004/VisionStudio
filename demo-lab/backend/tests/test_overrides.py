"""The owner's label fixes (app/families/legal_contracts/overrides.py) and the importer applying
them after the cases are chosen.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Any

import pytest

from app.engine.tasks import TaskFailed
from app.families.base import CaseData, ImportContext, SuiteData
from app.families.legal_contracts.cuad import DATASET_DIR, ZIP_NAME, Dataset
from app.families.legal_contracts.family import LegalContracts
from app.families.legal_contracts.overrides import (
    OVERRIDES_FILE,
    OverrideError,
    apply_fixes,
    load_overrides,
    parse_overrides,
)
from tests import cuad_fake

pytestmark = pytest.mark.anyio

FIX = {"reason": "The form leaves the name blank.", "fixed_on": "2026-12-18"}


def _fix(**entry: Any) -> dict[str, Any]:
    return {**FIX, **entry}


def test_the_shipped_file_is_valid() -> None:
    load_overrides.cache_clear()
    assert isinstance(load_overrides(OVERRIDES_FILE), dict)
    assert "_about" in json.loads(OVERRIDES_FILE.read_text(encoding="utf-8"))


def test_parse_and_apply() -> None:
    fixes = parse_overrides(
        {
            "_about": "notes are skipped",
            "A.pdf": {
                "parties": _fix(status="unlabelled"),
                "governing_law": _fix(status="stated", value="Delaware"),
                "effective_date": _fix(status="not_stated"),
            },
        }
    )
    assert list(fixes) == ["A.pdf"]
    expected = {
        "parties": {"status": "stated", "value": ["Franchisee", "Buffalo Wild Wings"]},
        "governing_law": {"status": "stated", "value": "Minnesota"},
        "effective_date": {"status": "unlabelled", "reason": "CUAD has no answer."},
        "cap_on_liability": {"status": "stated", "value": True},
    }
    fixed = apply_fixes(expected, fixes["A.pdf"])
    assert fixed["parties"] == {
        "status": "unlabelled",
        "reason": FIX["reason"],
        "fix": {**FIX, "was": expected["parties"]},
    }
    assert fixed["governing_law"]["value"] == "Delaware"
    assert fixed["effective_date"]["value"] is None
    assert fixed["effective_date"]["status"] == "not_stated"
    assert fixed["cap_on_liability"] == expected["cap_on_liability"]
    assert expected["parties"]["status"] == "stated"  # the input is not changed


@pytest.mark.parametrize(
    ("fixes", "message"),
    [
        ({"nope": _fix(status="unlabelled")}, "no such field"),
        ({"parties": _fix(status="maybe")}, "status must be one of"),
        ({"parties": {"status": "unlabelled", "fixed_on": "2026-12-18"}}, "needs a reason"),
        ({"parties": {"status": "unlabelled", "reason": "x"}}, "needs fixed_on"),
        ({"parties": _fix(status="stated", value=["Only one"])}, "not a valid names"),
        ({"agreement_date": _fix(status="stated", value="5/8/14")}, "not a valid date"),
        ({"renewal_term": _fix(status="stated", value={"months": 0})}, "not a valid months"),
        (
            {"notice_period": _fix(status="stated", value={"amount": 9, "unit": "fortnight"})},
            "not a valid duration",
        ),
        ({"cap_on_liability": _fix(status="stated", value="Yes")}, "not a valid bool"),
        ({"cap_on_liability": _fix(status="unlabelled", value=True)}, "has no value"),
        ({"notice_deadline": _fix(status="derived", value="2027-10-02")}, "calculation"),
        ({"parties": _fix(status="unlabelled", extra=1)}, "unknown keys: extra"),
        ({"renewal_term": _fix(status="unlabelled")}, "Add a notice_deadline fix too"),
    ],
)
def test_broken_fixes_are_refused(fixes: dict[str, Any], message: str) -> None:
    with pytest.raises(OverrideError, match=message):
        parse_overrides({"A.pdf": fixes})


def test_a_deadline_input_fix_with_its_deadline() -> None:
    fixes = parse_overrides(
        {
            "A.pdf": {
                "renewal_term": _fix(status="unlabelled"),
                "notice_deadline": _fix(status="unlabelled"),
            }
        }
    )
    assert set(fixes["A.pdf"]) == {"renewal_term", "notice_deadline"}
    derived = parse_overrides(
        {
            "A.pdf": {
                "notice_deadline": _fix(
                    status="derived", value="2027-10-02", calculation=["step", "→ Answer"]
                )
            }
        }
    )
    entry = derived["A.pdf"]["notice_deadline"].entry
    assert entry["calculation"] == ["step", "→ Answer"]
    assert entry["review"] == FIX["reason"]


async def _progress(step: str, done: int | None, total: int | None) -> None:
    return None


@pytest.fixture(scope="module")
def placed_zip(tmp_path_factory: pytest.TempPathFactory) -> tuple[Path, int, str]:
    path = tmp_path_factory.mktemp("cuad") / ZIP_NAME
    size, md5 = cuad_fake.build_zip(path)
    return path, size, md5


async def _draft(placed_zip: tuple[Path, int, str], data_dir: Path, overrides: Any) -> Any:
    path, size, md5 = placed_zip
    folder = data_dir / DATASET_DIR
    folder.mkdir(parents=True, exist_ok=True)
    if not (folder / ZIP_NAME).exists():
        shutil.copyfile(path, folder / ZIP_NAME)
    importer = cuad_fake.importer(size, md5, overrides=overrides)
    ctx = ImportContext(data_dir=data_dir, data_host_dir=None, progress=_progress)
    return await importer.run(ctx)


async def test_the_importer_applies_fixes_after_choosing(
    tmp_path: Path, placed_zip: tuple[Path, int, str]
) -> None:
    plain = await _draft(placed_zip, tmp_path, {})
    target = plain.cases[0]
    fixes = parse_overrides(
        {
            target.source_ref: {"parties": _fix(status="unlabelled")},
            "Not In The Suite.pdf": {"parties": _fix(status="unlabelled")},
        }
    )
    fixed = await _draft(placed_zip, tmp_path, fixes)

    # The same cases, in the same order; only the fixed answer differs.
    assert [c.case_key for c in fixed.cases] == [c.case_key for c in plain.cases]
    assert [c.source_ref for c in fixed.cases] == [c.source_ref for c in plain.cases]
    assert fixed.quick_case_keys == plain.quick_case_keys
    assert fixed.cases[1:] == plain.cases[1:]
    entry = fixed.cases[0].expected["parties"]
    assert entry["status"] == "unlabelled"
    assert entry["fix"]["was"] == dict(target.expected["parties"])
    assert fixed.report["label_fixes"] == {
        "applied": [{"case": target.case_key, "item": "parties", "reason": FIX["reason"]}],
        "unused": ["Not In The Suite.pdf"],
    }

    again = await _draft(placed_zip, tmp_path, fixes)
    assert again.cases == fixed.cases

    # The screens show the fix as a source, with the reason.
    family = LegalContracts()
    case = fixed.cases[0]
    suite = SuiteData(
        id=1,
        key=fixed.key,
        family_key=fixed.family_key,
        version=fixed.version,
        title=fixed.title,
        prompt_version=fixed.prompt_version,
        prompt_text=fixed.prompt_text,
        settings=fixed.settings,
        seed=fixed.seed,
        quick_case_keys=fixed.quick_case_keys,
        status="draft",
    )
    data = CaseData(
        id=1,
        case_key=case.case_key,
        position=case.position,
        source=case.source,
        source_ref=case.source_ref,
        source_url=case.source_url,
        inputs=case.inputs,
        meta=case.meta,
        expected=case.expected,
        labels_raw=case.labels_raw,
    )
    view = {entry.item: entry for entry in family.expected_view(suite, data)}
    assert view["parties"].fixed == FIX["reason"]
    assert view["parties"].sources[-1].label == "Owner fix"
    assert view["parties"].scored is False
    assert view["governing_law"].fixed is None


async def test_a_broken_overrides_file_fails_the_import(tmp_path: Path, monkeypatch: Any) -> None:
    broken = tmp_path / "label_overrides.json"
    broken.write_text("{not json", encoding="utf-8")
    load_overrides.cache_clear()
    monkeypatch.setattr(
        "app.families.legal_contracts.cuad.load_overrides", lambda: load_overrides(broken)
    )
    importer = cuad_fake.importer(1, "x", overrides=None)
    with pytest.raises(TaskFailed, match="not valid JSON"):
        importer._build([], Dataset(contracts=[], aliases_used=[], texts_from_json=[]), {})
    load_overrides.cache_clear()
