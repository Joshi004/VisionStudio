"""Deleting a saved voice (UX-030, B-8): refused while a character, an earlier version of one,
or a project's narrator speaks with it, or while a speech is being made with it; otherwise the
row goes, and the recording too unless a Voice lab run stores the same file. The routes answer
404 and 409.
"""

from __future__ import annotations

from typing import Any

import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api import voice_lab as voice_lab_api
from app.db.models import (
    Job,
    LabVoiceRun,
    LibraryCharacter,
    LibraryCharacterVersion,
    NarratorVoice,
    Project,
    Voice,
)
from app.services import voice_deletion
from app.services.storage import Storage

pytestmark = pytest.mark.anyio

UPLOAD_PATH = "lab/" + "a" * 32 + ".wav"
RUN_PATH = "lab/" + "b" * 32 + ".wav"


async def _add(sessions: async_sessionmaker[AsyncSession], *rows: Any) -> None:
    async with sessions() as session:
        session.add_all(rows)
        await session.commit()


def _voice(voice_id: int, path: str = UPLOAD_PATH, **fields: Any) -> Voice:
    values: dict[str, Any] = {
        "id": voice_id,
        "name": f"Voice {voice_id}",
        "path": path,
        "mime": "audio/wav",
        "size_bytes": 4,
        "sha256": "0" * 64,
        "duration_s": 1.0,
        "transcript": "Hello.",
        "origin": "upload",
    }
    return Voice(**(values | fields))


def _store(storage: Storage, path: str) -> None:
    target = storage.get_path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(b"RIFF")


async def _voices(sessions: async_sessionmaker[AsyncSession]) -> list[int]:
    async with sessions() as session:
        return list((await session.execute(select(Voice.id))).scalars())


async def test_unused_voice_is_deleted_with_its_recording(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    _store(storage, UPLOAD_PATH)
    await _add(sessions, _voice(1))
    async with sessions() as session:
        found = await voice_deletion.preview(session, 1)
        assert found.used_by == []
        assert found.blocked_reason is None
        assert found.shares_file is False
        await voice_deletion.delete(session, storage, 1)
    assert await _voices(sessions) == []
    assert not storage.get_path(UPLOAD_PATH).exists()


async def test_voice_from_a_run_keeps_the_runs_file(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    _store(storage, RUN_PATH)
    run = LabVoiceRun(id=5, mode="design", text="Hello.", params={}, path=RUN_PATH)
    await _add(sessions, run, _voice(2, RUN_PATH, origin="lab_run", lab_voice_run_id=5))
    async with sessions() as session:
        assert (await voice_deletion.preview(session, 2)).shares_file is True
        await voice_deletion.delete(session, storage, 2)
    assert await _voices(sessions) == []
    assert storage.get_path(RUN_PATH).exists()


async def test_refused_while_a_character_or_narrator_speaks_with_it(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    _store(storage, UPLOAD_PATH)
    project = Project(
        id=7,
        name="Pilot",
        orientation="landscape",
        gen_width=1280,
        gen_height=704,
        out_width=1920,
        out_height=1080,
        fps=24,
    )
    await _add(
        sessions,
        _voice(3),
        LibraryCharacter(id=1, name="Mike", voice_id=3),
        LibraryCharacter(id=2, name="Simi"),
        LibraryCharacterVersion(
            character_id=2, version=1, profile={}, voice_id=3, look_references=[]
        ),
        project,
        NarratorVoice(project_id=7, version=1, source="manual", voice_id=3, inputs={}),
    )
    async with sessions() as session:
        found = await voice_deletion.preview(session, 3)
        assert found.used_by == [
            "Character 'Mike'",
            "Character 'Simi', earlier version 1",
            "Project 'Pilot' (narrator)",
        ]
        assert found.blocked_reason == voice_deletion.IN_USE_REASON
        with pytest.raises(voice_deletion.VoiceInUseError):
            await voice_deletion.delete(session, storage, 3)
    assert await _voices(sessions) == [3]
    assert storage.get_path(UPLOAD_PATH).exists()


async def test_refused_while_a_speech_is_being_made_with_it(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    job = Job(id=11, type="lab_voice", status="running", provider="gpu", input={})
    run = LabVoiceRun(id=6, mode="clone", text="Hi.", params={}, voice_id=4, job_id=11)
    await _add(sessions, _voice(4), job, run)
    async with sessions() as session:
        found = await voice_deletion.preview(session, 4)
        assert found.used_by == []
        assert found.blocked_reason == voice_deletion.RUNNING_REASON


async def test_routes_answer_404_and_409(
    sessions: async_sessionmaker[AsyncSession], storage: Storage
) -> None:
    await _add(sessions, _voice(8), LibraryCharacter(id=3, name="Arjuna", voice_id=8))
    async with sessions() as session:
        with pytest.raises(HTTPException) as missing:
            await voice_lab_api.get_voice_deletion_preview(99, session)
        assert missing.value.status_code == 404
        preview = await voice_lab_api.get_voice_deletion_preview(8, session)
        assert preview.used_by == ["Character 'Arjuna'"]
        with pytest.raises(HTTPException) as refused:
            await voice_lab_api.delete_voice(8, session, storage)
        assert refused.value.status_code == 409
