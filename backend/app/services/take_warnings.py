"""Checks of a take that only warn on an explainer (REV-001,
`Review_usability_implementation_phases.md` §4.10).

On an explainer, a clip whose words heard do not match its line, or whose number of frames is not
the one asked for, is still used: the check passes with its problems kept as warnings, so the take
is selected by the usual rule, nothing is retried by itself and the run does not stop. The owner
retries by hand with **Regenerate** when they want to. Every other problem (a clip that cannot be
read, does not decode, has no sound or has the wrong size) fails and retries as before, and a story
keeps every rule as it was.

The rule is applied when a check is stored (`shot_takes.judge_take`, `check_take_dialogue`,
`shot_takes.rescore_dialogue`): a softened check is a passed one, so everything that reads
`passed` and `kind` (the selection, the retries, the pipeline) needs nothing more. A take stored
before REV-001 keeps its failure until it is judged again.

Pure: no I/O, and only modules with no app imports of their own, so any service may use it.
"""

from __future__ import annotations

from typing import Any, Final

from app.services import dialogue_check, take_validation
from app.services.project_kinds import KIND_EXPLAINER

# The problem codes that, on an explainer, are warnings and never a failure.
WARN_ONLY_ON_EXPLAINER: Final = frozenset(
    {
        dialogue_check.DIALOGUE_MISMATCH,
        dialogue_check.NO_SPEECH,
        dialogue_check.EXTRA_SPEECH,
        dialogue_check.SPEECH_IN_SILENT_SHOT,
        take_validation.WRONG_FRAME_COUNT,
        take_validation.TOO_SHORT,
    }
)


def warns_only(project: Any) -> bool:
    """Whether the project's clips are judged by the warn-only rule: an explainer."""
    return getattr(project, "kind", None) == KIND_EXPLAINER


def _codes(problems: Any) -> list[str] | None:
    """The codes of stored problems, or None when the list is not a list of problems."""
    if not isinstance(problems, list) or not problems:
        return None
    codes: list[str] = []
    for problem in problems:
        code = problem.get("code") if isinstance(problem, dict) else None
        if not isinstance(code, str):
            return None
        codes.append(code)
    return codes


def soften_dialogue(stored: dict[str, Any]) -> dict[str, Any]:
    """A stored dialogue check (`DialogueResult.to_json`) as an explainer keeps it: a failure whose
    problems are all warn-only becomes a pass with `warn_only`, its problems, outcome and score
    kept (as a pass that is not verifiable keeps its problem). A report on an older take, a pass,
    and a failure with another problem are returned as they are.
    """
    if stored.get("passed") is not False or dialogue_check.is_report_only(stored):
        return stored
    codes = _codes(stored.get("problems"))
    if codes is None or not all(code in WARN_ONLY_ON_EXPLAINER for code in codes):
        return stored
    return {**stored, "passed": True, "kind": None, "warn_only": True}


def soften_validation(validation: dict[str, Any]) -> dict[str, Any]:
    """A stored technical check (`Validation.to_json`) as an explainer keeps it: a clip failure
    whose problems are all warn-only (the frame count) passes, with those problems moved to
    `warnings`. A failure with any other problem is returned as it is, so it fails as before.
    """
    if validation.get("passed") is not False or validation.get("kind") != "clip":
        return validation
    codes = _codes(validation.get("problems"))
    if codes is None or not all(code in WARN_ONLY_ON_EXPLAINER for code in codes):
        return validation
    return {
        **validation,
        "passed": True,
        "kind": None,
        "problems": [],
        "warnings": list(validation["problems"]),
    }


def _problems(value: Any) -> list[dict[str, str]]:
    if not isinstance(value, list):
        return []
    return [
        {"code": problem["code"], "message": problem["message"]}
        for problem in value
        if isinstance(problem, dict)
        and isinstance(problem.get("code"), str)
        and isinstance(problem.get("message"), str)
    ]


def validation_warnings(validation: Any) -> list[dict[str, str]]:
    """The warnings of a stored technical check: none unless it passed with some."""
    if not isinstance(validation, dict) or validation.get("passed") is not True:
        return []
    return _problems(validation.get("warnings"))


def dialogue_warnings(check: Any) -> list[dict[str, str]]:
    """The warnings of a stored dialogue check: its problems when it passed only as a warning."""
    if not isinstance(check, dict) or check.get("warn_only") is not True:
        return []
    if check.get("passed") is not True:
        return []
    return _problems(check.get("problems"))


def take_warnings_of(validation: Any, check: Any) -> list[dict[str, str]]:
    """Every warning a take is used with: its frame count, then its words heard."""
    return validation_warnings(validation) + dialogue_warnings(check)
