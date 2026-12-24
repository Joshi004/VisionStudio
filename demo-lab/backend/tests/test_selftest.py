"""The judge's self-test (§4.7, CL-005): it passes with the real judge, every kind of broken
answer applies to a suite that has the fields for it, and a broken judge is named.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from app.families.base import CaseData, SuiteData
from app.families.legal_contracts import judge as judge_module
from app.families.legal_contracts.selftest import BROKEN_KINDS, party_removed
from app.families.registry import FAMILIES

SUITE = SuiteData(
    id=1,
    key="test",
    family_key="legal_contracts",
    version="1",
    title="Test",
    prompt_version="p1",
    prompt_text="",
    settings={"as_of_date": "2026-12-16"},
    seed=1,
    quick_case_keys=(),
    status="frozen",
)

RENEWS: dict[str, Any] = {
    "parties": {"status": "stated", "value": ["Ingram Micro", "NETGEAR, Inc."]},
    "agreement_date": {"status": "stated", "value": "2014-05-08"},
    "effective_date": {"status": "unlabelled", "reason": "CUAD has no answer for this field."},
    "governing_law": {"status": "stated", "value": "New York"},
    "expiration_date": {"status": "stated", "value": "2016-12-31"},
    "renewal_term": {"status": "stated", "value": {"months": 12}},
    "notice_period": {"status": "stated", "value": {"amount": 90, "unit": "day"}},
    "termination_for_convenience": {"status": "stated", "value": True},
    "cap_on_liability": {"status": "stated", "value": False},
    "notice_deadline": {"status": "derived", "value": "2027-10-02", "calculation": ["…"]},
}
NO_RENEWAL: dict[str, Any] = {
    "parties": {"status": "stated", "value": ["Lifeway Foods, Inc.", "Ludmila Smolyansky"]},
    "agreement_date": {"status": "stated", "value": "2016-03-14"},
    "effective_date": {"status": "stated", "value": "2016-03-14"},
    "governing_law": {"status": "stated", "value": "Delaware"},
    "expiration_date": {"status": "stated", "value": "perpetual"},
    "renewal_term": {"status": "not_stated", "value": None, "reason": "No renewal."},
    "notice_period": {"status": "not_stated", "value": None, "reason": "No notice."},
    "termination_for_convenience": {"status": "stated", "value": False},
    "cap_on_liability": {"status": "stated", "value": True},
    "notice_deadline": {"status": "not_stated", "value": None, "reason": "Does not renew."},
}


def case_of(key: str, expected: dict[str, Any]) -> CaseData:
    return CaseData(
        id=None,
        case_key=key,
        position=1,
        source="test",
        source_ref=f"{key}.pdf",
        source_url=None,
        inputs={"text": f"{key}.txt"},
        meta={},
        expected=expected,
        labels_raw={},
    )


CASES = [case_of("renews", RENEWS), case_of("no-renewal", NO_RENEWAL)]


def run(cases: list[CaseData] = CASES) -> dict[str, dict[str, Any]]:
    result = FAMILIES["legal_contracts"].selftest(SUITE, cases, Path("/nowhere"))
    checks = {check["key"]: check for check in result.checks}
    assert result.passed == all(check["passed"] for check in checks.values())
    return checks


def test_the_real_judge_passes_every_check() -> None:
    checks = run()
    assert list(checks) == ["true_answers", *(key for key, _, _ in BROKEN_KINDS)]
    for key, check in checks.items():
        assert check["passed"], (key, check["failures"])
        assert check["cases"] >= 1, key
        assert check["caught"] == check["cases"]
    assert checks["true_answers"]["cases"] == 2
    assert checks["renewal_doubled"]["cases"] == 1  # only the case that renews
    assert checks["value_made_up"]["cases"] == 1  # only the case with not_stated items
    assert checks["invalid_json"]["cases"] == 2


def test_a_broken_judge_is_named(monkeypatch: pytest.MonkeyPatch) -> None:
    """Dates compared to the month only: the one-day move is no longer caught."""
    real = judge_module._compare_dates

    def by_month(expected: str, given: str, expected_txt: str) -> tuple[bool, str]:
        if expected[:7] == given[:7]:
            return True, "Same date."
        return real(expected, given, expected_txt)

    monkeypatch.setattr(judge_module, "_compare_dates", by_month)
    checks = run()
    assert not checks["date_moved"]["passed"]
    assert checks["date_moved"]["caught"] == 0
    failure = checks["date_moved"]["failures"][0]
    assert failure["case_key"] == "renews"
    assert failure["problem"].startswith("agreement_date was right, not wrong")
    assert checks["true_answers"]["passed"]  # the true answers still score 100%


def test_a_kind_that_applies_nowhere_does_not_fail() -> None:
    checks = run([case_of("empty", {})])
    assert checks["renewal_doubled"] == {
        "key": "renewal_doubled",
        "label": "A renewal twice as long (24 months instead of 12)",
        "cases": 0,
        "caught": 0,
        "passed": True,
        "failures": [],
    }


def test_party_removed_skips_a_party_another_name_stands_for() -> None:
    names = ["Hyde Park Bancorp, MHC", "Hyde Park Bancorp, Inc.", "Bruyette & Woods, Inc."]
    case = case_of("bank", {"parties": {"status": "stated", "value": names}})
    broken = party_removed(case)
    assert broken is not None
    # "Bruyette & Woods" is dropped; "Hyde Park Bancorp, Inc." would be matched by "… MHC".
    assert "Bruyette" not in broken.text
    lone = case_of("lone", {"parties": {"status": "stated", "value": names[:2]}})
    assert party_removed(lone) is None
