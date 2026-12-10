"""The sound kit (SND-004, `Graphic_sound_implementation_phases.md` §3.3).

One shared library of short sound takes by role, for the whole channel, which the sound plan of
SND-006 draws from. The kit is generated (SD-10): there is no import.

- **Generate.** `start_batch` starts N Stable Audio 3 calls for one role, each a Music lab run
  (`music_lab.add_run`, the `lab_music` GPU job) with a seed of its own, and one
  `sound_kit_source` per run. The owner sees the number of calls and confirms it first.
- **Copy the app's own.** `copy_app_takes` makes every passed graphic sound effect take of the
  projects a `swish` source (no GPU call).
- **Slice.** When a source's audio is stored (`on_audio_stored`, called by the `lab_music` job),
  a `slice_sound_kit` job cuts it into takes (`jobs/slice_sound_kit.py`).
- **Curate.** The owner keeps a take or puts it back (`set_state`); a take that failed its checks
  can be kept too. Dropping a take deletes it, row and file, for good (`delete_take`).
- **Read.** `kept_takes` gives the plan a role's kept takes.

The state shown on the Sound kit screen is worked out when it is read (`state`), never stored.
"""

from __future__ import annotations

import logging
import math
import secrets
from dataclasses import dataclass
from typing import Any, Final, Literal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Job, LabMusicRun, SoundEffectTake, SoundKitSource, SoundKitTake
from app.db.session import SessionLocal
from app.db.types import utcnow
from app.jobs import store
from app.providers import music_generator
from app.services import (
    library_deletion,
    music_lab,
    music_models,
    sound_effect_writer,
    sound_kit_roles,
)
from app.services.sound_kit_roles import KitRole
from app.services.storage import Storage

_logger = logging.getLogger(__name__)

MODEL: Final = sound_effect_writer.MODEL
LAB_KIND: Final = sound_effect_writer.LAB_KIND
SLICE_JOB: Final = "slice_sound_kit"
SLICE_DEDUPE_KEY: Final = "source_id"
# How many sources are sliced at once.
SLICE_MAX_PARALLEL: Final = 2
# The most Stable Audio 3 calls one generate click starts.
MAX_CALLS_PER_BATCH: Final = 8
# Stable Audio 3's longest prompt.
PROMPT_MAX_CHARS: Final = 2000
_BRIEF_MAX_CHARS: Final = 1900
# The group of the Music lab runs of one batch: `kit:<batch_key>`.
GROUP_PREFIX: Final = "kit:"
# The role a project's graphic sound effect becomes in the kit.
APP_ROLE: Final = "swish"

TakeState = Literal["candidate", "kept", "dropped"]
STATES: Final[tuple[TakeState, ...]] = ("candidate", "kept", "dropped")
# The states the owner sets. `dropped` is never written any more: dropping deletes the take.
# Rows dropped before that stay `dropped` until they are deleted.
SETTABLE_STATES: Final[tuple[TakeState, ...]] = ("candidate", "kept")
Energy = Literal["soft", "medium", "bold"]
ENERGIES: Final[tuple[Energy, ...]] = ("soft", "medium", "bold")
SourceStatus = Literal["generating", "waiting", "slicing", "done", "failed"]

_ACTIVE: Final = frozenset(store.ACTIVE_STATUSES)


class SoundKitError(Exception):
    """A request the kit refuses, with a sentence for the owner."""


class SoundKitNotFound(SoundKitError):
    """A take that does not exist."""


# --- generate -----------------------------------------------------------------------------


def _role(name: object) -> KitRole:
    if not isinstance(name, str) or name not in sound_kit_roles.BY_NAME:
        raise SoundKitError("Choose one of the kit's roles.")
    return sound_kit_roles.BY_NAME[name]


def _seconds(value: object) -> float:
    lowest = music_models.MIN_DURATION_S[MODEL] or 0.5
    longest = music_models.MAX_DURATION_S[MODEL] or 285.0
    if (
        isinstance(value, bool)
        or not isinstance(value, int | float)
        or not math.isfinite(value)
        or not lowest <= value <= longest
    ):
        raise SoundKitError(f"The length of each file must be from {lowest:g} to {longest:g} s.")
    return round(float(value), 2)


def _calls(value: object) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise SoundKitError(f"One batch makes from 1 to {MAX_CALLS_PER_BATCH} calls.")
    if not 1 <= value <= MAX_CALLS_PER_BATCH:
        raise SoundKitError(f"One batch makes from 1 to {MAX_CALLS_PER_BATCH} calls.")
    return value


def _energy(value: object) -> Energy | None:
    if value is None:
        return None
    for energy in ENERGIES:
        if value == energy:
            return energy
    raise SoundKitError("The energy is soft, medium or bold.")


