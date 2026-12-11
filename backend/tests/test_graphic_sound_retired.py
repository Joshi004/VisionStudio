"""The per-project graphic sound and the beat sounds retired (SND-007): a project's graphics sound
from the channel's sound kit, the Sound effects step makes only the evidence sound, the beat
settings are gone, and a render of a graphics-only project still has sound effects.
"""

from __future__ import annotations

from typing import Any

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core import settings as settings_service
from app.db.models import Project, SoundKitSource, SoundKitTake
from app.services import projects, render_sound_effects, sound_effects

pytestmark = pytest.mark.anyio


def _project(*, graphics: bool = True, evidence: bool = False, switch: bool = True) -> Project:
    return Project(
        id=5,
        kind=projects.KIND_EXPLAINER,
        voice_track=projects.VOICE_CONTINUOUS,
        sound_effects=switch,
        graphics=graphics,
        evidence=evidence,
    )


def test_a_project_makes_only_its_evidence_sound() -> None:
    assert sound_effects.roles(_project(graphics=True, evidence=True)) == ("evidence",)
    assert sound_effects.roles(_project(graphics=True, evidence=False)) == ()
    assert not sound_effects.wanted(_project(graphics=True, evidence=False))


def test_a_graphics_only_project_still_has_sound_effects_in_its_render() -> None:
    assert sound_effects.graphic_sounds(_project())
    assert sound_effects.in_render(_project())
    assert sound_effects.in_render(_project(graphics=False, evidence=True))
    assert not sound_effects.in_render(_project(graphics=False, evidence=False))
    assert not sound_effects.in_render(_project(switch=False))


async def test_a_graphic_sound_run_is_refused() -> None:
    session: Any = None  # refused before anything is read
    with pytest.raises(sound_effects.SoundEffectError) as raised:
        await sound_effects.start_run(session, _project(evidence=True), role="graphic")
    assert str(raised.value) == sound_effects.GRAPHIC_RETIRED_MESSAGE


def test_the_beat_settings_are_gone() -> None:
    keys = {spec.key for spec in settings_service.REGISTRY}
    assert "graphic_beat_sounds" not in keys
    assert "graphic_beat_sound_db" not in keys
    assert settings_service.SOUND_EFFECT_LEVEL_KEY in keys


async def test_the_gate_gives_a_graphics_only_project_the_kit(
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as session:
        source = SoundKitSource(role="pop", origin="generated", batch_key="b")
        session.add(source)
        await session.flush()
        session.add(
            SoundKitTake(
                source_id=source.id,
                role="pop",
                state="kept",
                hit_index=0,
                path="kit/" + "c" * 32 + ".flac",
                start_s=0.0,
                end_s=0.2,
                duration_s=0.2,
                peak_s=0.01,
                gain_db=0.0,
                level_lufs=-26.0,
                check_result={"passed": True, "problems": [], "facts": {}},
            )
        )
        await session.commit()
        found = await render_sound_effects.gate(session, _project())
    assert found is not None
    assert found.takes == {}
    assert [take.role for take in found.kit["pop"]] == ["pop"]
    assert found.kit["tick"] == ()
    assert found.kit_signature
    assert found.project_id == 5
    # The default level (-14 dB) brings a kit take (-26 LUFS) to −16 + −14 − (−26).
    assert found.base_gain_db == pytest.approx(-4.0)
    async with sessions() as session:
        assert await render_sound_effects.gate(session, _project(graphics=False)) is None
