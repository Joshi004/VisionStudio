"""`LegalContracts`: the `legal_contracts` family (Demo_lab_mvp_implementation_phases.md §4.3,
§4.4). CL-002 gives it items, the prompt and request, the expected view, the estimate and the CUAD
importer; CL-003 gives it `locate` and the owner's label fixes before freezing; CL-005 gives it
`judge`, `selftest` and `fix_label` (fixes after freezing). `pick_examples` (CL-008) comes later.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping
from functools import lru_cache
from math import ceil
from pathlib import Path
from typing import Any

from app.core.textmatch import normalise
from app.families.base import (
    CaseData,
    ChatRequest,
    ExpectedEntry,
    ExpectedStatus,
    Family,
    Importer,
    Item,
    JudgeResult,
    LocateResult,
    SelfTestResult,
    Source,
    SuiteData,
)
from app.families.legal_contracts import fields
from app.families.legal_contracts.cuad import CuadImporter
from app.families.legal_contracts.fields import DEFAULT_AS_OF, FIELDS, FIELDS_BY_ID
from app.families.legal_contracts.judge import judge_answer
from app.families.legal_contracts.locate import locate
from app.families.legal_contracts.prompt import CONTRACT_PLACEHOLDER, USER_TEMPLATE
from app.families.legal_contracts.selftest import selftest
from app.families.legal_contracts.shown import value_shown

# The deadline is worked out from these three answers, so their sources and clauses are its own.
_DEADLINE_INPUTS = ("expiration_date", "renewal_term", "notice_period")

_logger = logging.getLogger(__name__)


@lru_cache(maxsize=128)
def _normalised_text(path: str, size: int, mtime_ns: int) -> str:
    return normalise(Path(path).read_text(encoding="utf-8"))


def contract_text_of(case: CaseData, data_dir: Path) -> str | None:
    """The case's contract text, normalised for finding quotes (cached); None when unreadable."""
    relative = case.inputs.get("text")
    if not relative:
        return None
    path = data_dir / str(relative)
    try:
        stat = path.stat()
        return _normalised_text(str(path), stat.st_size, stat.st_mtime_ns)
    except (OSError, UnicodeDecodeError) as exc:
        _logger.warning("judge: cannot read %s: %s", path, exc)
        return None


def _as_of(suite: SuiteData | None) -> str:
    if suite is None:
        return DEFAULT_AS_OF
    return str(suite.settings.get("as_of_date", DEFAULT_AS_OF))


def _passages(raw: Any) -> list[str]:
    if isinstance(raw, list):
        return [str(item) for item in raw if str(item).strip()]
    if isinstance(raw, str) and raw.strip():
        return [raw]
    return []


class LegalContracts(Family):
    key = "legal_contracts"
    title = "Contract key terms"
    input_kind = "document_text"
    output_kind = "json_fields"
    judge_version = "1"

    def __init__(self) -> None:
        self._importers: dict[str, Importer] = {"cuad_v1": CuadImporter()}

    def items(self, suite: SuiteData | None) -> list[Item]:
        return fields.items(_as_of(suite))

    def importers(self) -> Mapping[str, Importer]:
        return self._importers

    def build_request(self, suite: SuiteData, case: CaseData, data_dir: Path) -> ChatRequest:
        text = (data_dir / str(case.inputs["text"])).read_text(encoding="utf-8")
        template = str(suite.settings.get("user_template", USER_TEMPLATE))
        return ChatRequest(
            messages=(
                {"role": "system", "content": suite.prompt_text},
                {"role": "user", "content": template.replace(CONTRACT_PLACEHOLDER, text)},
            ),
            json_output=True,
        )

    def expected_view(self, suite: SuiteData, case: CaseData) -> list[ExpectedEntry]:
        entries = []
        for field in FIELDS:
            entry = case.expected.get(field.id) or {"status": "unlabelled", "reason": "Missing."}
            inputs = (
                [FIELDS_BY_ID[item] for item in _DEADLINE_INPUTS]
                if field.id == "notice_deadline"
                else [field]
            )
            sources = tuple(
                Source(
                    label=f'CUAD "{source.answer_column}"',
                    raw=str(case.labels_raw.get(source.answer_column or "", "")),
                )
                for source in inputs
            )
            passages = tuple(
                passage
                for source in inputs
                for passage in _passages(case.labels_raw.get(source.clause_column or ""))
            )
            calculation = entry.get("calculation")
            fix = entry.get("fix") or None
            if fix:
                sources += (Source(label="Owner fix", raw=f"{fix['reason']} ({fix['fixed_on']})"),)
            entries.append(
                ExpectedEntry(
                    item=field.id,
                    label=field.label,
                    level=field.level,
                    status=entry["status"],
                    scored=entry["status"] != "unlabelled",
                    value=entry.get("value"),
                    value_shown=value_shown(field, entry),
                    reason=entry.get("reason"),
                    sources=sources,
                    passages=passages,
                    calculation=tuple(calculation) if calculation else None,
                    review=entry.get("review"),
                    fixed=str(fix["reason"]) if fix else None,
                )
            )
        return entries

    def locate(self, case: CaseData, text: str, data_dir: Path) -> LocateResult:
        return locate(case, text, data_dir)

    def judge(
        self, suite: SuiteData, case: CaseData, output_text: str, data_dir: Path
    ) -> JudgeResult:
        return judge_answer(case, output_text, lambda: contract_text_of(case, data_dir))

    def selftest(self, suite: SuiteData, cases: list[CaseData], data_dir: Path) -> SelfTestResult:
        return selftest(cases, lambda case, text: self.judge(suite, case, text, data_dir))

    def fix_label(
        self, case: CaseData, item: str, status: ExpectedStatus, reason: str, fixed_on: str
    ) -> dict[str, dict[str, Any]]:
        """Also fixes the deadline it is worked out from: a derived deadline, or any deadline
        when the renewal term is fixed (no renewal is what makes it `not_stated`).
        """
        expected = super().fix_label(case, item, status, reason, fixed_on)
        deadline = dict(case.expected.get("notice_deadline") or {})
        follows = deadline.get("status") == "derived" or item == "renewal_term"
        if item in _DEADLINE_INPUTS and follows and deadline.get("status") != "unlabelled":
            label = FIELDS_BY_ID[item].label.lower()
            because = f"It is worked out from the {label}, which was marked unlabelled: {reason}"
            expected["notice_deadline"] = {
                "status": "unlabelled",
                "reason": because,
                "fix": {"reason": because, "fixed_on": fixed_on, "was": deadline},
            }
        return expected

    def estimate_units(self, suite: SuiteData, case: CaseData) -> dict[str, int]:
        """Characters ÷ 4, for the contract and the prompt around it."""
        template = str(suite.settings.get("user_template", USER_TEMPLATE))
        characters = (
            int(case.meta.get("characters", 0))
            + len(suite.prompt_text)
            + len(template)
            - len(CONTRACT_PLACEHOLDER)
        )
        return {"prompt_tokens": ceil(characters / 4)}
