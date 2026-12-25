"""The sound preview of a graphic (SND-006, `services/graphic_sound_preview.py` and
`jobs/preview_graphic_sounds.py`): when it is queued, the job end to end with real FFmpeg (a lab
render with a voice, a project's graphic without one), what it stores, when it is out of date,
and the routes.
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from typing import Any

import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api import graphics_lab as graphics_lab_api
from app.api import shot_graphics as shot_graphics_api
from app.db.models import (
    Job,
    LabGraphicRender,
    LabGraphicRun,
    LabVoiceRun,
    Project,
    ShotGraphic,
    SoundKitSource,
    SoundKitTake,
)
from app.jobs import preview_graphic_sounds
from app.services import (
    ffmpeg,
    graphic_motion_events,
    graphic_sound_plan,
    graphic_sound_preview,
    sound_kit,
)
from app.services.storage import Storage

pytestmark = pytest.mark.anyio
needs_ffmpeg = pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="needs ffmpeg")

WIDTH, HEIGHT, FPS, FRAMES = 320, 180, 24, 48
RESOLVED: dict[str, Any] = {
    "width": WIDTH,
    "height": HEIGHT,
    "fps": FPS,
    "frames": FRAMES,
    "beats": {"b1": {"frame": 12}},
}
INPUT: dict[str, Any] = {"code": "export default () => null;", "stage": 1}


def _event(kind: str, sync: int, sig: float = 0.05, label: str = "card") -> dict[str, Any]:
    return {
        "kind": kind,
        "family": graphic_motion_events.FAMILIES[kind],
        "sync": sync,
        "start": sync,
        "end": sync,
        "box": [10, 10, 100, 60],
        "sig": sig,
        "label": label,
        "path": f"/div0/{label}",
        "facts": {},
        "loop": False,
        "beat": None,
        "group": None,
        "group_index": None,
        "children": 0,
        "merged": 0,
    }


MOTION: dict[str, Any] = {
    "fps": FPS,
    "frames": FRAMES,
    "width": WIDTH,
    "height": HEIGHT,
    "events": [_event("pop", 12), _event("exit", 30), _event("fade", 36, sig=0.01, label="label")],
}


def _ffmpeg(*args: str) -> None:
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", *args], check=True)


def _video(storage: Storage, folder: str) -> str:
    """A silent video of FRAMES frames, stored as `folder`'s media."""
    path = storage.get_path("lab/" + "0" * 32 + ".x").parent.parent / folder / ("b" * 32 + ".mp4")
    path.parent.mkdir(parents=True, exist_ok=True)
    _ffmpeg(
        "-f",
        "lavfi",
        "-i",
        f"testsrc=size={WIDTH}x{HEIGHT}:rate={FPS}",
        "-frames:v",
        str(FRAMES),
        "-pix_fmt",
        "yuv420p",
        str(path),
    )
    return f"{folder}/{path.name}"


def _sound(storage: Storage, relative: str, source: str, seconds: float) -> str:
    path = storage.get_path("lab/" + "0" * 32 + ".x").parent.parent / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    _ffmpeg("-f", "lavfi", "-i", source, "-t", str(seconds), str(path))
    return relative


async def _add(sessions: async_sessionmaker[AsyncSession], *rows: Any) -> None:
    async with sessions() as session:
        session.add_all(rows)
        await session.commit()


async def _kit(
    sessions: async_sessionmaker[AsyncSession], storage: Storage, roles: tuple[str, ...]
) -> None:
    """Two kept takes of each role: short decaying tones in real FLAC files."""
    for role in roles:
        source = SoundKitSource(role=role, origin="generated", batch_key="b")
        await _add(sessions, source)
        for index in range(2):
            name = f"{role}{index}".encode().hex().ljust(32, "0")[:32]
            path = _sound(
                storage,
                f"kit/{name}.flac",
                f"sine=frequency={400 + 100 * index}:sample_rate=44100,volume=0.3",
                0.3,
            )
            take = SoundKitTake(
                source_id=source.id,
                role=role,
                state="kept",
                hit_index=index,
                path=path,
                start_s=0.0,
                end_s=0.3,
                duration_s=0.3,
                peak_s=0.01,
                gain_db=0.0,
                level_lufs=-26.0,
                check_result={"passed": True, "problems": [], "facts": {}},
            )
            await _add(sessions, take)


def _shot(**fields: Any) -> ShotGraphic:
    values: dict[str, Any] = {
        "project_id": 1,
        "scene_id": "s1",
        "shot_id": "sh1",
        "brief_id": 1,
        "engine": "generated_component",
        "attempt": 1,
        "input": INPUT,
        "inputs": {"resolved": RESOLVED},
        "media_path": "1/" + "a" * 32 + ".mp4",
        "trace_path": "1/" + "c" * 32 + ".gz",
        "motion_events": MOTION,
        "events_version": graphic_motion_events.EVENTS_VERSION,
    }
    values.update(fields)
    return ShotGraphic(**values)


