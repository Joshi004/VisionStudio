"""The global settings registry and the service that reads and saves them.

ANALYSIS.md Section 3.1 and 3.7: a value saved in the UI wins, then the
environment variable (a first-run default), then the built-in default. Values
are read at the moment they are used, so a change needs no restart. Later
phases read a setting with `get_str` or `get_int`.

`api_contract_sources` (DATABASE_STRUCTURE.md Section 6) is a list, not a text
or number setting, so it is not in `REGISTRY`: it has its own read, save and
reset functions at the end of this module, and its own endpoints (Phase 4).
The generic settings API keeps answering 404 for that key.
"""

from __future__ import annotations

import logging
import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Literal, NamedTuple

from sqlalchemy import delete, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import env_value
from app.core.urls import UrlError, docker_mapped, validate_base_url
from app.db.models import Setting
from app.db.types import utcnow
from app.services import image_models
from app.services.frame_counts import H3_FPS, H3_MAX_FRAMES

_logger = logging.getLogger(__name__)

SettingSource = Literal["saved", "environment", "built_in"]

# Rows in the `setting` table that the app writes for itself. They are not
# settings: the API never lists, saves or resets them. Add new ones here.
GPU_CONNECTION_LAST_TEST = "gpu_connection_last_test"
GPU_CONTRACT_LAST_CHECK = "gpu_contract_last_check"
INTERNAL_KEYS = frozenset({GPU_CONNECTION_LAST_TEST, GPU_CONTRACT_LAST_CHECK})


class UnknownSettingError(LookupError):
    """The key is not a global setting."""


class SettingValueError(ValueError):
    """A value that fails validation. The message is meant to be shown to the user."""


@dataclass(frozen=True)
class TextPattern:
    regex: str
    message: str


@dataclass(frozen=True)
class SettingChoice:
    """One allowed value of a setting that has a fixed set of them, and its name on the page."""

    value: str
    label: str


@dataclass(frozen=True)
class SettingSpec:
    """Everything the app knows about one global setting."""

    key: str
    group: str
    label: str
    help: str
    value_type: Literal["string", "integer"]
    default: str | int
    # Only string settings may have an environment variable (a first-run default).
    env_var: str | None = None
    is_url: bool = False
    allow_blank: bool = False
    min_value: int | None = None
    max_value: int | None = None
    pattern: TextPattern | None = None
    # When the value is blank, use this other setting's value instead.
    blank_falls_back_to: str | None = None
    # A string setting with a fixed set of allowed values: the page shows a choice list and
    # any other value is refused.
    choices: tuple[SettingChoice, ...] | None = None

    def __post_init__(self) -> None:
        if self.env_var is not None and self.value_type != "string":
            raise ValueError(f"{self.key}: only string settings can have an environment variable")
        if self.choices is not None:
            if self.value_type != "string":
                raise ValueError(f"{self.key}: only string settings can have choices")
            if self.default not in {choice.value for choice in self.choices}:
                raise ValueError(f"{self.key}: the default must be one of the choices")
        # An integer setting may leave min_value and max_value unset (both None) to take any
        # whole number with no range check. Setting only one of the two is still refused, since
        # a half-open range is almost certainly a mistake.
        if self.value_type == "integer" and (self.min_value is None) != (self.max_value is None):
            raise ValueError(f"{self.key}: set both min_value and max_value, or neither")


GROUP_GPU = "Remote server"
GROUP_LLM = "Language model"
GROUP_IMAGE = "Image model"
GROUP_DURATION = "Shot duration"
GROUP_SPEECH = "Speech"
GROUP_STORY = "Story"
GROUP_MUSIC = "Music"
GROUP_GRAPHICS = "Graphics lab"
GROUP_LIMITS = "Job limits"
GROUP_MODEL_LIMITS = "Remote server limits per model"
GROUP_YOUTUBE = "YouTube"

# The visibility a YouTube upload starts from in the Publish panel (YT-002). The owner can change
# it for every upload; nothing is ever sent as public unless the owner chose it.
YOUTUBE_DEFAULT_PRIVACY_KEY = "youtube_default_privacy"

# Whether pressing Render also starts the YouTube draft and thumbnails (YTF-004, F-1). A string
# setting with two choices, because settings are only text or whole numbers.
YOUTUBE_AUTO_DRAFT_KEY = "youtube_auto_draft"
YOUTUBE_AUTO_DRAFT_ON = "on"
YOUTUBE_AUTO_DRAFT_OFF = "off"

# The most themes a story's Music Bible may hold, the main theme included (MUSIC-006, QM-6). The
# model decides how many the story needs and is asked for fewer in a short story; code refuses
# an answer above this.
MUSIC_MAX_THEMES_KEY = "music_max_themes"
# How many candidate recordings each theme gets, and how long each recording is (MUSIC-007). The
# length is whole seconds; ACE-Step makes nothing under 10 s.
MUSIC_THEME_CANDIDATES_KEY = "music_theme_candidates"
MUSIC_THEME_DURATION_KEY = "music_theme_duration_s"
# How many rounds of critics and reviser the music plan gets at most (MUSIC-008, QM-9). 0 skips
# the review.
MUSIC_PLAN_CRITIC_ROUNDS_KEY = "music_plan_critic_rounds"
# The cue detail (MUSIC-009): how many prompt wordings each thing to generate gets (one per take,
# QM-7), how many seconds are added on each side of a cue's span as spare length for joins and
# fades (the handles, QM-11), and how many times a cue's pushback may send the plan back to be
# revised.
MUSIC_CUE_WORDINGS_KEY = "music_cue_wordings"
MUSIC_CUE_HANDLES_KEY = "music_cue_handles_s"
MUSIC_CUE_PUSHBACK_ROUNDS_KEY = "music_cue_pushback_rounds"
# How many times a take of a cue that fails its technical check is made again, with the same
# prompt and a new seed, in one round (MUSIC-010).
MUSIC_TAKE_MAX_RETRIES_KEY = "music_take_max_retries"
# How many takes (each with its own seed) one prompt of a project's sound effect gets (EXM-006).
SOUND_EFFECT_TAKES_KEY = "sound_effect_takes"
# How far under the voice a project's sound effects play in the render (EXM-007), in dB.
SOUND_EFFECT_LEVEL_KEY = "sound_effect_level_db"
# Whether the graphic sound also plays at each beat of a graphic, and how much softer than at its
# first frame, in dB (GRX-005). A string setting with two choices, like the YouTube draft one.
GRAPHIC_BEAT_SOUNDS_KEY = "graphic_beat_sounds"
GRAPHIC_BEAT_SOUNDS_ON = "on"
GRAPHIC_BEAT_SOUNDS_OFF = "off"
GRAPHIC_BEAT_SOUND_DB_KEY = "graphic_beat_sound_db"
# How exact music placement is (MUSIC-011, QM-11). Whole milliseconds and percent, because
# settings are whole numbers.
MUSIC_PLACE_TIGHT_KEY = "music_place_tight_ms"
MUSIC_PLACE_LOOSE_KEY = "music_place_loose_ms"
MUSIC_PLACE_WIDEN_KEY = "music_place_widen_pct"
MUSIC_CROSSFADE_KEY = "music_crossfade_ms"
# How the music sits in the render (MUSIC-012). The depths are whole dB below 0.
MUSIC_DUCK_LOW_KEY = "music_duck_low_db"
MUSIC_DUCK_MEDIUM_KEY = "music_duck_medium_db"
MUSIC_BED_SHOT_DUCK_KEY = "music_bed_shot_duck_db"
# How the music sits under a continuous explainer's voice (EXM-005).
EXPLAINER_MUSIC_DUCK_KEY = "explainer_music_duck_db"
EXPLAINER_POST_RISE_KEY = "explainer_music_post_rise_db"
# The loudness every finished story video is brought to (MUSIC-012, MD-19).
RENDER_LOUDNESS_KEY = "render_loudness_lufs"
RENDER_TRUE_PEAK_KEY = "render_true_peak_db"

# How a story's length is estimated and when it is flagged as long (PHASE-003, D-13). A story is
# estimated from its word count at a speaking pace; one above the limit is still saved.
STORY_WPM_KEY = "story_words_per_minute"
STORY_MAX_MINUTES_KEY = "story_max_minutes"

# How speech units are estimated and cut (PHASE-018). `narration_unit_max_seconds` 0 means "use
# the planning target maximum"; `dialogue_shot_margin_seconds` is taken off the H3 maximum to
# give the longest dialogue unit.
SPEECH_WPM_KEY = "speech_words_per_minute"
NARRATION_UNIT_MAX_KEY = "narration_unit_max_seconds"
DIALOGUE_MARGIN_KEY = "dialogue_shot_margin_seconds"

