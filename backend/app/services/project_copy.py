"""Copying a project into a new one with the other orientation (portrait to landscape).

What is copied: the project's settings, the story and everything planned from it (story bible,
discoveries, scenes, speech units, music bible), the graphics (theme, proposals, callout plan,
callout look and the callout components' code), the sound effects, the cast, the evidence and the
footage research (claims, marks, rounds, imports, items, reviews, decisions) with their files and
their round folders, and the finished jobs those rows point to.

What is not copied, because it depends on the shape of the frame, and the app makes it again for
the new project: the footage clips, the callout previews (the component's code is kept, so the app
draws it again at the new size without asking the model), and the footage crop of a portrait
frame (`framing` in the footage decisions). Evidence and footage captured from web pages, PDFs and
pages are copied as they are; the round folders are written for the new orientation so that the
research agents can capture them again at the new size, and the owner imports the round again.

The rules, so the copy stays safe:

- The source is never changed.
- Every row of the source's tables must be one this module copies or deliberately drops. A table
  with rows that is in neither list stops the copy (a project with shots or renders needs more
  than this module).
- The database part is one transaction. The project row is committed first, alone, because the
  files are named after the project id; if anything fails later the project is deleted again and
  the folders made for it are removed.
- The dry run does everything except write files, then rolls the transaction back.
"""

from __future__ import annotations

import copy
import hashlib
import json
import logging
import os
import re
import shutil
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Final

import anyio.to_thread
from sqlalchemy import JSON, delete, func, null, select
from sqlalchemy import inspect as sa_inspect
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_config
from app.db.base import Base
from app.db.models import (
    CalloutGraphic,
    CalloutGraphicChoice,
    CalloutLook,
    CalloutPlan,
    CharacterDiscovery,
    CharacterRelations,
    EnvironmentDiscovery,
    EnvironmentViewPlan,
    EvidenceClaimList,
    EvidenceImport,
    EvidenceItem,
    EvidenceReview,
    EvidenceRound,
    EvidenceStrip,
    FootageDecision,
    FootageImport,
    FootageItem,
    FootageMarkList,
    FootageRound,
    GraphicProposalList,
    GraphicTheme,
    Job,
    LookStateResolution,
    MusicBible,
    NarratorVoice,
    Project,
    ProjectCastCharacter,
    ProjectCastEnvironment,
    ProjectCharacterLink,
    ProjectEnvironmentLink,
    ProjectMissingLibraryItem,
    SceneDefinition,
    SceneDiscovery,
    SceneEvents,
    SceneStaging,
    SoundEffectTake,
    SpeechUnits,
    StoryBible,
)
from app.db.session import SessionLocal
from app.jobs import store
from app.services import evidence_rounds, footage_rounds, projects

_logger = logging.getLogger(__name__)

# What a copy reads from a JSON column to remap ids: the columns that hold references.
_WALKED_COLUMNS: Final = frozenset({"inputs", "input", "output"})

# The `kind` of an artifact reference (`{"kind": ..., "id": ..., "version": ...}`) that names a
# table copied here. Any other kind (a library character, an environment) is left alone.
_ARTIFACT_TABLES: Final = frozenset(
    {
        "story_bible",
        "character_discovery",
        "environment_discovery",
        "character_relations",
        "scene_discovery",
        "scene_definition",
        "scene_events",
        "scene_staging",
        "speech_units",
        "look_state_resolution",
        "environment_view_plan",
        "music_bible",
        "graphic_theme",
        "callout_plan",
        "callout_look",
    }
)

# Finished jobs of these types are copied even when no copied row points to them: the app reads
# their answers (the laid-out reading text of a scene, a sound effect's prompt) and would pay for
# them again.
_ALSO_COPIED_JOB_TYPES: Final = frozenset(
    {
        "format_reading_text",
        "write_sound_effect",
        "suggest_evidence_claims",
        "suggest_footage_marks",
        "suggest_graphic_suggestions",
    }
)

