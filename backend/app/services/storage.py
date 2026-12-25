"""Where files live (ANALYSIS.md Section 3.5).

Every stored file goes through `Storage`, so a later move to S3 or MinIO
changes one class. The rules:

- names are generated here (`<project_id>/<32 hex>.<ext>`, or `lab/<32 hex>.<ext>` for the
  Image lab), never taken from the client;
- every path is checked to stay inside the media folder;
- the database keeps only the relative path, and the URL is `/media/` plus
  that path (nginx serves it read-only from the same volume);
- stored files are deleted only when the user deletes a project, a library item or a lab
  sample (PHASE-055: `delete_media`, `delete_project_dir`). Temporary working files in
  `tmp_dir` are cleared freely;
- when the files live in a folder on the host (FILES_DIR, STOR-001), nothing is written unless
  that folder holds the marker file the owner put there. A missing disk or a mistyped path
  would otherwise look like an empty media folder and new files would go into it.

An upload is received into `tmp_dir` first, checked by the caller, and then
moved into place with `save`. Temp files are created with `open(..., "xb")`
and never with `tempfile.mkstemp`, which would make them readable by their
owner only, and nginx (another user) must be able to read the finished file.
"""

from __future__ import annotations

import hashlib
import logging
import re
import shutil
import uuid
from collections.abc import AsyncIterable
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import BinaryIO

import anyio
import anyio.to_thread

from app.core.config import get_config

_logger = logging.getLogger(__name__)

MEDIA_URL_PREFIX = "/media/"
# An empty file the owner creates once at the root of the files folder (STOR-001). The app never
# writes it: if it did, a wrong folder would get one too and look right.
FILES_MARKER = ".vision-ai-std-files"
_EXTENSION = re.compile(r"[a-z0-9]{1,5}")
_PARTIAL_KEY = re.compile(r"[A-Za-z0-9_-]{1,100}")
# The folder is a project id, or `lab` for the Image lab, which belongs to no project (Phase 13),
# or `kit` for the takes of the sound kit, which belongs to the whole channel (SND-004).
LAB_FOLDER = "lab"
KIT_FOLDER = "kit"
# The folder beside stored videos where their poster frames are kept (UX-008, services/posters.py).
# It is never a stored file's folder, so `get_path` refuses anything in it.
POSTER_FOLDER = "posters"
_RELATIVE_PATH = re.compile(
    rf"(?:[0-9]+|{LAB_FOLDER}|{KIT_FOLDER})/[0-9a-f]{{32}}\.[a-z0-9]{{1,5}}"
)


class StorageError(Exception):
    """A path or file name that Storage refuses."""


class FilesFolderUnavailable(StorageError):
    """The files folder is missing, is not the right one, or cannot be written."""


class TooLargeError(StorageError):
    """An upload that went past its size limit."""


@dataclass(frozen=True)
class TempFile:
    path: Path
    size_bytes: int
    sha256: str


@dataclass(frozen=True)
class StoredFile:
    relative_path: str
    path: Path
    url: str


def media_url(relative_path: str) -> str:
    return f"{MEDIA_URL_PREFIX}{relative_path}"


