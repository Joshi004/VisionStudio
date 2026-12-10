"""The `slice_sound_kit` job: one sound kit source cut into takes (SND-004,
`Graphic_sound_implementation_phases.md` §3.3, `services/sound_kit.py`).

The input is `{source_id}`. The source's recording (a Music lab run) is read for its single hits
(`sound_kit_audio.find_hits`). Each hit is cut out, measured, brought to the kit level, measured
again and checked, then stored under `media/kit/`. The takes are written, `sliced_at` set and the
job finished in one transaction, so a restart starts again from nothing.

A recording with no hits is no failure of the job: `slice_error` says so on the source. A local
job: nothing is paid for.
"""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Final

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import LabMusicRun, SoundKitSource, SoundKitTake
from app.db.session import SessionLocal
from app.db.types import utcnow
from app.jobs import phase_writer, phases, store
from app.jobs.handlers import JobHandler
from app.services import ffmpeg, sound_kit, sound_kit_audio, sound_kit_checks, sound_kit_roles
from app.services.sound_kit_audio import Hit, Samples
from app.services.sound_kit_roles import KitRole
from app.services.storage import Storage, StorageError, get_storage

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = sound_kit.SLICE_JOB
TAKE_EXT: Final = "flac"
# A take must be this long for its integrated loudness to mean anything (one EBU R128 block).
INTEGRATED_MIN_S: Final = 0.4
NO_HITS: Final = "No hits were found in the recording."


class SliceFailed(Exception):
    """A source that cannot be sliced, with a sentence for the owner."""


class SliceSoundKitHandler(JobHandler):
    job_type = JOB_TYPE
    provider = "local"
    restart_rule = "start_again"

    async def concurrency_limit(self, session: AsyncSession) -> int:
        return sound_kit.SLICE_MAX_PARALLEL

    async def start(self, job_id: int) -> None:
        storage = get_storage()
        temp_paths: list[Path] = []
        source_id: int | None = None
        try:
            async with SessionLocal() as session:
                job = await store.get_job(session, job_id)
                await session.commit()
            if job is None or job.status != "running":
                return
            recorded = job.input if isinstance(job.input, dict) else {}
            value = recorded.get(sound_kit.SLICE_DEDUPE_KEY)
            source_id = value if isinstance(value, int) and not isinstance(value, bool) else None
            if source_id is None:
                raise SliceFailed("The job names no sound kit source.")
            await self._slice(job_id, source_id, storage, temp_paths)
        except SliceFailed as exc:
            await _fail(job_id, source_id, str(exc))
        except StorageError as exc:
            await _fail(job_id, source_id, f"A file could not be stored: {exc}")
        finally:
            for path in temp_paths:
                storage.discard(path)

    async def _slice(
        self, job_id: int, source_id: int, storage: Storage, temp_paths: list[Path]
    ) -> None:
        async with SessionLocal() as session:
            source = await session.get(SoundKitSource, source_id)
            if source is None:
                raise SliceFailed("The sound kit source is gone.")
            run = (
                await session.get(LabMusicRun, source.lab_run_id)
                if source.lab_run_id is not None
                else None
            )
            if run is None or run.path is None:
                raise SliceFailed("The source has no recording.")
            role = sound_kit_roles.get(source.role)
            recording = storage.get_path(run.path)
            await session.commit()

        await phase_writer.note(job_id, phases.FINDING_KIT_HITS)
        raw = await ffmpeg.decode_mono_float(
            recording, sound_kit_audio.ANALYSIS_RATE, max_seconds=sound_kit_audio.MAX_SOURCE_S
        )
        if raw is None:
            raise SliceFailed("The recording could not be read.")
        samples = sound_kit_audio.to_samples(raw)
        hits = sound_kit_audio.find_hits(samples, sound_kit_audio.ANALYSIS_RATE, role)

        takes: list[SoundKitTake] = []
        for index, hit in enumerate(hits):
            await phase_writer.note(job_id, phases.cutting_kit_take(index + 1, len(hits)))
            take = await _cut(recording, samples, hit, index, role, source_id, storage, temp_paths)
            if take is not None:
                takes.append(take)
        await phase_writer.note(job_id, phases.SAVING_KIT_TAKES)
        await _save(job_id, source_id, takes, hits=len(hits))


