"""thumbnail ideas

Thumbnails become three steps, each made again on its own (THB, the thumbnail idea → prompt →
picture plan): a language model writes an idea, a second call writes the idea's image prompt,
and the image model draws the prompt.

- `job`: its `type` CHECK gains `write_thumbnail_ideas` and `write_thumbnail_prompt`. `job` is
  rebuilt (SQLite cannot change a CHECK in place), the same way revision 0108 did.
  `write_thumbnail_concepts` stays for the rows that have it; a job of that type that is still
  waiting or running is failed, because nothing runs it any more.
- `thumbnail_hooks`: one row per version of what the model found clickable (the viewer, the
  promise and the hooks). A stored row is never changed.
- `thumbnail_ideas`: one row per idea. A hand edit is a new row (`edited_from_id`) and the edited
  one is hidden. `hidden` is the only column that changes.
- `thumbnail_prompts`: one row per version of an idea's image prompt, written by the model or by
  the owner. A stored row is never changed.
- `thumbnails`: gains `idea_id` and `prompt_id` (what the picture was drawn from), and
  `concept_version` and `concept_index` may be NULL (a picture of an idea has none).

**Backfill.** Every `thumbnail_concepts` version is converted, and the table is not touched:

- a version with hooks gives one `thumbnail_hooks` row;
- each of its concepts gives one idea (the scene is the hook's picture, or the label) and its
  `image_prompt` gives the idea's prompt version 1. A concept made before the hooks has no
  `image_prompt`: its prompt is put together from its older fields, as the picture step did;
- the ideas of every version but a project's newest are hidden;
- each thumbnail is linked to the idea and the prompt of its concept.

Downgrade deletes the new tables, the new columns, the jobs of the new types and every
thumbnail drawn from an idea (it has no concept to point to).

Revision ID: 0111
Revises: 0110
Create Date: 2026-12-08 18:00:00.000000

"""

from __future__ import annotations

import json
from collections.abc import Sequence
from typing import Any

import sqlalchemy as sa
from alembic import op

from app.db.types import UTCDateTime

# revision identifiers, used by Alembic.
revision: str = "0111"
down_revision: str | Sequence[str] | None = "0110"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_HOOKS = "thumbnail_hooks"
_IDEAS = "thumbnail_ideas"
_PROMPTS = "thumbnail_prompts"
_THUMBNAILS = "thumbnails"

_SCENE_MAX_CHARS = 400
_OLD_JOB_MESSAGE = "Thumbnail ideas are now written by a new job. Ask for new ideas."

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
    "write_lab_graphic_block_scene",
    "write_lab_graphic_component",
    "render_lab_graphic",
    "time_lab_graphic_words",
    "write_graphic_theme",
    "write_shot_graphic_brief",
    "write_shot_graphic_component",
    "write_shot_graphic_scene",
    "render_shot_graphic",
    "describe_photo",
    "render_scene",
    "write_thumbnail_concepts",
    "write_callout_look",
    "write_callout_component",
    "render_callout_preview",
    "write_callout_scene",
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
)
_NEW_JOB_TYPES = ("write_thumbnail_ideas", "write_thumbnail_prompt")


def _type_check(job_types: Sequence[str]) -> str:
    """The `job.type` CHECK for these types. They are fixed names in this file, never input."""
    return "type IN (" + ", ".join(f"'{name}'" for name in job_types) + ")"


def _rebuild_job_check(job_types: Sequence[str]) -> None:
    with op.batch_alter_table("job", schema=None) as batch_op:
        batch_op.drop_constraint(op.f("ck_job_type_valid"), type_="check")
        batch_op.create_check_constraint(op.f("ck_job_type_valid"), _type_check(job_types))


def _created_at() -> sa.Column[Any]:
    return sa.Column(
        "created_at",
        UTCDateTime(),
        server_default=sa.text("(CURRENT_TIMESTAMP)"),
        nullable=False,
    )