def _prompt(value: object) -> str:
    text = sound_kit_roles.full_prompt(value if isinstance(value, str) else "")
    if text.rstrip(". ").lower() == sound_effect_writer.PROMPT_START.lower():
        raise SoundKitError("Describe the sound first.")
    if len(text) > PROMPT_MAX_CHARS:
        raise SoundKitError(f"The prompt can be at most {PROMPT_MAX_CHARS} characters.")
    return text


async def start_batch(
    session: AsyncSession,
    *,
    role: str,
    prompt: str,
    calls: int,
    seconds: float,
    energy: str | None = None,
) -> list[SoundKitSource]:
    """Starts `calls` Stable Audio 3 calls for `role`, one seed each, and commits. Each call is a
    Music lab run with its `lab_music` GPU job and a `sound_kit_source`. The caller nudges the
    dispatcher. Raises SoundKitError, and starts nothing then.
    """
    kit_role = _role(role)
    count = _calls(calls)
    length = _seconds(seconds)
    chosen_energy = _energy(energy)
    text = _prompt(prompt)
    fields = music_models.coerce_fields(MODEL, {"prompt": text, "duration": length})
    problems = music_models.field_problems(MODEL, fields)
    if problems:
        raise SoundKitError(" ".join(problems))
    try:
        partition = await music_lab.generation_partition(session, MODEL)
        brief = music_lab.clean_brief(
            LAB_KIND, {"description": f"Sound kit, {kit_role.label}: {text}"[:_BRIEF_MAX_CHARS]}
        )
    except music_lab.MusicLabInputError as exc:
        raise SoundKitError(str(exc)) from exc

    batch_key = secrets.token_hex(8)
    sources: list[SoundKitSource] = []
    for _ in range(count):
        seed = secrets.randbelow(music_models.SEED_MAX + 1)
        body = music_generator.build_body(MODEL, fields, seed=seed, partition=partition)
        made = await music_lab.add_run(
            session,
            model=MODEL,
            kind=LAB_KIND,
            brief=brief,
            fields=fields,
            seed=seed,
            body=body,
            group_key=f"{GROUP_PREFIX}{batch_key}",
        )
        source = SoundKitSource(
            role=kit_role.name,
            origin="generated",
            lab_run_id=made.run.id,
            batch_key=batch_key,
            prompt=text,
            seed=seed,
            requested_s=length,
            energy=chosen_energy,
        )
        session.add(source)
        sources.append(source)
    await session.flush()
    await session.commit()
    _logger.info("sound kit batch %s started: role=%s calls=%d", batch_key, role, count)
    return sources


# --- copy the app's own -------------------------------------------------------------------


async def _queue_slice(session: AsyncSession, source: SoundKitSource) -> Job:
    """Queues the slicing of a source (one active job per source) and flushes."""
    job, _created = await store.create_job(
        session,
        project_id=None,
        type=SLICE_JOB,
        provider="local",
        input={SLICE_DEDUPE_KEY: source.id},
        commit=False,
        dedupe_key=SLICE_DEDUPE_KEY,
    )
    source.slice_job_id = job.id
    source.slice_error = None
    await session.flush()
    return job


def _passed(check_result: object) -> bool:
    return isinstance(check_result, dict) and check_result.get("passed") is True


async def copy_app_takes(session: AsyncSession) -> int:
    """Makes every graphic sound effect take of the projects that has its audio, passed its
    checks and was not rejected a `swish` source, unless its run already is a source, and
    queues its slicing. Commits. Returns how many were copied. No GPU call is made.
    """
    already = select(SoundKitSource.lab_run_id).where(SoundKitSource.lab_run_id.is_not(None))
    statement = (
        select(SoundEffectTake, LabMusicRun)
        .join(LabMusicRun, LabMusicRun.id == SoundEffectTake.lab_run_id)
        .where(
            SoundEffectTake.role == sound_effect_writer.ROLE_GRAPHIC,
            SoundEffectTake.rejected_at.is_(None),
            LabMusicRun.path.is_not(None),
            LabMusicRun.id.not_in(already),
        )
        .order_by(SoundEffectTake.id)
    )
    batch_key = secrets.token_hex(8)
    copied = 0
    for take, run in (await session.execute(statement)).all():
        if not _passed(take.check_result):
            continue
        prompt = take.fields.get("prompt") if isinstance(take.fields, dict) else None
        source = SoundKitSource(
            role=APP_ROLE,
            origin="app",
            lab_run_id=run.id,
            sound_effect_take_id=take.id,
            batch_key=batch_key,
            prompt=prompt if isinstance(prompt, str) else None,
            seed=take.seed,
            requested_s=take.requested_s,
        )
        session.add(source)
        await session.flush()
        await _queue_slice(session, source)
        copied += 1
    await session.commit()
    if copied:
        _logger.info("sound kit: %d graphic sound effect takes copied in", copied)
    return copied


