"""The sound kit (SND-004): starting a generate batch, copying the app's graphic sounds, queueing
the slicing, the slicing job with real FFmpeg, keeping and dropping takes, the read function for
the plan, the state the screen shows, the routes, and keeping a used run from being deleted.

The GPU server is never called: a batch only creates its runs and jobs.
"""

from __future__ import annotations

import shutil
import typing
import wave
from typing import Any

import numpy as np
import pytest
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api import sound_kit as sound_kit_api
from app.db.models import (
    Job,
    LabMusicRun,
    SoundEffectTake,
    SoundKitSource,
    SoundKitTake,
)
from app.db.types import utcnow
from app.jobs import slice_sound_kit
from app.services import ffmpeg, lab_deletion, library_deletion, music_lab, sound_kit
from app.services import sound_kit_audio as audio
from app.services import sound_kit_roles as roles
from app.services.storage import Storage

pytestmark = pytest.mark.anyio

needs_ffmpeg = pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="FFmpeg is not installed")

RATE = 44100


async def _add(sessions: async_sessionmaker[AsyncSession], *rows: Any) -> None:
    async with sessions() as session:
        session.add_all(rows)
        await session.commit()


async def _all(sessions: async_sessionmaker[AsyncSession], model: Any) -> list[Any]:
    async with sessions() as session:
        found = await session.execute(select(model).order_by(model.id))
        return list(found.scalars())


async def _count(sessions: async_sessionmaker[AsyncSession], model: Any) -> int:
    async with sessions() as session:
        return int((await session.execute(select(func.count()).select_from(model))).scalar_one())


def _run(**fields: Any) -> LabMusicRun:
    values: dict[str, Any] = {
        "group_key": "kit:test",
        "kind": "sfx",
        "model": "stable-audio-3",
        "endpoint": "/v1/stable-audio3/audio/generate",
        "brief": {},
        "fields": {},
        "params": {},
    }
    return LabMusicRun(**(values | fields))


def _source(**fields: Any) -> SoundKitSource:
    values: dict[str, Any] = {"role": "pop", "origin": "generated", "batch_key": "b"}
    return SoundKitSource(**(values | fields))


def _take(source_id: int, **fields: Any) -> SoundKitTake:
    values: dict[str, Any] = {
        "source_id": source_id,
        "role": "pop",
        "hit_index": 0,
        "path": "kit/" + "a" * 32 + ".flac",
        "start_s": 0.0,
        "end_s": 0.2,
        "duration_s": 0.2,
        "peak_s": 0.01,
        "gain_db": 0.0,
        "level_lufs": -26.0,
        "check_result": {"passed": True, "problems": [], "facts": {}},
    }
    return SoundKitTake(**(values | fields))


def _burst(seconds: float, amp: float, freq: float) -> np.ndarray:
    t = np.arange(round(seconds * RATE)) / RATE
    return amp * np.sin(2 * np.pi * freq * t) * np.exp(-30.0 * t)


def _hits_signal(amps: list[float]) -> np.ndarray:
    """Hits of different loudness, 0.6 s apart, with silence between them."""
    signal = np.zeros(round((0.6 * len(amps) + 0.6) * RATE))
    for index, amp in enumerate(amps):
        burst = _burst(0.4, amp, 900.0 + 150 * index)
        start = round((0.3 + 0.6 * index) * RATE)
        signal[start : start + len(burst)] += burst
    return signal