# The shot-duration policy (PHASE-002). All four values are whole seconds. The hard maximum can
# never pass the longest clip the remote server accepts: 345 frames at 24 fps is 14.375 s, so 14.
H3_MAX_WHOLE_SECONDS = H3_MAX_FRAMES // H3_FPS

H3_MIN_SHOT_KEY = "h3_min_shot_seconds"
SHOT_TARGET_MIN_KEY = "shot_target_min_seconds"
SHOT_TARGET_MAX_KEY = "shot_target_max_seconds"
H3_MAX_SHOT_KEY = "h3_max_shot_seconds"

# How many times a scene's shots are planned again by themselves when the scene's timeline has
# a problem (PHASE-021). Not part of the order below: it is a count, not a length.
SHOT_REPLAN_MAX_TRIES_KEY = "shot_replan_max_tries"

# How many times a shot whose clip failed its technical check is generated again by itself, with
# another seed (PHASE-029). Also a count, not a length.
SHOT_TAKE_MAX_RETRIES_KEY = "shot_take_max_retries"

# How closely the words Parakeet hears in a dialogue take must match the shot's dialogue lines,
# in percent (PHASE-031). Below it the take fails and is generated again like any failed clip.
DIALOGUE_MATCH_THRESHOLD_KEY = "dialogue_match_threshold"

# How many of the script's words of an explainer's speech must match the words Parakeet hears in
# it, in percent (EXPLAINER-007). Below it the speech's word times are estimated instead.
WORD_TIMING_MATCH_THRESHOLD_KEY = "word_timing_match_threshold"

# The largest recording the app receives for a recorded explainer voice, in MB (REC-003). Only a
# safety guard: a recording is never refused for its length (R-6).
RECORDING_MAX_UPLOAD_MB_KEY = "recording_max_upload_mb"

# The pause between two scenes of a full recording below which the boundary is tight, in ms
# (REC-004, R-7), and the longest stretch of a recording sent to the transcription server in one
# request, in seconds (R-6: a longer recording is sent in pieces cut at silences).
RECORDING_MIN_BOUNDARY_PAUSE_MS_KEY = "recording_min_boundary_pause_ms"
RECORDING_TRANSCRIPTION_PIECE_S_KEY = "recording_transcription_piece_s"

# The shortest pause, in ms, that a patch may start and end in (REC-006): the part of a full
# recording a patch replaces begins and ends in pauses at least this long.
RECORDING_PATCH_PAUSE_MS_KEY = "recording_patch_pause_ms"

# The display limits of an explainer's callouts (EXPLAINER-009): the least time between the start
# of two callouts, and the most callouts in any one minute. The callout plan is checked against
# them and records the values it was checked with.
CALLOUT_MIN_GAP_MS_KEY = "callout_min_gap_ms"
CALLOUTS_PER_MINUTE_MAX_KEY = "callouts_per_minute_max"

# The pace that gives the words of a Graphics lab line their times when the run has no voice
# (GFX-003).
GRAPHICS_WPM_KEY = "graphics_words_per_minute"

# Where the motion service (Remotion and headless Chrome, GFX-005) is, and how many of its renders
# the app asks for at once.
MOTION_URL_KEY = "motion_service_url"
GRAPHICS_MAX_RENDERS_KEY = "graphics_max_parallel_renders"

# How many times the model is asked to repair one generated component of an explainer graphic when
# its browser check or its render fails, counted over a chain of attempts (EXG-006). A count, not a
# length, so it is not part of the order below.
GRAPHICS_COMPONENT_REPAIRS_KEY = "graphics_component_repairs"

# How many rounds of defining shots again a scene gets when its shots do not line up at a cut
# (PHASE-023). Also a count, not a length, so it is not part of the order below.
SHOT_CONTINUITY_MAX_ROUNDS_KEY = "shot_continuity_max_rounds"

# How the reference pictures of a shot are chosen (PHASE-033): by the language model, with the
# fixed rule of PHASE-024 as the fallback, or by the fixed rule alone.
REFERENCE_SELECTION_METHOD_KEY = "reference_selection_method"
REFERENCE_METHOD_LLM = "llm"
REFERENCE_METHOD_DETERMINISTIC = "deterministic"

# From the smallest value to the largest: each setting must be at or below the next one.
DURATION_ORDER: tuple[str, ...] = (
    H3_MIN_SHOT_KEY,
    SHOT_TARGET_MIN_KEY,
    SHOT_TARGET_MAX_KEY,
    H3_MAX_SHOT_KEY,
)

_DURATION_NAMES: dict[str, str] = {
    H3_MIN_SHOT_KEY: "the H3 minimum",
    SHOT_TARGET_MIN_KEY: "the planning target minimum",
    SHOT_TARGET_MAX_KEY: "the planning target maximum",
    H3_MAX_SHOT_KEY: "the H3 maximum",
}


def duration_order_problem(values: dict[str, int]) -> str | None:
    """A message for the first pair of duration settings that is in the wrong order, or None.

    `values` maps every key in `DURATION_ORDER` to its number of seconds.
    """
    for lower, upper in zip(DURATION_ORDER, DURATION_ORDER[1:], strict=False):
        if values[lower] > values[upper]:
            name = _DURATION_NAMES[lower]
            return (
                f"{name[0].upper() + name[1:]} ({values[lower]} s) is above "
                f"{_DURATION_NAMES[upper]} ({values[upper]} s). Change one of them so that the "
                "H3 minimum, the target range and the H3 maximum stay in that order."
            )
    return None


# Where a language-model role is answered: the paid Bitdeer API (GLM), or the Qwen3.8 text
# model on your own remote server. Each of the three roles has its own choice.
PROVIDER_BITDEER = "bitdeer"
PROVIDER_QWEN38 = "qwen38"
LLM_PROVIDER_KEY = "llm_provider"
DESCRIPTION_PROVIDER_KEY = "description_llm_provider"
IMAGE_PROMPT_PROVIDER_KEY = "image_prompt_llm_provider"

_PROVIDER_CHOICES: tuple[SettingChoice, ...] = (
    SettingChoice(PROVIDER_BITDEER, "Bitdeer (the GLM model below)"),
    SettingChoice(PROVIDER_QWEN38, "Remote server: Qwen3.8-27B (reasoning on)"),
)


def _provider_help(role: str) -> str:
    return (
        f"Which language model {role}. Bitdeer uses the URL and model below. Remote server "
        "uses Qwen3.8-27B on your remote server (the remote server URL), with reasoning on. The "
        "first call after 20 idle minutes waits several minutes while the server starts. "
        "Answers are limited to 49,152 tokens, reasoning included, and the prompt to 32,000 "
        "characters."
    )


def _model_limit_spec(key: str, label: str, covers: str) -> SettingSpec:
    """The limit on how many jobs of one model run on the remote server at once. 0 means the
    model has no limit of its own (only the overall one applies).
    """
    return SettingSpec(
        key=key,
        group=GROUP_MODEL_LIMITS,
        label=label,
        help=(
            f"How many jobs of this model may run on the remote server at the same time. Covers: "
            f"{covers} When the limit is reached, only this model's later jobs wait; jobs of "
            "other models still start. 0 means no limit of its own, so only the overall "
            "maximum of remote server jobs applies. The overall maximum still applies on top of "
            "this number. It applies the next time the app looks for work, and running jobs "
            "are not stopped."
        ),
        value_type="integer",
        default=0,
        min_value=0,
        max_value=1000,
    )