# --- slicing ------------------------------------------------------------------------------


async def on_audio_stored(run_id: int) -> bool:
    """Queues the slicing of the kit source whose recording was just stored. Called by the
    `lab_music` job for every run. True when a job was queued.
    """
    async with SessionLocal() as session:
        statement = select(SoundKitSource).where(SoundKitSource.lab_run_id == run_id)
        source = (await session.execute(statement)).scalars().first()
        if source is None or source.sliced_at is not None:
            return False
        await _queue_slice(session, source)
        await session.commit()
    return True


async def settle(session: AsyncSession) -> int:
    """Queues the slicing of every source whose audio is stored but that has no slicing job
    (the app stopped between the two). Commits when it queued one. Returns how many.
    """
    statement = (
        select(SoundKitSource)
        .join(LabMusicRun, LabMusicRun.id == SoundKitSource.lab_run_id)
        .where(
            LabMusicRun.path.is_not(None),
            SoundKitSource.sliced_at.is_(None),
            SoundKitSource.slice_job_id.is_(None),
        )
    )
    sources = (await session.execute(statement)).scalars().all()
    for source in sources:
        await _queue_slice(session, source)
    if sources:
        await session.commit()
    return len(sources)


# --- curating -----------------------------------------------------------------------------


async def set_state(session: AsyncSession, take_id: int, state: str) -> SoundKitTake:
    """Keeps or puts back (candidate) one take, and commits. Dropping is `delete_take`."""
    chosen = next((value for value in SETTABLE_STATES if value == state), None)
    if chosen is None:
        raise SoundKitError("A take is kept or a candidate; dropping a take deletes it.")
    take = await session.get(SoundKitTake, take_id)
    if take is None:
        raise SoundKitNotFound(f"There is no sound kit take {take_id}.")
    if take.state != chosen:
        take.state = chosen
        take.state_at = utcnow()
    await session.commit()
    return take


async def delete_take(session: AsyncSession, storage: Storage, take_id: int) -> None:
    """Drops one take for good: deletes its row and commits, then deletes its file unless
    something else still names it. A file that cannot be deleted is logged and left. It cannot be
    undone: cutting the source again is the only way back.
    """
    take = await session.get(SoundKitTake, take_id)
    if take is None:
        raise SoundKitNotFound(f"There is no sound kit take {take_id}.")
    path = take.path
    await session.delete(take)
    await session.commit()
    if await library_deletion.path_in_use(session, path):
        return
    try:
        await storage.delete_media(path)
    except OSError:
        _logger.warning("sound kit take %d: its file %s was not deleted", take_id, path)


# --- reading ------------------------------------------------------------------------------


@dataclass(frozen=True)
class SourceView:
    source: SoundKitSource
    run: LabMusicRun | None
    run_job: Job | None
    slice_job: Job | None
    status: SourceStatus
    # Why the source failed, or gave no takes.
    problem: str | None
    takes: int
    # For a copied graphic sound effect: the project it was made for.
    project_id: int | None


@dataclass(frozen=True)
class TakeView:
    take: SoundKitTake
    source: SoundKitSource

    @property
    def problems(self) -> list[str]:
        result = self.take.check_result
        problems = result.get("problems") if isinstance(result, dict) else None
        return [str(item) for item in problems] if isinstance(problems, list) else []

    @property
    def passed(self) -> bool:
        return _passed(self.take.check_result)


@dataclass(frozen=True)
class RoleView:
    role: KitRole
    kept: int
    candidates: int
    dropped: int

    @property
    def target_met(self) -> bool:
        return self.kept >= self.role.target_min


@dataclass(frozen=True)
class KitState:
    roles: list[RoleView]
    takes: list[TakeView]
    sources: list[SourceView]

    @property
    def active(self) -> bool:
        return any(view.status in ("generating", "waiting", "slicing") for view in self.sources)


def _status(
    source: SoundKitSource, run: LabMusicRun | None, run_job: Job | None, slice_job: Job | None
) -> tuple[SourceStatus, str | None]:
    if run is None:
        return "failed", "Its recording was deleted."
    if run.path is None:
        if run_job is not None and run_job.status in _ACTIVE:
            return "generating", None
        reason = run_job.error if run_job is not None and run_job.error else None
        return "failed", reason or "The recording was not made."
    if source.sliced_at is not None:
        return "done", source.slice_error
    if slice_job is None:
        return "waiting", None
    if slice_job.status in _ACTIVE:
        return "slicing", None
    if slice_job.status == "succeeded":
        return "done", source.slice_error
    return "failed", source.slice_error or slice_job.error or "It could not be sliced."