async def _cut(
    recording: Path,
    samples: Samples,
    hit: Hit,
    index: int,
    role: KitRole,
    source_id: int,
    storage: Storage,
    temp_paths: list[Path],
) -> SoundKitTake | None:
    """Cuts one hit, brings it to the kit level, checks it and stores it. None for a hit that
    turned out silent.
    """
    rate = sound_kit_audio.ANALYSIS_RATE
    facts: dict[str, Any] = sound_kit_audio.take_facts(
        sound_kit_audio.slice_of(samples, rate, hit), rate
    )
    if facts.get("silent"):
        return None

    plain = storage.new_temp_path(TAKE_EXT)
    temp_paths.append(plain)
    problem = await ffmpeg.cut_clip(
        recording,
        plain,
        hit.start_s,
        hit.end_s,
        fade_in_s=sound_kit_audio.FADE_IN_S,
        fade_out_s=sound_kit_audio.FADE_OUT_S,
    )
    if problem is not None:
        raise SliceFailed(problem)
    before = await ffmpeg.measure_clip(plain)
    if before is None:
        raise SliceFailed("A take could not be measured.")
    if before.momentary_max_lufs is None:
        return None
    gain = sound_kit_audio.level_gain(before.momentary_max_lufs, before.true_peak_dbtp)

    final = storage.new_temp_path(TAKE_EXT)
    temp_paths.append(final)
    problem = await ffmpeg.cut_clip(
        recording,
        final,
        hit.start_s,
        hit.end_s,
        gain_db=gain.gain_db,
        fade_in_s=sound_kit_audio.FADE_IN_S,
        fade_out_s=sound_kit_audio.FADE_OUT_S,
    )
    if problem is not None:
        raise SliceFailed(problem)
    after = await ffmpeg.measure_clip(final)
    if after is None:
        raise SliceFailed("A take could not be measured.")

    integrated = after.integrated_lufs if hit.duration_s >= INTEGRATED_MIN_S else None
    facts.update(
        {
            "source_peak_dbfs": _rounded(before.sample_peak_dbfs, 2),
            "wanted_gain_db": gain.wanted_db,
            "gain_db": gain.gain_db,
            "level_shortfall_db": round(gain.shortfall_db, 2),
            "level_limited_by": gain.limited_by,
            "level_lufs": _rounded(after.momentary_max_lufs, 2),
            "true_peak_dbtp": _rounded(after.true_peak_dbtp, 2),
            "integrated_lufs": _rounded(integrated, 2),
        }
    )
    stored = await storage.save_kit(await storage.describe_temp(final), TAKE_EXT)
    temp_paths.remove(final)
    return SoundKitTake(
        source_id=source_id,
        role=role.name,
        hit_index=index,
        path=stored.relative_path,
        start_s=hit.start_s,
        end_s=hit.end_s,
        duration_s=round(hit.duration_s, 4),
        peak_s=float(facts["peak_s"]),
        level_lufs=_rounded(after.momentary_max_lufs, 2),
        true_peak_dbtp=_rounded(after.true_peak_dbtp, 2),
        gain_db=gain.gain_db,
        integrated_lufs=_rounded(integrated, 2),
        check_result=sound_kit_checks.check(role, facts),
    )


def _rounded(value: float | None, digits: int) -> float | None:
    return None if value is None else round(value, digits)


async def _save(job_id: int, source_id: int, takes: list[SoundKitTake], *, hits: int) -> None:
    """Writes the takes, marks the source sliced and finishes the job in one transaction."""
    async with SessionLocal() as session:
        source = await session.get(SoundKitSource, source_id)
        if source is None:
            await session.rollback()
            _logger.warning("job %d: takes cut but the source %d is gone", job_id, source_id)
            return
        # A source is sliced once; takes of an earlier, unfinished attempt are never committed,
        # so this only guards against a second slicing of one source.
        await session.execute(delete(SoundKitTake).where(SoundKitTake.source_id == source_id))
        session.add_all(takes)
        source.sliced_at = utcnow()
        source.slice_error = None if takes else NO_HITS
        passed = sum(1 for take in takes if take.check_result.get("passed") is True)
        output = {"source_id": source_id, "hits": hits, "takes": len(takes), "passed": passed}
        if not await store.finish_job(session, job_id, output):
            await session.rollback()
            # Stored files are never deleted here.
            _logger.warning("job %d: takes cut but the job is gone", job_id)
            return
        await session.commit()
    _logger.info(
        "job %d: sound kit source %d sliced into %d takes (%d passed)",
        job_id,
        source_id,
        len(takes),
        passed,
    )


async def _fail(job_id: int, source_id: int | None, message: str) -> None:
    """Fails the job, and says why on the source."""
    async with SessionLocal() as session:
        if source_id is not None:
            source = await session.get(SoundKitSource, source_id)
            if source is not None:
                source.slice_error = message[: store.ERROR_MAX_CHARS]
        await store.fail_job(session, job_id, message)