async def _lab_render(
    sessions: async_sessionmaker[AsyncSession], storage: Storage, *, voice: bool
) -> LabGraphicRender:
    speech_id: int | None = None
    if voice:
        path = _sound(storage, "lab/" + "d" * 32 + ".wav", "sine=frequency=220", 2.0)
        speech = LabVoiceRun(mode="direction", text="A line.", params={}, path=path)
        await _add(sessions, speech)
        speech_id = speech.id
    run = LabGraphicRun(
        line_text="A line.",
        orientation="landscape",
        resolved=RESOLVED,
        speech_run_id=speech_id,
        timing={"duration_s": 2.0, "words": [{"text": "A", "start": 0.2, "end": 0.6}]},
    )
    await _add(sessions, run)
    render = LabGraphicRender(
        run_id=run.id,
        engine="generated_component",
        attempt=1,
        input=INPUT,
        media_path=_video(storage, "lab"),
        trace_path="lab/" + "c" * 32 + ".gz",
        motion_events=MOTION,
        events_version=graphic_motion_events.EVENTS_VERSION,
    )
    await _add(sessions, render)
    return render


async def _run(sessions: async_sessionmaker[AsyncSession], input: dict[str, Any]) -> Job:
    job = Job(type=graphic_sound_preview.JOB_TYPE, status="running", provider="local", input=input)
    await _add(sessions, job)
    await preview_graphic_sounds.PreviewGraphicSoundsHandler().start(job.id)
    async with sessions() as session:
        done = await session.get(Job, job.id)
    assert done is not None
    return done


# --- Pure helpers ------------------------------------------------------------------------------


def test_the_seed_is_the_projects_for_an_attempt_and_the_renders_for_the_lab() -> None:
    assert graphic_sound_preview.seed_of(_shot(id=1)) == graphic_sound_preview.seed_of(_shot(id=2))
    assert graphic_sound_preview.seed_of(_shot(project_id=1)) != graphic_sound_preview.seed_of(
        _shot(project_id=2)
    )
    first = LabGraphicRender(id=1, run_id=1, engine="generated_component", attempt=1)
    second = LabGraphicRender(id=2, run_id=1, engine="generated_component", attempt=2)
    assert graphic_sound_preview.seed_of(first) != graphic_sound_preview.seed_of(second)


def test_the_listening_gain_raises_quiet_effects_only() -> None:
    assert graphic_sound_preview.listening_gain_db(10 ** (-15 / 20)) == pytest.approx(12.0)
    assert graphic_sound_preview.listening_gain_db(0.0001) == (
        graphic_sound_preview.LISTENING_MAX_GAIN_DB
    )
    assert graphic_sound_preview.listening_gain_db(1.0) == 0.0
    assert graphic_sound_preview.listening_gain_db(0.0) == 0.0


def test_duck_spans_come_from_the_words_or_the_whole_voice() -> None:
    timing = {"duration_s": 3.0, "words": [{"start": 0.5, "end": 1.0}, {"start": 1.2, "end": 9}]}
    assert graphic_sound_preview.duck_spans(timing, 2.0) == [(0.5, 1.0), (1.2, 2.0)]
    assert graphic_sound_preview.duck_spans({"duration_s": 3.0, "words": []}, 2.0) == [(0.0, 2.0)]
    assert graphic_sound_preview.duck_spans(None, 2.0) == []


def test_the_kit_signature_changes_with_the_kept_takes() -> None:
    take = sound_kit.KitTake(
        id=1, role="pop", path="kit/x", length_s=0.2, peak_s=0.0, level_lufs=None, energy=None
    )
    other = sound_kit.KitTake(
        id=2, role="pop", path="kit/y", length_s=0.2, peak_s=0.0, level_lufs=None, energy=None
    )
    one = graphic_sound_preview.kit_signature({"pop": [take]})
    two = graphic_sound_preview.kit_signature({"pop": [take, other]})
    assert one != two
    assert one == graphic_sound_preview.kit_signature({"pop": [take]})


def _context(signature: str = "k", level: int = -14) -> graphic_sound_preview.PreviewContext:
    return graphic_sound_preview.PreviewContext(kit={}, kit_signature=signature, level_db=level)