async def _recording(storage: Storage, signal: np.ndarray) -> str:
    """Stores `signal` as a lab recording (a 16-bit WAV) and returns its path."""
    path = storage.new_temp_path("wav")
    pcm = (np.clip(signal, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(pcm.tobytes())
    stored = await storage.save_lab(await storage.describe_temp(path), "wav")
    return stored.relative_path


async def _running_job(sessions: async_sessionmaker[AsyncSession], source_id: int) -> int:
    job = Job(
        type=sound_kit.SLICE_JOB, status="running", provider="local", input={"source_id": source_id}
    )
    await _add(sessions, job)
    return job.id


@pytest.fixture
def gpu_ready(monkeypatch: pytest.MonkeyPatch) -> None:
    """The GPU server's API has the Stable Audio 3 endpoint; no partition is set."""

    async def partition(session: AsyncSession, model: str) -> str:
        return ""

    monkeypatch.setattr(music_lab, "generation_partition", partition)


# --- generate -----------------------------------------------------------------------------


async def test_a_batch_starts_one_run_and_source_per_call(
    sessions: async_sessionmaker[AsyncSession], gpu_ready: None
) -> None:
    async with sessions() as session:
        made = await sound_kit.start_batch(
            session, role="pop", prompt="soft UI pop", calls=3, seconds=8, energy="soft"
        )
    assert len(made) == 3

    sources = await _all(sessions, SoundKitSource)
    runs = {run.id: run for run in await _all(sessions, LabMusicRun)}
    jobs = {job.id: job for job in await _all(sessions, Job)}
    assert len(sources) == len(runs) == len(jobs) == 3
    assert len({source.batch_key for source in sources}) == 1
    for source in sources:
        run = runs[source.lab_run_id]
        job = jobs[run.job_id]
        assert source.role == "pop" and source.origin == "generated" and source.energy == "soft"
        assert source.prompt == "TrackType: SFX. soft UI pop"
        assert source.requested_s == 8.0
        assert run.group_key == f"kit:{source.batch_key}" and run.kind == "sfx"
        assert job.type == "lab_music" and job.provider == "gpu" and job.project_id is None
        # The seed and the prompt of each call are recorded and are what is sent.
        assert job.input["request"] == {
            "seed": source.seed,
            "prompt": source.prompt,
            "duration": 8.0,
        }
    assert len({source.seed for source in sources}) == 3


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"calls": 9}, "One batch makes from 1 to 8 calls."),
        ({"calls": 0}, "One batch makes from 1 to 8 calls."),
        ({"role": "boom"}, "Choose one of the kit's roles."),
        ({"seconds": 0.1}, "The length of each file must be from 0.5 to 285 s."),
        ({"prompt": "  "}, "Describe the sound first."),
        ({"prompt": "TrackType: SFX."}, "Describe the sound first."),
        ({"energy": "loud"}, "The energy is soft, medium or bold."),
    ],
)
async def test_a_bad_batch_starts_nothing(
    sessions: async_sessionmaker[AsyncSession],
    gpu_ready: None,
    changes: dict[str, Any],
    message: str,
) -> None:
    request: dict[str, Any] = {"role": "tick", "prompt": "tiny tick", "calls": 2, "seconds": 6.0}
    async with sessions() as session:
        with pytest.raises(sound_kit.SoundKitError, match=message):
            await sound_kit.start_batch(session, **(request | changes))
    assert await _count(sessions, SoundKitSource) == 0
    assert await _count(sessions, Job) == 0


async def test_the_prompt_prefix_is_not_doubled() -> None:
    assert roles.full_prompt("TrackType: SFX. a pop") == "TrackType: SFX. a pop"
    assert roles.full_prompt("  a   pop ") == "TrackType: SFX. a pop"


# --- copy the app's own -------------------------------------------------------------------


def _effect(run_id: int | None, **fields: Any) -> SoundEffectTake:
    values: dict[str, Any] = {
        "project_id": 7,
        "role": "graphic",
        "round": 1,
        "lab_run_id": run_id,
        "seed": 11,
        "fields": {"prompt": "TrackType: SFX. a whoosh", "duration": 1.0},
        "requested_s": 1.0,
        "check_result": {"passed": True, "problems": [], "facts": {}},
    }
    return SoundEffectTake(**(values | fields))


