"""Poster frames: one still picture for every stored video (UI/UX revamp B-2, UX-008).

A poster is one frame from early in the video, scaled to at most 640 px wide, made by FFmpeg the
first time it is asked for and then kept on disk beside the video:

    media/<folder>/<32 hex>.mp4
    media/<folder>/posters/<32 hex>.<size>-<mtime_ns>.jpg

The name holds the video's size and modification time, so a changed file gets a new poster
(and the old one is removed when the new one is made). A video FFmpeg cannot read gets an empty
`.none` file instead, so it is not tried again on every request. The posters of a project go
with its folder; `Storage.delete_media` removes a single file's posters with it.

Nothing here is paid or remote: it is a local FFmpeg call at low priority, at most two at a
time, with a time limit. The files-folder rules apply (STOR-001): nothing is written unless the
files folder is the right one, and the picture is made in the temp folder and moved into place.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Final

import anyio
import anyio.to_thread

from app.services import ffmpeg
from app.services.storage import POSTER_FOLDER, Storage, StorageError

_logger = logging.getLogger(__name__)

# The address of the poster route; the stored file's relative path follows it.
POSTER_ROUTE: Final = "/api/media/poster/"
VIDEO_EXTENSIONS: Final = frozenset({"mp4", "webm", "mov", "m4v", "mkv"})
# Where the frame is taken: early, but past a first black frame or a fade from black.
_FRAME_AT_S: Final = 0.5
_WIDTH: Final = 640
# JPEG quality for FFmpeg's mjpeg encoder (2 is best, 31 worst).
_QUALITY: Final = "4"
_TIMEOUT_S: Final = 30.0
# At most this many FFmpeg processes make posters at once (a storyboard asks for many at once).
_LIMITER: Final = anyio.CapacityLimiter(2)
# One lock per poster being made, so two requests for the same one run FFmpeg once.
_LOCKS: dict[str, anyio.Lock] = {}


class PosterError(Exception):
    """There is no poster for this file: not a stored video, gone, or FFmpeg cannot read it."""


@dataclass(frozen=True)
class Poster:
    path: Path
    # Changes whenever the video changes: the source's size and modification time.
    etag: str


def is_video_path(relative_path: str) -> bool:
    return relative_path.rsplit(".", 1)[-1].lower() in VIDEO_EXTENSIONS


def poster_url(relative_path: str | None) -> str | None:
    """The poster's address for a stored video's relative path, or None when there is no path
    or the file is not a video. Cheap: nothing is read or made here.
    """
    if not relative_path or not is_video_path(relative_path):
        return None
    return f"{POSTER_ROUTE}{relative_path}"


def _source_stamp(source: Path) -> str:
    stat = source.stat()
    return f"{stat.st_size}-{stat.st_mtime_ns}"


def poster_etag(storage: Storage, relative_path: str) -> str:
    """The poster's ETag, from the video's size and modification time, without making it.
    Raises PosterError when the path is not a stored video or the file is gone.
    """
    source = _source(storage, relative_path)
    return f'"{_source_stamp(source)}"'


def _source(storage: Storage, relative_path: str) -> Path:
    if not is_video_path(relative_path):
        raise PosterError("Not a video.")
    try:
        source = storage.get_path(relative_path)
    except StorageError as exc:
        raise PosterError(str(exc)) from exc
    if not source.is_file():
        raise PosterError("The video is gone.")
    return source


def poster_args(source: Path, dest: Path, *, at_s: float) -> list[str]:
    """FFmpeg's arguments for one frame at `at_s` seconds, no wider than 640 px (never made
    larger), as a JPEG at `dest`.
    """
    seek = ["-ss", f"{at_s:g}"] if at_s > 0 else []
    return [
        "-v",
        "error",
        "-nostdin",
        *seek,
        "-i",
        ffmpeg.file_input(source),
        "-map",
        "0:v:0",
        "-frames:v",
        "1",
        "-vf",
        f"scale='min({_WIDTH},iw)':-2",
        "-q:v",
        _QUALITY,
        "-f",
        "image2",
        "-c:v",
        "mjpeg",
        "-update",
        "1",
        str(dest),
    ]


async def _extract(source: Path, dest: Path) -> bool:
    """Writes the frame at `dest`; returns False when FFmpeg could not. A video shorter than
    the usual moment gets its first frame.
    """
    for at_s in (_FRAME_AT_S, 0.0):
        dest.unlink(missing_ok=True)
        try:
            result = await ffmpeg.run_tool(
                "ffmpeg", poster_args(source, dest, at_s=at_s), timeout_s=_TIMEOUT_S
            )
        except ffmpeg.ToolError as exc:
            _logger.warning("ffmpeg could not make a poster: %s", exc)
            return False
        if result.returncode == 0 and dest.is_file() and dest.stat().st_size > 0:
            return True
        if result.returncode != 0:
            detail = result.stderr.decode("utf-8", errors="replace").strip()
            _logger.info("ffmpeg poster exit code %s: %s", result.returncode, detail[:300])
    dest.unlink(missing_ok=True)
    return False


def _remove_old(folder: Path, stem: str, keep: Path) -> None:
    for old in folder.glob(f"{stem}.*"):
        if old != keep and old.is_file():
            old.unlink(missing_ok=True)


def _place(temp: Path, dest: Path, stem: str) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    # Same mount (the temp and media folders are both in the files folder): an atomic rename.
    temp.replace(dest)
    _remove_old(dest.parent, stem, dest)


def _mark_unreadable(marker: Path, stem: str) -> None:
    marker.parent.mkdir(parents=True, exist_ok=True)
    marker.touch()
    _remove_old(marker.parent, stem, marker)


async def get_poster(storage: Storage, relative_path: str) -> Poster:
    """The poster of a stored video, made on the first request and read from disk after that.
    Raises PosterError when there is none, and FilesFolderUnavailable when it would have to be
    made but nothing may be written.
    """
    source = _source(storage, relative_path)
    stamp = _source_stamp(source)
    stem = source.name.rsplit(".", 1)[0]
    folder = source.parent / POSTER_FOLDER
    dest = folder / f"{stem}.{stamp}.jpg"
    marker = folder / f"{stem}.{stamp}.none"
    etag = f'"{stamp}"'

    if dest.is_file():
        return Poster(path=dest, etag=etag)
    if marker.is_file():
        raise PosterError("The video has no picture FFmpeg can read.")

    key = str(dest)
    lock = _LOCKS.setdefault(key, anyio.Lock())
    try:
        async with lock:
            # Another request may have made it while this one waited.
            if dest.is_file():
                return Poster(path=dest, etag=etag)
            temp = storage.new_temp_path("jpg")
            try:
                async with _LIMITER:
                    made = await _extract(source, temp)
                if not made:
                    await anyio.to_thread.run_sync(_mark_unreadable, marker, stem)
                    raise PosterError("The video has no picture FFmpeg can read.")
                await anyio.to_thread.run_sync(_place, temp, dest, stem)
            finally:
                temp.unlink(missing_ok=True)
    finally:
        if not lock.locked() and _LOCKS.get(key) is lock:
            del _LOCKS[key]
    return Poster(path=dest, etag=etag)