def test_a_preview_says_why_it_is_out_of_date() -> None:
    stored = {
        "plan_version": graphic_sound_plan.PLAN_VERSION,
        "mix_version": graphic_sound_preview.MIX_VERSION,
        "events_version": graphic_motion_events.EVENTS_VERSION,
        "video": "1/" + "a" * 32 + ".mp4",
        "kit": "k",
        "level_db": -14,
    }
    row = _shot(sounds_path="1/" + "e" * 32 + ".mp4", sound_plan=stored)
    assert graphic_sound_preview.preview_state(row, _context()).current
    cases = [
        (_shot(sounds_path=row.sounds_path, sound_plan={**stored, "plan_version": 0}), "rules"),
        # Made before the thumps skipped the high-pass (SND-007): no mix_version.
        (
            _shot(
                sounds_path=row.sounds_path,
                sound_plan={k: v for k, v in stored.items() if k != "mix_version"},
            ),
            "mix",
        ),
        (_shot(sounds_path=row.sounds_path, sound_plan=stored, events_version=0), "events"),
        (_shot(sounds_path=row.sounds_path, sound_plan=stored, media_path="1/x.mp4"), "drawn"),
    ]
    for stale, word in cases:
        state = graphic_sound_preview.preview_state(stale, _context())
        assert not state.current and word in (state.stale_reason or "")
    kit = graphic_sound_preview.preview_state(row, _context(signature="other"))
    assert not kit.current and "kit" in (kit.stale_reason or "")
    level = graphic_sound_preview.preview_state(row, _context(level=-10))
    assert not level.current and "level" in (level.stale_reason or "")
    none = graphic_sound_preview.preview_state(_shot(), _context())
    assert not none.current and none.stale_reason is None


# --- When a preview is queued ------------------------------------------------------------------


