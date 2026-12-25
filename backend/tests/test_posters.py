"""Poster frames of stored videos (UI/UX revamp B-2, UX-008, `services/posters.py`).

Makes a two-second test video with FFmpeg's own test source, so the test is skipped where FFmpeg
is not installed. Nothing is paid or remote.
"""

from __future__ import annotations

import shutil
import subprocess
import uuid

import pytest

from app.services import ffmpeg, posters
from app.services.storage import POSTER_FOLDER, Storage

pytestmark = [
    pytest.mark.anyio,
    pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="FFmpeg is not installed"),
]


def _video(storage: Storage, project_id: int = 7, *, width: int = 1280) -> str:
    relative_path = f"{project_id}/{uuid.uuid4().hex}.mp4"
    path = storage.get_path(relative_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            f"testsrc=size={width}x{width * 9 // 16}:rate=25:duration=2",
            "-pix_fmt",
            "yuv420p",
            str(path),
        ],
        check=True,
    )
    return relative_path


def test_poster_url_only_for_videos() -> None:
    name = "a" * 32
    assert posters.poster_url(f"3/{name}.mp4") == f"/api/media/poster/3/{name}.mp4"
    assert posters.poster_url(f"3/{name}.png") is None
    assert posters.poster_url(None) is None


async def test_made_once_then_read_from_disk(
    storage: Storage, monkeypatch: pytest.MonkeyPatch
) -> None:
    relative_path = _video(storage)
    first = await posters.get_poster(storage, relative_path)
    assert first.path.is_file()
    assert first.path.parent.name == POSTER_FOLDER
    assert first.path.read_bytes()[:2] == b"\xff\xd8"  # a JPEG

    async def no_ffmpeg(*_args: object, **_kwargs: object) -> None:
        raise AssertionError("FFmpeg ran again for a cached poster")

    monkeypatch.setattr(ffmpeg, "run_tool", no_ffmpeg)
    second = await posters.get_poster(storage, relative_path)
    assert second == first
    assert posters.poster_etag(storage, relative_path) == first.etag


async def test_scaled_to_640_wide(storage: Storage) -> None:
    from PIL import Image

    big = await posters.get_poster(storage, _video(storage, width=1280))
    small = await posters.get_poster(storage, _video(storage, width=320))
    with Image.open(big.path) as picture:
        assert picture.size == (640, 360)
    with Image.open(small.path) as picture:
        assert picture.size == (320, 180)  # never made larger


async def test_unreadable_video_is_marked_and_not_tried_again(
    storage: Storage, monkeypatch: pytest.MonkeyPatch
) -> None:
    relative_path = f"7/{uuid.uuid4().hex}.mp4"
    path = storage.get_path(relative_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"not a video")
    with pytest.raises(posters.PosterError):
        await posters.get_poster(storage, relative_path)
    marks = list((path.parent / POSTER_FOLDER).glob("*.none"))
    assert len(marks) == 1

    async def no_ffmpeg(*_args: object, **_kwargs: object) -> None:
        raise AssertionError("FFmpeg ran again for an unreadable video")

    monkeypatch.setattr(ffmpeg, "run_tool", no_ffmpeg)
    with pytest.raises(posters.PosterError):
        await posters.get_poster(storage, relative_path)


async def test_refuses_paths_that_are_not_stored_videos(storage: Storage) -> None:
    for bad in ("7/../../etc/passwd", "7/" + "a" * 32 + ".png", "posters/x.mp4"):
        with pytest.raises(posters.PosterError):
            await posters.get_poster(storage, bad)


async def test_deleting_the_video_removes_its_posters(storage: Storage) -> None:
    relative_path = _video(storage)
    poster = await posters.get_poster(storage, relative_path)
    other = await posters.get_poster(storage, _video(storage))
    assert await storage.delete_media(relative_path)
    assert not poster.path.exists()
    assert other.path.exists()
