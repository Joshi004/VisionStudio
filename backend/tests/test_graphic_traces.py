"""The motion trace of a drawn graphic (SND-002): the request body, the check of a trace file, when
a trace is queued, the trace jobs with a fake motion service, and the deletion of a lab trace.
With SND-003: reading a trace, the motion events the jobs store, working them out again when the
rules change, and the events routes.
"""

from __future__ import annotations

import gzip
import json
import shutil
from pathlib import Path
from typing import Any

import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api import graphics_lab as graphics_lab_api
from app.api.motion_events import motion_events_out
from app.db.models import Job, LabGraphicRender, LabGraphicRun, ShotGraphic
from app.jobs import motion_draw, render_shot_graphic, trace_lab_graphic, trace_shot_graphic
from app.providers import motion_renderer
from app.services import graphic_motion_events, graphic_traces, lab_deletion, library_deletion
from app.services.storage import Storage

FIXTURES = Path(__file__).parent / "fixtures" / "motion_traces"

pytestmark = pytest.mark.anyio

WIDTH, HEIGHT, FPS, FRAMES = 1920, 1080, 24, 3
RESOLVED: dict[str, Any] = {"width": WIDTH, "height": HEIGHT, "fps": FPS, "frames": FRAMES}
INPUT: dict[str, Any] = {"code": "export default () => null;", "stage": 1}


def _trace_bytes(
    *, version: int = 1, frames: int = FRAMES, cut: bool = False, elements: int = 2
) -> bytes:
    """A trace document as the motion service writes it."""
    head = json.dumps(
        {
            "v": version,
            "width": WIDTH,
            "height": HEIGHT,
            "fps": FPS,
            "frames": frames,
            "elements_max": elements,
        },
        separators=(",", ":"),
    )
    record = {"p": "/div0", "g": "div", "o": 1, "x": 0, "y": 0, "w": 10, "h": 10}
    frame = json.dumps([record] * elements, separators=(",", ":"))
    text = head[:-1] + ',"frames_data":[' + ",".join([frame] * frames) + "]}"
    if cut:
        text = text[:-2]
    return gzip.compress(text.encode())


def _write_trace(path: Path, **kwargs: Any) -> Path:
    path.write_bytes(_trace_bytes(**kwargs))
    return path


def _check(path: Path) -> graphic_traces.TraceSummary:
    return graphic_traces.check_trace(path, width=WIDTH, height=HEIGHT, fps=FPS, frames=FRAMES)


# --- The body and the file ---------------------------------------------------------------------


def test_trace_body_is_a_render_body_without_encoding() -> None:
    body = graphic_traces.trace_body(
        width=WIDTH,
        height=HEIGHT,
        fps=FPS,
        frames=FRAMES,
        resolved=RESOLVED,
        input=INPUT,
        code=INPUT["code"],
    )
    assert "encoding" not in body
    assert body["engine"] == "generated_component"
    # The attempt's own input, so the stage it was drawn on is drawn under it again.
    assert body["input"] == INPUT
    assert body["code"] == INPUT["code"]
    assert body["time_limit_s"] > 0


def test_check_trace_reads_a_good_trace(tmp_path: Path) -> None:
    summary = _check(_write_trace(tmp_path / "t.gz", elements=5))
    assert summary.frames == FRAMES
    assert summary.elements_max == 5
    assert summary.raw_bytes > 0


@pytest.mark.parametrize(
    ("kwargs", "reason"),
    [
        ({"frames": FRAMES + 1}, "frames"),
        ({"version": 2}, "format"),
        ({"cut": True}, "ends before"),
    ],
)
def test_check_trace_refuses_a_wrong_trace(
    tmp_path: Path, kwargs: dict[str, Any], reason: str
) -> None:
    with pytest.raises(graphic_traces.TraceInvalid, match=reason):
        _check(_write_trace(tmp_path / "t.gz", **kwargs))


def test_check_trace_refuses_a_file_that_is_not_gzip(tmp_path: Path) -> None:
    path = tmp_path / "t.gz"
    path.write_bytes(b"not a trace")
    with pytest.raises(graphic_traces.TraceInvalid, match="unpacked"):
        _check(path)


# --- When a trace is queued --------------------------------------------------------------------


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
    }
    values.update(fields)
    return ShotGraphic(**values)


