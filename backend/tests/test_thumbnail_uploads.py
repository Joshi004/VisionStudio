"""A thumbnail the owner brings (`services/thumbnails.py`: `add_upload`, `set_crop`): the
uploaded picture is cropped to the thumbnail size where the owner placed the crop, chosen at
once, and kept under YouTube's 2 MB limit. Nothing is paid or remote.
"""

from __future__ import annotations

import hashlib
import os
import uuid
from pathlib import Path

import pytest
from PIL import Image
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.models import LabImage, Project, Thumbnail
from app.services import thumbnail_compose, thumbnails, youtube_draft
from app.services.storage import Storage

pytestmark = pytest.mark.anyio

_RED = (220, 30, 30)
_BLUE = (30, 30, 220)


@pytest.fixture
def store(storage: Storage, monkeypatch: pytest.MonkeyPatch) -> Storage:
    monkeypatch.setattr("app.services.thumbnails.get_storage", lambda: storage)
    return storage


def _project(project_id: int = 1, orientation: str = "landscape") -> Project:
    return Project(
        id=project_id,
        name=f"Project {project_id}",
        orientation=orientation,
        kind="explainer",
        gen_width=1920,
        gen_height=1088,
        out_width=1920,
        out_height=1080,
    )


def _two_band_picture(width: int, height: int, *, vertical: bool) -> Image.Image:
    """Red in the first half and blue in the second: the top and bottom halves when `vertical`,
    otherwise the left and right halves.
    """
    picture = Image.new("RGB", (width, height), _BLUE)
    box = (0, 0, width, height // 2) if vertical else (0, 0, width // 2, height)
    picture.paste(_RED, box)
    return picture


async def _upload(
    session: AsyncSession, storage: Storage, picture: Image.Image, origin: str = "upload"
) -> LabImage:
    relative_path = f"lab/{uuid.uuid4().hex}.png"
    path = storage.get_path(relative_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    picture.save(path, format="PNG")
    data = path.read_bytes()
    image = LabImage(
        origin=origin,
        path=relative_path,
        mime="image/png",
        width=picture.width,
        height=picture.height,
        size_bytes=len(data),
        sha256=hashlib.sha256(data).hexdigest(),
    )
    session.add(image)
    await session.commit()
    return image


def _pixel(storage: Storage, row: Thumbnail, x: int, y: int) -> tuple[int, int, int]:
    assert row.path is not None
    with Image.open(storage.get_path(row.path)) as finished:
        return finished.convert("RGB").getpixel((x, y))  # type: ignore[return-value]


def _close(actual: tuple[int, int, int], expected: tuple[int, int, int]) -> bool:
    return all(abs(a - b) <= 12 for a, b in zip(actual, expected, strict=True))


async def test_a_tall_picture_is_cropped_where_the_owner_put_the_crop(
    sessions: async_sessionmaker[AsyncSession], store: Storage
) -> None:
    async with sessions() as session:
        project = _project()
        session.add(project)
        await session.commit()
        # 4:3: covering 1280 x 720 leaves 960 px of height, so 240 px are cropped away.
        image = await _upload(session, store, _two_band_picture(1280, 960, vertical=True))

        top = await thumbnails.add_upload(session, project, image.id, None, 0.0)
        assert (top.width, top.height) == (1280, 720)
        assert top.origin == thumbnails.ORIGIN_UPLOAD
        assert top.headline == ""
        # The crop keeps the top edge: 480 of the 720 rows are red.
        assert _close(_pixel(store, top, 640, 10), _RED)
        assert _close(_pixel(store, top, 640, 470), _RED)
        assert _close(_pixel(store, top, 640, 710), _BLUE)

        bottom = await thumbnails.add_upload(session, project, image.id, None, 1.0)
        # The crop keeps the bottom edge: only the top 240 rows are red.
        assert _close(_pixel(store, bottom, 640, 230), _RED)
        assert _close(_pixel(store, bottom, 640, 250), _BLUE)


async def test_a_portrait_project_gets_a_portrait_thumbnail(
    sessions: async_sessionmaker[AsyncSession], store: Storage
) -> None:
    async with sessions() as session:
        project = _project(orientation="portrait")
        session.add(project)
        await session.commit()
        image = await _upload(session, store, _two_band_picture(1600, 1600, vertical=False))
        row = await thumbnails.add_upload(session, project, image.id, 0.0, None)
        assert (row.width, row.height) == (720, 1280)
        assert row.path is not None
        with Image.open(store.get_path(row.path)) as finished:
            assert finished.size == (720, 1280)
        # The square picture is scaled to 1280 wide and the crop keeps its left edge: the red
        # half ends at x = 640 of the 720 kept.
        assert _close(_pixel(store, row, 600, 640), _RED)
        assert _close(_pixel(store, row, 700, 640), _BLUE)


async def test_the_upload_is_chosen_and_the_earlier_choice_cleared(
    sessions: async_sessionmaker[AsyncSession], store: Storage
) -> None:
    async with sessions() as session:
        project = _project()
        session.add(project)
        earlier = Thumbnail(
            project_id=1, headline="Old", text_area="left", chosen=True, path="1/old.png"
        )
        session.add(earlier)
        await session.commit()
        image = await _upload(session, store, _two_band_picture(1280, 720, vertical=True))

        row = await thumbnails.add_upload(session, project, image.id, None, None)
        await session.refresh(earlier)
        assert row.chosen
        assert not earlier.chosen
        assert await thumbnails.chosen_id(session, project.id) == row.id


async def test_moving_the_crop_draws_again_and_removes_the_old_file(
    sessions: async_sessionmaker[AsyncSession], store: Storage
) -> None:
    async with sessions() as session:
        project = _project()
        session.add(project)
        await session.commit()
        image = await _upload(session, store, _two_band_picture(1280, 960, vertical=True))
        row = await thumbnails.add_upload(session, project, image.id, None, 0.0)
        assert row.path is not None
        old_path = store.get_path(row.path)
        assert old_path.is_file()

        moved = await thumbnails.set_crop(session, project, row.id, None, 1.0)
        assert moved.crop_y == 1.0
        assert not old_path.is_file()
        assert _close(_pixel(store, moved, 640, 250), _BLUE)

        # A headline added later keeps the crop.
        await thumbnails.set_headline(session, project, row.id, "Look")
        assert _close(_pixel(store, row, 640, 250), _BLUE)


async def test_only_an_uploaded_picture_is_accepted(
    sessions: async_sessionmaker[AsyncSession], store: Storage
) -> None:
    async with sessions() as session:
        project = _project()
        session.add(project)
        generated = Thumbnail(project_id=1, headline="", text_area="left")
        session.add(generated)
        await session.commit()
        result = await _upload(
            session, store, _two_band_picture(1280, 720, vertical=True), origin="result"
        )

        with pytest.raises(thumbnails.ThumbnailError, match="no such uploaded picture"):
            await thumbnails.add_upload(session, project, result.id, None, None)
        with pytest.raises(thumbnails.ThumbnailError, match="no such uploaded picture"):
            await thumbnails.add_upload(session, project, 999, None, None)
        with pytest.raises(thumbnails.ThumbnailError, match="Only a picture you uploaded"):
            await thumbnails.set_crop(session, project, generated.id, None, None)


async def test_a_picture_too_large_as_png_is_stored_as_a_jpeg_under_2_mb(
    sessions: async_sessionmaker[AsyncSession], store: Storage
) -> None:
    async with sessions() as session:
        project = _project()
        session.add(project)
        await session.commit()
        # Random noise does not compress: as a 1280 x 720 PNG it is about 2.7 MB.
        noise = Image.frombytes("RGB", (1280, 720), os.urandom(1280 * 720 * 3))
        image = await _upload(session, store, noise)
        row = await thumbnails.add_upload(session, project, image.id, None, None)
        assert row.path is not None
        assert row.path.endswith(".jpg")
        stored: Path = store.get_path(row.path)
        assert stored.stat().st_size <= thumbnail_compose.MAX_FILE_BYTES
        with Image.open(stored) as finished:
            assert finished.format == "JPEG"
            assert finished.size == (1280, 720)


async def test_a_plain_picture_stays_a_png(
    sessions: async_sessionmaker[AsyncSession], store: Storage
) -> None:
    async with sessions() as session:
        project = _project()
        session.add(project)
        await session.commit()
        image = await _upload(session, store, _two_band_picture(640, 360, vertical=True))
        row = await thumbnails.add_upload(session, project, image.id, None, None)
        assert row.path is not None and row.path.endswith(".png")
        # A small picture is enlarged, and the owner is told.
        warnings = thumbnails.fit_warnings(project, image)
        assert any("enlarged" in warning for warning in warnings)


async def test_a_chosen_upload_is_ready_for_youtube(
    sessions: async_sessionmaker[AsyncSession], store: Storage
) -> None:
    async with sessions() as session:
        project = _project()
        session.add(project)
        await session.commit()
        image = await _upload(session, store, _two_band_picture(1280, 720, vertical=True))
        row = await thumbnails.add_upload(session, project, image.id, None, None)

        situation = await youtube_draft.thumbnail_situation(session, project)
        assert situation.status == "ready"
        assert situation.chosen is not None and situation.chosen.id == row.id
        assert await youtube_draft.has_chosen_thumbnail(session, project.id)

        state = await thumbnails.state(session, project)
        entry = next(e for e in state.thumbnails if e.row.id == row.id)
        assert entry.source is not None and entry.source.id == image.id
        assert entry.reasons == []
