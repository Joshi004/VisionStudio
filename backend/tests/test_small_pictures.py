"""Smaller pictures for cards and galleries (UI/UX revamp B-6, UX-031, `small_pictures.py`),
and the board kept by revision (`pipeline_board.current`).

Nothing is paid or remote: the pictures are made with Pillow in a temporary files folder.
"""

from __future__ import annotations

import os
import uuid
from typing import Any

import anyio
import pytest
from PIL import Image

from app.services import pipeline_board, small_pictures
from app.services.storage import POSTER_FOLDER, Storage

pytestmark = pytest.mark.anyio


def _picture(storage: Storage, *, width: int = 1920, mode: str = "RGB", ext: str = "png") -> str:
    relative_path = f"7/{uuid.uuid4().hex}.{ext}"
    path = storage.get_path(relative_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    colour: Any = (200, 40, 40, 0) if mode == "RGBA" else (200, 40, 40)
    Image.new(mode, (width, width * 9 // 16), colour).save(path)
    return relative_path


def test_small_url_only_for_pictures() -> None:
    name = "a" * 32
    assert small_pictures.small_url(f"3/{name}.png") == f"/api/media/small/3/{name}.png"
    assert small_pictures.small_url(f"lab/{name}.jpg") == f"/api/media/small/lab/{name}.jpg"
    assert small_pictures.small_url(f"3/{name}.mp4") is None
    assert small_pictures.small_url(None) is None


async def test_made_once_smaller_then_read_from_disk(
    storage: Storage, monkeypatch: pytest.MonkeyPatch
) -> None:
    relative_path = _picture(storage)
    first = await small_pictures.get_small(storage, relative_path)
    assert first.path.parent.name == POSTER_FOLDER
    with Image.open(first.path) as made:
        assert made.format == "WEBP"
        assert made.width == small_pictures.WIDTH
        assert made.height == round(1080 * small_pictures.WIDTH / 1920)
    assert first.etag == small_pictures.small_etag(storage, relative_path)

    # The second request reads the kept copy and makes nothing.
    def fail(*_args: object) -> None:
        raise AssertionError("made again")

    monkeypatch.setattr(small_pictures, "make_small", fail)
    second = await small_pictures.get_small(storage, relative_path)
    assert second.path == first.path


async def test_transparency_kept_and_small_pictures_not_enlarged(storage: Storage) -> None:
    relative_path = _picture(storage, width=400, mode="RGBA")
    small = await small_pictures.get_small(storage, relative_path)
    with Image.open(small.path) as made:
        assert made.width == 400
        assert made.mode == "RGBA"


async def test_a_changed_picture_gets_a_new_copy_and_the_old_one_goes(storage: Storage) -> None:
    relative_path = _picture(storage)
    first = await small_pictures.get_small(storage, relative_path)
    source = storage.get_path(relative_path)
    Image.new("RGB", (1280, 720), (0, 0, 0)).save(source)
    os.utime(source, ns=(source.stat().st_atime_ns, source.stat().st_mtime_ns + 1_000_000))
    second = await small_pictures.get_small(storage, relative_path)
    assert second.path != first.path
    assert not first.path.exists()
    # Deleting the picture removes its small copy too.
    await storage.delete_media(relative_path)
    assert not second.path.exists()


async def test_not_a_picture_or_gone(storage: Storage) -> None:
    with pytest.raises(small_pictures.SmallPictureError):
        await small_pictures.get_small(storage, f"7/{'b' * 32}.png")
    broken = f"7/{uuid.uuid4().hex}.png"
    storage.get_path(broken).parent.mkdir(parents=True, exist_ok=True)
    storage.get_path(broken).write_bytes(b"not a picture")
    with pytest.raises(small_pictures.SmallPictureError):
        await small_pictures.get_small(storage, broken)


class _Revision:
    def __init__(self) -> None:
        self.value = "r1"

    async def snapshot(self, _session: object, _project_id: int) -> Any:
        return type("Activity", (), {"revision": self.value})()


async def test_the_board_is_made_once_per_revision(monkeypatch: pytest.MonkeyPatch) -> None:
    revision = _Revision()
    monkeypatch.setattr(pipeline_board.activity_service, "snapshot", revision.snapshot)
    builds: list[str] = []

    async def build(_session: object, project: Any) -> pipeline_board.Board:
        builds.append(revision.value)
        await anyio.sleep(0.01)
        board = pipeline_board.Board(
            revision=revision.value,
            mode="idle",
            run=None,
            queued=0,
            running=0,
            paused=0,
            next_keys=(),
            steps=[],
        )
        pipeline_board._KEPT[project.id] = board
        pipeline_board._KEPT_AT[project.id] = clock[0]
        return board

    clock = [1000.0]
    monkeypatch.setattr(pipeline_board, "build", build)
    monkeypatch.setattr(pipeline_board, "_now", lambda: clock[0])
    project: Any = type("P", (), {"id": 4242})()
    pipeline_board.forget(project.id)
    try:
        # Requests that arrive together share one build.
        async with anyio.create_task_group() as group:
            for _ in range(5):
                group.start_soon(pipeline_board.current, None, project)
        assert builds == ["r1"]
        # Same revision: the kept board.
        await pipeline_board.current(None, project)  # type: ignore[arg-type]
        assert builds == ["r1"]
        # A new revision makes a new board.
        revision.value = "r2"
        assert (await pipeline_board.current(None, project)).revision == "r2"  # type: ignore[arg-type]
        assert builds == ["r1", "r2"]
        # A board older than the limit is made again even at the same revision.
        clock[0] += pipeline_board.KEPT_MAX_AGE_S + 1
        await pipeline_board.current(None, project)  # type: ignore[arg-type]
        assert builds == ["r1", "r2", "r2"]
    finally:
        pipeline_board.forget(project.id)