async def test_passed_graphic_sounds_are_copied_once(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    runs = [_run(path=f"lab/{index:032x}.flac") for index in range(5)] + [_run()]
    await _add(sessions, *runs)
    await _add(
        sessions,
        _effect(runs[0].id),  # copied
        _effect(runs[1].id, rejected_at=utcnow()),  # rejected
        _effect(runs[2].id, check_result={"passed": False, "problems": ["x"], "facts": {}}),
        _effect(runs[3].id, role="evidence"),  # not a graphic sound
        _effect(runs[5].id),  # no audio yet
    )
    async with sessions() as session:
        assert await sound_kit.copy_app_takes(session) == 1
    async with sessions() as session:
        assert await sound_kit.copy_app_takes(session) == 0

    (source,) = await _all(sessions, SoundKitSource)
    assert source.role == "swish" and source.origin == "app"
    assert source.lab_run_id == runs[0].id
    assert source.prompt == "TrackType: SFX. a whoosh" and source.seed == 11
    (job,) = await _all(sessions, Job)
    assert job.type == sound_kit.SLICE_JOB and job.input == {"source_id": source.id}
    assert source.slice_job_id == job.id


# --- queueing the slicing -----------------------------------------------------------------


async def test_a_stored_recording_queues_its_slicing_once(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    run = _run(path="lab/" + "c" * 32 + ".flac")
    other = _run(path="lab/" + "d" * 32 + ".flac")
    await _add(sessions, run, other)
    source = _source(lab_run_id=run.id)
    await _add(sessions, source)

    assert await sound_kit.on_audio_stored(other.id) is False  # not a kit recording
    assert await sound_kit.on_audio_stored(run.id) is True
    await sound_kit.on_audio_stored(run.id)  # a second call finds the queued job
    jobs = await _all(sessions, Job)
    assert [job.type for job in jobs] == [sound_kit.SLICE_JOB]


async def test_settle_queues_a_slicing_that_never_started(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    stored, waiting = _run(path="lab/" + "e" * 32 + ".flac"), _run()
    await _add(sessions, stored, waiting)
    await _add(sessions, _source(lab_run_id=stored.id), _source(lab_run_id=waiting.id))
    async with sessions() as session:
        assert await sound_kit.settle(session) == 1
    async with sessions() as session:
        assert await sound_kit.settle(session) == 0


# --- the slicing job ----------------------------------------------------------------------


@needs_ffmpeg
async def test_the_slice_job_cuts_levels_and_checks_each_hit(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    amps = [0.05, 0.15, 0.3, 0.5]
    run = _run(path=await _recording(storage, _hits_signal(amps)))
    await _add(sessions, run)
    source = _source(lab_run_id=run.id)
    await _add(sessions, source)
    job_id = await _running_job(sessions, source.id)

    await slice_sound_kit.SliceSoundKitHandler().start(job_id)

    async with sessions() as session:
        job = await session.get(Job, job_id)
        saved = await session.get(SoundKitSource, source.id)
    assert job is not None and job.status == "succeeded", job and job.error
    assert job.output == {"source_id": source.id, "hits": 4, "takes": 4, "passed": 4}
    assert saved is not None and saved.sliced_at is not None and saved.slice_error is None

    takes = await _all(sessions, SoundKitTake)
    assert [take.hit_index for take in takes] == [0, 1, 2, 3]
    levels: list[float] = []
    for take in takes:
        assert take.path.startswith("kit/") and take.state == "candidate"
        assert take.role == "pop"
        assert take.check_result["passed"] is True, take.check_result["problems"]
        assert take.peak_s < 0.03
        measured = await ffmpeg.measure_clip(storage.get_path(take.path))
        assert measured is not None and measured.momentary_max_lufs is not None
        levels.append(measured.momentary_max_lufs)
    # The louder the hit, the less it was raised.
    gains = [take.gain_db for take in takes]
    assert gains == sorted(gains, reverse=True)
    # Kept takes of one role play at matched loudness: within 1 dB, at the kit level.
    assert max(levels) - min(levels) <= 1.0
    assert all(abs(level - audio.KIT_LEVEL_LUFS) <= 0.5 for level in levels)


@needs_ffmpeg
async def test_a_silent_recording_gives_no_takes(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    run = _run(path=await _recording(storage, np.zeros(RATE)))
    await _add(sessions, run)
    source = _source(lab_run_id=run.id)
    await _add(sessions, source)
    job_id = await _running_job(sessions, source.id)

    await slice_sound_kit.SliceSoundKitHandler().start(job_id)

    async with sessions() as session:
        job = await session.get(Job, job_id)
        saved = await session.get(SoundKitSource, source.id)
    assert job is not None and job.status == "succeeded"
    assert saved is not None and saved.slice_error == slice_sound_kit.NO_HITS
    assert await _count(sessions, SoundKitTake) == 0


async def test_a_source_without_its_recording_fails(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    run = _run()  # never recorded
    await _add(sessions, run)
    source = _source(lab_run_id=run.id)
    await _add(sessions, source)
    job_id = await _running_job(sessions, source.id)

    await slice_sound_kit.SliceSoundKitHandler().start(job_id)

    async with sessions() as session:
        job = await session.get(Job, job_id)
        saved = await session.get(SoundKitSource, source.id)
    assert job is not None and job.status == "failed"
    assert saved is not None and saved.slice_error == "The source has no recording."


# --- curating and reading -----------------------------------------------------------------


async def test_takes_are_kept_and_put_back(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    source = _source(energy="bold")
    await _add(sessions, source)
    first, second, third = _take(source.id), _take(source.id, hit_index=1), _take(source.id)
    other_role = _take(source.id, role="tick")
    await _add(sessions, first, second, third, other_role)

    async with sessions() as session:
        await sound_kit.set_state(session, second.id, "kept")
        await sound_kit.set_state(session, first.id, "kept")
        await sound_kit.set_state(session, third.id, "candidate")
        await sound_kit.set_state(session, other_role.id, "kept")
        kept = await sound_kit.kept_takes(session, "pop")
    assert [take.id for take in kept] == [first.id, second.id]
    assert kept[0].energy == "bold" and kept[0].peak_s == 0.01 and kept[0].length_s == 0.2

    async with sessions() as session:
        put_back = await sound_kit.set_state(session, first.id, "candidate")
        assert put_back.state == "candidate" and put_back.state_at is not None
        assert [take.id for take in await sound_kit.kept_takes(session, "pop")] == [second.id]
        for refused in ("maybe", "dropped"):
            with pytest.raises(sound_kit.SoundKitError):
                await sound_kit.set_state(session, first.id, refused)
        with pytest.raises(sound_kit.SoundKitNotFound):
            await sound_kit.set_state(session, 999, "kept")


async def _kit_file(storage: Storage) -> str:
    path = storage.new_temp_path("flac")
    path.write_bytes(b"fLaC")
    stored = await storage.save_kit(await storage.describe_temp(path), "flac")
    return stored.relative_path


async def test_dropping_a_take_deletes_it_and_its_file(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    source = _source()
    await _add(sessions, source)
    own_path, shared_path = await _kit_file(storage), await _kit_file(storage)
    dropped = _take(source.id, path=own_path, state="kept")
    sharing = _take(source.id, path=shared_path)
    other = _take(source.id, path=shared_path, hit_index=1)
    await _add(sessions, dropped, sharing, other)

    async with sessions() as session:
        await sound_kit.delete_take(session, storage, dropped.id)
        await sound_kit.delete_take(session, storage, sharing.id)
        with pytest.raises(sound_kit.SoundKitNotFound):
            await sound_kit.delete_take(session, storage, dropped.id)
        assert await sound_kit.kept_takes(session, "pop") == []

    assert [take.id for take in await _all(sessions, SoundKitTake)] == [other.id]
    assert await _count(sessions, SoundKitSource) == 1
    assert not storage.get_path(own_path).exists()
    # A file another take still names stays.
    assert storage.get_path(shared_path).exists()


async def test_the_state_says_where_each_source_stands(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    running = Job(type="lab_music", status="running", provider="gpu", input={})
    failed = Job(type="lab_music", status="failed", provider="gpu", input={}, error="GPU down.")
    slicing = Job(type=sound_kit.SLICE_JOB, status="queued", provider="local", input={})
    await _add(sessions, running, failed, slicing)
    generating_run, failed_run = _run(job_id=running.id), _run(job_id=failed.id)
    stored = [_run(path=f"lab/{index:032x}.flac") for index in range(3)]
    await _add(sessions, generating_run, failed_run, *stored)
    generating = _source(lab_run_id=generating_run.id)
    gone = _source(lab_run_id=failed_run.id)
    waiting = _source(lab_run_id=stored[0].id)
    being_sliced = _source(lab_run_id=stored[1].id, slice_job_id=slicing.id)
    done = _source(lab_run_id=stored[2].id, sliced_at=utcnow())
    await _add(sessions, generating, gone, waiting, being_sliced, done)
    await _add(sessions, _take(done.id, state="kept"), _take(done.id))

    async with sessions() as session:
        current = await sound_kit.state(session)
    status = {view.source.id: (view.status, view.problem) for view in current.sources}
    assert status == {
        generating.id: ("generating", None),
        gone.id: ("failed", "GPU down."),
        waiting.id: ("waiting", None),
        being_sliced.id: ("slicing", None),
        done.id: ("done", None),
    }
    assert current.active is True
    pop = next(view for view in current.roles if view.role.name == "pop")
    assert (pop.kept, pop.candidates, pop.dropped) == (1, 1, 0)
    assert pop.target_met is False
    assert [view.role.name for view in current.roles] == list(roles.NAMES)


# --- the routes ---------------------------------------------------------------------------


def test_the_api_names_the_kits_roles() -> None:
    assert typing.get_args(sound_kit_api.Role) == roles.NAMES


async def test_the_routes(
    sessions: async_sessionmaker[AsyncSession], storage: Storage, gpu_ready: None
) -> None:
    source = _source()
    await _add(sessions, source)
    take = _take(source.id)
    await _add(sessions, take)

    async with sessions() as session:
        answer = await sound_kit_api.get_sound_kit(session)
    assert [role.name for role in answer.roles] == list(roles.NAMES)
    assert answer.takes[0].url == "/media/" + take.path
    assert answer.max_calls_per_batch == sound_kit.MAX_CALLS_PER_BATCH
    assert answer.kit_level_lufs == audio.KIT_LEVEL_LUFS

    async with sessions() as session:
        await sound_kit_api.set_sound_kit_take_state(
            take.id, sound_kit_api.KitTakeStateIn(state="kept"), session
        )
        with pytest.raises(HTTPException) as missing:
            await sound_kit_api.set_sound_kit_take_state(
                999, sound_kit_api.KitTakeStateIn(state="kept"), session
            )
    assert missing.value.status_code == 404

    async with sessions() as session:
        await sound_kit_api.delete_sound_kit_take(take.id, session, storage)
        with pytest.raises(HTTPException) as gone:
            await sound_kit_api.delete_sound_kit_take(take.id, session, storage)
    assert gone.value.status_code == 404
    assert await _count(sessions, SoundKitTake) == 0

    request = sound_kit_api.KitBatchIn(role="ding", prompt="a ding", calls=2, seconds=0.2)
    async with sessions() as session:
        with pytest.raises(HTTPException) as refused:
            await sound_kit_api.start_sound_kit_batch(request, session)
    assert refused.value.status_code == 422

    request = sound_kit_api.KitBatchIn(role="ding", prompt="a ding", calls=2, seconds=10)
    async with sessions() as session:
        started = await sound_kit_api.start_sound_kit_batch(request, session)
    assert started.calls == 2 and len(started.source_ids) == 2


# --- deletion -----------------------------------------------------------------------------


async def test_a_run_the_kit_uses_is_not_deleted(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    run = _run(path="lab/" + "f" * 32 + ".flac")
    await _add(sessions, run)
    source = _source(lab_run_id=run.id)
    await _add(sessions, source)
    take = _take(source.id)
    await _add(sessions, take)
    async with sessions() as session:
        found = await lab_deletion._inspect_music_run(session, run.id)
        assert f"Sound kit source {source.id}" in found.used_by
        # A take's file counts as used, so nothing else deletes it.
        assert await library_deletion.path_in_use(session, take.path)