# The order here is the order on the Settings page. Defaults come from
# DATABASE_STRUCTURE.md Section 6 and ANALYSIS.md Section 3.1 and 3.7.
REGISTRY: tuple[SettingSpec, ...] = (
    SettingSpec(
        key="gpu_api_base_url",
        group=GROUP_GPU,
        label="Remote server URL",
        help=(
            "Address of your remote server. Change it whenever the server's address changes. "
            "localhost and 127.0.0.1 are replaced by host.docker.internal when the app calls it."
        ),
        value_type="string",
        default="http://host.docker.internal:8012",
        env_var="GPU_API_BASE_URL",
        is_url=True,
    ),
    SettingSpec(
        key="transcription_url",
        group=GROUP_GPU,
        label="Transcription URL",
        help="Address of the transcription API. Leave blank to use the remote server URL.",
        value_type="string",
        default="",
        is_url=True,
        allow_blank=True,
        blank_falls_back_to="gpu_api_base_url",
    ),
    SettingSpec(
        key="gpu_partition",
        group=GROUP_GPU,
        label="Remote server partition",
        help=(
            "Cluster partition for new remote server jobs, for example main. Leave blank for the "
            "cluster's own default. The cluster ignores a name it does not know."
        ),
        value_type="string",
        default="",
        allow_blank=True,
        pattern=TextPattern(
            regex=r"[A-Za-z0-9._-]{1,64}",
            message="Use letters, numbers, dots, dashes and underscores only (up to 64).",
        ),
    ),
    SettingSpec(
        key="llm_base_url",
        group=GROUP_LLM,
        label="LLM URL (Bitdeer)",
        help=(
            "OpenAI-compatible address used by every role set to Bitdeer below. The Bitdeer "
            "key is sent only to api-inference.bitdeer.ai, never to another address. A role "
            "set to the remote server does not use it."
        ),
        value_type="string",
        default="https://api-inference.bitdeer.ai/v1",
        env_var="BITDEEP_BASE_URL",
        is_url=True,
    ),
    SettingSpec(
        key=LLM_PROVIDER_KEY,
        group=GROUP_LLM,
        label="Story provider",
        help=_provider_help(
            "writes every story stage (the Story Bible, and each story stage after it)"
        ),
        value_type="string",
        default=PROVIDER_BITDEER,
        choices=_PROVIDER_CHOICES,
    ),
    SettingSpec(
        key="llm_model",
        group=GROUP_LLM,
        label="Story model (Bitdeer)",
        help=(
            "Bitdeer model that writes every story stage. It uses the LLM URL above, and "
            "only when the story provider is Bitdeer. The stages need a large model "
            "(GLM-5.3, not Flash)."
        ),
        value_type="string",
        default="zai-org/GLM-5.3",
        pattern=TextPattern(
            regex=r"[A-Za-z0-9._/:-]{1,200}",
            message="Use letters, numbers and these characters only: . _ / : - (up to 200).",
        ),
    ),
    SettingSpec(
        key=DESCRIPTION_PROVIDER_KEY,
        group=GROUP_LLM,
        label="Description provider",
        help=_provider_help("writes the Video lab and character take prompts"),
        value_type="string",
        default=PROVIDER_BITDEER,
        choices=_PROVIDER_CHOICES,
    ),
    SettingSpec(
        key="description_llm_model",
        group=GROUP_LLM,
        label="Description model (Bitdeer)",
        help=(
            "Bitdeer model that writes the Video lab and character take prompts. It uses "
            "the LLM URL above, and only when its provider is Bitdeer. A larger model writes "
            "better, and costs more."
        ),
        value_type="string",
        default="zai-org/GLM-5.3",
        pattern=TextPattern(
            regex=r"[A-Za-z0-9._/:-]{1,200}",
            message="Use letters, numbers and these characters only: . _ / : - (up to 200).",
        ),
    ),
    SettingSpec(
        key=IMAGE_PROMPT_PROVIDER_KEY,
        group=GROUP_LLM,
        label="Image prompt provider",
        help=_provider_help("writes the image prompts for character looks and for thumbnail ideas"),
        value_type="string",
        default=PROVIDER_BITDEER,
        choices=_PROVIDER_CHOICES,
    ),
    SettingSpec(
        key="image_prompt_llm_model",
        group=GROUP_LLM,
        label="Image prompt model (Bitdeer)",
        help=(
            "Bitdeer model that writes the image prompt for a character look and for a "
            "thumbnail idea. It uses the LLM URL above, and only when its provider is "
            "Bitdeer."
        ),
        value_type="string",
        default="zai-org/GLM-5.3-Flash",
        pattern=TextPattern(
            regex=r"[A-Za-z0-9._/:-]{1,200}",
            message="Use letters, numbers and these characters only: . _ / : - (up to 200).",
        ),
    ),
    SettingSpec(
        key="vision_llm_model",
        group=GROUP_LLM,
        label="Photo analysis model (Bitdeer)",
        help=(
            "Bitdeer model that reads a reference photo and fills in a character's or an "
            "outfit's description. It must accept images. It always uses Bitdeer at the LLM "
            "URL above, with the same key, and counts with the other paid calls."
        ),
        value_type="string",
        default="deepseek-ai/DeepSeek-V4.1-Flash-1017",
        pattern=TextPattern(
            regex=r"[A-Za-z0-9._/:-]{1,200}",
            message="Use letters, numbers and these characters only: . _ / : - (up to 200).",
        ),
    ),
    SettingSpec(
        key="image_mode",
        group=GROUP_IMAGE,
        label="Image mode",
        help=(
            "How Qwen-Image-2.1 on your remote server makes the Character lab's pictures. Quality "
            "uses the base model (40 steps) and fast uses the Turbo model (8 steps). Either way an "
            "image takes a few minutes, because the server loads the model for each one. The two "
            "modes are different models, so the same seed gives a different picture in each. "
            "The Image lab can try both, and Seedream, side by side."
        ),
        value_type="string",
        default=image_models.DEFAULT_MODE,
        choices=tuple(
            SettingChoice(mode, image_models.LABELS[mode]) for mode in image_models.MODE_IDS
        ),
    ),
    SettingSpec(
        key=H3_MIN_SHOT_KEY,
        group=GROUP_DURATION,
        label="H3 shortest shot (seconds)",
        help=(
            "The shortest shot MiniMax H3 may be asked for, in whole seconds. A shot below it "
            "never reaches generation. It must not be above the planning target minimum."
        ),
        value_type="integer",
        default=1,
        min_value=1,
        max_value=H3_MAX_WHOLE_SECONDS,
    ),
    SettingSpec(
        key=SHOT_TARGET_MIN_KEY,
        group=GROUP_DURATION,
        label="Planning target: shortest shot (seconds)",
        help=(
            "The planning stages are asked for shots of at least this many whole seconds. It "
            "keeps a margin above the H3 shortest shot. A shot outside the target but inside "
            "the H3 bounds is flagged for re-planning, not refused."
        ),
        value_type="integer",
        default=2,
        min_value=1,
        max_value=H3_MAX_WHOLE_SECONDS,
    ),
    SettingSpec(
        key=SHOT_TARGET_MAX_KEY,
        group=GROUP_DURATION,
        label="Planning target: longest shot (seconds)",
        help=(
            "The planning stages are asked for shots of at most this many whole seconds. It "
            "keeps a margin below the H3 longest shot."
        ),
        value_type="integer",
        default=10,
        min_value=1,
        max_value=H3_MAX_WHOLE_SECONDS,
    ),
    SettingSpec(
        key=H3_MAX_SHOT_KEY,
        group=GROUP_DURATION,
        label="H3 longest shot (seconds)",
        help=(
            "The longest shot MiniMax H3 may be asked for, in whole seconds. The remote server "
            f"makes at most {H3_MAX_FRAMES} frames ({H3_MAX_FRAMES / H3_FPS:.3f} s), so the "
            f"highest value is {H3_MAX_WHOLE_SECONDS}. It must not be below the planning target "
            "maximum."
        ),
        value_type="integer",
        default=H3_MAX_WHOLE_SECONDS,
        min_value=1,
        max_value=H3_MAX_WHOLE_SECONDS,
    ),
    SettingSpec(
        key=SHOT_REPLAN_MAX_TRIES_KEY,
        group=GROUP_DURATION,
        label="Automatic re-plans of a scene's shots",
        help=(
            "When a scene's timeline has a problem (a shot outside the planning target, a shot "
            "outside the H3 bounds, or speech that does not fit its shots), the scene's shots "
            "are planned again automatically, up to this many times. Each re-plan is a paid "
            "model call. 0 turns automatic re-planning off. Pressing Plan yourself starts the "
            "count again."
        ),
        value_type="integer",
        default=2,
        min_value=0,
        max_value=5,
    ),
    SettingSpec(
        key=SHOT_TAKE_MAX_RETRIES_KEY,
        group=GROUP_DURATION,
        label="Automatic retries of a shot's clip",
        help=(
            "When a generated clip fails its technical check (it cannot be read, it has no "
            "sound, or its size or number of frames is not what was asked), the shot is "
            "generated again automatically with another seed, up to this many times. Each retry "
            "is a new remote server job of 10 to 20 minutes. 0 turns automatic retries off. "
            "Pressing Generate yourself starts the count again."
        ),
        value_type="integer",
        default=2,
        min_value=0,
        max_value=5,
    ),
    SettingSpec(
        key=DIALOGUE_MATCH_THRESHOLD_KEY,
        group=GROUP_DURATION,
        label="Dialogue match needed (percent)",
        help=(
            "After a clip with dialogue passes its technical check, the speech in it is "
            "transcribed and compared with the shot's dialogue lines (case and punctuation are "
            "ignored). The clip passes when at least this percent of the words match. A clip "
            "below it fails and is generated again automatically, like any failed clip, which "
            "is a new remote server job of 10 to 20 minutes. 100 needs every word to match; "
            "0 accepts any speech."
        ),
        value_type="integer",
        default=80,
        min_value=0,
        max_value=100,
    ),
    SettingSpec(
        key=SHOT_CONTINUITY_MAX_ROUNDS_KEY,
        group=GROUP_DURATION,
        label="Automatic continuity rounds for a scene's shots",
        help=(
            "When neighbouring shots of a scene do not line up (one shot ends in a state the "
            "next does not start from), the shots that do not fit are defined again "
            "automatically, and the scene is checked again, up to this many rounds. Each round "
            "is one paid model call per shot defined again, plus one for the check. 0 still "
            "checks the scene but defines nothing again. Defining a shot yourself, or pressing "
            "Check continuity, starts the count again."
        ),
        value_type="integer",
        default=2,
        min_value=0,
        max_value=5,
    ),
    SettingSpec(
        key=SPEECH_WPM_KEY,
        group=GROUP_SPEECH,
        label="Speech pace (words per minute)",
        help=(
            "Used to estimate how long each speech unit will take to say: its number of words "
            "divided by this pace. It is a starting value, not a measurement; the real length "
            "is measured when the speech is made. Changing it marks the speech units that "
            "were planned with another pace as out of date."
        ),
        value_type="integer",
        default=150,
        min_value=60,
        max_value=300,
    ),
    SettingSpec(
        key=NARRATION_UNIT_MAX_KEY,
        group=GROUP_SPEECH,
        label="Longest narration unit (seconds)",
        help=(
            "A narration event estimated to take longer than this is cut into several speech "
            "units, at sentence and then clause boundaries. 0 means use the planning target "
            "longest shot (Shot duration)."
        ),
        value_type="integer",
        default=0,
        min_value=0,
        max_value=60,
    ),
    SettingSpec(
        key=DIALOGUE_MARGIN_KEY,
        group=GROUP_SPEECH,
        label="Dialogue margin inside a shot (seconds)",
        help=(
            "Dialogue is played inside a single shot, so a dialogue line estimated to take "
            "longer than the H3 longest shot minus this margin is cut at sentence boundaries. "
            "The margin leaves room for the shot to begin and end."
        ),
        value_type="integer",
        default=2,
        min_value=0,
        max_value=H3_MAX_WHOLE_SECONDS - 1,
    ),
    SettingSpec(
        key=WORD_TIMING_MATCH_THRESHOLD_KEY,
        group=GROUP_SPEECH,
        label="Word timing match needed (percent)",
        help=(
            "Captions and callouts need the time of every word of an explainer's speech. After "
            "a speech is made, Parakeet listens to it and its words are matched to the script's "
            "words. At least this share of the script's words must match for the heard times to "
            "be used. Below it, each word is given its share of the speech's length instead, "
            "and the board marks the speech as estimated. The same bar applies to the take of "
            "a scene of a continuous explainer: a take below it cannot be cut on, and has to "
            "be made again."
        ),
        value_type="integer",
        default=70,
        min_value=0,
        max_value=100,
    ),
    SettingSpec(
        key=RECORDING_MAX_UPLOAD_MB_KEY,
        group=GROUP_SPEECH,
        label="Largest recording received (MB)",
        help=(
            "The largest file the app accepts when you record or upload the voice of an "
            "explainer. It is only a safety guard: a recording is never refused for its "
            "length. The web server in front of the app refuses anything above 512 MB "
            "whatever this number is. It applies to the next recording."
        ),
        value_type="integer",
        default=500,
        min_value=1,
        max_value=500,
    ),
    SettingSpec(
        key=RECORDING_MIN_BOUNDARY_PAUSE_MS_KEY,
        group=GROUP_SPEECH,
        label="Recording: least pause between scenes (ms)",
        help=(
            "A recording of the whole video is cut into one take per scene, and it can only be "
            "cut cleanly where the person paused between two scenes. A pause shorter than this, "
            "or a word next to the scene change that was not heard, makes that boundary tight: "
            "the pipeline waits until it is decided. A starting value, not a measurement."
        ),
        value_type="integer",
        default=200,
        min_value=0,
        max_value=2000,
    ),
    SettingSpec(
        key=RECORDING_TRANSCRIPTION_PIECE_S_KEY,
        group=GROUP_SPEECH,
        label="Recording: longest piece sent for transcription (seconds)",
        help=(
            "A recording is never refused for its length. A recording longer than this is cut "
            "at silences into pieces, the pieces are transcribed one after the other, and the "
            "word times are joined. A starting value: nobody has measured how long a file the "
            "transcription server takes in one request. It applies to the next recording."
        ),
        value_type="integer",
        default=300,
        min_value=30,
        max_value=1800,
    ),
    SettingSpec(
        key=RECORDING_PATCH_PAUSE_MS_KEY,
        group=GROUP_SPEECH,
        label="Recording: pause a patch starts and ends in (ms)",
        help=(
            "A tight scene boundary can be fixed by recording a short passage again. The "
            "passage replaces the stretch of the recording between two pauses found before and "
            "after the boundary, and these are the shortest gaps between two heard words that "
            "count as such a pause. A starting value, not a measurement. It applies to the next "
            "time a recording is looked at."
        ),
        value_type="integer",
        default=300,
        min_value=50,
        max_value=2000,
    ),
    SettingSpec(
        key=CALLOUT_MIN_GAP_MS_KEY,
        group=GROUP_STORY,
        label="Callouts: least time between two (ms)",
        help=(
            "The callouts of an explainer are checked before you review them: two callouts "
            "must start at least this far apart. Before the video is rendered the times are "
            "estimated from the length of each speech line, so leave some room. A starting "
            "value, not a measurement."
        ),
        value_type="integer",
        default=4000,
        min_value=500,
        max_value=30000,
    ),
    SettingSpec(
        key=CALLOUTS_PER_MINUTE_MAX_KEY,
        group=GROUP_STORY,
        label="Callouts: most in one minute",
        help=(
            "The callouts of an explainer are checked before you review them: no minute of the "
            "video may hold more callouts than this. Fewer, stronger callouts keep a viewer "
            "watching better than many. A starting value, not a measurement."
        ),
        value_type="integer",
        default=6,
        min_value=1,
        max_value=30,
    ),
    SettingSpec(
        key=STORY_WPM_KEY,
        group=GROUP_STORY,
        label="Speaking pace (words per minute)",
        help=(
            "Used to estimate how long a story will be as a finished video: its number of "
            "words divided by this pace. 150 is a common pace for narration; it is a starting "
            "value, not a measurement, so change it to match your voices. It only affects the "
            "estimate shown on the project page."
        ),
        value_type="integer",
        default=150,
        min_value=60,
        max_value=300,
    ),
    SettingSpec(
        key=STORY_MAX_MINUTES_KEY,
        group=GROUP_STORY,
        label="Longest story (minutes)",
        help=(
            "A story estimated to run longer than this shows a warning on the project page. "
            "The story is still saved: the warning only says that the planning stages are "
            "designed for stories of about this length or shorter."
        ),
        value_type="integer",
        default=10,
        min_value=1,
        max_value=120,
    ),
    SettingSpec(
        key=REFERENCE_SELECTION_METHOD_KEY,
        group=GROUP_STORY,
        label="How shot references are chosen",
        help=(
            "The language model reads each shot's definition and the pictures that could "
            "matter to it, and chooses the fewest that are enough (one paid model call per "
            "shot, by the story provider). When its answer cannot be used, or the call fails, "
            "the fixed rule chooses instead and the shot says so. The fixed rule alone uses no "
            "model: it takes the pictures that suit the shot size. It applies to the next "
            "choice; references already chosen are kept."
        ),
        value_type="string",
        default=REFERENCE_METHOD_LLM,
        choices=(
            SettingChoice(
                REFERENCE_METHOD_LLM, "Language model chooses, the fixed rule is the fallback"
            ),
            SettingChoice(REFERENCE_METHOD_DETERMINISTIC, "Fixed rule only"),
        ),
    ),
    SettingSpec(
        key=MUSIC_MAX_THEMES_KEY,
        group=GROUP_MUSIC,
        label="Most music themes per story",
        help=(
            "The most recurring musical themes (for a character, a place or an idea) that a "
            "story's Music Bible may have, the main theme included. The language model decides "
            "how many the story needs and is asked for fewer in a short story; an answer with "
            "more than this is refused. It applies to the next Music Bible that is written or "
            "edited."
        ),
        value_type="integer",
        default=3,
        min_value=1,
        max_value=5,
    ),
    SettingSpec(
        key=MUSIC_THEME_CANDIDATES_KEY,
        group=GROUP_MUSIC,
        label="Candidate recordings per music theme",
        help=(
            "How many recordings of each theme are made for the first one that passes the "
            "technical check to become the theme's canonical recording (you can choose another). "
            "Each is a paid remote server job of about a minute. It applies the next time a "
            "theme is made."
        ),
        value_type="integer",
        default=3,
        min_value=1,
        max_value=4,
    ),
    SettingSpec(
        key=MUSIC_THEME_DURATION_KEY,
        group=GROUP_MUSIC,
        label="Length of a theme recording (seconds)",
        help=(
            "How long each candidate and each emotional version of a music theme is, in whole "
            "seconds. The music model makes nothing shorter than 10 seconds. It applies the "
            "next time a theme is made."
        ),
        value_type="integer",
        default=30,
        min_value=10,
        max_value=60,
    ),
    SettingSpec(
        key=MUSIC_PLAN_CRITIC_ROUNDS_KEY,
        group=GROUP_MUSIC,
        label="Critic rounds for the music plan",
        help=(
            "How many times the music plan is reviewed and revised. A round is four reviewers "
            "(one per lens) and, when any asks for a change, one reviser, all paid language-model "
            "calls. A round that asks for no change ends the review early. 0 keeps the plan as "
            "first written. It applies the next time the plan is made."
        ),
        value_type="integer",
        default=2,
        min_value=0,
        max_value=3,
    ),
    SettingSpec(
        key=MUSIC_CUE_WORDINGS_KEY,
        group=GROUP_MUSIC,
        label="Prompt wordings per music cue",
        help=(
            "How many genuinely different wordings of the music model's prompt are written for "
            "each cue and each hit (one per take when the audio is made). Each is part of a "
            "paid language-model call. It applies the next time the cues are detailed."
        ),
        value_type="integer",
        default=3,
        min_value=1,
        max_value=6,
    ),
    SettingSpec(
        key=MUSIC_CUE_HANDLES_KEY,
        group=GROUP_MUSIC,
        label="Spare music length on each side of a cue (seconds)",
        help=(
            "A cue is made this many seconds longer than its span at the start and at the "
            "end, so that fades and joins have sound to work with. The music model makes "
            "nothing shorter than 10 seconds. It applies the next time the cues are detailed."
        ),
        value_type="integer",
        default=4,
        min_value=0,
        max_value=15,
    ),
    SettingSpec(
        key=MUSIC_CUE_PUSHBACK_ROUNDS_KEY,
        group=GROUP_MUSIC,
        label="Plan revisions from a cue's pushback",
        help=(
            "When a cue says the plan cannot work (for example, too short to introduce its "
            "theme), the music plan is revised once with those objections. This is the most "
            "times that happens for one plan. 0 never revises: the objections are only shown. "
            "A plan you wrote is never revised by the model."
        ),
        value_type="integer",
        default=1,
        min_value=0,
        max_value=3,
    ),
    SettingSpec(
        key=MUSIC_TAKE_MAX_RETRIES_KEY,
        group=GROUP_MUSIC,
        label="Retries of a music take that fails its check",
        help=(
            "When a take of a cue fails its technical check (too short, clipping, a long "
            "silence, no real ending where one was planned), another take is made with the "
            "same prompt and a new seed, until one passes. This is the most retries for one "
            "cue or hit in one round. 0 never retries. Each retry is a paid remote server job."
        ),
        value_type="integer",
        default=2,
        min_value=0,
        max_value=5,
    ),
    SettingSpec(
        key=SOUND_EFFECT_TAKES_KEY,
        group=GROUP_MUSIC,
        label="Takes of a project's sound effect",
        help=(
            "How many takes, each with its own seed, the prompt of a sound effect gets (the "
            "graphic sound and the evidence sound of a continuous explainer). The first take "
            "that passes its technical check is selected. A take that fails is made again, as "
            "set by the retries of a music take. Each take is a paid remote server job. It "
            "applies the next time the sound is made."
        ),
        value_type="integer",
        default=3,
        min_value=1,
        max_value=6,
    ),
    SettingSpec(
        key=SOUND_EFFECT_LEVEL_KEY,
        group=GROUP_MUSIC,
        label="Sound effects: level under the voice (dB)",
        help=(
            "How loud the graphic sound and the evidence sound of a continuous explainer play "
            "in the render, compared with the voice. A negative number of decibels: -14 is "
            "well under the voice, -6 is close to it. While the voice speaks they are also "
            "lowered a little more, like the music. It applies the next time the video is "
            "rendered."
        ),
        value_type="integer",
        default=-14,
        min_value=-30,
        max_value=-3,
    ),
    SettingSpec(
        key=GRAPHIC_BEAT_SOUNDS_KEY,
        group=GROUP_MUSIC,
        label="Sound effects: graphic sound on each beat",
        help=(
            "When on, the graphic sound of a continuous explainer also plays, softer, at each "
            "moment a graphic changes (its beats), not only at its first frame. A beat sound is "
            "left out when it would come within 1.5 s of another sound effect or over a sound "
            "bite, so it never takes the place of a graphic's or an evidence's own sound. It "
            "applies the next time the video is rendered."
        ),
        value_type="string",
        default=GRAPHIC_BEAT_SOUNDS_OFF,
        choices=(
            SettingChoice(GRAPHIC_BEAT_SOUNDS_ON, "On: also on each beat of a graphic"),
            SettingChoice(GRAPHIC_BEAT_SOUNDS_OFF, "Off: only on a graphic's first frame"),
        ),
    ),
    SettingSpec(
        key=GRAPHIC_BEAT_SOUND_DB_KEY,
        group=GROUP_MUSIC,
        label="Sound effects: beat sound softer by (dB)",
        help=(
            "How much softer the graphic sound plays on a graphic's beats than on its first "
            "frame, when beat sounds are on. 0 is as loud, -6 is clearly softer. It applies the "
            "next time the video is rendered."
        ),
        value_type="integer",
        default=-6,
        min_value=-20,
        max_value=0,
    ),
    SettingSpec(
        key=MUSIC_PLACE_TIGHT_KEY,
        group=GROUP_MUSIC,
        label="Tight placement window (milliseconds)",
        help=(
            "How far from the story moment a hit or a hard stop may land when the plan says "
            "it must be exact. The placement looks for a cut, a gap in the speech or a "
            "detected sound inside this window. It applies the next time the music is placed."
        ),
        value_type="integer",
        default=250,
        min_value=50,
        max_value=1000,
    ),
    SettingSpec(
        key=MUSIC_PLACE_LOOSE_KEY,
        group=GROUP_MUSIC,
        label="Loose placement window (milliseconds)",
        help=(
            "How far from the story moment a music entry or a fade may land when the plan "
            "says it can be a second or two off. It applies the next time the music is placed."
        ),
        value_type="integer",
        default=1500,
        min_value=250,
        max_value=5000,
    ),
    SettingSpec(
        key=MUSIC_PLACE_WIDEN_KEY,
        group=GROUP_MUSIC,
        label="Widening of a placement window that finds nothing (percent)",
        help=(
            "When no good point is inside a window, the window is made this much wider once "
            "before a gentler technique is tried. 100 doubles it. 0 never widens."
        ),
        value_type="integer",
        default=100,
        min_value=0,
        max_value=300,
    ),
    SettingSpec(
        key=MUSIC_CROSSFADE_KEY,
        group=GROUP_MUSIC,
        label="Crossfade between two music cues (milliseconds)",
        help=(
            "How long two cues overlap when their join is a crossfade. It is shortened when "
            "the cues have less spare length than this."
        ),
        value_type="integer",
        default=3000,
        min_value=500,
        max_value=8000,
    ),
    SettingSpec(
        key=MUSIC_DUCK_LOW_KEY,
        group=GROUP_MUSIC,
        label="Music level under the voice when the cue says 'low' (dB)",
        help=(
            "How far the score and the ambience beds are lowered while someone speaks, for a "
            "cue whose mix says it should be almost not there under the voice. A negative "
            "number of decibels: -18 is much quieter, -6 only a little. It applies the next "
            "time the video is rendered."
        ),
        value_type="integer",
        default=-18,
        min_value=-40,
        max_value=-1,
    ),
    SettingSpec(
        key=MUSIC_DUCK_MEDIUM_KEY,
        group=GROUP_MUSIC,
        label="Music level under the voice when the cue says 'medium' (dB)",
        help=(
            "The same, for a cue whose mix says it may stay audible under the voice. It "
            "applies the next time the video is rendered."
        ),
        value_type="integer",
        default=-10,
        min_value=-40,
        max_value=-1,
    ),
    SettingSpec(
        key=EXPLAINER_MUSIC_DUCK_KEY,
        group=GROUP_MUSIC,
        label="Explainer: music level under the voice (dB)",
        help=(
            "For a continuous explainer, how far the music is lowered while the presenter "
            "speaks. It stays lowered between ordinary sentences and only rises at the planned "
            "posts. A negative number of decibels: -22 is much quieter, -10 only a little. It "
            "applies the next time the video is rendered."
        ),
        value_type="integer",
        default=-22,
        min_value=-40,
        max_value=-1,
    ),
    SettingSpec(
        key=EXPLAINER_POST_RISE_KEY,
        group=GROUP_MUSIC,
        label="Explainer: how far the music rises at a planned post (dB)",
        help=(
            "For a continuous explainer, how much louder the music gets inside the pause of a "
            "planned post, on top of its lowered level. It comes back down before the voice "
            "does. It applies the next time the video is rendered."
        ),
        value_type="integer",
        default=8,
        min_value=1,
        max_value=18,
    ),
    SettingSpec(
        key=MUSIC_BED_SHOT_DUCK_KEY,
        group=GROUP_MUSIC,
        label="Lowering of the video model's own sound under an ambience bed (dB)",
        help=(
            "Where an ambience bed plays, the sound that comes with each shot's clip is "
            "lowered by this much, so the two do not stack up. It is never lowered during a "
            "line of dialogue. 0 does nothing (the default, until you have listened). It "
            "applies the next time the video is rendered."
        ),
        value_type="integer",
        default=0,
        min_value=-12,
        max_value=0,
    ),
    SettingSpec(
        key=RENDER_LOUDNESS_KEY,
        group=GROUP_STORY,
        label="Loudness of the finished video (LUFS)",
        help=(
            "Every rendered story video is brought to this integrated loudness. Streaming "
            "services commonly use about -14. A lower (more negative) number is quieter. It "
            "applies the next time the video is rendered."
        ),
        value_type="integer",
        default=-14,
        min_value=-24,
        max_value=-10,
    ),
    SettingSpec(
        key=RENDER_TRUE_PEAK_KEY,
        group=GROUP_STORY,
        label="True-peak ceiling of the finished video (dBTP)",
        help=(
            "The finished video's sound never goes above this level between samples. -1 is "
            "common for streaming. It applies the next time the video is rendered."
        ),
        value_type="integer",
        default=-1,
        min_value=-3,
        max_value=0,
    ),
    SettingSpec(
        key=GRAPHICS_WPM_KEY,
        group=GROUP_GRAPHICS,
        label="Graphics lab: speech pace without a voice (words per minute)",
        help=(
            "A Graphics lab run with no voice has no real speech, so each word of its line is "
            "given a time from this pace: the speech lasts its number of words divided by this "
            "pace, shared out by the length of each word. The beats of the graphic and its "
            "length follow these times. 160 is near the pace of the presenter voices; it is a "
            "starting value, not a measurement. It applies to the next brief that is asked "
            "for; a run keeps the timing it was made with."
        ),
        value_type="integer",
        default=160,
        min_value=60,
        max_value=300,
    ),
    SettingSpec(
        key=MOTION_URL_KEY,
        group=GROUP_GRAPHICS,
        label="Graphics lab: motion service URL",
        help=(
            "Address of the motion service, the container that draws the Remotion videos of the "
            "Graphics lab. The default is the container that Docker Compose starts next to the "
            "backend. Change it only to point at a motion service run some other way."
        ),
        value_type="string",
        default="http://motion:8090",
        is_url=True,
    ),
    SettingSpec(
        key=GRAPHICS_MAX_RENDERS_KEY,
        group=GROUP_GRAPHICS,
        label="Graphics lab: maximum parallel renders",
        help=(
            "How many Graphics lab videos are rendered at the same time, all engines together. "
            "Each render uses the motion service's CPU and memory, and several at once do not "
            "finish sooner, so 1 is the default. It applies the next time the app looks for "
            "work, and running renders are not stopped."
        ),
        value_type="integer",
        default=1,
        min_value=1,
        max_value=4,
    ),
    SettingSpec(
        key=GRAPHICS_COMPONENT_REPAIRS_KEY,
        group=GROUP_GRAPHICS,
        label="Explainer graphics: repairs of a generated component",
        help=(
            "How many times the language model is asked to repair a generated component of an "
            "explainer's graphic shot when its check in the browser or its render fails. Each "
            "repair is a paid call that sends the code and the error. The repairs are counted over "
            "one chain of attempts, started by one press of Make the graphics or New try. When "
            "they are used up, the component has failed outright: the shot has no graphic until "
            "it is made again, and a motion callout is drawn as a text box. 0 means no repair. A "
            "motion service that cannot be reached spends no repair. It applies to the next job "
            "that starts; running jobs are not changed."
        ),
        value_type="integer",
        default=2,
        min_value=0,
        max_value=3,
    ),
    SettingSpec(
        key="max_parallel_gpu_jobs",
        group=GROUP_LIMITS,
        label="Maximum jobs at the remote server",
        help=(
            "How many jobs the app keeps at the remote server at the same time, all kinds of "
            "job together: video, images, reference pictures, speech and the language-model "
            "calls (the story stages included) set to the remote server's Qwen3.8. Every job "
            "counts as one. The server queues the jobs it cannot start yet and runs them as it "
            "has room, so this number is how many jobs the app keeps waiting at the server, not "
            "how many run at once: the server decides that by itself. A high number keeps the "
            "server's queue full, but the server then decides the order, and a job sent later "
            "waits behind the earlier ones. How many files are sent and fetched at once is set "
            "by the two settings below, whatever this number is. Each model also has its own "
            "limit in the group Remote server limits per model, so one model cannot fill the "
            "server's queue. It applies the next time the app looks for work, and running jobs "
            "are not stopped."
        ),
        value_type="integer",
        default=4,
        min_value=1,
        max_value=10_000,
    ),
    SettingSpec(
        key="max_parallel_uploads",
        group=GROUP_LIMITS,
        label="Maximum parallel uploads to the remote server",
        help=(
            "How many files (frames, reference pictures, voices, audio) are sent to the remote "
            "server at the same time, all jobs together. Through one SSH tunnel they all share "
            "one connection, so a higher number does not send more data, it only makes each "
            "file take longer, and a dropped connection then loses more half-sent files. Raise "
            "it only on a fast, direct connection. It applies from the next check, and "
            "uploads already running are not stopped."
        ),
        value_type="integer",
        default=2,
        min_value=1,
        max_value=10,
    ),
    SettingSpec(
        key="max_parallel_downloads",
        group=GROUP_LIMITS,
        label="Maximum parallel downloads from the remote server",
        help=(
            "How many finished results (clips, pictures, audio, transcripts) are fetched from "
            "the remote server at the same time, all jobs together. As with uploads, through one "
            "SSH tunnel a higher number does not fetch more data, it only makes each result "
            "take longer. It applies from the next check, and downloads already running are "
            "not stopped."
        ),
        value_type="integer",
        default=2,
        min_value=1,
        max_value=10,
    ),
    SettingSpec(
        key="max_parallel_paid_api_calls",
        group=GROUP_LIMITS,
        label="Maximum parallel paid API calls",
        help=(
            "How many calls may run on the paid inference API (Bitdeer) at the same time, all "
            "kinds together: the story stages and the Video lab and Character lab prompts, "
            "for the roles whose provider is Bitdeer. Pick a "
            "number your plan's rate limit allows. It applies the next time the app looks for "
            "work, and running calls are not stopped."
        ),
        value_type="integer",
        default=8,
        min_value=1,
        max_value=100,
    ),
    SettingSpec(
        key="poll_interval_seconds",
        group=GROUP_LIMITS,
        label="Poll interval (seconds)",
        help=(
            "How often the backend checks running jobs. The remote server recommends 10 to 15. "
            "It applies from the next check."
        ),
        value_type="integer",
        default=15,
        min_value=10,
        max_value=300,
    ),
    _model_limit_spec(
        "max_parallel_h3_jobs",
        "MiniMax H3 video: maximum parallel jobs",
        "MiniMax H3 video clips (the shot clips of a story and the Video lab runs on H3). "
        "One clip counts as one job.",
    ),
    _model_limit_spec(
        "max_parallel_ltx_jobs",
        "LTX video: maximum parallel jobs",
        "LTX 2.3 and LTX 2.5 video clips (the shot clips of a story and the Video lab runs "
        "on LTX).",
    ),
    _model_limit_spec(
        "max_parallel_image_jobs",
        "Qwen-Image: maximum parallel jobs",
        "Qwen-Image pictures on your remote server (the Image lab runs).",
    ),
    _model_limit_spec(
        "max_parallel_tts_jobs",
        "Breeze TTS: maximum parallel jobs",
        "Speech made by Breeze TTS (the speech of a story and the voice lab).",
    ),
    _model_limit_spec(
        "max_parallel_transcription_jobs",
        "Parakeet: maximum parallel jobs",
        "Transcriptions by Parakeet: the check that a dialogue clip says its lines, and the "
        "timing of the words of a speech.",
    ),
    _model_limit_spec(
        "max_parallel_music_jobs",
        "Music models: maximum parallel jobs",
        "Music and sound made by ACE-Step, YuE2, Stable Audio and the LTX audio model.",
    ),
    _model_limit_spec(
        "max_parallel_qwen38_calls",
        "Qwen3.8 text: maximum parallel calls",
        "Language-model calls answered by Qwen3.8 on your remote server (the roles whose provider "
        "is the remote server). Each call counts as one job of the overall limit.",
    ),
    SettingSpec(
        key=YOUTUBE_DEFAULT_PRIVACY_KEY,
        group=GROUP_YOUTUBE,
        label="Visibility an upload starts from",
        help=(
            "The visibility the Publish panel starts from when you upload a render to YouTube. "
            "You can change it for each upload before you press Upload."
        ),
        value_type="string",
        default="private",
        choices=(
            SettingChoice("private", "Private: only you can see it"),
            SettingChoice("unlisted", "Unlisted: anyone with the link can see it"),
            SettingChoice("public", "Public: everyone can see it"),
        ),
    ),
    SettingSpec(
        key=YOUTUBE_AUTO_DRAFT_KEY,
        group=GROUP_YOUTUBE,
        label="Write the YouTube draft and thumbnails when a render starts",
        help=(
            "When on, pressing Render also starts the YouTube draft (one language-model call) "
            "and, when the project has no current chosen thumbnail, the four thumbnails, so they "
            "are ready about when the video is. Nothing is uploaded: Upload stays your press."
        ),
        value_type="string",
        default=YOUTUBE_AUTO_DRAFT_ON,
        choices=(
            SettingChoice(YOUTUBE_AUTO_DRAFT_ON, "On: start them when a render starts"),
            SettingChoice(YOUTUBE_AUTO_DRAFT_OFF, "Off: draft from the Publish panel"),
        ),
    ),
)

