"""Smaller pictures: a light copy of every stored picture, for cards and galleries (UI/UX revamp
B-6, UX-031).

The projects home showed nine full-size thumbnails of 0.7 to 5 MB each, and the galleries show
dozens of pictures of about 1 MB. A small picture is the same picture at most `WIDTH` px wide, as
a WebP (which keeps transparency), made with Pillow the first time it is asked for and then kept
on disk beside the picture, in the same folder as the video posters:

    media/<folder>/<32 hex>.png
    media/<folder>/posters/<32 hex>.small-<size>-<mtime_ns>.webp

The name holds the picture's size and modification time, so a changed file gets a new copy (and
the old one is removed when the new one is made). `Storage.delete_media` removes it with the
picture. The full picture is still what the Lightbox and every download show.

Nothing here is paid or remote: Pillow in a worker thread, at most three at a time. The
files-folder rules apply (STOR-001): nothing is written unless the files folder is the right one,
and the copy is made in the temp folder and moved into place.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Final

import anyio
import anyio.to_thread
from PIL import Image, ImageOps, UnidentifiedImageError

from app.services.storage import POSTER_FOLDER, Storage, StorageError

_logger = logging.getLogger(__name__)

# The address of the route; the stored picture's relative path follows it.
SMALL_ROUTE: Final = "/api/media/small/"
IMAGE_EXTENSIONS: Final = frozenset({"png", "jpg", "jpeg", "webp"})
# Sharp on a card or a list row at twice the screen's density (cards are at most ~360 px wide).
WIDTH: Final = 720
_QUALITY: Final = 82
# At most this many pictures are made at once (a gallery asks for many at once).
_LIMITER: Final = anyio.CapacityLimiter(3)
# One lock per copy being made, so two requests for the same one make it once.
_LOCKS: dict[str, anyio.Lock] = {}


class SmallPictureError(Exception):
    """There is no small picture: not a stored picture, gone, or Pillow cannot read it."""


@dataclass(frozen=True)
class SmallPicture:
    path: Path
    # Changes whenever the picture changes: the source's size and modification time.
    etag: str


def is_image_path(relative_path: str) -> bool:
    return relative_path.rsplit(".", 1)[-1].lower() in IMAGE_EXTENSIONS


def small_url(relative_path: str | None) -> str | None:
    """The small picture's address for a stored picture's relative path, or None when there is no
    path or the file is not a picture. Cheap: nothing is read or made here.
    """
    if not relative_path or not is_image_path(relative_path):
        return None
    return f"{SMALL_ROUTE}{relative_path}"


def _source(storage: Storage, relative_path: str) -> Path:
    if not is_image_path(relative_path):
        raise SmallPictureError("Not a picture.")
    try:
        source = storage.get_path(relative_path)
    except StorageError as exc:
        raise SmallPictureError(str(exc)) from exc
    if not source.is_file():
        raise SmallPictureError("The picture is gone.")
    return source


def _stamp(source: Path) -> str:
    stat = source.stat()
    return f"{stat.st_size}-{stat.st_mtime_ns}"


def small_etag(storage: Storage, relative_path: str) -> str:
    """The small picture's ETag, from the picture's size and modification time, without making
    it. Raises SmallPictureError when the path is not a stored picture or the file is gone.
    """
    return f'"s{WIDTH}-{_stamp(_source(storage, relative_path))}"'


def make_small(source: Path, dest: Path) -> None:
    """Writes `source` at most `WIDTH` px wide (never made larger) as a WebP at `dest`, turned
    the way its EXIF says. Raises SmallPictureError when Pillow cannot read it.
    """
    try:
        with Image.open(source) as opened:
            picture = ImageOps.exif_transpose(opened)
            if picture.mode not in ("RGB", "RGBA"):
                has_alpha = "A" in picture.getbands() or "transparency" in picture.info
                picture = picture.convert("RGBA" if has_alpha else "RGB")
            if picture.width > WIDTH:
                height = max(1, round(picture.height * WIDTH / picture.width))
                picture = picture.resize((WIDTH, height), Image.Resampling.LANCZOS)
            picture.save(dest, format="WEBP", quality=_QUALITY, method=4)
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise SmallPictureError(f"The picture could not be read: {exc}") from exc


def _place(temp: Path, dest: Path, stem: str) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    # Same mount (the temp and media folders are both in the files folder): an atomic rename.
    temp.replace(dest)
    for old in dest.parent.glob(f"{stem}.small-*"):
        if old != dest and old.is_file():
            old.unlink(missing_ok=True)


async def get_small(storage: Storage, relative_path: str) -> SmallPicture:
    """The small copy of a stored picture, made on the first request and read from disk after
    that. Raises SmallPictureError when there is none, and FilesFolderUnavailable when it would
    have to be made but nothing may be written.
    """
    source = _source(storage, relative_path)
    stamp = _stamp(source)
    stem = source.name.rsplit(".", 1)[0]
    dest = source.parent / POSTER_FOLDER / f"{stem}.small-{WIDTH}-{stamp}.webp"
    etag = f'"s{WIDTH}-{stamp}"'
    if dest.is_file():
        return SmallPicture(path=dest, etag=etag)

    key = str(dest)
    lock = _LOCKS.setdefault(key, anyio.Lock())
    try:
        async with lock:
            # Another request may have made it while this one waited.
            if dest.is_file():
                return SmallPicture(path=dest, etag=etag)
            temp = storage.new_temp_path("webp")
            try:
                async with _LIMITER:
                    await anyio.to_thread.run_sync(make_small, source, temp)
                await anyio.to_thread.run_sync(_place, temp, dest, stem)
            finally:
                temp.unlink(missing_ok=True)
    finally:
        if not lock.locked() and _LOCKS.get(key) is lock:
            del _LOCKS[key]
    return SmallPicture(path=dest, etag=etag)
