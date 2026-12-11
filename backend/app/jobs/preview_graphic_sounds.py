"""The `preview_graphic_sounds` job: the "with sounds" video of one traced graphic (SND-006,
`Graphic_sound_implementation_phases.md` §3.4, `services/graphic_sound_preview.py`).

The input is `{shot_graphic_id}` for a project's graphic attempt, or `{render_id}` for a
Graphics lab render. The graphic must have its video and its motion events.

1. Its events are planned into sounds from today's kit (`graphic_sound_plan`).
2. The kit takes the plan uses are decoded, and the cues become one effects track
   (`graphic_sound_track`), written as raw samples.
3. FFmpeg mixes the track onto the video through the effects lane's filters, with the lab run's
   voice when there is one (ducked under its words), and the result is checked: the same frames,
   and a sound track as long as the picture.
4. The video is stored next to the graphic's own, and the plan with it, in one transaction. A
   preview it replaces is deleted.

A preview that cannot be made puts the reason in `sounds_error`; the graphic is never touched.
A local job: nothing is paid for and no model is asked. A restart makes it again from the start.
"""

from __future__ import annotations

import logging
import time
from pathlib import Path
from typing import Any, Final

import anyio.to_thread
import numpy as np
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import LabGraphicRender, LabGraphicRun, ShotGraphic
from app.db.session import SessionLocal
from app.jobs import phase_writer, phases, store
from app.jobs.handlers import JobHandler
from app.jobs.render_story import RenderFailed, run_ffmpeg
from app.services import (
    av_lab_render,
    ffmpeg,
    graphic_sound_preview,
    graphic_sound_track,
    graphic_traces,
    graphics_lab,
    library_deletion,
    render_commands,
)
from app.services import story_render_plan as plan_constants
from app.services.graphic_sound_preview import PreviewContext, Row
from app.services.storage import Storage, StorageError, get_storage

_logger = logging.getLogger(__name__)

JOB_TYPE: Final = graphic_sound_preview.JOB_TYPE
# At most this many previews are made at once: each decodes takes and runs one FFmpeg mix.
CONCURRENCY: Final = 2
MIX_TIMEOUT_S: Final = 300.0
# The raw effects track's extension in the temp folder.
_RAW_EXT: Final = "f32"


class PreviewFailed(Exception):
    """The preview could not be made. The message is for the owner."""


class PreviewGraphicSoundsHandler(JobHandler):
    job_type = JOB_TYPE
    provider = "local"
    restart_rule = "start_again"

    async def concurrency_limit(self, session: AsyncSession) -> int:
        return CONCURRENCY

    async def start(self, job_id: int) -> None:
        storage = get_storage()
        temp_paths: list[Path] = []
        target: tuple[type[Row], int] | None = None
        try:
            async with SessionLocal() as session:
                job = await store.get_job(session, job_id)
                await session.commit()
            if job is None or job.status != "running":
                return
            target = _target_of(job.input)
            if target is None:
                raise PreviewFailed("The job names no graphic.")
            await _make(job_id, target, storage, temp_paths)
        except (PreviewFailed, RenderFailed, graphic_sound_track.TakeMissing) as exc:
            await _fail(job_id, target, str(exc))
        except StorageError as exc:
            await _fail(job_id, target, f"A file could not be stored: {exc}")
        finally:
            for path in temp_paths:
                storage.discard(path)


def _target_of(recorded: Any) -> tuple[type[Row], int] | None:
    value = recorded if isinstance(recorded, dict) else {}
    for key, model in (
        (graphic_sound_preview.SHOT_KEY, ShotGraphic),
        (graphic_sound_preview.LAB_KEY, LabGraphicRender),
    ):
        found = value.get(key)
        if isinstance(found, int) and not isinstance(found, bool):
            return model, found
    return None


class _Inputs:
    """What one preview is made from, read in one session."""

    def __init__(self) -> None:
        self.video = ""
        self.project_id: int | None = None
        self.events_version: int | None = None
        self.voice: str | None = None
        self.timing: Any = None
        self.frames = 0
        self.fps = 0