_BY_KEY: dict[str, SettingSpec] = {spec.key: spec for spec in REGISTRY}


@dataclass(frozen=True)
class SecretSpec:
    """A secret read from the environment. The app only ever reports whether it is set."""

    name: str
    label: str


SECRETS: tuple[SecretSpec, ...] = (SecretSpec("BITDEEP_API_KEY", "Bitdeer API key"),)


def secret_is_set(name: str) -> bool:
    return env_value(name) is not None


@dataclass(frozen=True)
class EffectiveSetting:
    """A setting's value as it applies right now, and where that value came from."""

    spec: SettingSpec
    value: str | int
    source: SettingSource
    updated_at: datetime | None
    # Why a saved or environment value was skipped, if it was.
    note: str | None
    # For URL settings: the address the app will really call.
    will_call: str | None


def get_spec(key: str) -> SettingSpec:
    try:
        return _BY_KEY[key]
    except KeyError:
        raise UnknownSettingError(f"Unknown setting: {key}") from None


def validate_value(spec: SettingSpec, raw: object) -> str | int:
    """Checks a value for a setting and returns it in the form that is stored."""
    if spec.value_type == "integer":
        return _validate_integer(spec, raw)
    return _validate_text(spec, raw)


def _validate_integer(spec: SettingSpec, raw: object) -> int:
    # bool is a subclass of int in Python, but `true` is not a number of jobs.
    if isinstance(raw, bool) or not isinstance(raw, int):
        raise SettingValueError("Enter a whole number.")
    low, high = spec.min_value, spec.max_value
    if low is not None and high is not None and not low <= raw <= high:
        raise SettingValueError(f"Enter a number from {low} to {high}.")
    return raw


