"""graphic sound preview

SND-006 (`Graphic_sound_implementation_phases.md`): a traced graphic gets a sound plan, and a
preview video that plays it.

- `shot_graphic` and `lab_graphic_render` each gain:
  - `sounds_path` (TEXT, NULL): the "with sounds" preview video, `<project_id>/<32 hex>.mp4` or
    `lab/<32 hex>.mp4`; the plain video stays in `media_path`;
  - `sound_plan` (JSON, NULL): the plan the preview plays, with the versions and kit it was made
    from (`graphic_sound_preview`);
  - `sounds_job_id` (INTEGER, NULL, FK → `job.id`, `ON DELETE SET NULL`): the job that makes it;
  - `sounds_error` (TEXT, NULL): why the last preview could not be made.
- `job.type` allows `preview_graphic_sounds`.

Nothing is backfilled: a traced graphic gets its preview when its events are next found, or when
the owner asks for it. Downgrade deletes the preview jobs and drops the columns; the preview files
stay on disk.

Revision ID: 0117
Revises: 0116
Create Date: 2026-12-10 23:00:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0117"
down_revision: str | Sequence[str] | None = "0116"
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
    "trace_shot_graphic",
    "trace_lab_graphic",
    "slice_sound_kit",
)

_NEW_JOB_TYPES = ("preview_graphic_sounds",)


def _type_check(job_types: Sequence[str]) -> str:
    """The `job.type` CHECK for these types. They are fixed names in this file, never input."""
    return "type IN (" + ", ".join(f"'{name}'" for name in job_types) + ")"


def _rebuild_job_check(job_types: Sequence[str]) -> None:
    with op.batch_alter_table("job", schema=None) as batch_op:
        batch_op.drop_constraint(op.f("ck_job_type_valid"), type_="check")
        batch_op.create_check_constraint(op.f("ck_job_type_valid"), _type_check(job_types))


def _sounds_fk(table: str) -> str:
    return f"fk_{table}_sounds_job_id_job"


def upgrade() -> None:
    """Upgrade schema."""
    _rebuild_job_check(_EARLIER_JOB_TYPES + _NEW_JOB_TYPES)
    for table in _TABLES:
        with op.batch_alter_table(table, schema=None) as batch_op:
            batch_op.add_column(sa.Column("sounds_path", sa.Text(), nullable=True))
            batch_op.add_column(sa.Column("sound_plan", sa.JSON(), nullable=True))
            batch_op.add_column(sa.Column("sounds_job_id", sa.Integer(), nullable=True))
            batch_op.add_column(sa.Column("sounds_error", sa.Text(), nullable=True))
            batch_op.create_foreign_key(
                batch_op.f(_sounds_fk(table)),
                "job",
                ["sounds_job_id"],
                ["id"],
                ondelete="SET NULL",
            )


def downgrade() -> None:
    """Downgrade schema. The preview jobs are deleted; the preview files stay on disk."""
    for table in _TABLES:
        with op.batch_alter_table(table, schema=None) as batch_op:
            batch_op.drop_constraint(batch_op.f(_sounds_fk(table)), type_="foreignkey")
            batch_op.drop_column("sounds_error")
            batch_op.drop_column("sounds_job_id")
            batch_op.drop_column("sound_plan")
            batch_op.drop_column("sounds_path")
    types = ", ".join(f"'{name}'" for name in _NEW_JOB_TYPES)
    op.execute(f"DELETE FROM job WHERE type IN ({types})")
    _rebuild_job_check(_EARLIER_JOB_TYPES)