def _create_tables() -> None:
    op.create_table(
        _HOOKS,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("job_id", sa.Integer(), nullable=True),
        sa.Column("inputs", sa.JSON(), nullable=False),
        sa.Column("content", sa.JSON(), nullable=False),
        _created_at(),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["project.id"],
            name=op.f(f"fk_{_HOOKS}_project_id_project"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["job_id"], ["job.id"], name=op.f(f"fk_{_HOOKS}_job_id_job"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{_HOOKS}")),
        sa.UniqueConstraint("project_id", "version", name=op.f(f"uq_{_HOOKS}_project_id")),
    )
    with op.batch_alter_table(_HOOKS, schema=None) as batch_op:
        batch_op.create_index(f"idx_{_HOOKS}_project", ["project_id"])

    op.create_table(
        _IDEAS,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("hooks_id", sa.Integer(), nullable=True),
        sa.Column("source", sa.Text(), nullable=False),
        sa.Column("job_id", sa.Integer(), nullable=True),
        sa.Column("edited_from_id", sa.Integer(), nullable=True),
        sa.Column("request", sa.JSON(), nullable=True),
        sa.Column("inputs", sa.JSON(), nullable=False),
        sa.Column("content", sa.JSON(), nullable=False),
        sa.Column("hidden", sa.Boolean(), server_default=sa.text("0"), nullable=False),
        _created_at(),
        sa.CheckConstraint("source IN ('ai', 'manual')", name=op.f(f"ck_{_IDEAS}_source_valid")),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["project.id"],
            name=op.f(f"fk_{_IDEAS}_project_id_project"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["hooks_id"],
            [f"{_HOOKS}.id"],
            name=op.f(f"fk_{_IDEAS}_hooks_id_{_HOOKS}"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["job_id"], ["job.id"], name=op.f(f"fk_{_IDEAS}_job_id_job"), ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["edited_from_id"],
            [f"{_IDEAS}.id"],
            name=op.f(f"fk_{_IDEAS}_edited_from_id_{_IDEAS}"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{_IDEAS}")),
        sa.UniqueConstraint("project_id", "number", name=op.f(f"uq_{_IDEAS}_project_id")),
    )
    with op.batch_alter_table(_IDEAS, schema=None) as batch_op:
        batch_op.create_index(f"idx_{_IDEAS}_project", ["project_id"])

    op.create_table(
        _PROMPTS,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("idea_id", sa.Integer(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("source", sa.Text(), nullable=False),
        sa.Column("job_id", sa.Integer(), nullable=True),
        sa.Column("inputs", sa.JSON(), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        _created_at(),
        sa.CheckConstraint("source IN ('ai', 'manual')", name=op.f(f"ck_{_PROMPTS}_source_valid")),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["project.id"],
            name=op.f(f"fk_{_PROMPTS}_project_id_project"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["idea_id"],
            [f"{_IDEAS}.id"],
            name=op.f(f"fk_{_PROMPTS}_idea_id_{_IDEAS}"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["job_id"], ["job.id"], name=op.f(f"fk_{_PROMPTS}_job_id_job"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{_PROMPTS}")),
        sa.UniqueConstraint("idea_id", "version", name=op.f(f"uq_{_PROMPTS}_idea_id")),
    )
    with op.batch_alter_table(_PROMPTS, schema=None) as batch_op:
        batch_op.create_index(f"idx_{_PROMPTS}_project", ["project_id"])
        batch_op.create_index(f"idx_{_PROMPTS}_idea", ["idea_id"])


# --- The backfill ------------------------------------------------------------------------------


def _json(value: Any) -> Any:
    if isinstance(value, str):
        try:
            return json.loads(value)
        except ValueError:
            return None
    return value


def _text(value: Any) -> str:
    return " ".join(value.split()) if isinstance(value, str) else ""


def _sentence(text: str) -> str:
    text = text.strip()
    return text if text.endswith((".", "!", "?")) else text + "."


def _legacy_prompt(concept: dict[str, Any]) -> str:
    """The prompt of a concept made before the hooks, put together from its older fields the
    way the picture step did. The person is image 1 of the references.
    """
    parts: list[str] = []
    for person in concept.get("people") or []:
        if not isinstance(person, dict):
            continue
        if _text(person.get("expression")):
            parts.append(
                _sentence(f"The person of image 1 has this expression: {person['expression']}")
            )
        if _text(person.get("pose")):
            parts.append(_sentence(f"The person of image 1 is posed like this: {person['pose']}"))
    for label, key in (
        ("The idea", "idea"),
        ("Composition", "composition"),
        ("Background", "background"),
        ("Mood and colours", "mood"),
    ):
        if _text(concept.get(key)):
            parts.append(_sentence(f"{label}: {concept[key]}"))
    return " ".join(parts) or _sentence(_text(concept.get("label")) or "A bold picture")


def _idea_content(concept: dict[str, Any], visuals: dict[str, str]) -> dict[str, Any]:
    hook_id = concept.get("hook_id") if isinstance(concept.get("hook_id"), str) else None
    label = _text(concept.get("label"))
    scene = visuals.get(hook_id or "") or _text(concept.get("idea")) or label
    people = [
        {"id": str(person.get("id")), "look": str(person.get("look") or "default")}
        for person in concept.get("people") or []
        if isinstance(person, dict) and person.get("id")
    ]
    environment = concept.get("environment")
    return {
        "label": label,
        "strategy": concept.get("strategy") if isinstance(concept.get("strategy"), str) else None,
        "hook_id": hook_id,
        "click_reason": _text(concept.get("click_reason")) or None,
        "scene": scene[:_SCENE_MAX_CHARS].rstrip(),
        "headline": _text(concept.get("headline")),
        "text_area": str(concept.get("text_area") or "left"),
        "people": people,
        "environment": environment if isinstance(environment, str) and environment else None,
        "people_reason": _text(concept.get("people_reason")),
    }


def _backfill() -> None:
    bind = op.get_bind()
    rows = (
        bind.execute(
            sa.text(
                "SELECT id, project_id, version, source, job_id, inputs, content, created_at "
                "FROM thumbnail_concepts ORDER BY project_id, version"
            )
        )
        .mappings()
        .all()
    )
    newest: dict[int, int] = {}
    for row in rows:
        newest[row["project_id"]] = max(newest.get(row["project_id"], 0), row["version"])
    numbers: dict[int, int] = {}
    hook_versions: dict[int, int] = {}
    for row in rows:
        project_id = row["project_id"]
        content = _json(row["content"])
        inputs = _json(row["inputs"])
        if not isinstance(content, dict):
            continue
        inputs = inputs if isinstance(inputs, dict) else {}
        hooks = content.get("hooks")
        hooks_id: int | None = None
        visuals: dict[str, str] = {}
        if isinstance(hooks, dict):
            hook_versions[project_id] = hook_versions.get(project_id, 0) + 1
            hooks_id = bind.execute(
                sa.text(
                    f"INSERT INTO {_HOOKS} (project_id, version, job_id, inputs, content, "
                    "created_at) VALUES (:project_id, :version, :job_id, :inputs, :content, "
                    ":created_at)"
                ),
                {
                    "project_id": project_id,
                    "version": hook_versions[project_id],
                    "job_id": row["job_id"],
                    "inputs": json.dumps(inputs),
                    "content": json.dumps(hooks),
                    "created_at": row["created_at"],
                },
            ).lastrowid
            for hook in hooks.get("hooks") or []:
                if isinstance(hook, dict) and isinstance(hook.get("id"), str):
                    visuals[hook["id"]] = _text(hook.get("visual"))
        hidden = row["version"] != newest[project_id]
        for index, concept in enumerate(content.get("concepts") or []):
            if not isinstance(concept, dict):
                continue
            numbers[project_id] = numbers.get(project_id, 0) + 1
            idea_id = bind.execute(
                sa.text(
                    f"INSERT INTO {_IDEAS} (project_id, number, hooks_id, source, job_id, "
                    "edited_from_id, request, inputs, content, hidden, created_at) VALUES "
                    "(:project_id, :number, :hooks_id, :source, :job_id, NULL, NULL, :inputs, "
                    ":content, :hidden, :created_at)"
                ),
                {
                    "project_id": project_id,
                    "number": numbers[project_id],
                    "hooks_id": hooks_id,
                    "source": row["source"],
                    "job_id": row["job_id"],
                    "inputs": json.dumps(inputs),
                    "content": json.dumps(_idea_content(concept, visuals)),
                    "hidden": 1 if hidden else 0,
                    "created_at": row["created_at"],
                },
            ).lastrowid
            written = concept.get("image_prompt")
            prompt = _text(written) if isinstance(written, str) and written.strip() else ""
            prompt_id = bind.execute(
                sa.text(
                    f"INSERT INTO {_PROMPTS} (project_id, idea_id, version, source, job_id, "
                    "inputs, prompt, created_at) VALUES (:project_id, :idea_id, 1, :source, "
                    ":job_id, :inputs, :prompt, :created_at)"
                ),
                {
                    "project_id": project_id,
                    "idea_id": idea_id,
                    "source": row["source"],
                    "job_id": row["job_id"],
                    "inputs": json.dumps(
                        {"converted_from": {"thumbnail_concepts_id": row["id"], "index": index}}
                    ),
                    "prompt": prompt or _legacy_prompt(concept),
                    "created_at": row["created_at"],
                },
            ).lastrowid
            bind.execute(
                sa.text(
                    f"UPDATE {_THUMBNAILS} SET idea_id = :idea_id, prompt_id = :prompt_id "
                    "WHERE project_id = :project_id AND concept_version = :version "
                    "AND concept_index = :index"
                ),
                {
                    "idea_id": idea_id,
                    "prompt_id": prompt_id,
                    "project_id": project_id,
                    "version": row["version"],
                    "index": index,
                },
            )


# --- Upgrade and downgrade ---------------------------------------------------------------------


def upgrade() -> None:
    """Upgrade schema."""
    _rebuild_job_check(_EARLIER_JOB_TYPES + _NEW_JOB_TYPES)
    op.execute(
        sa.text(
            "UPDATE job SET status = 'failed', error = :error, finished_at = CURRENT_TIMESTAMP "
            "WHERE type = 'write_thumbnail_concepts' AND status IN ('queued', 'running')"
        ).bindparams(error=_OLD_JOB_MESSAGE)
    )
    _create_tables()
    with op.batch_alter_table(_THUMBNAILS, schema=None) as batch_op:
        batch_op.add_column(sa.Column("idea_id", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("prompt_id", sa.Integer(), nullable=True))
        batch_op.alter_column("concept_version", existing_type=sa.Integer(), nullable=True)
        batch_op.alter_column("concept_index", existing_type=sa.Integer(), nullable=True)
        batch_op.create_foreign_key(
            op.f(f"fk_{_THUMBNAILS}_idea_id_{_IDEAS}"),
            _IDEAS,
            ["idea_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_foreign_key(
            op.f(f"fk_{_THUMBNAILS}_prompt_id_{_PROMPTS}"),
            _PROMPTS,
            ["prompt_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index(f"idx_{_THUMBNAILS}_idea", ["idea_id"])
    _backfill()


def downgrade() -> None:
    """Downgrade schema. The jobs of the new types and every thumbnail drawn from an idea are
    deleted (the old `job.type` CHECK would refuse the jobs, and the pictures have no concept).
    """
    new_types = ", ".join(f"'{name}'" for name in _NEW_JOB_TYPES)
    op.execute(f"DELETE FROM job WHERE type IN ({new_types})")
    op.execute(f"DELETE FROM {_THUMBNAILS} WHERE concept_version IS NULL OR concept_index IS NULL")
    with op.batch_alter_table(_THUMBNAILS, schema=None) as batch_op:
        batch_op.drop_index(f"idx_{_THUMBNAILS}_idea")
        batch_op.drop_constraint(op.f(f"fk_{_THUMBNAILS}_prompt_id_{_PROMPTS}"), type_="foreignkey")
        batch_op.drop_constraint(op.f(f"fk_{_THUMBNAILS}_idea_id_{_IDEAS}"), type_="foreignkey")
        batch_op.drop_column("prompt_id")
        batch_op.drop_column("idea_id")
        batch_op.alter_column("concept_version", existing_type=sa.Integer(), nullable=False)
        batch_op.alter_column("concept_index", existing_type=sa.Integer(), nullable=False)
    with op.batch_alter_table(_PROMPTS, schema=None) as batch_op:
        batch_op.drop_index(f"idx_{_PROMPTS}_idea")
        batch_op.drop_index(f"idx_{_PROMPTS}_project")
    op.drop_table(_PROMPTS)
    with op.batch_alter_table(_IDEAS, schema=None) as batch_op:
        batch_op.drop_index(f"idx_{_IDEAS}_project")
    op.drop_table(_IDEAS)
    with op.batch_alter_table(_HOOKS, schema=None) as batch_op:
        batch_op.drop_index(f"idx_{_HOOKS}_project")
    op.drop_table(_HOOKS)
    _rebuild_job_check(_EARLIER_JOB_TYPES)