def _validate_text(spec: SettingSpec, raw: object) -> str:
    if not isinstance(raw, str):
        raise SettingValueError("Enter text.")
    value = raw.strip()

    if not value:
        if spec.allow_blank:
            return ""
        raise SettingValueError("Enter an address." if spec.is_url else "Enter a value.")

    if spec.is_url:
        try:
            return validate_base_url(value)
        except UrlError as exc:
            raise SettingValueError(str(exc)) from exc

    if spec.choices is not None and value not in {choice.value for choice in spec.choices}:
        raise SettingValueError(
            "Choose one of: " + ", ".join(choice.label for choice in spec.choices) + "."
        )
    if spec.pattern is not None and not re.fullmatch(spec.pattern.regex, value):
        raise SettingValueError(spec.pattern.message)
    return value


class _Layer(NamedTuple):
    value: str | int
    source: SettingSource
    updated_at: datetime | None
    note: str | None


def _pick_layer(spec: SettingSpec, rows: dict[str, Setting]) -> _Layer:
    """Applies the precedence: saved, then environment, then built-in.

    A saved or environment value that fails validation is skipped, and the
    reason is returned as a note, so a bad value never breaks the app.
    """
    notes: list[str] = []

    row = rows.get(spec.key)
    if row is not None:
        try:
            return _Layer(validate_value(spec, row.value), "saved", row.updated_at, None)
        except SettingValueError as exc:
            notes.append(f"The saved value is not valid ({exc}) and is being ignored.")

    raw_env = env_value(spec.env_var) if spec.env_var else None
    if raw_env is not None:
        try:
            return _Layer(
                validate_value(spec, raw_env), "environment", None, " ".join(notes) or None
            )
        except SettingValueError as exc:
            notes.append(f"{spec.env_var} is not valid ({exc}) and is being ignored.")

    return _Layer(spec.default, "built_in", None, " ".join(notes) or None)


