"""Unpacking an untrusted zip (`app/core/unpack.py`)."""

from __future__ import annotations

import stat
import zipfile
from pathlib import Path

import pytest

from app.core.unpack import UnpackError, UnpackLimits, safe_unzip


def _zip(path: Path, entries: dict[str, bytes], method: int = zipfile.ZIP_DEFLATED) -> Path:
    with zipfile.ZipFile(path, "w", method) as archive:
        for name, data in entries.items():
            archive.writestr(name, data)
    return path


def _dest(tmp_path: Path) -> Path:
    dest = tmp_path / "out"
    dest.mkdir()
    return dest


def test_a_good_zip_unpacks(tmp_path: Path) -> None:
    archive = _zip(
        tmp_path / "a.zip",
        {
            "CUAD_v1/a.txt": b"hello",
            "CUAD_v1/sub/b.txt": "LECLANCHÉ".encode(),
            "__MACOSX/CUAD_v1/._a.txt": b"junk",
            "CUAD_v1/.DS_Store": b"junk",
        },
    )
    dest = _dest(tmp_path)
    assert safe_unzip(archive, dest) == 2
    assert (dest / "CUAD_v1" / "a.txt").read_bytes() == b"hello"
    assert (dest / "CUAD_v1" / "sub" / "b.txt").read_text() == "LECLANCHÉ"
    assert not (dest / "__MACOSX").exists()
    assert not (dest / "CUAD_v1" / ".DS_Store").exists()


@pytest.mark.parametrize(
    "name",
    ["../evil.txt", "a/../../evil.txt", "/etc/evil", "C:/evil.txt", "a\\..\\evil.txt"],
)
def test_unsafe_paths_are_refused(tmp_path: Path, name: str) -> None:
    archive = tmp_path / "a.zip"
    with zipfile.ZipFile(archive, "w") as out:
        info = zipfile.ZipInfo("placeholder")
        info.filename = name  # ZipInfo() would clean the name; a hostile zip need not
        out.writestr(info, b"x")
    with pytest.raises(UnpackError, match="unsafe path"):
        safe_unzip(archive, _dest(tmp_path))
    assert not (tmp_path / "evil.txt").exists()


def test_a_symlink_is_refused(tmp_path: Path) -> None:
    archive = tmp_path / "a.zip"
    with zipfile.ZipFile(archive, "w") as out:
        info = zipfile.ZipInfo("link")
        info.external_attr = (stat.S_IFLNK | 0o777) << 16
        out.writestr(info, "/etc/passwd")
    with pytest.raises(UnpackError, match="symbolic link"):
        safe_unzip(archive, _dest(tmp_path))


def test_too_many_entries(tmp_path: Path) -> None:
    archive = _zip(tmp_path / "a.zip", {f"f{n}.txt": b"x" for n in range(5)})
    with pytest.raises(UnpackError, match="5 entries"):
        safe_unzip(archive, _dest(tmp_path), UnpackLimits(max_entries=4))


def test_a_file_too_large(tmp_path: Path) -> None:
    archive = _zip(tmp_path / "a.zip", {"big.bin": b"x" * 2_000}, zipfile.ZIP_STORED)
    with pytest.raises(UnpackError, match="larger than 1,000 bytes"):
        safe_unzip(archive, _dest(tmp_path), UnpackLimits(max_file_bytes=1_000))


def test_too_much_in_all(tmp_path: Path) -> None:
    archive = _zip(
        tmp_path / "a.zip", {"a.bin": b"x" * 600, "b.bin": b"y" * 600}, zipfile.ZIP_STORED
    )
    with pytest.raises(UnpackError, match="more than 1,000 bytes"):
        safe_unzip(archive, _dest(tmp_path), UnpackLimits(max_total_bytes=1_000))


def test_a_zip_bomb_ratio(tmp_path: Path) -> None:
    archive = _zip(tmp_path / "a.zip", {"zeros.bin": b"\0" * 1_000_000})
    with pytest.raises(UnpackError, match="compressed too much"):
        safe_unzip(archive, _dest(tmp_path))


def test_a_header_that_lies_about_its_size(tmp_path: Path) -> None:
    archive = _zip(tmp_path / "a.zip", {"a.txt": b"x" * 100}, zipfile.ZIP_STORED)
    data = bytearray(archive.read_bytes())
    # The central directory's uncompressed size for the only entry: offset 24 of its header.
    central = data.rfind(b"PK\x01\x02")
    data[central + 24 : central + 28] = (10).to_bytes(4, "little")
    archive.write_bytes(bytes(data))
    with pytest.raises((UnpackError, zipfile.BadZipFile)):
        safe_unzip(archive, _dest(tmp_path), UnpackLimits(max_ratio=1_000))


def test_an_existing_file_is_not_overwritten(tmp_path: Path) -> None:
    archive = _zip(tmp_path / "a.zip", {"a.txt": b"new"})
    dest = _dest(tmp_path)
    (dest / "a.txt").write_bytes(b"old")
    with pytest.raises(FileExistsError):
        safe_unzip(archive, dest)
    assert (dest / "a.txt").read_bytes() == b"old"