async def _make(
    job_id: int, target: tuple[type[Row], int], storage: Storage, temp_paths: list[Path]
) -> None:
    model, row_id = target
    started = time.monotonic()
    inputs = _Inputs()
    async with SessionLocal() as session:
        row = await session.get(model, row_id)
        if row is None:
            raise PreviewFailed("The graphic this job was made for is gone.")
        try:
            graphic_sound_preview.check_can_preview(row)
        except graphic_sound_preview.PreviewRefused as exc:
            raise PreviewFailed(str(exc)) from exc
        assert row.media_path is not None
        await phase_writer.note(job_id, phases.PLANNING_SOUNDS)
        resolved = await graphic_traces.resolved_of(session, row)
        now = await graphic_sound_preview.context(session)
        plan = graphic_sound_preview.plan_of(row, resolved, now)
        motion = row.motion_events if isinstance(row.motion_events, dict) else {}
        inputs.video = row.media_path
        inputs.events_version = row.events_version
        inputs.frames = int(motion.get("frames") or 0)
        inputs.fps = int(motion.get("fps") or 0)
        if isinstance(row, ShotGraphic):
            inputs.project_id = row.project_id
        else:
            run = await session.get(LabGraphicRun, row.run_id)
            if run is not None:
                inputs.voice = await graphics_lab.voice_audio_of(session, run)
                inputs.timing = run.timing
        await session.commit()
    if inputs.frames <= 0 or inputs.fps <= 0:
        raise PreviewFailed("The motion events do not say how long the graphic is.")
    length_s = inputs.frames / inputs.fps

    await phase_writer.note(job_id, phases.BUILDING_EFFECTS_TRACK)
    effects, low, peak = await _effects_track(plan, now, storage, temp_paths, length_s)

    await phase_writer.note(job_id, phases.MIXING_SOUND_PREVIEW)
    video = storage.get_path(inputs.video)
    voice = storage.get_path(inputs.voice) if inputs.voice is not None else None
    voice_gain = await _voice_gain(voice) if voice is not None else None
    # With no voice to sit under, the effects are raised to be heard (the preview only).
    effects_gain = graphic_sound_preview.listening_gain_db(peak) if voice is None else 0.0
    spans = graphic_sound_preview.duck_spans(inputs.timing, length_s) if voice is not None else []
    windows = plan_constants.duck_windows(spans, [], plan_constants.DUCK_MERGE_GAP_S)

    def bus_of(highpass_hz: float | None) -> list[str]:
        return render_commands.effects_bus_filters(
            windows,
            plan_constants.SOUND_EFFECT_DUCK_DB,
            plan_constants.SOUND_EFFECT_DUCK_RAMP_S,
            highpass_hz=highpass_hz,
            presence_hz=plan_constants.SOUND_EFFECT_PRESENCE_HZ,
            presence_width_oct=plan_constants.SOUND_EFFECT_PRESENCE_WIDTH_OCT,
            presence_db=plan_constants.SOUND_EFFECT_PRESENCE_DB,
        )

    final = storage.new_temp_path(graphic_sound_preview.PREVIEW_EXT)
    temp_paths.append(final)
    await run_ffmpeg(
        av_lab_render.sound_preview_args(
            video,
            effects,
            voice,
            final,
            length_s=length_s,
            effects_rate=graphic_sound_track.RATE,
            bus=bus_of(plan_constants.SOUND_EFFECT_HIGHPASS_HZ),
            voice_gain_db=voice_gain or 0.0,
            effects_gain_db=effects_gain,
            low=low,
            low_bus=bus_of(None),
        ),
        MIX_TIMEOUT_S,
        "mixing the sound preview",
    )
    await _check(final, video, length_s, inputs.fps)

    temp = await storage.describe_temp(final)
    if inputs.project_id is not None:
        stored = await storage.save(temp, inputs.project_id, graphic_sound_preview.PREVIEW_EXT)
    else:
        stored = await storage.save_lab(temp, graphic_sound_preview.PREVIEW_EXT)
    metrics = {
        "cues": len(plan.cues),
        "audible": plan.audible,
        "job_s": round(time.monotonic() - started, 3),
        "size_bytes": temp.size_bytes,
    }
    await _save(
        job_id,
        target,
        stored.relative_path,
        plan,
        now,
        inputs,
        voice_gain,
        effects_gain,
        metrics,
        storage,
    )


async def _effects_track(
    plan: Any,
    now: PreviewContext,
    storage: Storage,
    temp_paths: list[Path],
    length_s: float,
) -> tuple[Path, Path | None, float]:
    """The plan's cues as raw tracks in the temp folder (mono 32-bit float, little-endian): the
    one that goes through the whole effects bus, and the thumps' that skips its high-pass (None
    without thumps, SND-007), with the sample peak of the two together."""
    by_id = now.takes_by_id()
    needed = {
        cue.take_id: (by_id[cue.take_id].path, by_id[cue.take_id].peak_s)
        for cue in plan.cues
        if cue.take_id in by_id
    }
    takes = await graphic_sound_track.load_takes(storage, needed)
    total = int(round(length_s * graphic_sound_track.RATE))
    gain = graphic_sound_preview.base_gain_db(now.level_db)
    main, low = graphic_sound_track.split_low(plan.cues)

    async def built(cues: list[Any]) -> tuple[Path, Any]:
        track = await anyio.to_thread.run_sync(
            lambda: graphic_sound_track.build_track(
                cues, takes, total_samples=total, base_gain_db=gain
            )
        )
        path = storage.new_temp_path(_RAW_EXT)
        temp_paths.append(path)
        data = graphic_sound_track.raw_bytes(track)
        await anyio.to_thread.run_sync(lambda: _write_new(path, data))
        return path, track

    main_path, main_track = await built(main)
    low_path: Path | None = None
    together = main_track
    if low:
        low_path, low_track = await built(low)
        together = main_track + low_track
    peak = float(np.max(np.abs(together))) if len(together) else 0.0
    return main_path, low_path, peak