async def _jobs(session: AsyncSession, ids: set[int]) -> dict[int, Job]:
    if not ids:
        return {}
    statement = select(Job).where(Job.id.in_(ids)).execution_options(populate_existing=True)
    return {job.id: job for job in (await session.execute(statement)).scalars().all()}


async def state(session: AsyncSession) -> KitState:
    """Everything the Sound kit screen shows: each role with its counts, every take (newest
    first) and every source with its status (newest first).
    """
    sources = (
        (
            await session.execute(
                select(SoundKitSource)
                .order_by(SoundKitSource.id.desc())
                .execution_options(populate_existing=True)
            )
        )
        .scalars()
        .all()
    )
    takes = (
        (
            await session.execute(
                select(SoundKitTake)
                .order_by(SoundKitTake.id.desc())
                .execution_options(populate_existing=True)
            )
        )
        .scalars()
        .all()
    )
    run_ids = {source.lab_run_id for source in sources if source.lab_run_id is not None}
    runs: dict[int, LabMusicRun] = {}
    if run_ids:
        found = await session.execute(select(LabMusicRun).where(LabMusicRun.id.in_(run_ids)))
        runs = {run.id: run for run in found.scalars().all()}
    job_ids = {run.job_id for run in runs.values() if run.job_id is not None}
    job_ids |= {source.slice_job_id for source in sources if source.slice_job_id is not None}
    jobs = await _jobs(session, job_ids)
    effect_ids = {s.sound_effect_take_id for s in sources if s.sound_effect_take_id is not None}
    projects: dict[int, int] = {}
    if effect_ids:
        found_effects = await session.execute(
            select(SoundEffectTake.id, SoundEffectTake.project_id).where(
                SoundEffectTake.id.in_(effect_ids)
            )
        )
        projects = {take_id: project_id for take_id, project_id in found_effects.all()}

    by_source: dict[int, int] = {}
    for take in takes:
        by_source[take.source_id] = by_source.get(take.source_id, 0) + 1
    source_views: list[SourceView] = []
    for source in sources:
        run = runs.get(source.lab_run_id) if source.lab_run_id is not None else None
        run_job = jobs.get(run.job_id) if run is not None and run.job_id is not None else None
        slice_job = jobs.get(source.slice_job_id) if source.slice_job_id is not None else None
        status, problem = _status(source, run, run_job, slice_job)
        source_views.append(
            SourceView(
                source=source,
                run=run,
                run_job=run_job,
                slice_job=slice_job,
                status=status,
                problem=problem,
                takes=by_source.get(source.id, 0),
                project_id=(
                    projects.get(source.sound_effect_take_id)
                    if source.sound_effect_take_id is not None
                    else None
                ),
            )
        )

    sources_by_id = {source.id: source for source in sources}
    take_views = [
        TakeView(take=take, source=sources_by_id[take.source_id])
        for take in takes
        if take.source_id in sources_by_id
    ]
    roles = [
        RoleView(
            role=role,
            kept=sum(1 for t in takes if t.role == role.name and t.state == "kept"),
            candidates=sum(1 for t in takes if t.role == role.name and t.state == "candidate"),
            dropped=sum(1 for t in takes if t.role == role.name and t.state == "dropped"),
        )
        for role in sound_kit_roles.ROLES
    ]
    return KitState(roles=roles, takes=take_views, sources=source_views)


@dataclass(frozen=True)
class KitTake:
    """A kept take, as the sound plan (SND-006) reads it."""

    id: int
    role: str
    # The stored file, relative to the media folder (`kit/<32 hex>.flac`).
    path: str
    length_s: float
    # The moment of the take that lands on the frame.
    peak_s: float
    # The take's highest momentary loudness; every take is brought to the kit level.
    level_lufs: float | None
    energy: str | None


async def kept_takes(session: AsyncSession, role: str) -> list[KitTake]:
    """The kept takes of `role`, oldest first, so the plan's choices stay put as takes are
    added. Empty for a role with none (the plan falls back to another role).
    """
    statement = (
        select(SoundKitTake, SoundKitSource.energy)
        .join(SoundKitSource, SoundKitSource.id == SoundKitTake.source_id)
        .where(SoundKitTake.role == role, SoundKitTake.state == "kept")
        .order_by(SoundKitTake.id)
    )
    return [
        KitTake(
            id=take.id,
            role=take.role,
            path=take.path,
            length_s=take.duration_s,
            peak_s=take.peak_s,
            level_lufs=take.level_lufs,
            energy=energy,
        )
        for take, energy in (await session.execute(statement)).all()
    ]


def facts_of(take: SoundKitTake) -> dict[str, Any]:
    """The measured facts of a take, from its check result."""
    result = take.check_result
    facts = result.get("facts") if isinstance(result, dict) else None
    return facts if isinstance(facts, dict) else {}
