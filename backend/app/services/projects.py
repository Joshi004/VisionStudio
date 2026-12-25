"""Projects: creating them, editing them and the rules their values must follow.

ANALYSIS.md Section 4.4 gives the defaults an orientation fills in, and
Sections 3.7 and 5.3 give the rules (generation sizes are multiples of 64, output
sizes are even because H.264 needs it). All the rules live in `validate_project`,
so creating and editing share them. The messages are written for the user and are
returned as-is in the API's `{"detail": ...}` answers.

The orientation is fixed once a project exists. The sizes stay editable, but
both sizes must keep the orientation's shape (ITERATION_1_PHASES.md Phase 3).

A project keeps only its name, orientation, sizes, frame rate and story text (the
`script_text` column, shown as "Story"). The narration pipeline's other settings were
retired in PHASE-046.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Final

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import CharacterNamedLook, Project, ProjectCastCharacter
from app.providers import speech_synthesizer
from app.services import graphic_suggestions, review_points
from app.services.project_kinds import KIND_EXPLAINER, KIND_STORY, KINDS

LANDSCAPE = "landscape"
PORTRAIT = "portrait"

DEFAULT_FPS: Final = 24

# How a project's story is spoken. Chosen when the project is created and never changed.
SPEECH_BOTH: Final = "both"
SPEECH_NO_DIALOGUE: Final = "no_dialogue"
SPEECH_NO_NARRATION: Final = "no_narration"
SPEECH_MODES: Final = (SPEECH_BOTH, SPEECH_NO_DIALOGUE, SPEECH_NO_NARRATION)
# How an explainer's speech is made (FLOW-002). Chosen when the project is created and never
# changed. `lines`: each line is its own speech (what every project did until now).
# `continuous`: one voice take per scene, the picture cut on top of it. A story is always `lines`.
VOICE_LINES: Final = "lines"
VOICE_CONTINUOUS: Final = "continuous"
VOICE_TRACKS: Final = (VOICE_LINES, VOICE_CONTINUOUS)
# Where a continuous explainer's takes come from (REC-002). `generated`: the speech model.
# `recorded`: a person records the script. Can be changed at any time.
TAKE_GENERATED: Final = "generated"
TAKE_RECORDED: Final = "recorded"
TAKE_SOURCES: Final = (TAKE_GENERATED, TAKE_RECORDED)
TAKE_SOURCE_MESSAGE: Final = "Voice source must be generated or recorded."
TAKE_RECORDED_ONLY_MESSAGE: Final = "Only a continuous explainer can have a recorded voice."
# How an explainer's captions are delivered (CAP-001). `burned`: drawn on the picture.
# `ytt`: nothing is drawn; the captions come as a file. A story always stores `burned`.
CAPTION_BURNED: Final = "burned"
CAPTION_YTT: Final = "ytt"
CAPTION_MODES: Final = (CAPTION_BURNED, CAPTION_YTT)
CAPTION_MODE_MESSAGE: Final = "Captions must be burned into the video or a YouTube caption file."
# How an explainer's callouts are drawn (CMO-002). `boxes`: short text boxes. `motion`: small
# animated graphics, only for a continuous explainer with graphics and callouts on.
CALLOUT_BOXES: Final = "boxes"
CALLOUT_MOTION: Final = "motion"
CALLOUT_STYLES: Final = (CALLOUT_BOXES, CALLOUT_MOTION)
CALLOUT_STYLE_MESSAGE: Final = "Callouts must be drawn as boxes or as motion graphics."
CALLOUT_MOTION_ONLY_MESSAGE: Final = (
    "Motion callouts are only for a continuous explainer with graphics and callouts on."
)
# The presenter delivery text is sent to the speech model as the take's instruction.
DELIVERY_MAX_CHARS: Final = speech_synthesizer.INSTRUCTION_MAX_CHARS
# How an explainer's presenter is placed and moves on camera, sent to the shot prompts.
STAGING_MAX_CHARS: Final = 500
STAGING_ONLY_MESSAGE: Final = "The presenter staging is only for an explainer."
# What an explainer's presenter wears, resolved into one named look. The limit is the longest
# description a named look keeps (`look_state_resolution_writer.DESCRIPTION_MAX_CHARS`).
OUTFIT_MAX_CHARS: Final = 300
OUTFIT_ONLY_MESSAGE: Final = "The presenter outfit is only for an explainer."
# A saved outfit of the presenter (a named look of the Character Lab), picked instead of typing.
OUTFIT_PICK_ONLY_MESSAGE: Final = "A saved presenter outfit is only for an explainer."
OUTFIT_BOTH_MESSAGE: Final = (
    "Choose a saved outfit or describe one, not both: send only one of the two."
)
OUTFIT_NOT_THE_PRESENTER_S: Final = "Choose one of the presenter's saved outfits."
# EXG-001: graphic shots exist only in an explainer with a continuous voice (EG-1).
GRAPHICS_ONLY_MESSAGE: Final = "Graphics are only for an explainer with a continuous voice."
# EVD-001: the evidence layer exists only in an explainer with a continuous voice (EV-1).
EVIDENCE_ONLY_MESSAGE: Final = "Evidence is only for an explainer with a continuous voice."
# EXM-006: the project's sound effects exist only in an explainer with a continuous voice (XM-1).
SOUND_EFFECTS_ONLY_MESSAGE: Final = (
    "Sound effects are only for an explainer with a continuous voice."
)
# FTG-001: footage exists only in an explainer with a continuous voice (FT-3).
FOOTAGE_ONLY_MESSAGE: Final = "Footage is only for an explainer with a continuous voice."
# VIS-001: GLM's suggestions (evidence claims, footage marks, graphic proposals) are asked for only
# when the project has them on (VA-4), and only a continuous explainer can.
AI_SUGGESTIONS_ONLY_MESSAGE: Final = (
    "AI suggestions are only for an explainer with a continuous voice."
)
# VIS-009: the visuals layers are decided (the run waits for the visuals pass) only in a continuous
# explainer, the only project that has them.
VISUALS_DECIDED_ONLY_MESSAGE: Final = (
    "The visuals are decided only in an explainer with a continuous voice."
)
_DECIDED_FIELDS: Final = frozenset(("evidence_decided", "footage_decided", "graphics_decided"))
AI_SUGGESTIONS_OFF_MESSAGE: Final = (
    "AI suggestions are off for this project, so GLM is not asked. Turn them on in the project "
    "settings to ask GLM."
)

# What the event and shot prompts branch on (EXPLAINER-004): the project's speech mode, or
# `explainer` for an explainer project (whose speech mode is always `both`). It is never stored
# on the project; it is worked out by `prompt_mode` and copied onto a job's input.
SPEECH_EXPLAINER: Final = "explainer"
PROMPT_MODES: Final = (*SPEECH_MODES, SPEECH_EXPLAINER)


def prompt_mode(project: Project) -> str:
    """The mode the event extraction and shot planning prompts are written for."""
    return SPEECH_EXPLAINER if project.kind == KIND_EXPLAINER else project.speech_mode


NAME_MAX_CHARS: Final = 200
SCRIPT_MAX_CHARS: Final = 100_000

SIZE_MIN: Final = 256
SIZE_MAX: Final = 3840
GENERATION_SIZE_MULTIPLE: Final = 64
FPS_MIN: Final = 12
FPS_MAX: Final = 60


@dataclass(frozen=True)
class OrientationDefaults:
    gen_width: int
    gen_height: int
    out_width: int
    out_height: int


# LTX's own presets, and the same size cropped by 8 px to a standard video size
# (ANALYSIS.md Section 4.4).
ORIENTATION_DEFAULTS: Final[Mapping[str, OrientationDefaults]] = {
    LANDSCAPE: OrientationDefaults(
        gen_width=1920, gen_height=1088, out_width=1920, out_height=1080
    ),
    PORTRAIT: OrientationDefaults(gen_width=1088, gen_height=1920, out_width=1080, out_height=1920),
}

# What a PATCH may change. The orientation, the speech mode and the id are not here. The review
# points (PHASE-041) are a list, checked by `_prepare_review_points`. The music switch
# (MUSIC-006) and the ambience switch (MUSIC-012) can be changed at any time.
_FIELD_LABELS: Final[Mapping[str, str]] = {
    "name": "Name",
    "gen_width": "Generation width",
    "gen_height": "Generation height",
    "out_width": "Output width",
    "out_height": "Output height",
    "fps": "Frame rate",
    "script_text": "Story",
    "review_points": "Review points",
    "music_enabled": "Music",
    "ambience_enabled": "Ambience",
    "caption_mode": "Captions",
    "callouts": "Callouts",
    "callout_style": "Callout style",
    "presenter_delivery": "Presenter delivery",
    "take_source": "Voice source",
    "presenter_staging": "Presenter staging",
    "presenter_outfit": "Presenter outfit",
    "presenter_named_look_id": "Presenter saved outfit",
    "evidence": "Evidence",
    "sound_effects": "Sound effects",
    "footage": "Footage",
    "ai_suggestions": "AI suggestions",
    # VIS-009: whether each visuals layer is decided (the run waits for the visuals pass).
    "evidence_decided": "Evidence decided",
    "footage_decided": "Footage decided",
    "graphics_decided": "Graphics decided",
}
_NULLABLE_FIELDS: Final = frozenset(
    (
        "script_text",
        "presenter_delivery",
        "presenter_staging",
        "presenter_outfit",
        "presenter_named_look_id",
    )
)
# The switches only an explainer has (EXPLAINER-007). They can be changed at any time.
_EXPLAINER_SWITCHES: Final = frozenset(("caption_mode", "callouts", "callout_style"))


class ProjectValidationError(ValueError):
    """A project value that breaks a rule. The message is meant to be shown to the user."""


def _check_whole_range(label: str, value: int, low: int, high: int) -> None:
    if not low <= value <= high:
        raise ProjectValidationError(f"{label} must be from {low} to {high}.")


def _check_orientation_shape(orientation: str, what: str, width: int, height: int) -> None:
    if orientation == LANDSCAPE and width <= height:
        raise ProjectValidationError(
            f"{what} must be wider than tall for a landscape project (now {width} x {height})."
        )
    if orientation == PORTRAIT and height <= width:
        raise ProjectValidationError(
            f"{what} must be taller than wide for a portrait project (now {width} x {height})."
        )


def validate_project(project: Project) -> None:
    """Checks every rule on the project's current values. Raises ProjectValidationError."""
    name = project.name
    if not 1 <= len(name) <= NAME_MAX_CHARS:
        raise ProjectValidationError(f"Name must be 1 to {NAME_MAX_CHARS} characters.")

    if project.orientation not in ORIENTATION_DEFAULTS:
        raise ProjectValidationError("Orientation must be landscape or portrait.")

    for field in ("gen_width", "gen_height"):
        value = getattr(project, field)
        label = _FIELD_LABELS[field]
        _check_whole_range(label, value, SIZE_MIN, SIZE_MAX)
        if value % GENERATION_SIZE_MULTIPLE != 0:
            raise ProjectValidationError(
                f"{label} must be a multiple of {GENERATION_SIZE_MULTIPLE}."
            )
    for field in ("out_width", "out_height"):
        value = getattr(project, field)
        label = _FIELD_LABELS[field]
        _check_whole_range(label, value, SIZE_MIN, SIZE_MAX)
        if value % 2 != 0:
            raise ProjectValidationError(f"{label} must be an even number.")
    _check_orientation_shape(
        project.orientation, "Generation size", project.gen_width, project.gen_height
    )
    _check_orientation_shape(
        project.orientation, "Output size", project.out_width, project.out_height
    )

    if not FPS_MIN <= project.fps <= FPS_MAX:
        raise ProjectValidationError(
            f"{_FIELD_LABELS['fps']} must be a whole number from {FPS_MIN} to {FPS_MAX}."
        )

    if project.script_text is not None and len(project.script_text) > SCRIPT_MAX_CHARS:
        raise ProjectValidationError(f"The story must be at most {SCRIPT_MAX_CHARS:,} characters.")

    if project.caption_mode not in CAPTION_MODES:
        raise ProjectValidationError(CAPTION_MODE_MESSAGE)
    if project.voice_track not in VOICE_TRACKS:
        raise ProjectValidationError("Voice must be lines or continuous.")
    if project.kind != KIND_EXPLAINER and project.voice_track != VOICE_LINES:
        raise ProjectValidationError("Only an explainer can have a continuous voice.")
    if project.take_source not in TAKE_SOURCES:
        raise ProjectValidationError(TAKE_SOURCE_MESSAGE)
    if project.take_source == TAKE_RECORDED and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(TAKE_RECORDED_ONLY_MESSAGE)
    if project.presenter_delivery is not None:
        if project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS:
            raise ProjectValidationError(
                "The presenter delivery is only for an explainer with a continuous voice."
            )
        if len(project.presenter_delivery) > DELIVERY_MAX_CHARS:
            raise ProjectValidationError(
                f"The presenter delivery must be at most {DELIVERY_MAX_CHARS} characters."
            )
    if project.presenter_staging is not None:
        if project.kind != KIND_EXPLAINER:
            raise ProjectValidationError(STAGING_ONLY_MESSAGE)
        if len(project.presenter_staging) > STAGING_MAX_CHARS:
            raise ProjectValidationError(
                f"The presenter staging must be at most {STAGING_MAX_CHARS} characters."
            )
    if project.presenter_outfit is not None:
        if project.kind != KIND_EXPLAINER:
            raise ProjectValidationError(OUTFIT_ONLY_MESSAGE)
        if len(project.presenter_outfit) > OUTFIT_MAX_CHARS:
            raise ProjectValidationError(
                f"The presenter outfit must be at most {OUTFIT_MAX_CHARS} characters."
            )
    if project.presenter_named_look_id is not None:
        if project.kind != KIND_EXPLAINER:
            raise ProjectValidationError(OUTFIT_PICK_ONLY_MESSAGE)
        if project.presenter_outfit is not None:
            raise ProjectValidationError(OUTFIT_BOTH_MESSAGE)
    if project.graphics and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(GRAPHICS_ONLY_MESSAGE)
    if project.evidence and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(EVIDENCE_ONLY_MESSAGE)
    if project.sound_effects and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(SOUND_EFFECTS_ONLY_MESSAGE)
    if project.footage and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(FOOTAGE_ONLY_MESSAGE)
    if project.ai_suggestions and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(AI_SUGGESTIONS_ONLY_MESSAGE)
    if project.callout_style not in CALLOUT_STYLES:
        raise ProjectValidationError(CALLOUT_STYLE_MESSAGE)
    # Written out here: `graphic_theme.wanted` says the same, but that module imports this one.
    if project.callout_style == CALLOUT_MOTION and not (
        project.kind == KIND_EXPLAINER
        and project.voice_track == VOICE_CONTINUOUS
        and project.graphics
        and project.callouts
    ):
        raise ProjectValidationError(CALLOUT_MOTION_ONLY_MESSAGE)


