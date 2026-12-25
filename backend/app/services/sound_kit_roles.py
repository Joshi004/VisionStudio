"""The roles of the sound kit (SND-004, SD-11 in `Graphic_sound_implementation_phases.md`).

Each role is tied to a motion the events of SND-003 find (Appendix B.6 of that document):

- pop: an element popping in with a small overshoot;
- thump: a large element arriving;
- tick: a fade-in, a very quick slide, the end of a draw, each digit of a count;
- swish_short / swish: a slide, short or longer;
- draw: a line or a path being drawn (a texture);
- shimmer: a swarm of dots appearing (a texture);
- riser: a bar or a shape growing (a texture that builds to its end);
- ding: a count landing on its final number.

A `hit` role is cut into single hits at the silences between them, and the roles with sharp hits
also where a new hit starts while the last one still rings; a `texture` role is kept whole, only
capped in length.
Every number here is a starting value that SND-008 tunes by ear. Pure: no I/O.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Final, Literal

from app.services import sound_effect_writer

RoleKind = Literal["hit", "texture"]


@dataclass(frozen=True)
class KitRole:
    name: str
    label: str
    kind: RoleKind
    # How many kept takes the role should have: at least `target_min`, at most `target_max`.
    target_min: int
    target_max: int
    # The length a take of the role may have, in seconds.
    min_s: float
    max_s: float
    # The longest time from the take's start to its loudest moment, for a role that must start
    # sharp. None: no attack check.
    attack_max_s: float | None
    # The loudest moment must sit in the last part of the take (a riser builds to its end).
    peak_late: bool
    # A run of sound is split where a new hit starts before the last died away (dings ringing
    # into each other). Only for roles with sharp hits: a swish's own swells are not new hits.
    split_onsets: bool
    # The starting prompt of the generate form, without the "TrackType: SFX" prefix.
    starter_prompt: str
    # The length of one generated file, in seconds: room for several hits, or one texture.
    default_seconds: float


# A riser's loudest moment must be in this last share of the take.
PEAK_LATE_SHARE: Final = 0.4

_HITS = "a sequence of separate hits with silence between them"

ROLES: Final[tuple[KitRole, ...]] = (
    KitRole(
        name="pop",
        label="Pop",
        kind="hit",
        target_min=4,
        target_max=6,
        min_s=0.04,
        max_s=0.5,
        attack_max_s=0.03,
        peak_late=False,
        split_onsets=True,
        starter_prompt=f"soft UI pop, bubble click, clean transient, no reverb, {_HITS}",
        default_seconds=8.0,
    ),
    KitRole(
        name="thump",
        label="Thump",
        kind="hit",
        target_min=2,
        target_max=3,
        min_s=0.08,
        max_s=0.8,
        attack_max_s=0.05,
        peak_late=False,
        split_onsets=True,
        starter_prompt=f"deep soft thump, low impact, short, {_HITS}",
        default_seconds=8.0,
    ),
    KitRole(
        name="tick",
        label="Tick",
        kind="hit",
        target_min=4,
        target_max=6,
        min_s=0.01,
        max_s=0.25,
        attack_max_s=0.015,
        peak_late=False,
        split_onsets=True,
        starter_prompt=f"tiny UI tick, crisp click, {_HITS}",
        default_seconds=6.0,
    ),
    KitRole(
        name="swish_short",
        label="Short swish",
        kind="hit",
        target_min=2,
        target_max=3,
        min_s=0.1,
        max_s=0.6,
        attack_max_s=None,
        peak_late=False,
        split_onsets=False,
        starter_prompt=f"short air swish, {_HITS}",
        default_seconds=8.0,
    ),
    KitRole(
        name="swish",
        label="Swish",
        kind="hit",
        target_min=4,
        target_max=6,
        min_s=0.25,
        max_s=1.6,
        attack_max_s=None,
        peak_late=False,
        split_onsets=False,
        starter_prompt=f"smooth air whoosh, medium length, clean, {_HITS}",
        default_seconds=10.0,
    ),
    KitRole(
        name="draw",
        label="Draw",
        kind="texture",
        target_min=2,
        target_max=3,
        min_s=1.0,
        max_s=8.0,
        attack_max_s=None,
        peak_late=False,
        split_onsets=False,
        starter_prompt="marker pen drawing on paper, continuous, soft",
        default_seconds=6.0,
    ),
    KitRole(
        name="shimmer",
        label="Shimmer",
        kind="texture",
        target_min=2,
        target_max=3,
        min_s=1.0,
        max_s=8.0,
        attack_max_s=None,
        peak_late=False,
        split_onsets=False,
        starter_prompt="soft sparkle shimmer, tiny twinkling chimes, airy, continuous",
        default_seconds=6.0,
    ),
    KitRole(
        name="riser",
        label="Riser",
        kind="texture",
        target_min=2,
        target_max=3,
        min_s=0.8,
        max_s=4.0,
        attack_max_s=None,
        peak_late=True,
        split_onsets=False,
        starter_prompt="soft rising whoosh, airy, building",
        default_seconds=3.0,
    ),
    KitRole(
        name="ding",
        label="Ding",
        kind="hit",
        target_min=2,
        target_max=3,
        min_s=0.2,
        max_s=2.0,
        attack_max_s=None,
        peak_late=False,
        split_onsets=True,
        starter_prompt=f"bright small ding, clean chime, {_HITS}",
        default_seconds=10.0,
    ),
)

BY_NAME: Final[dict[str, KitRole]] = {role.name: role for role in ROLES}
NAMES: Final[tuple[str, ...]] = tuple(role.name for role in ROLES)


def get(name: str) -> KitRole:
    """The role with this name. Raises KeyError for an unknown one."""
    return BY_NAME[name]


def full_prompt(prompt: str) -> str:
    """The prompt as sent to Stable Audio 3: it starts with "TrackType: SFX", the way the app's
    sound effect prompts do, unless the owner already wrote that."""
    text = " ".join(prompt.split())
    if text.lower().startswith(sound_effect_writer.PROMPT_START.lower()):
        return text
    return f"{sound_effect_writer.PROMPT_START}. {text}"
