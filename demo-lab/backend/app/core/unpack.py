"""Unpacking a downloaded zip without trusting it.

A zip names its own paths and declares its own sizes, so each entry is checked before anything is
written:

- no absolute paths, no `..`, no backslashes, no drive letters, no NUL, no symlinks;
- at most `max_entries` entries, `max_file_bytes` per file and `max_total_bytes` in all;
- a compression ratio of at most `max_ratio` (a zip bomb is tiny and unpacks huge);
- bytes are counted as they are written, so a header that lies about a size is caught.

`__MACOSX/` and `.DS_Store` entries are skipped. Blocking: call from a thread.
"""

from __future__ import annotations

import re
import shutil
import stat
import zipfile
from dataclasses import dataclass
from pathlib import Path, PurePosixPath

_CHUNK_BYTES = 256 * 1024
_DRIVE = re.compile(r"^[A-Za-z]:")


class UnpackError(Exception):
    """The zip breaks a rule. The message is readable."""


@dataclass(frozen=True)
class UnpackLimits:
    max_entries: int = 2_000
    max_file_bytes: int = 200 * 1024 * 1024
    max_total_bytes: int = 1024 * 1024 * 1024
    max_ratio: float = 100.0


def _skipped(name: str) -> bool:
    return name.startswith("__MACOSX/") or PurePosixPath(name).name == ".DS_Store"


def _check_name(name: str) -> None:
    if (
        not name
        or "\\" in name
        or "\x00" in name
        or name.startswith("/")
        or _DRIVE.match(name)
        or ".." in PurePosixPath(name).parts
    ):
        raise UnpackError(f"The zip holds an unsafe path: {name[:200]!r}.")


def safe_unzip(zip_path: Path, dest: Path, limits: UnpackLimits | None = None) -> int:
    """Unpacks `zip_path` into the existing, empty folder `dest`. Returns the number of files
    written. Raises `UnpackError` (or `zipfile.BadZipFile`) and leaves `dest` for the caller to
    remove.
    """
    limits = limits or UnpackLimits()
    root = dest.resolve()
    files = 0
    total = 0
    with zipfile.ZipFile(zip_path) as archive:
        entries = archive.infolist()
        if len(entries) > limits.max_entries:
            raise UnpackError(
                f"The zip has {len(entries):,} entries; the limit is {limits.max_entries:,}."
            )
        for entry in entries:
            name = entry.filename
            if _skipped(name):
                continue
            _check_name(name)
            if stat.S_ISLNK(entry.external_attr >> 16):
                raise UnpackError(f"The zip holds a symbolic link: {name[:200]!r}.")
            target = (root / name).resolve()
            if not target.is_relative_to(root):
                raise UnpackError(f"The zip holds an unsafe path: {name[:200]!r}.")
            if entry.is_dir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            if entry.file_size > limits.max_file_bytes:
                raise UnpackError(f"{name[:200]} is larger than {limits.max_file_bytes:,} bytes.")
            if entry.file_size and (
                entry.compress_size == 0 or entry.file_size / entry.compress_size > limits.max_ratio
            ):
                raise UnpackError(f"{name[:200]} is compressed too much to be trusted.")
            total += entry.file_size
            if total > limits.max_total_bytes:
                raise UnpackError(f"The zip unpacks to more than {limits.max_total_bytes:,} bytes.")
            target.parent.mkdir(parents=True, exist_ok=True)
            written = 0
            with archive.open(entry) as source, target.open("xb") as out:
                while chunk := source.read(_CHUNK_BYTES):
                    written += len(chunk)
                    if written > entry.file_size:
                        raise UnpackError(f"{name[:200]} is larger than its zip entry says.")
                    out.write(chunk)
            files += 1
    return files


def remove_tree(path: Path) -> None:
    """Removes a folder this code created, if it is there."""
    shutil.rmtree(path, ignore_errors=True)