def _normalise_name(value: str) -> str:
    return value.strip()


def _normalise_script(value: str | None) -> str | None:
    """Keeps the story exactly as pasted: no trimming, no line-ending changes.

    Only a story that is nothing but whitespace is stored as NULL.
    """
    if value is None or not value.strip():
        return None
    return value


def _normalise_delivery(value: str | None) -> str | None:
    """The delivery text trimmed; a blank one is stored as NULL (use the default)."""
    if value is None or not value.strip():
        return None
    return value.strip()


def _normalise_presenter_text(value: str | None) -> str | None:
    """The staging or outfit text trimmed; a blank one is stored as NULL (none)."""
    if value is None or not value.strip():
        return None
    return value.strip()


async def create_project(
    session: AsyncSession,
    name: str,
    orientation: str,
    speech_mode: str = SPEECH_BOTH,
    kind: str = KIND_STORY,
    presenter_character_id: int | None = None,
    set_environment_id: int | None = None,
    caption_mode: str = CAPTION_BURNED,
    callouts: bool = True,
    voice_track: str | None = None,
    presenter_delivery: str | None = None,
    graphics: bool | None = None,
    presenter_staging: str | None = None,
    presenter_outfit: str | None = None,
    presenter_named_look_id: int | None = None,
    callout_style: str = CALLOUT_BOXES,
    take_source: str | None = None,
    evidence: bool | None = None,
    sound_effects: bool | None = None,
    footage: bool | None = None,
    ai_suggestions: bool = False,
) -> Project:
    """Creates a project with the orientation's defaults (ANALYSIS.md Section 4.4) and commits.
    The speech mode, the kind and the voice track are set here and never changed afterwards.

    `caption_mode` (CAP-001) and `callouts` (EXPLAINER-007) are kept only for an explainer. A
    story always gets the defaults, and never reads them.

    `voice_track` (FLOW-002) is `continuous` for an explainer unless it is sent as `lines`, and
    always `lines` for a story (a story that asks for `continuous` is refused).
    `presenter_delivery` is the owner's voice text for a continuous explainer; blank means none.
    `presenter_staging` is the owner's text for how an explainer's presenter is placed and moves
    on camera, and `presenter_outfit` what the presenter wears; blank means none.
    `presenter_named_look_id` is instead one of the presenter's saved outfits (a named look of
    the Character Lab): it cannot be sent together with `presenter_outfit`.

    `callout_style` (CMO-002) is `boxes` unless sent as `motion`, which is refused unless the
    project is a continuous explainer with graphics and callouts on.

    `take_source` (REC-002) is `generated` unless sent as `recorded`, which is refused unless the
    project is a continuous explainer.

    `graphics` (EXG-001) is on by default for a continuous explainer and off for every other
    project; asking for it on any other project is refused.

    `evidence` (EVD-001) follows the same rule: on by default for a continuous explainer, off for
    every other project, and refused on any other project when asked for.

    `sound_effects` (EXM-006) and `footage` (FTG-001) follow the same rule again.

    `ai_suggestions` (VIS-001) is off unless sent on, which is refused unless the project is a
    continuous explainer.

    An explainer (EXPLAINER-002) needs a presenter from the Character Lab and may have a set
    from the Environment Lab. Both go into the project's cast as `as_is`, in the same commit as
    the project, and its speech mode is always `both`. A story takes neither.
    """
    if orientation not in ORIENTATION_DEFAULTS:
        raise ProjectValidationError("Orientation must be landscape or portrait.")
    if kind not in KINDS:
        raise ProjectValidationError("Kind must be story or explainer.")
    if caption_mode not in CAPTION_MODES:
        raise ProjectValidationError(CAPTION_MODE_MESSAGE)
    if callout_style not in CALLOUT_STYLES:
        raise ProjectValidationError(CALLOUT_STYLE_MESSAGE)
    if take_source is not None and take_source not in TAKE_SOURCES:
        raise ProjectValidationError(TAKE_SOURCE_MESSAGE)
    if voice_track is not None and voice_track not in VOICE_TRACKS:
        raise ProjectValidationError("Voice must be lines or continuous.")
    if kind == KIND_EXPLAINER:
        voice_track = voice_track or VOICE_CONTINUOUS
    else:
        if voice_track == VOICE_CONTINUOUS:
            raise ProjectValidationError("Only an explainer can have a continuous voice.")
        voice_track = VOICE_LINES
    delivery = _normalise_delivery(presenter_delivery)
    if delivery is not None and voice_track != VOICE_CONTINUOUS:
        raise ProjectValidationError(
            "The presenter delivery is only for an explainer with a continuous voice."
        )
    staging = _normalise_presenter_text(presenter_staging)
    if staging is not None and kind != KIND_EXPLAINER:
        raise ProjectValidationError(STAGING_ONLY_MESSAGE)
    outfit = _normalise_presenter_text(presenter_outfit)
    if outfit is not None and kind != KIND_EXPLAINER:
        raise ProjectValidationError(OUTFIT_ONLY_MESSAGE)
    if presenter_named_look_id is not None and kind != KIND_EXPLAINER:
        raise ProjectValidationError(OUTFIT_PICK_ONLY_MESSAGE)
    if presenter_named_look_id is not None and outfit is not None:
        raise ProjectValidationError(OUTFIT_BOTH_MESSAGE)
    continuous_explainer = kind == KIND_EXPLAINER and voice_track == VOICE_CONTINUOUS
    if graphics and not continuous_explainer:
        raise ProjectValidationError(GRAPHICS_ONLY_MESSAGE)
    if graphics is None:
        graphics = continuous_explainer
    if evidence and not continuous_explainer:
        raise ProjectValidationError(EVIDENCE_ONLY_MESSAGE)
    if evidence is None:
        evidence = continuous_explainer
    if sound_effects and not continuous_explainer:
        raise ProjectValidationError(SOUND_EFFECTS_ONLY_MESSAGE)
    if sound_effects is None:
        sound_effects = continuous_explainer
    if footage and not continuous_explainer:
        raise ProjectValidationError(FOOTAGE_ONLY_MESSAGE)
    if footage is None:
        footage = continuous_explainer
    if ai_suggestions and not continuous_explainer:
        raise ProjectValidationError(AI_SUGGESTIONS_ONLY_MESSAGE)
    if kind == KIND_EXPLAINER:
        speech_mode = SPEECH_BOTH
        if presenter_character_id is None:
            raise ProjectValidationError("An explainer needs a presenter from the Character Lab.")
        await _check_explainer_cast(session, presenter_character_id, set_environment_id)
        if presenter_named_look_id is not None:
            await _check_presenter_outfit(session, presenter_character_id, presenter_named_look_id)
    elif presenter_character_id is not None or set_environment_id is not None:
        raise ProjectValidationError("Only an explainer has a presenter or a set.")
    if speech_mode not in SPEECH_MODES:
        raise ProjectValidationError("Speech mode must be both, no_dialogue or no_narration.")
    sizes = ORIENTATION_DEFAULTS[orientation]

    # Every default is set here, rather than left to the column defaults, because the
    # column defaults only apply at INSERT time and validation runs before that.
    project = Project(
        name=_normalise_name(name),
        orientation=orientation,
        gen_width=sizes.gen_width,
        gen_height=sizes.gen_height,
        out_width=sizes.out_width,
        out_height=sizes.out_height,
        fps=DEFAULT_FPS,
        speech_mode=speech_mode,
        kind=kind,
        review_points=[],
        music_enabled=True,
        ambience_enabled=True,
        caption_mode=caption_mode if kind == KIND_EXPLAINER else CAPTION_BURNED,
        callouts=callouts if kind == KIND_EXPLAINER else True,
        callout_style=callout_style,
        voice_track=voice_track,
        take_source=take_source or TAKE_GENERATED,
        presenter_delivery=delivery,
        presenter_staging=staging,
        presenter_outfit=outfit,
        presenter_named_look_id=presenter_named_look_id,
        graphics=graphics,
        evidence=evidence,
        sound_effects=sound_effects,
        footage=footage,
        ai_suggestions=ai_suggestions,
    )
    validate_project(project)
    session.add(project)
    if kind == KIND_EXPLAINER:
        # The cast rows need the project's id, and are saved with it in one commit.
        from app.services import explainer

        assert presenter_character_id is not None  # checked above
        await session.flush()
        explainer.add_cast(session, project.id, presenter_character_id, set_environment_id)
    await session.commit()
    return project


