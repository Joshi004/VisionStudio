"""sound kit

SND-004 (`Graphic_sound_implementation_phases.md`): one shared library of short sound takes by
role, for the whole channel, which the sound plan of SND-006 draws from.

- `sound_kit_source`: one file the kit's takes are cut from. It is always a Music lab run
  (`lab_run_id`): a Stable Audio 3 generation started from the Sound kit screen (`origin`
  `generated`), or a project's graphic sound effect take copied in as a swish (`origin` `app`,
  with `sound_effect_take_id`). The prompt, seed and requested length are copied from the run, so
  the record stands on its own. `slice_job_id`, `slice_error` and `sliced_at` follow the slicing.
- `sound_kit_take`: one take cut from a source, stored under `kit/`. `state` is `candidate`,
  `kept` or `dropped`. The file is already brought to the kit level (`gain_db` applied), so the
  takes of one role play at matched loudness. `peak_s` is the moment that lands on the frame.
- `job.type` allows `slice_sound_kit`.

Nothing is backfilled: the kit starts empty. Downgrade drops both tables and deletes the slicing
jobs; the files stay on disk.

Revision ID: 0116
Revises: 0115
Create Date: 2026-12-10 22:00:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

from app.db.types import UTCDateTime

# revision identifiers, used by Alembic.
revision: str = "0116"
down_revision: str | Sequence[str] | None = "0115"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_SOURCE = "sound_kit_source"
_TAKE = "sound_kit_take"

# The roles of SD-11. Fixed names in this file, never input.
_ROLES = (
    "pop",
    "thump",
    "tick",
    "swish_short",
    "swish",
    "draw",
    "shimmer",
    "riser",
    "ding",
)
_ROLE_CHECK = "role IN (" + ", ".join(f"'{role}'" for role in _ROLES) + ")"

_EARLIER_JOB_TYPES = (
    "lab_image",
    "lab_video",
    "write_lab_video_prompt",
    "lab_voice",
    "write_character_look_prompt",
    "write_character_take_prompt",
    "write_story_bible",
    "discover_characters",
    "discover_environments",
    "discover_scenes",
    "define_character",
    "discover_relations",
    "design_voice",
    "write_environment_prompt",
    "define_environment",
    "define_scene",
    "extract_events",
    "resolve_looks_states",
    "synthesize_speech_unit",
    "plan_shots",
    "define_shot",
    "check_shot_continuity",
    "repair_shot_cut",
    "compile_shot_prompt",
    "generate_shot",
    "render_story",
    "check_shot_takes",
    "story_pipeline",
    "check_take_dialogue",
    "select_shot_references",
    "lab_music",
    "write_lab_music_prompt",
    "stage_scene",
    "plan_environment_views",
    "write_environment_view_prompt",
    "write_music_bible",
    "write_music_theme_prompt",
    "write_music_plan",
    "write_music_cue",
    "audit_music_cues",
    "rewrite_music_prompt",
    "place_music",
    "preview_music_mix",
    "time_speech_words",
    "write_callout_plan",
    "time_lab_speech_words",
    "render_av_test",
    "write_lab_graphic_brief",
    "write_lab_graphic_template_spec",
    "write_lab_graphic_component",
    "render_lab_graphic",
    "time_lab_graphic_words",
    "write_graphic_theme",
    "write_shot_graphic_brief",
    "write_shot_graphic_component",
    "render_shot_graphic",
    "describe_photo",
    "render_scene",
    "write_thumbnail_concepts",
    "write_callout_look",
    "write_callout_component",
    "render_callout_preview",
    "time_voice_recording",
    "split_voice_recording",
    "splice_voice_recording",
    "write_chat_reply",
    "write_youtube_draft",
    "publish_youtube",
    "suggest_evidence_claims",
    "write_evidence_brief",
    "import_evidence",
    "render_evidence_clip",
    "transcribe_evidence_clip",
    "write_sound_effect",
    "suggest_footage_marks",
    "write_footage_brief",
    "import_footage",
    "prepare_footage_file",
    "render_footage_clip",
    "suggest_graphic_suggestions",
    "format_reading_text",
    "write_thumbnail_ideas",
    "write_thumbnail_prompt",
    "trace_shot_graphic",
    "trace_lab_graphic",
)

_NEW_JOB_TYPES = ("slice_sound_kit",)


def _type_check(job_types: Sequence[str]) -> str:
    """The `job.type` CHECK for these types. They are fixed names in this file, never input."""
    return "type IN (" + ", ".join(f"'{name}'" for name in job_types) + ")"


def _rebuild_job_check(job_types: Sequence[str]) -> None:
    with op.batch_alter_table("job", schema=None) as batch_op:
        batch_op.drop_constraint(op.f("ck_job_type_valid"), type_="check")
        batch_op.create_check_constraint(op.f("ck_job_type_valid"), _type_check(job_types))


def _created_at() -> sa.Column:
    return sa.Column(
        "created_at",
        UTCDateTime(),
        server_default=sa.text("(CURRENT_TIMESTAMP)"),
        nullable=False,
    )


def upgrade() -> None:
    """Upgrade schema."""
    _rebuild_job_check(_EARLIER_JOB_TYPES + _NEW_JOB_TYPES)

    op.create_table(
        _SOURCE,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("role", sa.Text(), nullable=False),
        sa.Column("origin", sa.Text(), nullable=False),
        sa.Column("lab_run_id", sa.Integer(), nullable=True),
        sa.Column("sound_effect_take_id", sa.Integer(), nullable=True),
        sa.Column("batch_key", sa.Text(), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=True),
        sa.Column("seed", sa.Integer(), nullable=True),
        sa.Column("requested_s", sa.Float(), nullable=True),
        sa.Column("energy", sa.Text(), nullable=True),
        sa.Column("slice_job_id", sa.Integer(), nullable=True),
        sa.Column("slice_error", sa.Text(), nullable=True),
        sa.Column("sliced_at", UTCDateTime(), nullable=True),
        _created_at(),
        sa.CheckConstraint(_ROLE_CHECK, name=op.f(f"ck_{_SOURCE}_role_valid")),
        sa.CheckConstraint(
            "origin IN ('generated', 'app')", name=op.f(f"ck_{_SOURCE}_origin_valid")
        ),
        sa.CheckConstraint(
            "energy IS NULL OR energy IN ('soft', 'medium', 'bold')",
            name=op.f(f"ck_{_SOURCE}_energy_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["lab_run_id"],
            ["lab_music_run.id"],
            name=op.f(f"fk_{_SOURCE}_lab_run_id_lab_music_run"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["sound_effect_take_id"],
            ["sound_effect_take.id"],
            name=op.f(f"fk_{_SOURCE}_sound_effect_take_id_sound_effect_take"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["slice_job_id"],
            ["job.id"],
            name=op.f(f"fk_{_SOURCE}_slice_job_id_job"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{_SOURCE}")),
    )
    with op.batch_alter_table(_SOURCE, schema=None) as batch_op:
        batch_op.create_index("idx_sound_kit_source_run", ["lab_run_id"], unique=True)
        batch_op.create_index("idx_sound_kit_source_role", ["role"], unique=False)

    op.create_table(
        _TAKE,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("source_id", sa.Integer(), nullable=False),
        sa.Column("role", sa.Text(), nullable=False),
        sa.Column("state", sa.Text(), server_default=sa.text("'candidate'"), nullable=False),
        sa.Column("state_at", UTCDateTime(), nullable=True),
        sa.Column("hit_index", sa.Integer(), nullable=False),
        sa.Column("path", sa.Text(), nullable=False),
        sa.Column("start_s", sa.Float(), nullable=False),
        sa.Column("end_s", sa.Float(), nullable=False),
        sa.Column("duration_s", sa.Float(), nullable=False),
        sa.Column("peak_s", sa.Float(), nullable=False),
        sa.Column("level_lufs", sa.Float(), nullable=True),
        sa.Column("true_peak_dbtp", sa.Float(), nullable=True),
        sa.Column("gain_db", sa.Float(), nullable=False),
        sa.Column("integrated_lufs", sa.Float(), nullable=True),
        sa.Column("check_result", sa.JSON(), nullable=False),
        _created_at(),
        sa.CheckConstraint(_ROLE_CHECK, name=op.f(f"ck_{_TAKE}_role_valid")),
        sa.CheckConstraint(
            "state IN ('candidate', 'kept', 'dropped')", name=op.f(f"ck_{_TAKE}_state_valid")
        ),
        sa.ForeignKeyConstraint(
            ["source_id"],
            [f"{_SOURCE}.id"],
            name=op.f(f"fk_{_TAKE}_source_id_{_SOURCE}"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{_TAKE}")),
    )
    with op.batch_alter_table(_TAKE, schema=None) as batch_op:
        batch_op.create_index("idx_sound_kit_take_role", ["role", "state"], unique=False)
        batch_op.create_index("idx_sound_kit_take_source", ["source_id"], unique=False)


def downgrade() -> None:
    """Downgrade schema. Both tables are dropped and the slicing jobs deleted; the kit's files
    stay on disk, and the Music lab runs they were cut from stay as they are.
    """
    op.drop_table(_TAKE)
    op.drop_table(_SOURCE)
    types = ", ".join(f"'{name}'" for name in _NEW_JOB_TYPES)
    op.execute(f"DELETE FROM job WHERE type IN ({types})")
    _rebuild_job_check(_EARLIER_JOB_TYPES)