def _text_with_fallback(spec: SettingSpec, rows: dict[str, Setting]) -> str:
    """The effective text, using the fallback setting when this one is blank."""
    value = str(_pick_layer(spec, rows).value)
    if value == "" and spec.blank_falls_back_to is not None:
        return str(_pick_layer(_BY_KEY[spec.blank_falls_back_to], rows).value)
    return value


def _resolve(spec: SettingSpec, rows: dict[str, Setting]) -> EffectiveSetting:
    layer = _pick_layer(spec, rows)
    will_call: str | None = None
    if spec.is_url:
        base = _text_with_fallback(spec, rows)
        will_call = docker_mapped(base) if base else None
    return EffectiveSetting(
        spec=spec,
        value=layer.value,
        source=layer.source,
        updated_at=layer.updated_at,
        note=layer.note,
        will_call=will_call,
    )


def _keys_needed(spec: SettingSpec) -> list[str]:
    keys = [spec.key]
    if spec.blank_falls_back_to is not None:
        keys.append(spec.blank_falls_back_to)
    return keys


async def _load_rows(session: AsyncSession, keys: Iterable[str]) -> dict[str, Setting]:
    # populate_existing: never hand back a stale instance this session loaded earlier.
    statement = (
        select(Setting).where(Setting.key.in_(list(keys))).execution_options(populate_existing=True)
    )
    result = await session.execute(statement)
    return {row.key: row for row in result.scalars()}