# Tables of the source that are deliberately not copied, with the reason shown in the report.
_DROPPED_TABLES: Final[dict[str, str]] = {
    "footage_clip": "rendered for the old frame shape; the app renders them again",
    "review_mark": "they name the attempts reviewed, whose ids a copy renumbers; every graphic is "
    "to review again",
}

# Project columns that a copy sets itself.
_PROJECT_OWN_COLUMNS: Final = frozenset(
    {
        "id",
        "name",
        "created_at",
        "orientation",
        "gen_width",
        "gen_height",
        "out_width",
        "out_height",
        "pushed_scene_id",
    }
)

_HEX_PATH = r"[0-9a-f]{32}\.[a-z0-9]{1,5}"


class CopyError(ValueError):
    """A copy that cannot be done. The message says why."""


@dataclass(frozen=True)
class TableSpec:
    """One table copied, in the order it is copied (an earlier table is never refers to a later
    one).

    `json_int_keys`: JSON keys (at any depth) whose integer value is an id in the named table.
    `json_ref_keys`: JSON keys whose value is `{"id": ..., ...}` with an id in the named table.
    `path_attrs`: columns that hold a stored media path.
    `reset_attrs`: columns the copy leaves empty.
    `prepare`: changes the values of one row after the generic copy; the second argument is the
    copier.
    """

    model: Any
    json_int_keys: dict[str, str] = field(default_factory=dict)
    json_ref_keys: dict[str, str] = field(default_factory=dict)
    path_attrs: tuple[str, ...] = ()
    reset_attrs: tuple[str, ...] = ()
    prepare: Callable[[Any, dict[str, Any], _Copier], None] | None = None

    @property
    def table(self) -> str:
        return str(self.model.__tablename__)


@dataclass(frozen=True)
class PlannedRound:
    """A round folder to copy: where from, where to, and the brief written into the copy."""

    kind: str
    round_no: int
    old_folder: str
    new_folder: str
    brief: dict[str, Any]
    data: bytes


@dataclass
class CopyReport:
    """What a copy did, or in a dry run what it would do."""

    applied: bool
    source_id: int
    new_project_id: int | None = None
    rows: dict[str, int] = field(default_factory=dict)
    jobs: int = 0
    files: int = 0
    file_bytes: int = 0
    rounds: list[str] = field(default_factory=list)
    dropped: dict[str, int] = field(default_factory=dict)
    footage_framings_cleared: int = 0
    warnings: list[str] = field(default_factory=list)


# --- Per-table changes ---------------------------------------------------------------------


def _prepare_round(
    kind: str,
) -> Callable[[Any, dict[str, Any], _Copier], None]:
    """The new brief of an evidence or footage round, its folder and its hash."""

    def prepare(old: Any, values: dict[str, Any], copier: _Copier) -> None:
        planned = copier.plan_round(kind, old)
        values["brief"] = planned.brief
        values["brief_sha256"] = hashlib.sha256(planned.data).hexdigest()
        values["folder"] = planned.new_folder

    return prepare


def _prepare_footage_decision(old: Any, values: dict[str, Any], copier: _Copier) -> None:
    """The crop of a portrait frame means nothing for a landscape one: no mark keeps it."""
    content = values.get("content")
    marks = content.get("marks") if isinstance(content, dict) else None
    for mark in marks if isinstance(marks, list) else []:
        if isinstance(mark, dict) and mark.get("framing") is not None:
            mark["framing"] = None
            copier.report.footage_framings_cleared += 1