async def test_a_preview_is_queued_for_a_graphic_with_events_only(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    with_events = _shot()
    failed = _shot(attempt=2, motion_events={"error": "No."})
    untraced = _shot(attempt=3, trace_path=None, motion_events=None, events_version=None)
    await _add(sessions, with_events, failed, untraced)
    async with sessions() as session:
        rows = [await session.get(ShotGraphic, row.id) for row in (with_events, failed, untraced)]
        jobs = [await graphic_sound_preview.queue_preview(session, row) for row in rows if row]
        again = await graphic_sound_preview.queue_preview(session, rows[0])  # type: ignore[arg-type]
        await session.commit()
    assert jobs[0] is not None and jobs[1] is None and jobs[2] is None
    # Two asks for one graphic make one job.
    assert again is not None and again.id == jobs[0].id
    assert jobs[0].input == {"shot_graphic_id": with_events.id} and jobs[0].project_id == 1


async def test_the_trace_job_queues_the_preview_after_its_events(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    from app.jobs import trace_shot_graphic

    row = _shot(trace_path=None, motion_events=None, events_version=None)
    await _add(sessions, row)
    job = Job(type="trace_shot_graphic", status="running", provider="local", input={})
    await _add(sessions, job)
    await trace_shot_graphic._save(  # noqa: SLF001 - the save is what queues it
        job.id,
        row.id,
        "1/" + "c" * 32 + ".gz",
        {"frames": 1, "elements_max": 1, "size_bytes": 1},
        MOTION,
    )
    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
        queued = (
            (await session.execute(select(Job).where(Job.type == graphic_sound_preview.JOB_TYPE)))
            .scalars()
            .all()
        )
    assert saved is not None and len(queued) == 1 and saved.sounds_job_id == queued[0].id


# --- The job -----------------------------------------------------------------------------------


@needs_ffmpeg
async def test_a_lab_preview_has_the_voice_and_the_planned_sounds(
    sessions: async_sessionmaker[AsyncSession], storage: Storage, tmp_path: Path
) -> None:
    await _kit(sessions, storage, ("pop", "tick"))
    render = await _lab_render(sessions, storage, voice=True)

    job = await _run(sessions, {"render_id": render.id})

    assert job.status == "succeeded", job.error
    async with sessions() as session:
        saved = await session.get(LabGraphicRender, render.id)
    assert saved is not None and saved.sounds_path is not None
    assert saved.sounds_path.startswith("lab/") and saved.sounds_error is None
    probe = await ffmpeg.probe_video(storage.get_path(saved.sounds_path))
    assert probe is not None and probe.frame_count == FRAMES and probe.audio is not None
    assert abs((probe.audio.duration_s or 0) - FRAMES / FPS) <= 1 / FPS
    plan = saved.sound_plan
    assert plan["voice"] is True and plan["effects_gain_db"] == 0.0
    assert plan["video"] == saved.media_path
    assert plan["events_version"] == graphic_motion_events.EVENTS_VERSION
    # The pop sounds, the exit is silent, the fade is too small for a tick.
    reasons = [d["reason"] for d in plan["decisions"]]
    assert reasons == [None, "silent_kind", "small"]
    assert plan["decisions"][0]["beat"] == "b1"
    assert list((tmp_path / "tmp").iterdir()) == []

    # The route gives the plan and says the preview is current.
    async with sessions() as session:
        out = await graphics_lab_api.render_events(render.id, session)
    assert out.sounds.url is not None and out.sounds.current
    assert out.sounds.audible == 1 and out.sounds.voice
    assert [d.reason for d in out.sounds.decisions] == reasons


@needs_ffmpeg
async def test_a_project_preview_has_no_voice_and_is_raised_to_be_heard(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    await _kit(sessions, storage, ("pop",))
    row = _shot(media_path=_video(storage, "1"))
    await _add(sessions, row)

    first = await _run(sessions, {"shot_graphic_id": row.id})
    assert first.status == "succeeded", first.error
    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
    assert saved is not None and saved.sounds_path is not None
    assert saved.sounds_path.startswith("1/")
    assert saved.sound_plan["voice"] is False and saved.sound_plan["effects_gain_db"] > 0
    first_path = saved.sounds_path

    # Made again, it replaces the first and deletes its file. The same plan sounds the same.
    second = await _run(sessions, {"shot_graphic_id": row.id})
    assert second.status == "succeeded", second.error
    async with sessions() as session:
        again = await session.get(ShotGraphic, row.id)
    assert again is not None and again.sounds_path != first_path
    assert not storage.get_path(first_path).exists()
    assert again.sound_plan["cues"] == saved.sound_plan["cues"]


@needs_ffmpeg
async def test_a_preview_goes_out_of_date_when_the_kit_changes(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    await _kit(sessions, storage, ("pop",))
    row = _shot(media_path=_video(storage, "1"))
    await _add(sessions, row)
    assert (await _run(sessions, {"shot_graphic_id": row.id})).status == "succeeded"
    await _kit(sessions, storage, ("tick",))
    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
        assert saved is not None
        now = await graphic_sound_preview.context(session)
    state = graphic_sound_preview.preview_state(saved, now)
    assert not state.current and "kit" in (state.stale_reason or "")


async def test_a_preview_that_cannot_be_made_is_recorded(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    # A kept take whose file is gone.
    source = SoundKitSource(role="pop", origin="generated", batch_key="b")
    await _add(sessions, source)
    take = SoundKitTake(
        source_id=source.id,
        role="pop",
        state="kept",
        hit_index=0,
        path="kit/" + "f" * 32 + ".flac",
        start_s=0.0,
        end_s=0.2,
        duration_s=0.2,
        peak_s=0.01,
        gain_db=0.0,
        check_result={},
    )
    row = _shot()
    await _add(sessions, take, row)

    job = await _run(sessions, {"shot_graphic_id": row.id})

    assert job.status == "failed" and "gone" in (job.error or "")
    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
    assert saved is not None and saved.sounds_error and saved.sounds_path is None
    # The graphic itself is untouched.
    assert saved.media_path == row.media_path and saved.last_error is None


# --- The routes --------------------------------------------------------------------------------


async def test_the_routes_refuse_a_graphic_without_events(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    project = Project(
        name="P",
        orientation="landscape",
        gen_width=1280,
        gen_height=720,
        out_width=1920,
        out_height=1080,
    )
    await _add(sessions, project)
    row = _shot(project_id=project.id, motion_events=None, events_version=None)
    render = LabGraphicRender(
        run_id=1, engine="generated_component", attempt=1, media_path="lab/x.mp4"
    )
    await _add(sessions, row, render)
    async with sessions() as session:
        with pytest.raises(HTTPException) as shot:
            await shot_graphics_api.preview_shot_graphic_sounds(project.id, row.id, session)
        with pytest.raises(HTTPException) as lab:
            await graphics_lab_api.preview_render_sounds(render.id, session)
        with pytest.raises(HTTPException) as missing:
            await graphics_lab_api.preview_render_sounds(render.id + 100, session)
    assert shot.value.status_code == 409 and lab.value.status_code == 409
    assert missing.value.status_code == 404


async def test_the_route_queues_a_preview(
    sessions: async_sessionmaker[AsyncSession], monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.jobs import dispatcher

    monkeypatch.setattr(dispatcher, "nudge", lambda: None)
    project = Project(
        name="P",
        orientation="landscape",
        gen_width=1280,
        gen_height=720,
        out_width=1920,
        out_height=1080,
    )
    await _add(sessions, project)
    row = _shot(project_id=project.id)
    await _add(sessions, row)
    async with sessions() as session:
        out = await shot_graphics_api.preview_shot_graphic_sounds(project.id, row.id, session)
        job = await session.get(Job, out.job_id)
    assert job is not None and job.type == graphic_sound_preview.JOB_TYPE