@pytest.mark.parametrize(
    ("fields", "wanted"),
    [
        ({}, True),
        ({"media_path": None}, False),
        ({"trace_path": "1/" + "b" * 32 + ".gz"}, False),
        ({"trace_error": "The trace is too large."}, False),
    ],
)
def test_needs_trace(fields: dict[str, Any], wanted: bool) -> None:
    assert graphic_traces.needs_trace(_shot(**fields)) is wanted


async def _add(sessions: async_sessionmaker[AsyncSession], *rows: Any) -> None:
    async with sessions() as session:
        session.add_all(rows)
        await session.commit()


async def _jobs(sessions: async_sessionmaker[AsyncSession], job_type: str) -> list[Job]:
    async with sessions() as session:
        found = await session.execute(select(Job).where(Job.type == job_type).order_by(Job.id))
        return list(found.scalars())


async def test_a_render_queues_traces_once(sessions: async_sessionmaker[AsyncSession]) -> None:
    untraced, traced, failed = (
        _shot(),
        _shot(attempt=2, trace_path="1/" + "b" * 32 + ".gz"),
        _shot(attempt=3, trace_error="The trace is missing frames."),
    )
    await _add(sessions, untraced, traced, failed)
    async with sessions() as session:
        rows = [await session.get(ShotGraphic, row.id) for row in (untraced, traced, failed)]
        # The same attempt twice (a shot and its overlay's full drawing share none, but a played
        # list may repeat one) still makes one job.
        queued = await graphic_traces.queue_shot_traces(session, [*rows, rows[0]])  # type: ignore[list-item]
        await session.commit()
    assert queued == 1
    # A second render while the trace waits gets the same job.
    async with sessions() as session:
        row = await session.get(ShotGraphic, untraced.id)
        assert row is not None
        row.trace_job_id = None
        again = await graphic_traces.queue_shot_trace(session, row)
        await session.commit()
    jobs = await _jobs(sessions, graphic_traces.SHOT_JOB_TYPE)
    assert len(jobs) == 1
    assert again is not None and again.id == jobs[0].id
    assert jobs[0].input == {"shot_graphic_id": untraced.id}
    assert jobs[0].project_id == 1


