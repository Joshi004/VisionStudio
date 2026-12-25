"""The automatic checks of a sound kit take (SND-004). Pure: no I/O.

`check(role, facts)` answers `{passed, problems, facts}`, the shape of
`sound_effects.check_take`, with one plain sentence per problem. A take that fails is still
shown, with its problems, and the owner may keep it anyway: the checks warn, the ear decides.

The facts are those of `sound_kit_audio.take_facts`, measured before the fades and the gain,
plus what the slicing job measured around the gain:

- `source_peak_dbfs`: the sample peak of the cut before the gain, for clipping;
- `level_shortfall_db`: how far under the kit level the take stays, because raising it more
  would clip (`level_limited_by` "peak") or would raise it by more than the largest gain
  (`level_limited_by` "gain").
"""

from __future__ import annotations

from typing import Any, Final

from app.services.sound_kit_roles import PEAK_LATE_SHARE, KitRole

# A take of a role with a sharp attack (pop, tick, thump) must start within this.
MAX_LEADING_SILENCE_S: Final = 0.015
# Any other take (a swish that fades in, a texture, a ding) within this, the limit of the app's
# sound effect check (`sound_effects.MAX_LEADING_SILENCE_S`).
SOFT_MAX_LEADING_SILENCE_S: Final = 0.1
# At or above this sample peak, the take clips (`audio_measurements.CLIPPING_PEAK_DBFS`).
CLIPPING_PEAK_DBFS: Final = -0.1
# A take may stay this far under the kit level.
MAX_LEVEL_SHORTFALL_DB: Final = 1.0
# The end of a hit must be this far under its loudest moment, or it is cut off.
MIN_ENDING_DROP_DB: Final = 20.0


def _number(facts: dict[str, Any], key: str) -> float | None:
    value = facts.get(key)
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return float(value)


def problems_of(role: KitRole, facts: dict[str, Any]) -> list[str]:
    """Every problem of a take of `role`, as sentences for the owner. Empty when it passes."""
    if facts.get("silent"):
        return ["It is silent."]
    problems: list[str] = []

    duration = _number(facts, "duration_s")
    if duration is not None and not role.min_s <= duration <= role.max_s + 0.001:
        problems.append(
            f"It is {duration:.2f} s long; a {role.label.lower()} should be "
            f"{role.min_s:g} to {role.max_s:g} s."
        )

    leading = _number(facts, "leading_silence_s")
    most = MAX_LEADING_SILENCE_S if role.attack_max_s is not None else SOFT_MAX_LEADING_SILENCE_S
    if leading is not None and leading > most:
        problems.append(f"It starts with {leading:.3f} s of silence.")

    attack = _number(facts, "attack_s")
    if role.attack_max_s is not None and attack is not None and attack > role.attack_max_s:
        problems.append(
            f"It takes {attack:.3f} s to reach its loudest moment; a {role.label.lower()} "
            f"should get there within {role.attack_max_s:.3f} s."
        )

    if role.kind == "hit" and facts.get("second_hit") is True:
        problems.append("It has a second hit after the first.")

    source_peak = _number(facts, "source_peak_dbfs")
    if source_peak is not None and source_peak >= CLIPPING_PEAK_DBFS:
        problems.append("It clips (the sound reaches full scale).")

    shortfall = _number(facts, "level_shortfall_db")
    if shortfall is not None and shortfall > MAX_LEVEL_SHORTFALL_DB:
        if facts.get("level_limited_by") == "gain":
            problems.append(
                f"It is too quiet to bring to the kit's level: it stays {shortfall:.1f} dB under."
            )
        else:
            problems.append(
                f"It cannot reach the kit's level without clipping: it stays {shortfall:.1f} dB "
                "under."
            )

    share = _number(facts, "peak_share")
    if role.peak_late and share is not None and share < 1 - PEAK_LATE_SHARE:
        problems.append("Its loudest moment is not near its end, so it does not build up.")

    drop = _number(facts, "ending_drop_db")
    if role.kind == "hit" and drop is not None and drop < MIN_ENDING_DROP_DB:
        problems.append("It is cut off at its end instead of dying away.")

    return problems


def check(role: KitRole, facts: dict[str, Any]) -> dict[str, Any]:
    """The stored check result of a take: `{passed, problems, facts}`."""
    problems = problems_of(role, facts)
    return {"passed": not problems, "problems": problems, "facts": facts}
