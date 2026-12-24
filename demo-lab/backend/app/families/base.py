"""The interface every task family implements (Demo_lab_mvp_implementation_phases.md §4.3).

A family is a folder under `app/families/` that says what is asked, how test sets are made, how
the request is built, what the expected answers are and how they are shown, and later how answers
are judged and where text is found in an input. The engine and the screens only talk to this
interface, so a new family (medical records, images, ...) needs no change to the tables.

Families never touch the database. They get plain, frozen copies of the rows (`SuiteData`,
`CaseData`, built by `app/engine/suites.py`), and importers return a `SuiteDraft` that the engine
saves.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass, field
from pathlib import Path, PurePosixPath
from typing import Any, ClassVar, Literal, Protocol

# What the status of an expected answer means (§4.4).
ExpectedStatus = Literal["stated", "not_stated", "derived", "unlabelled"]
SCORED_STATUSES: tuple[ExpectedStatus, ...] = ("stated", "not_stated", "derived")
EXPECTED_STATUSES: tuple[ExpectedStatus, ...] = (*SCORED_STATUSES, "unlabelled")


@dataclass(frozen=True)
class SuiteData:
    """A suite row, as a family sees it."""

    id: int | None
    key: str
    family_key: str
    version: str
    title: str
    prompt_version: str
    prompt_text: str
    settings: Mapping[str, Any]
    seed: int | None
    quick_case_keys: tuple[str, ...]
    status: str


@dataclass(frozen=True)
class CaseData:
    """A test_case row, as a family sees it. `inputs` holds paths inside the data folder."""

    id: int | None
    case_key: str
    position: int
    source: str
    source_ref: str
    source_url: str | None
    inputs: Mapping[str, Any]
    meta: Mapping[str, Any]
    expected: Mapping[str, Any]
    labels_raw: Mapping[str, Any]
    label_notes: tuple[Mapping[str, Any], ...] = ()


@dataclass(frozen=True)
class Item:
    """One thing asked of the model, e.g. a contract field."""

    id: str
    label: str
    level: int  # 1 stated plainly, 2 needs reading legal wording, 3 needs a calculation
    question: str  # in plain words, for the screens
    value_kind: str  # e.g. date, names, months, bool: how the screens show a value


@dataclass(frozen=True)
class Source:
    """Where an expected answer comes from: e.g. a CUAD column and its raw value."""

    label: str
    raw: str


@dataclass(frozen=True)
class ExpectedEntry:
    """One expected answer, with everything the screens show about it."""

    item: str
    label: str
    level: int
    status: ExpectedStatus
    scored: bool
    value: Any
    value_shown: str  # the value in plain words, e.g. "2 October 2027" or "Not stated"
    reason: str | None  # why it is not_stated or unlabelled
    sources: tuple[Source, ...]
    passages: tuple[str, ...]  # the labelled clause text, to find in the input
    calculation: tuple[str, ...] | None = None  # the steps of a derived value
    review: str | None = None  # the builder's review of a derived value
    fixed: str | None = None  # the owner's reason, when the source's label was fixed


@dataclass(frozen=True)
class ChatRequest:
    """A provider-neutral request: the messages, and whether a JSON answer is asked for. The
    run's settings (max_tokens, ...) are added by the provider (CL-004).
    """

    messages: tuple[Mapping[str, str], ...]
    json_output: bool


@dataclass(frozen=True)
class Location:
    """Where some text is in a case's input: a PDF page (from 1) and the boxes of the matching
    words, one per line, as fractions of the page as shown (x0, y0, x1, y1) from the top left.
    `exact` is false when only part of the text was found (CL-003).
    """

    page: int
    boxes: tuple[tuple[float, float, float, float], ...]
    exact: bool = True


@dataclass(frozen=True)
class LocateResult:
    """Where some text is in a case's input (CL-003): the PDF pages with their boxes, and the
    same text as spans (start, end) of the case's text input, for when the PDF has no match.
    `exact` is false when only part of the text was found.
    """

    locations: tuple[Location, ...] = ()
    text_spans: tuple[tuple[int, int], ...] = ()
    exact: bool = False


ItemResult = Literal["right", "wrong", "made_up", "missed", "skipped"]
ITEM_RESULTS: tuple[ItemResult, ...] = ("right", "wrong", "made_up", "missed", "skipped")


@dataclass(frozen=True)
class ItemVerdict:
    """One item's verdict, with its why (§4.7, CL-005).

    `answer` is the model's value as it gave it. `quote_found` says whether the model's quote is
    in the input (None when it gave none); it never changes the result. `format_problem` marks a
    value not in the form the prompt asks for (owner decision, 2026-12-19: scored as not right).
    `answer_key` is the answer in a normalised form, so two answers that the judge treats as
    the same have the same key (used for consistency across repeats).
    """

    item: str
    result: ItemResult
    expected: Any
    answer: Any
    expected_shown: str
    answer_shown: str
    why: str
    quote_found: bool | None
    expected_status: ExpectedStatus | None = None
    quote: str | None = None
    format_problem: bool = False
    answer_key: str | None = None


@dataclass(frozen=True)
class JudgeResult:
    items: tuple[ItemVerdict, ...]
    passed: bool
    parse_failed: bool


@dataclass(frozen=True)
class SelfTestResult:
    passed: bool
    checks: tuple[Mapping[str, Any], ...]


@dataclass(frozen=True)
class CaseDraft:
    """A case as an importer builds it, before it is saved."""

    case_key: str
    position: int
    source: str
    source_ref: str
    source_url: str | None
    inputs: Mapping[str, Any]
    meta: Mapping[str, Any]
    expected: Mapping[str, Any]
    labels_raw: Mapping[str, Any]


@dataclass(frozen=True)
class FileCopy:
    """A file the engine writes into the data folder when the suite is saved, at `dest` (a path
    inside the data folder): a copy of `source` (a path in the container), or `content` when the
    file only exists in memory.
    """

    dest: str
    source: Path | None = None
    content: bytes | None = None

    def read(self) -> bytes:
        if self.content is not None:
            return self.content
        if self.source is None:
            raise ValueError(f"{self.dest} has neither a source nor content.")
        return self.source.read_bytes()


@dataclass(frozen=True)
class SuiteDraft:
    """What an importer returns. The engine compares it with the saved suite, copies the files
    and saves it. `report` is not saved on the suite: it becomes the task's result.
    """

    key: str
    family_key: str
    version: str
    title: str
    prompt_version: str
    prompt_text: str
    settings: Mapping[str, Any]
    seed: int | None
    quick_case_keys: tuple[str, ...]
    cases: tuple[CaseDraft, ...]
    files: tuple[FileCopy, ...] = ()
    report: Mapping[str, Any] = field(default_factory=dict)


Progress = Callable[[str, int | None, int | None], Awaitable[None]]


@dataclass(frozen=True)
class ImportContext:
    data_dir: Path  # the data folder, in the container
    data_host_dir: PurePosixPath | None  # the same folder on the Mac, for messages
    progress: Progress


class Importer(Protocol):
    """A way of making a test set, e.g. from a public dataset."""

    key: str
    title: str
    suite_key: str

    async def run(self, ctx: ImportContext) -> SuiteDraft: ...


class Family(ABC):
    """A task family. One instance per family, kept in `app/families/registry.py`."""

    key: ClassVar[str]
    title: ClassVar[str]
    input_kind: ClassVar[str]  # e.g. document_text
    output_kind: ClassVar[str]  # e.g. json_fields
    # Saved with every `code` judgement; a judge fix bumps it, and Re-check replaces the
    # judgements (§4.7). Set by the family's judge (CL-005).
    judge_version: ClassVar[str] = "0"

    @abstractmethod
    def items(self, suite: SuiteData | None) -> list[Item]:
        """What is asked. With no suite, the family's default settings are used."""

    @abstractmethod
    def importers(self) -> Mapping[str, Importer]:
        """The ways this family's test sets are made, by key."""

    @abstractmethod
    def build_request(self, suite: SuiteData, case: CaseData, data_dir: Path) -> ChatRequest:
        """The request for one case, from the suite's own prompt (never the code's)."""

    @abstractmethod
    def expected_view(self, suite: SuiteData, case: CaseData) -> list[ExpectedEntry]:
        """Each expected answer with its source and calculation, for the screens."""

    @abstractmethod
    def estimate_units(self, suite: SuiteData, case: CaseData) -> dict[str, int]:
        """The units one attempt is expected to use, for the cost estimate."""

    @abstractmethod
    def locate(self, case: CaseData, text: str, data_dir: Path) -> LocateResult:
        """Where `text` is in the case's input: the expected clause on the case screen, the
        model's quote in the proof view. Blocking: call it from a thread.
        """

    def judge(
        self, suite: SuiteData, case: CaseData, output_text: str, data_dir: Path
    ) -> JudgeResult:
        """A verdict per item, with its why (CL-005). `data_dir` gives the case's input, to
        check the model's quotes. Blocking: call it from a thread.
        """
        raise NotImplementedError(f"{self.key} has no judge yet")

    def selftest(self, suite: SuiteData, cases: list[CaseData], data_dir: Path) -> SelfTestResult:
        """Proves the judge on the true answers and on broken ones (CL-005). Blocking."""
        raise NotImplementedError(f"{self.key} has no self-test yet")

    def fix_label(
        self, case: CaseData, item: str, status: ExpectedStatus, reason: str, fixed_on: str
    ) -> dict[str, dict[str, Any]]:
        """The case's expected answers with one item fixed by the owner (CL-005). The fixed
        entry keeps `fix: {reason, fixed_on, was}`. A family whose items depend on each other
        (a derived value) fixes those too.
        """
        expected = {key: dict(entry) for key, entry in case.expected.items()}
        was = dict(expected.get(item) or {})
        expected[item] = {
            "status": status,
            "reason": reason,
            "fix": {"reason": reason, "fixed_on": fixed_on, "was": was},
        }
        return expected

    def pick_examples(self, results: Any) -> list[dict[str, Any]]:
        """The video pack's examples (CL-008)."""
        raise NotImplementedError("pick_examples comes with CL-008")