def _write_new(path: Path, data: bytes) -> None:
    with path.open("xb") as file:
        file.write(data)


async def _voice_gain(voice: Path) -> float:
    """The gain that brings the voice to the narration's level, as a story render does, at most
    `MAX_BOOST_DB` up. 0 when it cannot be measured."""
    levels = await ffmpeg.measure_clip(voice)
    if levels is None or levels.integrated_lufs is None:
        return 0.0
    gain = plan_constants.NARRATION_TARGET_LUFS - levels.integrated_lufs
    return round(min(gain, plan_constants.MAX_BOOST_DB), 2)


async def _check(path: Path, video: Path, length_s: float, fps: int) -> None:
    """The preview must have the video's frames and a sound track as long as the picture."""
    original = await ffmpeg.probe_video(video)
    probe = await ffmpeg.probe_video(path)
    if probe is None or probe.frame_count is None:
        raise PreviewFailed("The sound preview could not be read.")
    if original is not None and original.frame_count is not None:
        if probe.frame_count != original.frame_count:
            raise PreviewFailed(
                f"Mixing the sounds changed the video from {original.frame_count} to "
                f"{probe.frame_count} frames."
            )
    if probe.audio is None:
        raise PreviewFailed("The sound preview has no sound track.")
    length = probe.audio.duration_s
    if length is None or abs(length - length_s) > 1 / fps:
        raise PreviewFailed(
            f"The sound lasts {length} s in the preview; the graphic lasts {length_s:.3f} s."
        )


async def _save(
    job_id: int,
    target: tuple[type[Row], int],
    path: str,
    plan: Any,
    now: PreviewContext,
    inputs: _Inputs,
    voice_gain: float | None,
    effects_gain: float,
    metrics: dict[str, Any],
    storage: Storage,
) -> None:
    """Saves the preview and its plan on the graphic and finishes the job in one transaction,
    then deletes the preview it replaced."""
    model, row_id = target
    replaced: str | None = None
    async with SessionLocal() as session:
        row = await session.get(model, row_id)
        if row is None:
            await session.rollback()
            _logger.warning(
                "job %d: sound preview stored but the graphic is gone: %s", job_id, path
            )
            return
        replaced = row.sounds_path
        row.sounds_path = path
        row.sound_plan = graphic_sound_preview.stored_value(
            row,
            plan,
            now,
            events_version=inputs.events_version,
            video=inputs.video,
            voice=inputs.voice is not None,
            voice_gain_db=voice_gain,
            effects_gain_db=effects_gain,
        )
        row.sounds_error = None
        output = {"path": path, "metrics": metrics, **{_key(model): row_id}}
        if not await store.finish_job(session, job_id, output):
            await session.rollback()
            _logger.warning("job %d: sound preview stored but the job is gone: %s", job_id, path)
            return
        await session.commit()
    if replaced is not None and replaced != path:
        await _delete_replaced(replaced, storage)
    _logger.info(
        "job %d: sound preview of %s %d (%d cues, %d of its events audible)",
        job_id,
        model.__tablename__,
        row_id,
        metrics["cues"],
        metrics["audible"],
    )


def _key(model: type[Row]) -> str:
    if model is ShotGraphic:
        return graphic_sound_preview.SHOT_KEY
    return graphic_sound_preview.LAB_KEY


async def _delete_replaced(path: str, storage: Storage) -> None:
    """Deletes a replaced preview, unless another row still uses it."""
    try:
        async with SessionLocal() as session:
            in_use = await library_deletion.path_in_use(session, path)
        if not in_use:
            await storage.delete_media(path)
    except (StorageError, OSError):
        _logger.warning("an older sound preview %s could not be removed", path)


async def _fail(job_id: int, target: tuple[type[Row], int] | None, message: str) -> None:
    """Fails the job, and puts the reason in the graphic's `sounds_error`."""
    async with SessionLocal() as session:
        if target is not None:
            model, row_id = target
            row = await session.get(model, row_id)
            if row is not None:
                row.sounds_error = message[: store.ERROR_MAX_CHARS]
        await store.fail_job(session, job_id, message)
