"""`LegalContracts`: the `legal_contracts` family (Demo_lab_mvp_implementation_phases.md §4.3,
§4.4). CL-002 gives it items, the prompt and request, the expected view, the estimate and the CUAD
importer; CL-003 gives it `locate` and the owner's label fixes. `judge` and `selftest` (CL-005)
and `pick_examples` (CL-008) come later.
"""

from __future__ import annotations

from collections.abc import Mapping
from datetime import date
from math import ceil
from pathlib import Path
from typing import Any

from app.families.base import (
    CaseData,
    ChatRequest,
    ExpectedEntry,
    Family,
    Importer,
    Item,
    LocateResult,
    Source,
    SuiteData,
)
from app.families.legal_contracts import fields
from app.families.legal_contracts.cuad import CuadImporter
from app.families.legal_contracts.deadline import notice_shown
from app.families.legal_contracts.fields import DEFAULT_AS_OF, FIELDS, FIELDS_BY_ID, Field
from app.families.legal_contracts.locate import locate
from app.families.legal_contracts.prompt import CONTRACT_PLACEHOLDER, USER_TEMPLATE

# The deadline is worked out from these three answers, so their sources and clauses are its own.
_DEADLINE_INPUTS = ("expiration_date", "renewal_term", "notice_period")


def _as_of(suite: SuiteData | None) -> str:
    if suite is None:
        return DEFAULT_AS_OF
    return str(suite.settings.get("as_of_date", DEFAULT_AS_OF))


def _date_shown(value: str) -> str:
    day = date.fromisoformat(value)
    return f"{day.day} {day:%B %Y}"


def value_shown(field: Field, entry: Mapping[str, Any]) -> str:
    """An expected value in plain words, e.g. "2 October 2027" or "12 months"."""
    status = entry.get("status")
    if status == "unlabelled":
        return "Unlabelled"
    value = entry.get("value")
    if value is None:
        return "Not stated"
    kind = field.value_kind
    if kind == "names":
        return "; ".join(value)
    if kind == "date":
        return _date_shown(value)
    if kind == "date_or_perpetual":
        return "Perpetual" if value == "perpetual" else _date_shown(value)
    if kind == "months":
        months = int(value["months"])
        shown = f"{months} month{'' if months == 1 else 's'}"
        if entry.get("limit") is not None:
            shown += f" (at most {entry['limit']} renewals)"
        return shown
    if kind == "duration":
        return notice_shown(value)
    if kind == "bool":
        return "Yes" if value else "No"
    return str(value)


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
