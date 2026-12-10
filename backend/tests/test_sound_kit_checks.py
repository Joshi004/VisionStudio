"""The automatic checks of a sound kit take (SND-004, `services/sound_kit_checks.py`)."""

from __future__ import annotations

from typing import Any

import pytest

from app.services import sound_kit_checks as checks
from app.services import sound_kit_roles as roles

# A pop that passes every check.
GOOD_POP: dict[str, Any] = {
    "duration_s": 0.18,
    "silent": False,
    "peak_s": 0.01,
    "leading_silence_s": 0.005,
    "attack_s": 0.005,
    "peak_share": 0.06,
    "ending_drop_db": 41.0,
    "second_hit": False,
    "source_peak_dbfs": -14.0,
    "level_shortfall_db": 0.0,
}


def test_a_good_take_passes() -> None:
    result = checks.check(roles.get("pop"), GOOD_POP)
    assert result == {"passed": True, "problems": [], "facts": GOOD_POP}


@pytest.mark.parametrize(
    ("role", "changes", "problem"),
    [
        ("pop", {"duration_s": 0.9}, "It is 0.90 s long; a pop should be 0.04 to 0.5 s."),
        ("pop", {"leading_silence_s": 0.05}, "It starts with 0.050 s of silence."),
        (
            "tick",
            {"attack_s": 0.04, "duration_s": 0.1},
            "It takes 0.040 s to reach its loudest moment; a tick should get there within 0.015 s.",
        ),
        ("pop", {"second_hit": True}, "It has a second hit after the first."),
        ("pop", {"source_peak_dbfs": -0.05}, "It clips (the sound reaches full scale)."),
        (
            "pop",
            {"level_shortfall_db": 3.25},
            "It cannot reach the kit's level without clipping: it stays 3.2 dB under.",
        ),
        (
            "pop",
            {"level_shortfall_db": 4.5, "level_limited_by": "gain"},
            "It is too quiet to bring to the kit's level: it stays 4.5 dB under.",
        ),
        ("pop", {"ending_drop_db": 8.0}, "It is cut off at its end instead of dying away."),
        (
            "riser",
            {"duration_s": 2.0, "peak_share": 0.3},
            "Its loudest moment is not near its end, so it does not build up.",
        ),
        ("pop", {"silent": True}, "It is silent."),
    ],
)
def test_each_problem_is_named(role: str, changes: dict[str, Any], problem: str) -> None:
    result = checks.check(roles.get(role), {**GOOD_POP, **changes})
    assert result["passed"] is False
    assert result["problems"] == [problem]


def test_a_soft_start_is_allowed_where_there_is_no_attack_limit() -> None:
    soft_start = {**GOOD_POP, "duration_s": 0.9, "leading_silence_s": 0.05}
    assert checks.problems_of(roles.get("swish"), soft_start) == []
    assert checks.problems_of(roles.get("swish"), {**soft_start, "leading_silence_s": 0.2}) == [
        "It starts with 0.200 s of silence."
    ]


def test_rules_that_belong_to_other_roles_are_not_applied() -> None:
    # A swish has no attack limit; a texture may have swells and need not die away.
    assert (
        checks.problems_of(roles.get("swish"), {**GOOD_POP, "duration_s": 0.5, "attack_s": 0.2})
        == []
    )
    texture = {**GOOD_POP, "duration_s": 3.0, "second_hit": True, "ending_drop_db": 2.0}
    assert checks.problems_of(roles.get("draw"), texture) == []


def test_every_problem_of_a_bad_take_is_listed() -> None:
    bad = {**GOOD_POP, "duration_s": 0.9, "second_hit": True, "source_peak_dbfs": 0.0}
    assert len(checks.problems_of(roles.get("pop"), bad)) == 3