async def _check_explainer_cast(
    session: AsyncSession, presenter_character_id: int, set_environment_id: int | None
) -> None:
    """Checks the presenter and the set of a new explainer. Raises ProjectValidationError."""
    # Imported here: the explainer module reaches the Character Lab, which reaches this module.
    from app.services import explainer

    try:
        await explainer.check_presenter(session, presenter_character_id)
        if set_environment_id is not None:
            await explainer.check_set(session, set_environment_id)
    except explainer.ExplainerError as exc:
        raise ProjectValidationError(str(exc)) from exc


async def _check_presenter_outfit(
    session: AsyncSession, presenter_character_id: int, outfit_id: int
) -> None:
    """Checks that `outfit_id` is a saved outfit (not deleted) of the presenter. Raises
    ProjectValidationError.
    """
    record = await session.get(CharacterNamedLook, outfit_id)
    if (
        record is None
        or record.deleted_at is not None
        or record.character_id != presenter_character_id
    ):
        raise ProjectValidationError(OUTFIT_NOT_THE_PRESENTER_S)


async def _check_picked_outfit(session: AsyncSession, project: Project, outfit_id: int) -> None:
    """The same check for a project that exists: its presenter is the character of its cast."""
    presenter_id = (
        await session.execute(
            select(ProjectCastCharacter.character_id).where(
                ProjectCastCharacter.project_id == project.id
            )
        )
    ).scalar_one_or_none()
    if presenter_id is None:
        raise ProjectValidationError(OUTFIT_PICK_ONLY_MESSAGE)
    await _check_presenter_outfit(session, presenter_id, outfit_id)