_SPECS: Final[tuple[TableSpec, ...]] = (
    TableSpec(StoryBible),
    TableSpec(CharacterDiscovery),
    TableSpec(EnvironmentDiscovery),
    TableSpec(CharacterRelations),
    TableSpec(SceneDiscovery),
    TableSpec(SceneDefinition),
    TableSpec(SceneEvents),
    TableSpec(SceneStaging),
    TableSpec(SpeechUnits),
    TableSpec(LookStateResolution),
    TableSpec(EnvironmentViewPlan),
    TableSpec(MusicBible),
    TableSpec(NarratorVoice),
    TableSpec(GraphicTheme),
    TableSpec(GraphicProposalList),
    TableSpec(CalloutPlan),
    TableSpec(CalloutLook),
    TableSpec(
        CalloutGraphic,
        json_ref_keys={"plan": "callout_plan", "look": "callout_look", "theme": "graphic_theme"},
        reset_attrs=("preview_path", "preview_job_id"),
    ),
    TableSpec(CalloutGraphicChoice),
    TableSpec(EvidenceClaimList),
    TableSpec(EvidenceRound, prepare=_prepare_round("evidence")),
    TableSpec(EvidenceImport),
    TableSpec(
        EvidenceItem,
        path_attrs=(
            "image_path",
            "context_path",
            "text_path",
            "pdf_path",
            "video_path",
            "captions_path",
        ),
    ),
    TableSpec(EvidenceStrip, path_attrs=("path",)),
    TableSpec(EvidenceReview, json_int_keys={"import_id": "evidence_import"}),
    TableSpec(FootageMarkList),
    TableSpec(FootageRound, prepare=_prepare_round("footage")),
    TableSpec(FootageImport),
    TableSpec(
        FootageItem,
        path_attrs=(
            "video_path",
            "strip_path",
            "image_path",
            "text_path",
            "pdf_path",
            "upload_path",
        ),
    ),
    TableSpec(FootageDecision, prepare=_prepare_footage_decision),
    TableSpec(SoundEffectTake),
    TableSpec(ProjectCharacterLink),
    TableSpec(ProjectEnvironmentLink),
    TableSpec(ProjectCastCharacter),
    TableSpec(ProjectCastEnvironment),
    TableSpec(ProjectMissingLibraryItem),
)

_COPIED_TABLES: Final = frozenset(spec.table for spec in _SPECS)


# --- Reading the model ---------------------------------------------------------------------


def _columns(model: Any) -> list[tuple[str, Any]]:
    """`(attribute name, column)` of every column of a model."""
    return [(prop.key, prop.columns[0]) for prop in sa_inspect(model).column_attrs]


def _foreign_targets(model: Any) -> dict[str, str]:
    """For each column that is a foreign key, the table it points to."""
    targets: dict[str, str] = {}
    for attr, column in _columns(model):
        for foreign_key in column.foreign_keys:
            targets[attr] = foreign_key.column.table.name
    return targets