class Storage:
    def __init__(self, media_dir: Path, tmp_dir: Path, marker: Path | None = None) -> None:
        self._media_dir = media_dir
        self._tmp_dir = tmp_dir
        # None when the files are in the data volume: no marker is needed then.
        self._marker = marker

    def files_folder_problem(self) -> str | None:
        """A plain sentence saying why files cannot be stored, or None when all is well.
        Checks the marker (when the files are in their own folder) and that the temp folder can
        be written. Blocking: call it from a thread. Creates the temp folder if needed, but only
        once the marker is found.
        """
        if self._marker is not None and not self._marker.is_file():
            return (
                f"The files folder {self._marker.parent} is not the Vision AI STD files folder "
                f"(its {FILES_MARKER} marker file is missing). Check VISION_FILES_DIR in .env "
                "and that the disk is connected."
            )
        probe = self._tmp_dir / f"{uuid.uuid4().hex}.probe"
        try:
            self._tmp_dir.mkdir(parents=True, exist_ok=True)
            with probe.open("xb"):
                pass
            probe.unlink()
        except OSError as exc:
            reason = exc.strerror or str(exc)
            return f"The files folder {self._tmp_dir.parent} cannot be written: {reason}."
        return None

    def _require_files_folder(self) -> None:
        """Raises FilesFolderUnavailable when the marker is missing. Called before anything is
        written. (The cheap marker check only: the write probe is for startup and health.)
        """
        if self._marker is not None and not self._marker.is_file():
            problem = self.files_folder_problem()
            raise FilesFolderUnavailable(problem or "The files folder is not available.")

    async def receive(self, chunks: AsyncIterable[bytes], *, max_bytes: int) -> TempFile:
        """Writes an incoming stream to a new temp file, counting bytes and hashing as it goes.

        The limit applies while receiving, so an oversized upload stops early.
        The temp file is removed on any failure.
        """
        self._require_files_folder()
        path = self._tmp_dir / f"{uuid.uuid4().hex}.upload"
        digest = hashlib.sha256()
        size_bytes = 0
        try:
            async with await anyio.open_file(path, "xb") as file:
                async for chunk in chunks:
                    size_bytes += len(chunk)
                    if size_bytes > max_bytes:
                        raise TooLargeError(f"The upload is larger than {max_bytes} bytes.")
                    digest.update(chunk)
                    await file.write(chunk)
        except BaseException:
            path.unlink(missing_ok=True)
            raise
        return TempFile(path=path, size_bytes=size_bytes, sha256=digest.hexdigest())

    def new_temp_path(self, suffix: str) -> Path:
        """A path for a new file in the temp folder, for a caller that writes the file itself
        (a download). The file must be created with "xb", never with mkstemp (see the module
        note), and then described to `save` as a `TempFile`.
        """
        if not _EXTENSION.fullmatch(suffix):
            raise StorageError(f"Not a valid file extension: {suffix!r}")
        self._require_files_folder()
        return self._tmp_dir / f"{uuid.uuid4().hex}.{suffix}"

    def partial_download_path(self, key: str) -> Path:
        """The path of the half of a download that was cut off, named after `key` (the server's
        job id), so the next try finds it. It sits directly in the temp folder like every temp
        file, so `discard` accepts it and `clear_tmp` removes it when the app starts.
        """
        if not _PARTIAL_KEY.fullmatch(key):
            raise StorageError(f"Not a valid download key: {key!r}")
        self._require_files_folder()
        return self._tmp_dir / f"{key}.part"

    async def describe_temp(self, path: Path) -> TempFile:
        """Counts the bytes and hashes a temp file that a caller wrote itself (a render), so
        it can be handed to `save`. Reads the file in a thread. Refuses a path outside the
        temp folder.
        """
        if path.resolve().parent != self._tmp_dir.resolve():
            raise StorageError(f"Not a temp file: {path}")
        size_bytes, sha256 = await anyio.to_thread.run_sync(self._hash_file, path)
        return TempFile(path=path, size_bytes=size_bytes, sha256=sha256)

    async def hash_stored(self, relative_path: str) -> tuple[int, str]:
        """The size in bytes and the SHA-256 of a stored file, read in a thread. Raises
        StorageError for a path that is not a stored file's, and FileNotFoundError when the
        file is gone.
        """
        return await anyio.to_thread.run_sync(self._hash_file, self.get_path(relative_path))

    @staticmethod
    def _hash_file(path: Path) -> tuple[int, str]:
        digest = hashlib.sha256()
        size_bytes = 0
        with path.open("rb") as file:
            while chunk := file.read(1024 * 1024):
                size_bytes += len(chunk)
                digest.update(chunk)
        return size_bytes, digest.hexdigest()

    async def save(self, temp: TempFile, project_id: int, ext: str) -> StoredFile:
        """Moves a received file into the media folder under a generated name."""
        return await self._save_in(str(project_id), temp, ext)

    async def save_lab(self, temp: TempFile, ext: str) -> StoredFile:
        """Like `save`, for a file of the Image lab: it goes in `media/lab/`, not in a project's
        folder.
        """
        return await self._save_in(LAB_FOLDER, temp, ext)

    async def save_kit(self, temp: TempFile, ext: str) -> StoredFile:
        """Like `save`, for a take of the sound kit: it goes in `media/kit/` (SND-004)."""
        return await self._save_in(KIT_FOLDER, temp, ext)

    async def _save_in(self, folder: str, temp: TempFile, ext: str) -> StoredFile:
        if not _EXTENSION.fullmatch(ext):
            raise StorageError(f"Not a valid file extension: {ext!r}")
        self._require_files_folder()
        relative_path = f"{folder}/{uuid.uuid4().hex}.{ext}"
        destination = self.get_path(relative_path)
        await anyio.to_thread.run_sync(self._move, temp.path, destination)
        return StoredFile(
            relative_path=relative_path, path=destination, url=media_url(relative_path)
        )

    @staticmethod
    def _move(source: Path, destination: Path) -> None:
        destination.parent.mkdir(parents=True, exist_ok=True)
        # Same mount (both are under the files folder), so this is an atomic rename.
        source.replace(destination)

    def get_path(self, relative_path: str) -> Path:
        """The absolute path of a stored file, or StorageError if it is not a valid one."""
        if not _RELATIVE_PATH.fullmatch(relative_path):
            raise StorageError(f"Not a stored file path: {relative_path!r}")
        media_root = self._media_dir.resolve()
        resolved = (media_root / relative_path).resolve()
        if not resolved.is_relative_to(media_root):
            raise StorageError(f"Path leaves the media folder: {relative_path!r}")
        return resolved

    def open(self, relative_path: str) -> BinaryIO:
        """Opens a stored file for reading. Blocking: call it from a thread."""
        return self.get_path(relative_path).open("rb")

    def discard(self, temp: TempFile | Path) -> None:
        """Removes a temp file. Refuses anything outside the temp folder."""
        path = temp.path if isinstance(temp, TempFile) else temp
        if path.resolve().parent != self._tmp_dir.resolve():
            raise StorageError(f"Not a temp file: {path}")
        path.unlink(missing_ok=True)

    async def delete_media(self, relative_path: str) -> bool:
        """Removes one stored file (PHASE-055), and its poster frames if it is a video (UX-008).
        Refuses a path that is not a valid stored file path. Returns False when the file was
        already gone. Deleting a file that something still uses is the caller's mistake to
        avoid: this does not check.
        """
        path = self.get_path(relative_path)
        await anyio.to_thread.run_sync(self._remove_posters, path)
        return await anyio.to_thread.run_sync(self._unlink, path)

    @staticmethod
    def _remove_posters(path: Path) -> None:
        folder = path.parent / POSTER_FOLDER
        if not folder.is_dir():
            return
        stem = path.name.rsplit(".", 1)[0]
        for entry in folder.glob(f"{stem}.*"):
            if entry.is_file():
                entry.unlink(missing_ok=True)

    @staticmethod
    def _unlink(path: Path) -> bool:
        if not path.is_file() and not path.is_symlink():
            return False
        path.unlink()
        return True

    async def delete_project_dir(self, project_id: int) -> bool:
        """Removes a project's media folder `media/<project_id>/` and everything in it
        (PHASE-055). Only that one folder directly under the media folder is ever touched.
        Returns False when the project had no folder.
        """
        media_root = self._media_dir.resolve()
        folder = (media_root / str(int(project_id))).resolve()
        if folder.parent != media_root:
            raise StorageError(f"Not a project folder: {folder}")
        return await anyio.to_thread.run_sync(self._remove_tree, folder)

    @staticmethod
    def _remove_tree(folder: Path) -> bool:
        if not folder.is_dir():
            return False
        shutil.rmtree(folder)
        return True

    def clear_tmp(self) -> None:
        """Creates the temp folder if needed and removes the files in it.

        Temporary working files may be deleted (ITERATION_1_PHASES.md Section 4.2).
        This only ever touches the temp folder, never stored media.
        """
        self._require_files_folder()
        self._tmp_dir.mkdir(parents=True, exist_ok=True)
        removed = 0
        for entry in self._tmp_dir.iterdir():
            if entry.is_file() or entry.is_symlink():
                entry.unlink(missing_ok=True)
                removed += 1
        if removed:
            _logger.info("removed %d leftover temp file(s)", removed)


@lru_cache
def get_storage() -> Storage:
    config = get_config()
    marker = config.files_dir / FILES_MARKER if config.files_dir_is_separate else None
    return Storage(config.media_dir, config.tmp_dir, marker)