async def test_saving_a_rendered_video_queues_its_trace(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    row = _shot(media_path=None)
    render_job = Job(type="render_shot_graphic", status="running", provider="local", input={})
    await _add(sessions, row, render_job)
    plan = render_shot_graphic._Plan(
        row_id=row.id,
        project_id=1,
        engine="generated_component",
        width=WIDTH,
        height=HEIGHT,
        fps=FPS,
        frames=FRAMES,
        resolved=RESOLVED,
        input=INPUT,
        rerender=False,
        brief={},
        context="",
    )
    path = "1/" + "c" * 32 + ".mp4"
    await render_shot_graphic._save(render_job.id, plan, path, FRAMES, {"size_bytes": 10}, [])
    jobs = await _jobs(sessions, graphic_traces.SHOT_JOB_TYPE)
    assert [job.status for job in jobs] == ["queued"]
    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
        assert saved is not None
        assert saved.media_path == path
        assert saved.trace_job_id == jobs[0].id


# --- The jobs, with a fake motion service ------------------------------------------------------


def _fake_service(
    monkeypatch: pytest.MonkeyPatch, *, fail: Exception | None = None, **trace: Any
) -> list[dict[str, Any]]:
    """Replaces the motion service: `health` answers, and the trace is written as asked. Returns
    the bodies the service was sent."""
    sent: list[dict[str, Any]] = []

    async def health(_base_url: str) -> dict[str, Any]:
        return {"remotion": "4.0.540", "chrome": "test"}

    async def draw(
        _job_id: int, _base_url: str, body: dict[str, Any], dest: Path, **kwargs: Any
    ) -> float:
        assert kwargs["path"] == motion_renderer.TRACES_PATH
        sent.append(body)
        if fail is not None:
            raise fail
        _write_trace(dest, **trace)
        return 1.5

    monkeypatch.setattr(motion_renderer, "health", health)
    monkeypatch.setattr(motion_draw, "draw_in_motion", draw)
    return sent


async def _running_job(
    sessions: async_sessionmaker[AsyncSession], job_type: str, input: dict[str, Any]
) -> int:
    job = Job(type=job_type, status="running", provider="local", input=input)
    await _add(sessions, job)
    return job.id


async def test_the_shot_trace_job_stores_the_trace(
    sessions: async_sessionmaker[AsyncSession],
    storage: Storage,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    sent = _fake_service(monkeypatch)
    row = _shot()
    await _add(sessions, row)
    job_id = await _running_job(sessions, graphic_traces.SHOT_JOB_TYPE, {"shot_graphic_id": row.id})

    await trace_shot_graphic.TraceShotGraphicHandler().start(job_id)

    assert sent[0]["input"] == INPUT and "encoding" not in sent[0]
    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
        job = await session.get(Job, job_id)
    assert saved is not None and job is not None
    assert job.status == "succeeded", job.error
    assert saved.trace_path is not None and saved.trace_path.startswith("1/")
    assert saved.trace_path.endswith(".gz")
    assert storage.get_path(saved.trace_path).is_file()
    assert saved.trace_error is None
    metrics = job.output["metrics"]
    assert metrics["frames"] == FRAMES and metrics["trace_s"] == 1.5
    # Its motion events (SND-003) are stored with it: nothing moves on the fake trace.
    assert metrics["events_s"] >= 0
    assert job.output["events"] == {"count": 0}
    assert saved.motion_events is not None and saved.motion_events["events"] == []
    assert saved.events_version == graphic_motion_events.EVENTS_VERSION
    # No temp file is left.
    assert list((tmp_path / "tmp").iterdir()) == []


async def test_a_trace_the_graphic_fails_is_recorded_and_the_video_stays(
    sessions: async_sessionmaker[AsyncSession],
    storage: Storage,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _fake_service(
        monkeypatch,
        fail=motion_draw.MotionRenderFailed("The trace is missing 2 of 3 frames (1, 2)."),
    )
    row = _shot(last_error=None)
    await _add(sessions, row)
    job_id = await _running_job(sessions, graphic_traces.SHOT_JOB_TYPE, {"shot_graphic_id": row.id})

    await trace_shot_graphic.TraceShotGraphicHandler().start(job_id)

    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
        job = await session.get(Job, job_id)
    assert saved is not None and job is not None
    assert job.status == "failed"
    assert saved.trace_error is not None and "missing" in saved.trace_error
    assert saved.trace_path is None
    # The graphic is untouched and still usable.
    assert saved.media_path == row.media_path
    assert saved.last_error is None and saved.failed_outright is False
    # No render queues it again.
    assert not graphic_traces.needs_trace(saved)


async def test_a_bad_trace_file_is_the_graphics_doing(
    sessions: async_sessionmaker[AsyncSession],
    storage: Storage,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _fake_service(monkeypatch, frames=FRAMES + 2)
    row = _shot()
    await _add(sessions, row)
    job_id = await _running_job(sessions, graphic_traces.SHOT_JOB_TYPE, {"shot_graphic_id": row.id})

    await trace_shot_graphic.TraceShotGraphicHandler().start(job_id)

    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
    assert saved is not None and saved.trace_error is not None and saved.trace_path is None


async def test_a_service_that_is_down_leaves_the_trace_to_try_again(
    sessions: async_sessionmaker[AsyncSession],
    storage: Storage,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _fake_service(
        monkeypatch, fail=motion_renderer.MotionServiceError("The motion service is down.")
    )
    row = _shot()
    await _add(sessions, row)
    job_id = await _running_job(sessions, graphic_traces.SHOT_JOB_TYPE, {"shot_graphic_id": row.id})

    await trace_shot_graphic.TraceShotGraphicHandler().start(job_id)

    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
        job = await session.get(Job, job_id)
    assert saved is not None and job is not None
    assert job.status == "failed"
    assert saved.trace_error is None
    assert graphic_traces.needs_trace(saved)


async def test_a_traced_attempt_is_not_traced_again(
    sessions: async_sessionmaker[AsyncSession],
    storage: Storage,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sent = _fake_service(monkeypatch)
    row = _shot(trace_path="1/" + "d" * 32 + ".gz")
    await _add(sessions, row)
    job_id = await _running_job(sessions, graphic_traces.SHOT_JOB_TYPE, {"shot_graphic_id": row.id})

    await trace_shot_graphic.TraceShotGraphicHandler().start(job_id)

    async with sessions() as session:
        job = await session.get(Job, job_id)
    assert job is not None and job.status == "succeeded" and job.output["skipped"] is True
    assert sent == []


def test_clear_for_retrace() -> None:
    failed = _shot(trace_error="The trace is too large.")
    graphic_traces.clear_for_retrace(failed)
    assert failed.trace_error is None and graphic_traces.needs_trace(failed)
    for refused in (_shot(media_path=None), _shot(trace_path="1/" + "e" * 32 + ".gz")):
        with pytest.raises(graphic_traces.TraceRefused):
            graphic_traces.clear_for_retrace(refused)


# --- The Graphics lab --------------------------------------------------------------------------


async def _lab_render(
    sessions: async_sessionmaker[AsyncSession], **fields: Any
) -> LabGraphicRender:
    run = LabGraphicRun(line_text="A line.", orientation="landscape", resolved=RESOLVED)
    await _add(sessions, run)
    values: dict[str, Any] = {
        "run_id": run.id,
        "engine": "generated_component",
        "attempt": 1,
        "input": INPUT,
        "media_path": "lab/" + "a" * 32 + ".mp4",
    }
    values.update(fields)
    render = LabGraphicRender(**values)
    await _add(sessions, render)
    return render


async def test_the_lab_trace_job_stores_the_trace_as_lab_media(
    sessions: async_sessionmaker[AsyncSession],
    storage: Storage,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _fake_service(monkeypatch)
    render = await _lab_render(sessions)
    job_id = await _running_job(sessions, graphic_traces.LAB_JOB_TYPE, {"render_id": render.id})

    await trace_lab_graphic.TraceLabGraphicHandler().start(job_id)

    async with sessions() as session:
        saved = await session.get(LabGraphicRender, render.id)
        job = await session.get(Job, job_id)
    assert saved is not None and job is not None
    assert job.status == "succeeded", job.error
    assert saved.trace_path is not None and saved.trace_path.startswith("lab/")
    assert storage.get_path(saved.trace_path).is_file()
    assert saved.events_version == graphic_motion_events.EVENTS_VERSION
    assert job.output["events"] == {"count": 0}


async def test_a_template_render_is_not_traced(sessions: async_sessionmaker[AsyncSession]) -> None:
    render = await _lab_render(sessions, engine="remotion_templates")
    async with sessions() as session:
        row = await session.get(LabGraphicRender, render.id)
        assert row is not None
        assert await graphic_traces.queue_lab_trace(session, row) is None


async def test_deleting_a_lab_run_removes_its_trace(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    trace = "lab/" + "f" * 32 + ".gz"
    render = await _lab_render(sessions, trace_path=trace)
    async with sessions() as session:
        assert await library_deletion.path_in_use(session, trace)
        paths = await lab_deletion._remove_graphic_run(session, render.run_id)
        await session.commit()
    assert trace in paths and render.media_path in paths
    async with sessions() as session:
        assert not await library_deletion.path_in_use(session, trace)


# --- Reading a trace and its motion events (SND-003) -------------------------------------------


def test_the_reader_reads_every_frame(tmp_path: Path) -> None:
    path = _write_trace(tmp_path / "t.gz", elements=3)
    with graphic_traces.TraceReader(path) as reader:
        frames = list(reader.frames())
    assert reader.head.frames == FRAMES and len(frames) == FRAMES
    assert all(len(frame) == 3 for frame in frames)


@pytest.mark.parametrize("kwargs", [{"cut": True}, {"version": 2}])
def test_a_broken_trace_gives_an_events_error_not_an_exception(
    tmp_path: Path, kwargs: dict[str, Any]
) -> None:
    value = graphic_traces.work_out_events(_write_trace(tmp_path / "t.gz", **kwargs), RESOLVED)
    assert set(value) == {"error"}


def test_the_beats_of_a_resolved_brief() -> None:
    resolved = {"beats": {"b1": {"frame": 3, "shows": "x"}, "b2": {"frame": "7"}, "b3": 4}}
    assert graphic_traces.beats_of(resolved) == {"b1": 3}
    assert graphic_traces.beats_of(None) == {}


async def test_events_that_fail_keep_the_trace(
    sessions: async_sessionmaker[AsyncSession],
    storage: Storage,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _fake_service(monkeypatch)

    def broken(*_args: Any) -> dict[str, Any]:
        raise RuntimeError("a fault in a rule")

    monkeypatch.setattr(graphic_motion_events, "find_events", broken)
    row = _shot()
    await _add(sessions, row)
    job_id = await _running_job(sessions, graphic_traces.SHOT_JOB_TYPE, {"shot_graphic_id": row.id})

    await trace_shot_graphic.TraceShotGraphicHandler().start(job_id)

    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
        job = await session.get(Job, job_id)
    assert saved is not None and job is not None
    assert job.status == "succeeded", job.error
    assert saved.trace_path is not None and saved.trace_error is None
    assert saved.motion_events is not None and "a fault in a rule" in saved.motion_events["error"]
    assert saved.events_version == graphic_motion_events.EVENTS_VERSION
    assert graphic_traces.events_state(saved) == (None, saved.motion_events["error"])


def _store_fixture(storage: Storage, relative: str, graphic: str = "319") -> None:
    path = storage.get_path(relative)
    path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(FIXTURES / f"{graphic}.json.gz", path)


async def test_refresh_works_out_old_events_again_and_leaves_current_ones(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    reference = json.loads((FIXTURES / "reference.json").read_text())["319"]
    resolved = {
        "width": 1920,
        "height": 1080,
        "fps": 24,
        "frames": reference["frames"],
        "beats": {beat: {"frame": frame} for beat, frame in reference["beats"].items()},
    }
    paths = {name: f"1/{name * 32}.gz" for name in "abc"}
    for path in paths.values():
        _store_fixture(storage, path)
    version = graphic_motion_events.EVENTS_VERSION
    current = {"events": [], "sentinel": True}
    missing = _shot(inputs={"resolved": resolved}, trace_path=paths["a"])
    old = _shot(attempt=2, inputs={"resolved": resolved}, trace_path=paths["b"], events_version=0)
    fresh = _shot(
        attempt=3,
        inputs={"resolved": resolved},
        trace_path=paths["c"],
        motion_events=current,
        events_version=version,
    )
    untraced = _shot(attempt=4)
    await _add(sessions, missing, old, fresh, untraced)
    lab_path = "lab/" + "d" * 32 + ".gz"
    _store_fixture(storage, lab_path)
    run = LabGraphicRun(line_text="A line.", orientation="landscape", resolved=resolved)
    await _add(sessions, run)
    lab = LabGraphicRender(
        run_id=run.id, engine="generated_component", attempt=1, input=INPUT, trace_path=lab_path
    )
    await _add(sessions, lab)

    assert await graphic_traces.refresh_events() == 3

    async with sessions() as session:
        rows = {row.id: row for row in (await session.execute(select(ShotGraphic))).scalars()}
        lab_row = await session.get(LabGraphicRender, lab.id)
    for row_id in (missing.id, old.id):
        assert rows[row_id].events_version == version
        labels = [event["label"] for event in rows[row_id].motion_events["events"]]
        assert "57" in labels
    assert rows[fresh.id].motion_events == current
    assert rows[untraced.id].motion_events is None
    assert lab_row is not None and lab_row.events_version == version
    # Beats come from the run's resolved brief for a lab render.
    assert any(event["beat"] == "b6" for event in lab_row.motion_events["events"])
    # Nothing is left to do.
    assert await graphic_traces.refresh_events() == 0


async def test_refresh_records_a_missing_trace_file(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    row = _shot(trace_path="1/" + "e" * 32 + ".gz")
    await _add(sessions, row)
    assert await graphic_traces.refresh_events() == 1
    async with sessions() as session:
        saved = await session.get(ShotGraphic, row.id)
    assert saved is not None and "error" in saved.motion_events


# --- The events routes ---------------------------------------------------------------------------


async def test_events_out_says_why_there_are_none(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as session:
        with pytest.raises(HTTPException) as untraced:
            await motion_events_out(session, _shot())
        assert untraced.value.status_code == 404 and "not traced" in untraced.value.detail
        with pytest.raises(HTTPException) as waiting:
            await motion_events_out(session, _shot(trace_path="1/" + "f" * 32 + ".gz"))
        assert waiting.value.status_code == 404 and "not worked out" in waiting.value.detail
        with pytest.raises(HTTPException) as failed:
            await motion_events_out(
                session,
                _shot(
                    trace_path="1/" + "f" * 32 + ".gz",
                    motion_events={"error": "No."},
                    events_version=1,
                ),
            )
        assert failed.value.status_code == 409 and failed.value.detail == "No."


async def test_the_lab_events_route_gives_the_stored_events(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    value = graphic_traces.work_out_events(FIXTURES / "319.json.gz", None)
    render = await _lab_render(
        sessions,
        trace_path="lab/" + "a" * 32 + ".gz",
        motion_events=value,
        events_version=graphic_motion_events.EVENTS_VERSION - 1,
    )
    async with sessions() as session:
        out = await graphics_lab_api.render_events(render.id, session)
        with pytest.raises(HTTPException) as missing:
            await graphics_lab_api.render_events(render.id + 100, session)
    assert len(out.events) == len(value["events"]) and out.fps == 24
    # Events of older rules are shown, and said to be so.
    assert out.current is False
    assert missing.value.status_code == 404