async def get_project(session: AsyncSession, project_id: int) -> Project | None:
    return await session.get(Project, project_id)


async def list_projects(
    session: AsyncSession, *, limit: int | None = None, offset: int = 0
) -> list[Project]:
    """Projects, newest first: all of them, or one page of them."""
    statement = select(Project).order_by(Project.created_at.desc(), Project.id.desc())
    if limit is not None:
        statement = statement.limit(limit).offset(offset)
    return list((await session.execute(statement)).scalars())


async def count_projects(session: AsyncSession) -> int:
    """How many projects there are."""
    return (await session.execute(select(func.count()).select_from(Project))).scalar_one()


async def update_project(
    session: AsyncSession, project: Project, changes: Mapping[str, object]
) -> Project:
    """Applies the changes, validates the merged result and commits.

    If any rule fails, nothing is saved and ProjectValidationError is raised.
    The project instance must not be used after a failure.
    """
    unknown = [field for field in changes if field not in _FIELD_LABELS]
    if unknown:
        raise ProjectValidationError(f"{unknown[0]} cannot be changed.")
    if project.kind != KIND_EXPLAINER and any(field in _EXPLAINER_SWITCHES for field in changes):
        raise ProjectValidationError("Captions and callouts are only for an explainer.")
    if "presenter_delivery" in changes and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(
            "The presenter delivery is only for an explainer with a continuous voice."
        )
    if "evidence" in changes and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(EVIDENCE_ONLY_MESSAGE)
    if "sound_effects" in changes and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(SOUND_EFFECTS_ONLY_MESSAGE)
    if "footage" in changes and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(FOOTAGE_ONLY_MESSAGE)
    if changes.get("ai_suggestions") and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(AI_SUGGESTIONS_ONLY_MESSAGE)
    if any(field in changes for field in _DECIDED_FIELDS) and (
        project.kind != KIND_EXPLAINER or project.voice_track != VOICE_CONTINUOUS
    ):
        raise ProjectValidationError(VISUALS_DECIDED_ONLY_MESSAGE)
    if "presenter_staging" in changes and project.kind != KIND_EXPLAINER:
        raise ProjectValidationError(STAGING_ONLY_MESSAGE)
    if "presenter_outfit" in changes and project.kind != KIND_EXPLAINER:
        raise ProjectValidationError(OUTFIT_ONLY_MESSAGE)
    picked = changes.get("presenter_named_look_id")
    if picked is not None:
        if project.kind != KIND_EXPLAINER:
            raise ProjectValidationError(OUTFIT_PICK_ONLY_MESSAGE)
        # Only a new pick is checked: a project keeps an outfit that was deleted after it
        # chose it.
        if picked != project.presenter_named_look_id:
            if isinstance(picked, bool) or not isinstance(picked, int):
                raise ProjectValidationError("The saved outfit must be a number.")
            await _check_picked_outfit(session, project, picked)

    try:
        for field, value in changes.items():
            setattr(project, field, _prepare_value(field, value))
        if "script_text" in changes and project.graphic_suggestions:
            # The story changed: the marked words follow their text, or are dropped.
            project.graphic_suggestions, _ = graphic_suggestions.reanchor(
                project.script_text, project.graphic_suggestions
            )
        validate_project(project)
    except ProjectValidationError:
        # Nothing has been flushed yet, so this discards the in-memory changes.
        await session.rollback()
        raise
    await session.commit()
    return project


