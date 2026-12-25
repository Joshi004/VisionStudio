"""drop building blocks

The building-blocks engine (`remotion_blocks`) is removed everywhere: the graphic shots and
overlays (EXG-005), the motion callouts (CMO-004) and the Graphics lab (GFX-009). Every graphic is
made only as a generated component. The owner chose to delete the old rows rather than keep them
readable.

- `job`: the rows of `write_shot_graphic_scene`, `write_callout_scene` and
  `write_lab_graphic_block_scene` are deleted, and so are the render jobs
  (`render_shot_graphic`, `render_callout_preview`, `render_lab_graphic`) of a block attempt. Its
  `type` CHECK loses the three types (`job` is rebuilt, as in revision 0111).
- `shot_graphic`, `callout_graphic`, `lab_graphic_render`: the block attempts are deleted, and the
  `engine` CHECK no longer allows `remotion_blocks`. Their files under `media/` stay on disk.
- `shot_graphic_choice`: the rows of a block attempt are deleted, and so is every version choice
  (`attempt_id` NULL): with one version there is nothing to choose. Picks stay.
- `callout_graphic_choice` is dropped: it only chose between the two versions.

Foreign keys are off while migrating (`env.py`), so nothing cascades: every row is deleted here.

Downgrade puts back the CHECKs and the empty `callout_graphic_choice` table. The deleted rows are
not restored.

Revision ID: 0113
Revises: 0112
Create Date: 2026-12-09 12:00:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

from app.db.types import UTCDateTime

# revision identifiers, used by Alembic.
revision: str = "0113"
down_revision: str | Sequence[str] | None = "0112"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_BLOCKS = "remotion_blocks"
_CALLOUT_CHOICE = "callout_graphic_choice"

_JOB_TYPES = (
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
_BLOCK_JOB_TYPES = (
    "write_lab_graphic_block_scene",
    "write_shot_graphic_scene",
    "write_callout_scene",
)

# The tables with an `engine` CHECK: what it allows after and before this revision.
_ENGINE_CHECKS: dict[str, tuple[str, str]] = {
    "shot_graphic": (
        "'generated_component'",
        "'generated_component', 'remotion_blocks'",
    ),
    "shot_graphic_choice": (
        "'generated_component'",
        "'generated_component', 'remotion_blocks'",
    ),
    "callout_graphic": (
        "'generated_component'",
        "'generated_component', 'remotion_blocks'",
    ),
    "lab_graphic_render": (
        "'remotion_templates', 'python_templates', 'generated_component'",
        "'remotion_templates', 'python_templates', 'remotion_blocks', 'generated_component'",
    ),
}

# The render jobs of a block attempt: the job type, the key of its input that names the attempt,
# and the table of the attempt. Fixed names, never input.
_RENDER_JOBS = (
    ("render_shot_graphic", "shot_graphic_id", "shot_graphic"),
    ("render_callout_preview", "callout_graphic_id", "callout_graphic"),
    ("render_lab_graphic", "render_id", "lab_graphic_render"),
)


def _type_check(job_types: Sequence[str]) -> str:
    """The `job.type` CHECK for these types. They are fixed names in this file, never input."""
    return "type IN (" + ", ".join(f"'{name}'" for name in job_types) + ")"


def _rebuild_job_check(job_types: Sequence[str]) -> None:
    with op.batch_alter_table("job", schema=None) as batch_op:
        batch_op.drop_constraint(op.f("ck_job_type_valid"), type_="check")
        batch_op.create_check_constraint(op.f("ck_job_type_valid"), _type_check(job_types))


def _rebuild_engine_checks(index: int) -> None:
    """Rebuilds each table's `engine` CHECK with what it allows after (0) or before (1)."""
    for table, allowed in _ENGINE_CHECKS.items():
        with op.batch_alter_table(table, schema=None) as batch_op:
            batch_op.drop_constraint(op.f(f"ck_{table}_engine_valid"), type_="check")
            batch_op.create_check_constraint(
                op.f(f"ck_{table}_engine_valid"), f"engine IN ({allowed[index]})"
            )


def upgrade() -> None:
    """Upgrade schema."""
    for job_type, key, table in _RENDER_JOBS:
        op.execute(
            f"DELETE FROM job WHERE type = '{job_type}' AND json_extract(input, '$.{key}') IN "
            f"(SELECT id FROM {table} WHERE engine = '{_BLOCKS}')"
        )
    block_types = ", ".join(f"'{name}'" for name in _BLOCK_JOB_TYPES)
    op.execute(f"DELETE FROM job WHERE type IN ({block_types})")

    op.execute(
        "DELETE FROM shot_graphic_choice WHERE engine = 'remotion_blocks' OR attempt_id IS NULL "
        "OR attempt_id IN (SELECT id FROM shot_graphic WHERE engine = 'remotion_blocks')"
    )
    for table in ("shot_graphic", "callout_graphic"):
        op.execute(
            f"UPDATE {table} SET repair_of = NULL WHERE repair_of IN "
            f"(SELECT id FROM {table} WHERE engine = '{_BLOCKS}')"
        )
    op.execute(
        "UPDATE lab_graphic_render SET repeat_of = NULL WHERE repeat_of IN "
        f"(SELECT id FROM lab_graphic_render WHERE engine = '{_BLOCKS}')"
    )
    for table in _ENGINE_CHECKS:
        op.execute(f"DELETE FROM {table} WHERE engine = '{_BLOCKS}'")
    op.drop_table(_CALLOUT_CHOICE)

    _rebuild_engine_checks(0)
    _rebuild_job_check(_JOB_TYPES)


def downgrade() -> None:
    """Downgrade schema. The CHECKs allow the blocks again and `callout_graphic_choice` comes back
    empty. Nothing deleted is restored.
    """
    _rebuild_job_check(_JOB_TYPES + _BLOCK_JOB_TYPES)
    _rebuild_engine_checks(1)
    op.create_table(
        _CALLOUT_CHOICE,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("match_key", sa.Text(), nullable=False),
        sa.Column("engine", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            UTCDateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "engine IN ('generated_component', 'remotion_blocks')",
            name=op.f(f"ck_{_CALLOUT_CHOICE}_engine_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["project.id"],
            name=op.f(f"fk_{_CALLOUT_CHOICE}_project_id_project"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{_CALLOUT_CHOICE}")),
        sa.UniqueConstraint(
            "project_id", "match_key", name=op.f(f"uq_{_CALLOUT_CHOICE}_project_id")
        ),
    )
