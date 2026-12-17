"""Deleting a saved voice (UI/UX revamp B-8, UX-030).

A saved voice can be deleted for good, but never while something still speaks with it:

- a library character whose voice it is now, or a saved version of a character (a project can
  be pinned to that version, and its speech would lose its voice);
- a project's narrator voice, in any of its versions;
- a Voice lab speech that is still being made with it (queued or running).

`preview` lists those places by name, so the delete dialog can say why it is refused. Nothing
else stops a delete: the Voice lab runs and Graphics lab runs that once used the voice keep
their speech, and only lose the link to it (their foreign keys are `SET NULL`), as do the
project speech pieces it read.

The recording is deleted with the row unless another row still stores the same file: a voice
saved from a Voice lab run shares that run's WAV, so the run keeps it
(`library_deletion.path_in_use`). Order, as in the other deletions: everything that could refuse
is checked first, the row is deleted and committed, then the file is removed. A failure while
removing the file is logged and never raised, because the database is already consistent.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Final

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    Job,
    LabVoiceRun,
    LibraryCharacter,
    LibraryCharacterVersion,
    NarratorVoice,
    Project,
    Voice,
)
from app.jobs import store
from app.services import library_deletion
from app.services.storage import Storage, StorageError

_logger = logging.getLogger(__name__)

IN_USE_REASON: Final = (
    "A character or a project's narrator speaks with it. Give them another voice first."
)
RUNNING_REASON: Final = (
    "A speech is being made with it. Wait for it to finish, or cancel it, first."
)


class VoiceDeletionError(ValueError):
    """The delete cannot happen. The message is meant for the user."""


class VoiceNotFoundError(VoiceDeletionError):
    """There is no such voice."""


class VoiceInUseError(VoiceDeletionError):
    """Something still speaks with the voice, or a speech is being made with it."""


@dataclass(frozen=True)
class Preview:
    voice_id: int
    name: str
    # Where the voice is still used, by name. Not empty means the delete is refused.
    used_by: list[str]
    # True when a Voice lab run stores the same recording: the file stays with the run.
    shares_file: bool
    blocked_reason: str | None


async def _uses(session: AsyncSession, voice_id: int) -> list[str]:
    """The characters, character versions and project narrators that speak with the voice."""
    used_by: list[str] = []
    current = await session.execute(
        select(LibraryCharacter.id, LibraryCharacter.name)
        .where(LibraryCharacter.voice_id == voice_id)
        .order_by(LibraryCharacter.name)
    )
    current_ids: set[int] = set()
    for character_id, name in current.all():
        current_ids.add(character_id)
        used_by.append(f"Character '{name}'")

    versions = await session.execute(
        select(LibraryCharacter.id, LibraryCharacter.name, LibraryCharacterVersion.version)
        .join(LibraryCharacter, LibraryCharacter.id == LibraryCharacterVersion.character_id)
        .where(LibraryCharacterVersion.voice_id == voice_id)
        .order_by(LibraryCharacter.name, LibraryCharacterVersion.version)
    )
    older: dict[tuple[int, str], list[int]] = {}
    for character_id, name, version in versions.all():
        if character_id not in current_ids:
            older.setdefault((character_id, name), []).append(version)
    for (_, name), numbers in older.items():
        listed = ", ".join(str(number) for number in numbers)
        word = "version" if len(numbers) == 1 else "versions"
        used_by.append(f"Character '{name}', earlier {word} {listed}")

    narrators = await session.execute(
        select(Project.name)
        .join(NarratorVoice, NarratorVoice.project_id == Project.id)
        .where(NarratorVoice.voice_id == voice_id)
        .distinct()
        .order_by(Project.name)
    )
    used_by.extend(f"Project '{name}' (narrator)" for name in narrators.scalars())
    return used_by


async def _speech_running(session: AsyncSession, voice_id: int) -> bool:
    """Whether a Voice lab speech that reads with the voice is queued or running."""
    found = await session.execute(
        select(LabVoiceRun.id)
        .join(Job, Job.id == LabVoiceRun.job_id)
        .where(LabVoiceRun.voice_id == voice_id, Job.status.in_(store.ACTIVE_STATUSES))
        .limit(1)
    )
    return found.first() is not None


async def _shares_file(session: AsyncSession, voice: Voice) -> bool:
    found = await session.execute(
        select(LabVoiceRun.id).where(LabVoiceRun.path == voice.path).limit(1)
    )
    return found.first() is not None


async def preview(session: AsyncSession, voice_id: int) -> Preview:
    """Where the voice is still used and why it cannot be deleted now, if so.

    Raises VoiceNotFoundError.
    """
    voice = await session.get(Voice, voice_id)
    if voice is None:
        raise VoiceNotFoundError(f"There is no voice {voice_id}.")
    used_by = await _uses(session, voice_id)
    blocked_reason: str | None = None
    if used_by:
        blocked_reason = IN_USE_REASON
    elif await _speech_running(session, voice_id):
        blocked_reason = RUNNING_REASON
    return Preview(
        voice_id=voice.id,
        name=voice.name,
        used_by=used_by,
        shares_file=await _shares_file(session, voice),
        blocked_reason=blocked_reason,
    )


async def delete(session: AsyncSession, storage: Storage, voice_id: int) -> None:
    """Deletes the voice and, unless another row stores it, its recording. Commits.

    Raises VoiceNotFoundError, or VoiceInUseError while something speaks with it.
    """
    found = await preview(session, voice_id)
    if found.blocked_reason is not None:
        places = f" Used by: {'; '.join(found.used_by)}." if found.used_by else ""
        raise VoiceInUseError(
            f"The voice '{found.name}' cannot be deleted: {found.blocked_reason}{places}"
        )

    voice = await session.get(Voice, voice_id)
    if voice is None:
        raise VoiceNotFoundError(f"There is no voice {voice_id}.")
    path = voice.path
    await session.delete(voice)
    await session.commit()
    _logger.info("voice %d deleted", voice_id)

    try:
        if not await library_deletion.path_in_use(session, path):
            await storage.delete_media(path)
    except (StorageError, OSError):
        _logger.warning(
            "could not delete the recording %s of voice %d", path, voice_id, exc_info=True
        )
    except Exception:
        # The database is already consistent: only the file stays behind.
        await session.rollback()
        _logger.exception("could not remove the recording of voice %d", voice_id)