def _is_int(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


# --- The copier ----------------------------------------------------------------------------


class _Copier:
    """One copy. Holds the rows read from the source, the old to new id maps and the files."""

    def __init__(
        self,
        source: Project,
        project: Project,
        rows: dict[str, list[Any]],
        jobs: list[Job],
        report: CopyReport,
    ) -> None:
        self.source = source
        self.project = project
        self.old_id: int = source.id
        self.new_id: int = project.id
        self.rows = rows
        self.jobs = jobs
        self.report = report
        self.id_map: dict[str, dict[int, int]] = {}
        # old stored path -> new stored path, and the folders to copy.
        self.path_map: dict[str, str] = {}
        self.rounds: list[PlannedRound] = []
        self._media_path = re.compile(rf"{self.old_id}/{_HEX_PATH}")

    # --- Briefs and folders ---

    def new_brief(self, old_brief: Any) -> dict[str, Any]:
        brief = copy.deepcopy(old_brief)
        project = brief.get("project") if isinstance(brief, dict) else None
        if not isinstance(project, dict):
            raise CopyError("A round's brief has no project section.")
        project["id"] = self.new_id
        project["title"] = self.project.name
        project["orientation"] = self.project.orientation
        return brief  # type: ignore[no-any-return]

    @staticmethod
    def brief_bytes(brief: dict[str, Any]) -> bytes:
        """The brief file exactly as the rounds write it (`write_round_files`)."""
        return (json.dumps(brief, ensure_ascii=False, indent=2) + "\n").encode("utf-8")

    def plan_round(self, kind: str, old: Any) -> PlannedRound:
        """The plan of one round; the same answer however often it is asked."""
        for planned in self.rounds:
            if planned.kind == kind and planned.round_no == old.round_no:
                return planned
        expected = f"{kind}/{self.old_id}/r{old.round_no}"
        if old.folder != expected:
            raise CopyError(f"The {kind} round folder is '{old.folder}', not '{expected}'.")
        brief = self.new_brief(old.brief)
        planned = PlannedRound(
            kind=kind,
            round_no=old.round_no,
            old_folder=old.folder,
            new_folder=f"{kind}/{self.new_id}/r{old.round_no}",
            brief=brief,
            data=self.brief_bytes(brief),
        )
        self.rounds.append(planned)
        return planned

    # --- Ids ---

    def remap(self, table: str, old_id: int) -> int:
        try:
            return self.id_map[table][old_id]
        except KeyError:
            raise CopyError(
                f"A row refers to {table} {old_id}, which was not copied (it is missing or "
                "comes later in the order)."
            ) from None

    def _map_path(self, path: str) -> str:
        try:
            return self.path_map[path]
        except KeyError:
            raise CopyError(f"The file '{path}' is used by a row but was not found.") from None

    # --- JSON ---

    def rewrite(self, value: Any, spec: TableSpec | None, *, strict: bool = True) -> Any:
        """A copy of a JSON value with the ids, the project id and the media paths of the new
        project. A reference to a table not copied here is left as it is. Not `strict` (the
        record of a job): row ids are left as they are and a path that was not copied is kept,
        with a warning."""
        if isinstance(value, dict):
            out: dict[str, Any] = {}
            for key, item in value.items():
                if key == "project_id" and item == self.old_id:
                    out[key] = self.new_id
                elif (
                    key == "item_key"
                    and isinstance(item, str)
                    and item.startswith(f"{self.old_id}/")
                ):
                    out[key] = f"{self.new_id}/{item.split('/', 1)[1]}"
                elif strict and spec is not None and key in spec.json_int_keys and _is_int(item):
                    out[key] = self.remap(spec.json_int_keys[key], item)
                elif (
                    strict
                    and spec is not None
                    and key in spec.json_ref_keys
                    and isinstance(item, dict)
                    and _is_int(item.get("id"))
                ):
                    reference = self.rewrite(item, spec, strict=strict)
                    reference["id"] = self.remap(spec.json_ref_keys[key], item["id"])
                    out[key] = reference
                else:
                    out[key] = self.rewrite(item, spec, strict=strict)
            kind = out.get("kind")
            if (
                strict
                and isinstance(kind, str)
                and kind in _ARTIFACT_TABLES
                and _is_int(out.get("id"))
            ):
                out["id"] = self.remap(kind, out["id"])
            return out
        if isinstance(value, list):
            return [self.rewrite(item, spec, strict=strict) for item in value]
        if isinstance(value, str) and self._media_path.fullmatch(value):
            if strict or value in self.path_map:
                return self._map_path(value)
            self.report.warnings.append(f"A job record names the file '{value}', kept as it is.")
        return value

    # --- Rows ---

    def _values(self, old: Any, spec: TableSpec, targets: dict[str, str]) -> dict[str, Any]:
        """The column values of the copy of `old`. Self references are left empty (second pass)."""
        values: dict[str, Any] = {}
        for attr, column in _columns(spec.model):
            if attr == "id":
                continue
            value = getattr(old, attr)
            target = targets.get(attr)
            if attr in spec.reset_attrs:
                value = None
            elif value is None:
                pass
            elif attr == "project_id":
                value = self.new_id
            elif target == spec.table:
                value = None
            elif target == "job":
                value = self.id_map["job"].get(value, value)
            elif target in _COPIED_TABLES:
                value = self.remap(target, value)
            elif attr in spec.path_attrs:
                value = self._map_path(value) if self._media_path.fullmatch(value) else value
            elif isinstance(column.type, JSON):
                value = (
                    self.rewrite(value, spec) if attr in _WALKED_COLUMNS else copy.deepcopy(value)
                )
            values[attr] = value
        return values

    @staticmethod
    def _assign(row: Any, values: dict[str, Any], spec: TableSpec) -> None:
        columns = dict(_columns(spec.model))
        for attr, value in values.items():
            if value is None and isinstance(columns[attr].type, JSON):
                # SQL NULL, not the JSON text `null`.
                value = null()
            setattr(row, attr, value)

    async def insert_jobs(self, session: AsyncSession) -> None:
        """The jobs, oldest first, so the newest keeps the highest id."""
        jobs_spec = TableSpec(Job)
        self.id_map["job"] = {}
        pairs: list[tuple[Job, Job]] = []
        for old in sorted(self.jobs, key=lambda job: job.id):
            values: dict[str, Any] = {}
            for attr, _column in _columns(Job):
                if attr == "id":
                    continue
                value = getattr(old, attr)
                if attr == "project_id":
                    value = self.new_id
                elif attr == "result_asset_id":
                    value = None
                elif attr in ("input", "output") and value is not None:
                    value = self.rewrite(value, None, strict=False)
                values[attr] = value
            new = Job()
            self._assign(new, values, jobs_spec)
            session.add(new)
            pairs.append((old, new))
        await session.flush()
        for old, new in pairs:
            self.id_map["job"][old.id] = new.id
        self.report.jobs = len(pairs)

    async def insert_table(self, session: AsyncSession, spec: TableSpec) -> None:
        targets = _foreign_targets(spec.model)
        self_attrs = [attr for attr, target in targets.items() if target == spec.table]
        old_rows = self.rows.get(spec.table, [])
        pairs: list[tuple[Any, Any]] = []
        for old in sorted(old_rows, key=lambda row: row.id):
            values = self._values(old, spec, targets)
            if spec.prepare is not None:
                spec.prepare(old, values, self)
            new = spec.model()
            self._assign(new, values, spec)
            session.add(new)
            pairs.append((old, new))
        await session.flush()
        self.id_map[spec.table] = {old.id: new.id for old, new in pairs}
        for attr in self_attrs:
            for old, new in pairs:
                reference = getattr(old, attr)
                if reference is not None:
                    setattr(new, attr, self.remap(spec.table, reference))
        if self_attrs:
            await session.flush()
        self.report.rows[spec.table] = len(pairs)

    async def insert_all(self, session: AsyncSession) -> None:
        await self.insert_jobs(session)
        for spec in _SPECS:
            await self.insert_table(session, spec)

    # --- Files ---

    def allocate_paths(self) -> None:
        """Decides the new name of every media file the copied rows use. Raises CopyError when
        one of them is missing on disk."""
        media = get_config().media_dir
        missing: list[str] = []
        for spec in _SPECS:
            for old in self.rows.get(spec.table, []):
                for attr in spec.path_attrs:
                    path = getattr(old, attr)
                    if path is None:
                        continue
                    if not self._media_path.fullmatch(path):
                        self.report.warnings.append(
                            f"{spec.table} {old.id}: {attr} '{path}' is not in the project's "
                            "folder; it is shared, not copied."
                        )
                        continue
                    if path in self.path_map:
                        continue
                    source = media / path
                    if not source.is_file():
                        missing.append(path)
                        continue
                    extension = path.rsplit(".", 1)[1]
                    self.path_map[path] = f"{self.new_id}/{uuid.uuid4().hex}.{extension}"
                    self.report.file_bytes += source.stat().st_size
        if missing:
            raise CopyError(
                f"{len(missing)} media file(s) the project uses are missing on disk, e.g. "
                f"{missing[0]}. Nothing was copied."
            )
        self.report.files = len(self.path_map)

    def plan_rounds(self) -> None:
        """Works out every round's new brief and folder before anything is written."""
        for kind, table in (("evidence", "evidence_round"), ("footage", "footage_round")):
            for old in self.rows.get(table, []):
                self.plan_round(kind, old)

    def check_round_sources(self) -> None:
        """Every round folder of the source must exist (and the files folder must be usable)."""
        problems = {
            "evidence": evidence_rounds.folder_problem(),
            "footage": footage_rounds.folder_problem(),
        }
        files = get_config().files_dir
        for planned in self.rounds:
            problem = problems[planned.kind]
            if problem is not None:
                raise CopyError(problem)
            source = files / planned.old_folder
            if not source.is_dir():
                raise CopyError(f"The {planned.kind} round folder {source} does not exist.")
            self.report.rounds.append(planned.new_folder)

    def copy_files(self) -> None:
        """Blocking. Copies the media files under their new names."""
        media = get_config().media_dir
        target_folder = media / str(self.new_id)
        if target_folder.exists() and any(target_folder.iterdir()):
            raise CopyError(f"The folder {target_folder} already has files; it is not empty.")
        target_folder.mkdir(parents=True, exist_ok=True)
        for old_path, new_path in self.path_map.items():
            shutil.copyfile(media / old_path, media / new_path)

    def copy_round_folders(self) -> None:
        """Blocking. Copies each round folder, then writes the new brief and README in it."""
        files = get_config().files_dir
        for planned in self.rounds:
            kind, round_no = planned.kind, planned.round_no
            target = files / planned.new_folder
            if target.exists():
                raise CopyError(f"The folder {target} already exists.")
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(files / planned.old_folder, target)
            if kind == "evidence":
                brief_name = "claims.json"
                module: Any = evidence_rounds
            else:
                brief_name = "footage.json"
                module = footage_rounds
            _replace_file(target / "brief" / brief_name, planned.data)
            readme = module.readme_text(
                round_id=f"r{round_no}",
                project_id=self.new_id,
                host_folder=module.host_folder_of(self.new_id, round_no),
            )
            _replace_file(target / "brief" / "README.md", readme.encode("utf-8"))


def _replace_file(path: Path, data: bytes) -> None:
    """Writes a file through a partial name, so a reader never sees half a file."""
    partial = path.with_name(f"{path.name}.partial")
    with partial.open("wb") as file:
        file.write(data)
    os.replace(partial, path)


# --- The steps -----------------------------------------------------------------------------


async def _check_source(session: AsyncSession, source: Project, orientation: str) -> None:
    if orientation not in projects.ORIENTATION_DEFAULTS:
        raise CopyError("Orientation must be landscape or portrait.")
    if source.orientation == orientation:
        raise CopyError(f"The project is already {orientation}; a copy would change nothing.")
    busy = await session.execute(
        select(Job.id)
        .where(Job.project_id == source.id, Job.status.in_(store.ACTIVE_STATUSES))
        .limit(1)
    )
    if busy.first() is not None:
        raise CopyError("The project has work running or waiting. Stop it first.")

    unknown: list[str] = []
    for name, table in Base.metadata.tables.items():
        if name in ("project", "job") or name in _COPIED_TABLES or name in _DROPPED_TABLES:
            continue
        if "project_id" not in table.c:
            continue
        count = (
            await session.execute(
                select(func.count()).select_from(table).where(table.c.project_id == source.id)
            )
        ).scalar_one()
        if count:
            unknown.append(f"{name} ({count})")
    if unknown:
        raise CopyError(
            "The project has rows in tables this copy does not handle: "
            + ", ".join(unknown)
            + ". Nothing was copied."
        )


async def _load_rows(session: AsyncSession, source_id: int) -> dict[str, list[Any]]:
    rows: dict[str, list[Any]] = {}
    for spec in _SPECS:
        found = await session.execute(
            select(spec.model).where(spec.model.project_id == source_id).order_by(spec.model.id)
        )
        rows[spec.table] = list(found.scalars())
    return rows


async def _load_jobs(
    session: AsyncSession, source_id: int, rows: dict[str, list[Any]]
) -> list[Job]:
    """The jobs to copy: the finished ones the copied rows point to, and the finished jobs of the
    types in `_ALSO_COPIED_JOB_TYPES`. A job of another project, or of no project, is shared."""
    wanted: set[int] = set()
    for spec in _SPECS:
        job_attrs = [
            attr for attr, target in _foreign_targets(spec.model).items() if target == "job"
        ]
        for old in rows[spec.table]:
            for attr in job_attrs:
                value = getattr(old, attr)
                if value is not None and attr not in spec.reset_attrs:
                    wanted.add(value)
    found = await session.execute(
        select(Job).where(
            Job.project_id == source_id,
            (Job.id.in_(wanted)) | (Job.type.in_(_ALSO_COPIED_JOB_TYPES)),
        )
    )
    jobs = [job for job in found.scalars() if job.id in wanted or job.status == "succeeded"]
    return jobs


def _new_project(source: Project, name: str, orientation: str) -> Project:
    sizes = projects.ORIENTATION_DEFAULTS[orientation]
    values: dict[str, Any] = {}
    for attr, column in _columns(Project):
        if attr in _PROJECT_OWN_COLUMNS:
            continue
        value = getattr(source, attr)
        values[attr] = copy.deepcopy(value) if isinstance(column.type, JSON) else value
    project = Project(
        name=name.strip(),
        orientation=orientation,
        gen_width=sizes.gen_width,
        gen_height=sizes.gen_height,
        out_width=sizes.out_width,
        out_height=sizes.out_height,
        pushed_scene_id=None,
        **{key: value for key, value in values.items() if value is not None},
    )
    try:
        projects.validate_project(project)
    except projects.ProjectValidationError as exc:
        raise CopyError(str(exc)) from exc
    return project


async def _undo(new_id: int) -> None:
    """Removes what a failed copy left: the project row (the database cascades to its rows) and
    the folders named after it. Each folder is one numbered folder directly under its root."""
    config = get_config()
    async with SessionLocal() as session:
        await session.execute(delete(Project).where(Project.id == new_id))
        await session.commit()
    for root in (config.media_dir, config.files_dir / "evidence", config.files_dir / "footage"):
        folder = root / str(int(new_id))
        if folder.parent == root and folder.is_dir():
            shutil.rmtree(folder, ignore_errors=True)


async def copy_project(
    source_id: int, orientation: str, name: str, *, apply: bool = False
) -> CopyReport:
    """Copies project `source_id` into a new project named `name` with `orientation`.

    Without `apply` nothing is written: the report says what would be. Raises CopyError.
    """
    report = CopyReport(applied=apply, source_id=source_id)
    async with SessionLocal() as session:
        source = await session.get(Project, source_id)
        if source is None:
            raise CopyError(f"There is no project {source_id}.")
        await _check_source(session, source, orientation)
        rows = await _load_rows(session, source_id)
        jobs = await _load_jobs(session, source_id, rows)
        for table, dropped in _DROPPED_TABLES.items():
            count = (
                await session.execute(
                    select(func.count())
                    .select_from(Base.metadata.tables[table])
                    .where(Base.metadata.tables[table].c.project_id == source_id)
                )
            ).scalar_one()
            if count:
                report.dropped[f"{table}: {dropped}"] = count

        project = _new_project(source, name, orientation)
        session.add(project)
        if not apply:
            try:
                await session.flush()
                copier = _Copier(source, project, rows, jobs, report)
                copier.allocate_paths()
                copier.plan_rounds()
                copier.check_round_sources()
                await copier.insert_all(session)
            finally:
                await session.rollback()
            return report

        await session.commit()
        new_id = project.id
        report.new_project_id = new_id
        try:
            # The files first, then the rows: the database is not locked while files are copied.
            copier = _Copier(source, project, rows, jobs, report)
            copier.allocate_paths()
            copier.plan_rounds()
            copier.check_round_sources()
            await _run_blocking(copier.copy_files)
            await _run_blocking(copier.copy_round_folders)
            await copier.insert_all(session)
            await session.commit()
        except BaseException:
            await session.rollback()
            await _undo(new_id)
            _logger.exception(
                "copy of project %d failed; project %d was removed", source_id, new_id
            )
            raise
    _logger.info("project %d copied to project %d (%s)", source_id, new_id, orientation)
    return report


async def _run_blocking(function: Callable[[], None]) -> None:
    await anyio.to_thread.run_sync(function)
