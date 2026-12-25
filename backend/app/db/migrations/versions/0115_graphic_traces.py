"""graphic traces

SND-002 (`Graphic_sound_implementation_phases.md`): every drawn graphic gets a motion trace, a
record of what each element of its component does at every frame, for the motion events of
SND-003.

- `shot_graphic` and `lab_graphic_render` each gain:
  - `trace_path` (TEXT, NULL): the gzipped trace, `<project_id>/<32 hex>.gz` or `lab/<32 hex>.gz`;
  - `trace_job_id` (INTEGER, NULL, FK → `job.id`, `ON DELETE SET NULL`): the job that makes it;
  - `trace_error` (TEXT, NULL): why the graphic could not be traced; set, no render queues it again;
  - `motion_events` (JSON, NULL) and `events_version` (INTEGER, NULL): the events of SND-003, added
    now so the tables change once. Nothing writes them yet.
- `job.type` allows `trace_shot_graphic` and `trace_lab_graphic`.

No data needs preserving: every row reads untraced, and is traced when a render needs it (OD-6).
Downgrade deletes the trace jobs and drops the columns; the trace files stay on disk.

Revision ID: 0115
Revises: 0114
Create Date: 2026-12-10 18:00:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0115"
down_revision: str | Sequence[str] | None = "0114"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_TABLES = ("shot_graphic", "lab_graphic_render")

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
)

_NEW_JOB_TYPES = ("trace_shot_graphic", "trace_lab_graphic")


def _type_check(job_types: Sequence[str]) -> str:
    """The `job.type` CHECK for these types. They are fixed names in this file, never input."""
    return "type IN (" + ", ".join(f"'{name}'" for name in job_types) + ")"


def _rebuild_job_check(job_types: Sequence[str]) -> None:
    with op.batch_alter_table("job", schema=None) as batch_op:
        batch_op.drop_constraint(op.f("ck_job_type_valid"), type_="check")
        batch_op.create_check_constraint(op.f("ck_job_type_valid"), _type_check(job_types))


def _trace_fk(table: str) -> str:
    return f"fk_{table}_trace_job_id_job"


def upgrade() -> None:
    """Upgrade schema."""
    _rebuild_job_check(_EARLIER_JOB_TYPES + _NEW_JOB_TYPES)
    for table in _TABLES:
        with op.batch_alter_table(table, schema=None) as batch_op:
            batch_op.add_column(sa.Column("trace_path", sa.Text(), nullable=True))
            batch_op.add_column(sa.Column("trace_job_id", sa.Integer(), nullable=True))
            batch_op.add_column(sa.Column("trace_error", sa.Text(), nullable=True))
            batch_op.add_column(sa.Column("motion_events", sa.JSON(), nullable=True))
            batch_op.add_column(sa.Column("events_version", sa.Integer(), nullable=True))
            batch_op.create_foreign_key(
                batch_op.f(_trace_fk(table)), "job", ["trace_job_id"], ["id"], ondelete="SET NULL"
            )


def downgrade() -> None:
    """Downgrade schema. The trace jobs are deleted; the trace files stay on disk."""
    for table in _TABLES:
        with op.batch_alter_table(table, schema=None) as batch_op:
            batch_op.drop_constraint(batch_op.f(_trace_fk(table)), type_="foreignkey")
            batch_op.drop_column("events_version")
            batch_op.drop_column("motion_events")
            batch_op.drop_column("trace_error")
            batch_op.drop_column("trace_job_id")
            batch_op.drop_column("trace_path")
    types = ", ".join(f"'{name}'" for name in _NEW_JOB_TYPES)
    op.execute(f"DELETE FROM job WHERE type IN ({types})")
    _rebuild_job_check(_EARLIER_JOB_TYPES)