async def set_graphic_suggestions(
    session: AsyncSession, project: Project, entries: list[dict[str, object]]
) -> Project:
    """Replaces the project's graphic suggestions with `entries` (`[{start, end, text}]`) and
    commits. Only a continuous explainer with graphics on has them, and only once it has a
    story. Raises ProjectValidationError; nothing is saved then.
    """
    if (
        project.kind != KIND_EXPLAINER
        or project.voice_track != VOICE_CONTINUOUS
        or not project.graphics
    ):
        raise ProjectValidationError(graphic_suggestions.NOT_FOR_PROJECT_MESSAGE)
    if project.script_text is None:
        raise ProjectValidationError(graphic_suggestions.NO_STORY_MESSAGE)
    try:
        stored = graphic_suggestions.normalise(project.script_text, entries)
    except graphic_suggestions.GraphicSuggestionError as exc:
        raise ProjectValidationError(str(exc)) from exc
    project.graphic_suggestions = stored or None
    await session.commit()
    return project


def _prepare_value(field: str, value: object) -> object:
    """Checks a changed value for emptiness and applies the field's text normalisation."""
    if value is None and field not in _NULLABLE_FIELDS:
        raise ProjectValidationError(f"{_FIELD_LABELS[field]} cannot be empty.")
    if field == "name":
        return _normalise_name(str(value))
    if field == "script_text":
        return _normalise_script(value if isinstance(value, str) else None)
    if field == "review_points":
        return _prepare_review_points(value)
    if field == "presenter_delivery":
        if value is not None and not isinstance(value, str):
            raise ProjectValidationError("The presenter delivery must be text.")
        return _normalise_delivery(value)
    if field == "presenter_staging":
        if value is not None and not isinstance(value, str):
            raise ProjectValidationError("The presenter staging must be text.")
        return _normalise_presenter_text(value)
    if field == "presenter_outfit":
        if value is not None and not isinstance(value, str):
            raise ProjectValidationError("The presenter outfit must be text.")
        return _normalise_presenter_text(value)
    if field == "presenter_named_look_id":
        if value is not None and (isinstance(value, bool) or not isinstance(value, int)):
            raise ProjectValidationError("The saved outfit must be a number.")
        return value
    if field == "music_enabled" and not isinstance(value, bool):
        raise ProjectValidationError("Music must be on or off.")
    if field == "ambience_enabled" and not isinstance(value, bool):
        raise ProjectValidationError("Ambience must be on or off.")
    if field == "caption_mode" and value not in CAPTION_MODES:
        raise ProjectValidationError(CAPTION_MODE_MESSAGE)
    if field == "callouts" and not isinstance(value, bool):
        raise ProjectValidationError("Callouts must be on or off.")
    if field == "callout_style" and value not in CALLOUT_STYLES:
        raise ProjectValidationError(CALLOUT_STYLE_MESSAGE)
    if field == "evidence" and not isinstance(value, bool):
        raise ProjectValidationError("Evidence must be on or off.")
    if field == "sound_effects" and not isinstance(value, bool):
        raise ProjectValidationError("Sound effects must be on or off.")
    if field == "footage" and not isinstance(value, bool):
        raise ProjectValidationError("Footage must be on or off.")
    if field == "ai_suggestions" and not isinstance(value, bool):
        raise ProjectValidationError("AI suggestions must be on or off.")
    if field in _DECIDED_FIELDS and not isinstance(value, bool):
        raise ProjectValidationError(f"{_FIELD_LABELS[field]} must be true or false.")
    if field == "take_source" and value not in TAKE_SOURCES:
        raise ProjectValidationError(TAKE_SOURCE_MESSAGE)
    return value


def _prepare_review_points(value: object) -> list[str]:
    """The review points to store: known keys, in the order of the pipeline, without repeats."""
    if not isinstance(value, list) or not all(isinstance(key, str) for key in value):
        raise ProjectValidationError("Review points must be a list of names.")
    unknown = review_points.unknown_keys(value)
    if unknown:
        raise ProjectValidationError(f"There is no review point {unknown[0]!r}.")
    return review_points.normalize(value)
