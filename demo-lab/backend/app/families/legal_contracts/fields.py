"""The ten fields of a contract the model fills in (Demo_lab_mvp_implementation_phases.md §4.4),
in the order the screens show them: level 1 first, the derived deadline last.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.families.base import Item

DEFAULT_AS_OF = "2026-12-16"  # CD-19


@dataclass(frozen=True)
class Field:
    id: str
    label: str
    level: int
    value_kind: str
    question: str  # `{as_of}` is replaced by the suite's as-of date
    # The CUAD columns it comes from: the clause text and the short answer. None for the
    # derived deadline, which comes from three of the others.
    clause_column: str | None
    answer_column: str | None


FIELDS: tuple[Field, ...] = (
    Field(
        "parties",
        "Parties",
        1,
        "names",
        "Who are the parties to the contract?",
        "Parties",
        "Parties-Answer",
    ),
    Field(
        "agreement_date",
        "Agreement date",
        1,
        "date",
        "What is the date of the contract?",
        "Agreement Date",
        "Agreement Date-Answer",
    ),
    Field(
        "governing_law",
        "Governing law",
        1,
        "jurisdiction",
        "Which jurisdiction's law governs the contract?",
        "Governing Law",
        "Governing Law-Answer",
    ),
    Field(
        "effective_date",
        "Effective date",
        2,
        "date",
        "On what date does the contract take effect?",
        "Effective Date",
        "Effective Date-Answer",
    ),
    Field(
        "expiration_date",
        "Expiration date",
        2,
        "date_or_perpetual",
        "On what date does the first term end?",
        "Expiration Date",
        "Expiration Date-Answer",
    ),
    Field(
        "renewal_term",
        "Renewal term",
        2,
        "months",
        "When the contract renews, for how long each time?",
        "Renewal Term",
        "Renewal Term-Answer",
    ),
    Field(
        "notice_period",
        "Notice period",
        2,
        "duration",
        "How much notice stops the contract from renewing?",
        "Notice Period To Terminate Renewal",
        # CUAD's one irregular column name: a space before "Answer".
        "Notice Period To Terminate Renewal- Answer",
    ),
    Field(
        "termination_for_convenience",
        "Termination for convenience",
        2,
        "bool",
        "Can a party end the contract without a reason?",
        "Termination For Convenience",
        "Termination For Convenience-Answer",
    ),
    Field(
        "cap_on_liability",
        "Cap on liability",
        2,
        "bool",
        "Does the contract cap a party's liability?",
        "Cap On Liability",
        "Cap On Liability-Answer",
    ),
    Field(
        "notice_deadline",
        "Notice deadline",
        3,
        "date",
        "Counting from {as_of}, what is the last day to send a notice so the contract does "
        "not renew?",
        None,
        None,
    ),
)

FIELDS_BY_ID = {field.id: field for field in FIELDS}

# Every CUAD column the family reads, clause text and answers.
CUAD_COLUMNS: tuple[str, ...] = tuple(
    column
    for field in FIELDS
    for column in (field.clause_column, field.answer_column)
    if column is not None
)


def items(as_of: str) -> list[Item]:
    return [
        Item(
            id=field.id,
            label=field.label,
            level=field.level,
            question=field.question.replace("{as_of}", as_of),
            value_kind=field.value_kind,
        )
        for field in FIELDS
    ]