async def read_setting(session: AsyncSession, key: str) -> EffectiveSetting:
    spec = get_spec(key)
    rows = await _load_rows(session, _keys_needed(spec))
    return _resolve(spec, rows)


async def read_all(session: AsyncSession) -> list[EffectiveSetting]:
    rows = await _load_rows(session, (spec.key for spec in REGISTRY))
    return [_resolve(spec, rows) for spec in REGISTRY]


async def get_str(session: AsyncSession, key: str) -> str:
    """The effective text of a string setting, read at the moment of use.

    For a setting that falls back (`transcription_url`), a blank value returns
    the other setting's value. The text is not Docker-mapped: `outbound.request`
    does that when it calls the address.
    """
    spec = get_spec(key)
    if spec.value_type != "string":
        raise TypeError(f"{key} is not a string setting")
    rows = await _load_rows(session, _keys_needed(spec))
    return _text_with_fallback(spec, rows)


async def get_int(session: AsyncSession, key: str) -> int:
    """The effective number of an integer setting, read at the moment of use."""
    spec = get_spec(key)
    if spec.value_type != "integer":
        raise TypeError(f"{key} is not an integer setting")
    rows = await _load_rows(session, [spec.key])
    value = _pick_layer(spec, rows).value
    assert isinstance(value, int)
    return value


async def _upsert(session: AsyncSession, key: str, value: Any) -> None:
    statement = insert(Setting).values(key=key, value=value, updated_at=utcnow())
    statement = statement.on_conflict_do_update(
        index_elements=[Setting.key],
        set_={"value": statement.excluded.value, "updated_at": statement.excluded.updated_at},
    )
    await session.execute(statement)


async def read_duration_values(session: AsyncSession) -> dict[str, int]:
    """The effective seconds of the four duration settings, keyed by setting key."""
    rows = await _load_rows(session, DURATION_ORDER)
    values: dict[str, int] = {}
    for key in DURATION_ORDER:
        value = _pick_layer(_BY_KEY[key], rows).value
        assert isinstance(value, int)
        values[key] = value
    return values


async def _check_duration_order(session: AsyncSession, key: str, value: str | int) -> None:
    """Refuses a new duration value that would put the four settings out of order."""
    assert isinstance(value, int)
    values = await read_duration_values(session)
    values[key] = value
    problem = duration_order_problem(values)
    if problem is not None:
        raise SettingValueError(problem)


async def save_setting(session: AsyncSession, key: str, raw: object) -> EffectiveSetting:
    """Validates and saves a value, then returns the setting as it now applies."""
    spec = get_spec(key)
    value = validate_value(spec, raw)
    if key in DURATION_ORDER:
        await _check_duration_order(session, key, value)
    await _upsert(session, key, value)
    await session.commit()
    _logger.info("setting saved: %s", key)
    return await read_setting(session, key)


async def reset_setting(session: AsyncSession, key: str) -> EffectiveSetting:
    """Removes the saved value, so the environment or built-in value applies again."""
    get_spec(key)
    await session.execute(delete(Setting).where(Setting.key == key))
    await session.commit()
    _logger.info("setting reset: %s", key)
    return await read_setting(session, key)


def _check_internal(key: str) -> None:
    if key not in INTERNAL_KEYS:
        raise UnknownSettingError(f"Unknown internal key: {key}")


async def read_internal(session: AsyncSession, key: str) -> Any | None:
    """The stored JSON value of an internal row, or None when it was never written."""
    _check_internal(key)
    rows = await _load_rows(session, [key])
    row = rows.get(key)
    return None if row is None else row.value


async def write_internal(
    session: AsyncSession, key: str, value: Any, *, commit: bool = True
) -> None:
    """Stores a JSON value in an internal row, and commits unless the caller will."""
    _check_internal(key)
    await _upsert(session, key, value)
    if commit:
        await session.commit()


# --- API contract sources (Phase 4) -------------------------------------------------
#
# Each source is a GET address whose JSON answer is recorded and checked
# (ANALYSIS.md Section 6.5). It is a path on one of two servers: `base` says
# which. Paths are relative, so a new tunnel address never invalidates them.

CONTRACT_SOURCES_KEY = "api_contract_sources"
MAX_CONTRACT_SOURCES = 5
MAX_CONTRACT_PATH_CHARS = 500

ContractBase = Literal["gpu", "transcription"]

# The URL setting each base reads. A blank transcription URL falls back to the remote server URL.
BASE_SETTING: dict[ContractBase, str] = {
    "gpu": "gpu_api_base_url",
    "transcription": "transcription_url",
}

_BASE_BY_TEXT: dict[str, ContractBase] = {"gpu": "gpu", "transcription": "transcription"}
_SOURCE_NAME = re.compile(r"[a-z0-9][a-z0-9_-]{0,39}")


@dataclass(frozen=True)
class ContractSource:
    name: str
    base: ContractBase
    path: str


DEFAULT_CONTRACT_SOURCES: tuple[ContractSource, ...] = (
    ContractSource(name="guide", base="gpu", path="/v1/guide?format=json"),
    ContractSource(name="openapi", base="gpu", path="/openapi.json"),
)


@dataclass(frozen=True)
class EffectiveContractSources:
    sources: tuple[ContractSource, ...]
    source: Literal["saved", "built_in"]
    updated_at: datetime | None
    # Why a saved value was skipped, if it was.
    note: str | None


def contract_sources_to_json(sources: Iterable[ContractSource]) -> list[dict[str, str]]:
    return [{"name": item.name, "base": item.base, "path": item.path} for item in sources]


def validate_contract_sources(raw: object) -> tuple[ContractSource, ...]:
    """Checks a list of sources and returns it in the form that is stored.

    Raises `SettingValueError` with a message meant for the user.
    """
    limit_message = f"Add from 1 to {MAX_CONTRACT_SOURCES} sources."
    if not isinstance(raw, list) or not 1 <= len(raw) <= MAX_CONTRACT_SOURCES:
        raise SettingValueError(limit_message)

    sources: list[ContractSource] = []
    for number, item in enumerate(raw, start=1):
        sources.append(_validate_contract_source(number, item))

    names = [item.name for item in sources]
    for name in names:
        if names.count(name) > 1:
            raise SettingValueError(f'Two sources are called "{name}". Give each its own name.')

    targets = [(item.base, item.path) for item in sources]
    for target in targets:
        if targets.count(target) > 1:
            raise SettingValueError("Two sources point at the same address. Remove one of them.")
    return tuple(sources)


def _validate_contract_source(number: int, item: object) -> ContractSource:
    label = f"Source {number}"
    if (
        not isinstance(item, dict)
        or set(item) != {"name", "base", "path"}
        or not all(isinstance(value, str) for value in item.values())
    ):
        raise SettingValueError(f"{label} needs a name, a base and a path, all as text.")

    name = item["name"].strip()
    if not _SOURCE_NAME.fullmatch(name):
        raise SettingValueError(
            f"{label}: the name may use lower case letters, numbers, dashes and underscores, "
            "must start with a letter or number, and can be up to 40 characters."
        )

    base = _BASE_BY_TEXT.get(item["base"].strip())
    if base is None:
        raise SettingValueError(
            f'Source "{name}": choose the remote server URL or the Transcription URL.'
        )

    path = item["path"].strip()
    problem = _contract_path_problem(path)
    if problem is not None:
        raise SettingValueError(f'Source "{name}": {problem}')
    return ContractSource(name=name, base=base, path=path)


def _contract_path_problem(path: str) -> str | None:
    if not path.startswith("/") or path.startswith("//"):
        return "the path must start with a single slash, for example /openapi.json."
    if len(path) > MAX_CONTRACT_PATH_CHARS:
        return f"the path is longer than {MAX_CONTRACT_PATH_CHARS} characters."
    if any(char.isspace() or not char.isprintable() for char in path):
        return "the path must not contain spaces or control characters."
    if "#" in path:
        return "the path must not contain #."
    return None


async def read_contract_sources(session: AsyncSession) -> EffectiveContractSources:
    """The sources that apply now. A saved list that fails validation is skipped, with a note."""
    rows = await _load_rows(session, [CONTRACT_SOURCES_KEY])
    row = rows.get(CONTRACT_SOURCES_KEY)
    note: str | None = None
    if row is not None:
        try:
            return EffectiveContractSources(
                sources=validate_contract_sources(row.value),
                source="saved",
                updated_at=row.updated_at,
                note=None,
            )
        except SettingValueError as exc:
            note = f"The saved list of sources is not valid ({exc}) and is being ignored."
    return EffectiveContractSources(
        sources=DEFAULT_CONTRACT_SOURCES, source="built_in", updated_at=None, note=note
    )


async def save_contract_sources(session: AsyncSession, raw: object) -> EffectiveContractSources:
    """Validates and saves the list of sources, then returns what now applies."""
    sources = validate_contract_sources(raw)
    await _upsert(session, CONTRACT_SOURCES_KEY, contract_sources_to_json(sources))
    await session.commit()
    _logger.info("setting saved: %s", CONTRACT_SOURCES_KEY)
    return await read_contract_sources(session)


async def reset_contract_sources(session: AsyncSession) -> EffectiveContractSources:
    """Removes the saved list, so the built-in sources apply again."""
    await session.execute(delete(Setting).where(Setting.key == CONTRACT_SOURCES_KEY))
    await session.commit()
    _logger.info("setting reset: %s", CONTRACT_SOURCES_KEY)
    return await read_contract_sources(session)
