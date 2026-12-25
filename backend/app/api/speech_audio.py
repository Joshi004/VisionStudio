"""`/api/projects/{project_id}/speech-audio`: the Speech stage of a story project (PHASE-019).

- `GET ...` answers where the audio of every speech unit stands, scene by scene: its status
  (`unavailable`, `none`, `in_progress`, `failed`, `ready`, `out_of_date`), the voice and Breeze
  mode it is spoken with, the stored audio and its **measured** length, why out-of-date audio
  no longer matches, and whether Make may be pressed. The units themselves (text, estimate) come
  from `GET .../speech-units`; this answer is keyed by their ids. All of it is worked out on
  every read.
- `POST .../run` ("Make all") starts the speech of every unit that has no current audio. The
  others are skipped, with the reason.
- `POST .../{scene_id}/{unit_id}/run` starts the speech of one unit, again if it is made.
- For a continuous explainer (FLOW-003) each scene is spoken as one take: `continuous` is true,
  each scene has a `take` with the same kind of state as a unit's, "Make all" starts one take per
  scene, and `POST .../{scene_id}/take/run` starts the take of one scene. Its units are not
  spoken one by one.
- A recorded project (REC-002) can also have the speech model speak some of its scenes
  (REC-007), in the presenter's voice. Each scene says which take it uses (`take_source`) and
  keeps the other (`other_take`). `POST .../{scene_id}/take/run` makes the generated take and
  switches the scene to it, "Make all" makes only the scenes with no usable recorded take, and
  `PUT .../{scene_id}/take/source` switches a scene either way without making anything.
- `GET .../{scene_id}/words` (UX-021) answers the timed words of one scene's stored speech, for
  the players' word track: the take in use and the other take, where each unit sits in the take
  in use, and, for a project that speaks unit by unit, each unit's words. Read-only.

A speech is made by the `synthesize_speech_unit` job (`services/speech_synthesis.py`). For an
explainer, each unit also says where the timing of its words stands
(`word_timing`, `services/word_timings.py`). The answers never return ORM objects.
"""

from __future__ import annotations

from typing import Annotated, Literal, cast

from fastapi import APIRouter, HTTPException, Path, status
from pydantic import BaseModel

from app.api.discovery import DiscoveryJobOut
from app.api.environment_links import DiscoveryId
from app.api.errors import ErrorResponse
from app.api.jobs import JobStatus
from app.api.projects import TakeSource, load_project
from app.db.models import Job, SpeechUnitAudio
from app.db.session import SessionDep
from app.jobs import dispatcher
from app.services import speech_synthesis, take_timings, word_timings
from app.services.speech_synthesis import TakeEntry, UnitEntry
from app.services.storage import media_url
from app.services.word_timings import WordTimingError

router = APIRouter()

UnitId = Annotated[str, Path(pattern=r"^su_[0-9]+$", max_length=24)]

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "No such project."}}
_INVALID = {
    422: {
        "model": ErrorResponse,
        "description": "The scene or unit is not in the newest plan, the plan is out of date, "
        "or the unit has no voice to speak with yet.",
    }
}

Status = Literal["unavailable", "none", "in_progress", "failed", "ready", "out_of_date"]
Mode = Literal["clone", "direction"]
WordTimingStatus = Literal["none", "in_progress", "failed", "timed", "estimated"]


def _job_out(job: Job | None) -> DiscoveryJobOut | None:
    if job is None:
        return None
    return DiscoveryJobOut(
        id=job.id,
        # The database CHECK constraint keeps this to the allowed values.
        status=cast(JobStatus, job.status),
        phase=job.phase,
        error=job.error,
    )


class SpeechAudioOut(BaseModel):
    """The stored speech of a unit and its measured length."""

    url: str
    measured_seconds: float
    sample_rate: int | None


class WordTimingOut(BaseModel):
    """Where the word timing of a unit's stored speech stands (EXPLAINER-007). `estimated`
    means too few words matched what Parakeet heard, so each word got its share of the speech's
    length instead.
    """

    status: WordTimingStatus
    # Of a timed or estimated speech: the share of script words that matched, the share that was
    # needed, and what Parakeet heard.
    match_percent: float | None
    threshold: int | None
    heard_text: str | None
    # Why a `failed` timing failed.
    error: str | None


class SpeechUnitAudioOut(BaseModel):
    """Where the audio of one speech unit stands."""

    unit_id: str
    status: Status
    # Why out-of-date audio no longer matches the unit, one sentence each.
    reasons: list[str]
    # The voice the unit is spoken in now, and how.
    voice_id: int | None
    voice_name: str | None
    mode: Mode | None
    instruction: str | None
    # The newest stored audio of what the unit is now. Plays while a new one is being made.
    audio: SpeechAudioOut | None
    # Why a `failed` speech failed.
    error: str | None
    can_run: bool
    blocked_reason: str | None
    # The newest job of this unit's current speech, whatever its status.
    job: DiscoveryJobOut | None
    # The time of each word of the stored speech. None unless the project is an explainer, and
    # the unit has stored audio.
    word_timing: WordTimingOut | None


class SpeechTakeOut(BaseModel):
    """Where the one take of a scene of a continuous explainer stands (FLOW-003). The voice is
    the presenter's, the mode is always `direction`, and `instruction` is the presenter delivery.
    """

    status: Status
    # Why out-of-date audio no longer matches the scene, one sentence each.
    reasons: list[str]
    voice_id: int | None
    voice_name: str | None
    instruction: str
    # What the take says: the scene's unit texts joined.
    text: str
    # The newest stored audio of what the take is now. Plays while a new one is being made.
    audio: SpeechAudioOut | None
    # Why a `failed` take failed.
    error: str | None
    can_run: bool
    blocked_reason: str | None
    job: DiscoveryJobOut | None
    # The time of each word of the stored take (FLOW-004). None until the take has stored audio
    # (and for a project that does not time its takes).
    word_timing: WordTimingOut | None
    # Recorded take only (REC-007): a full recording is about to give the scene its take.
    awaiting_recording: bool


class SpeechSceneAudioOut(BaseModel):
    scene_id: str
    units: list[SpeechUnitAudioOut]
    # None unless the project is a continuous explainer and the scene has units. In a recorded
    # project it is the take in use: the recorded one, or the generated one (REC-007).
    take: SpeechTakeOut | None
    # Where `take` comes from (REC-007): `generated` (the speech model) or `recorded`.
    take_source: TakeSource
    # Recorded projects only: the take of the other kind, kept so the scene can be switched.
    other_take: SpeechTakeOut | None


class SpeechAudioStateOut(BaseModel):
    # None when the project has no discovered scenes yet.
    scenes_version: int | None
    scenes: list[SpeechSceneAudioOut]
    # Why nothing can be made yet, or None.
    blocked_reason: str | None
    # True for a continuous explainer, whose scenes are spoken as takes.
    continuous: bool
    # Where the takes come from by default (REC-002): `recorded` means a person records them,
    # but a scene can still be switched to a generated take (REC-007). `generated` for every
    # other project.
    take_source: TakeSource


class SpeechAudioSkippedOut(BaseModel):
    scene_id: str
    # None for the take of a scene.
    unit_id: str | None
    reason: str


class SpeechAudioRunAllOut(BaseModel):
    job_ids: list[int]
    skipped: list[SpeechAudioSkippedOut]


class SpeechAudioRunOut(BaseModel):
    job_id: int


class TimedWordOut(BaseModel):
    """One script word of a speech and when it is said, in seconds from the start of the file."""

    text: str
    start: float
    end: float


class SpeechWordsOut(BaseModel):
    """The timed words of one stored speech (EXPLAINER-007). `estimated` means too few words
    matched what was heard, so each word got its share of the speech's length.
    """

    # The stored speech the words belong to, the same URL as the state's `audio.url`.
    url: str
    source: Literal["timed", "estimated"]
    words: list[TimedWordOut]


class UnitSpanOut(BaseModel):
    """Where one speech unit sits inside its scene's take, in seconds from the take's start."""

    unit_id: str
    start: float
    end: float


class UnitWordsOut(BaseModel):
    unit_id: str
    words: SpeechWordsOut


class SceneSpeechWordsOut(BaseModel):
    scene_id: str
    # The take in use and the other take (recorded projects), when stored and timed.
    take: SpeechWordsOut | None
    other_take: SpeechWordsOut | None
    # Where each unit sits in the take in use. Empty unless the take's words line up with the
    # current units (FLOW-004).
    take_spans: list[UnitSpanOut]
    # A project that speaks unit by unit: the words of each unit's stored, timed speech.
    units: list[UnitWordsOut]


def _word_timing_out(entry: word_timings.TimingEntry | None) -> WordTimingOut | None:
    if entry is None:
        return None
    timing = entry.timing
    return WordTimingOut(
        status=entry.status,
        match_percent=timing.match_percent if timing is not None else None,
        threshold=timing.threshold if timing is not None else None,
        heard_text=timing.heard_text if timing is not None else None,
        error=entry.error,
    )


def _unit_out(
    item: UnitEntry, timings: dict[int, word_timings.TimingEntry] | None
) -> SpeechUnitAudioOut:
    audio = item.audio
    return SpeechUnitAudioOut(
        unit_id=item.unit["id"],
        status=item.status,
        reasons=item.reasons,
        voice_id=item.voice.id if item.voice is not None else None,
        voice_name=item.voice.name if item.voice is not None else None,
        # The database CHECK constraint keeps the mode to the two allowed values.
        mode=cast(Mode | None, item.mode),
        instruction=item.instruction,
        audio=_audio_out(audio),
        error=item.error,
        can_run=item.can_run,
        blocked_reason=item.blocked_reason,
        job=_job_out(item.job),
        word_timing=(
            _word_timing_out(timings.get(audio.id))
            if timings is not None and audio is not None
            else None
        ),
    )


def _audio_out(audio: SpeechUnitAudio | None) -> SpeechAudioOut | None:
    if audio is None or audio.path is None or audio.duration_s is None:
        return None
    return SpeechAudioOut(
        url=media_url(audio.path),
        measured_seconds=audio.duration_s,
        sample_rate=audio.sample_rate,
    )


def _take_out(
    take: TakeEntry | None, timings: dict[int, word_timings.TimingEntry] | None
) -> SpeechTakeOut | None:
    if take is None:
        return None
    return SpeechTakeOut(
        status=take.status,
        reasons=take.reasons,
        voice_id=take.voice.id if take.voice is not None else None,
        voice_name=take.voice.name if take.voice is not None else None,
        instruction=take.instruction,
        text=take.text,
        audio=_audio_out(take.audio),
        error=take.error,
        can_run=take.can_run,
        blocked_reason=take.blocked_reason,
        job=_job_out(take.job),
        word_timing=(
            _word_timing_out(timings.get(take.audio.id))
            if timings is not None and take.audio is not None
            else None
        ),
        awaiting_recording=take.awaiting_recording,
    )


def _words_out(
    audio: SpeechUnitAudio | None, timings: dict[int, word_timings.TimingEntry]
) -> SpeechWordsOut | None:
    """The timed words of one stored speech, or None while it has none."""
    if audio is None or audio.path is None:
        return None
    entry = timings.get(audio.id)
    timing = entry.timing if entry is not None else None
    if timing is None or not isinstance(timing.words, list):
        return None
    return SpeechWordsOut(
        url=media_url(audio.path),
        source="estimated" if timing.source == word_timings.SOURCE_ESTIMATED else "timed",
        words=[
            TimedWordOut(
                text=str(word.get("text", "")),
                start=float(word.get("start", 0.0)),
                end=float(word.get("end", 0.0)),
            )
            for word in timing.words
            if isinstance(word, dict)
        ],
    )


def _refused(exc: speech_synthesis.SpeechSynthesisError) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))


@router.get(
    "/projects/{project_id}/speech-audio",
    response_model=SpeechAudioStateOut,
    responses=_NOT_FOUND,
)
async def get_speech_audio(project_id: int, session: SessionDep) -> SpeechAudioStateOut:
    project = await load_project(session, project_id)
    current = await speech_synthesis.state(session, project)
    timings = await word_timings.state(session, project) if word_timings.wanted(project) else None
    return SpeechAudioStateOut(
        scenes_version=current.scenes_version,
        scenes=[
            SpeechSceneAudioOut(
                scene_id=scene.scene.item["id"],
                units=[_unit_out(item, timings) for item in scene.units],
                take=_take_out(scene.take, timings),
                # The scene's source is `generated` or `recorded`, nothing else.
                take_source=cast(TakeSource, scene.source),
                other_take=_take_out(scene.other_take, timings),
            )
            for scene in current.scenes
        ],
        blocked_reason=current.blocked_reason,
        continuous=current.continuous,
        # The database CHECK constraint keeps this to the two allowed values.
        take_source=cast(TakeSource, project.take_source),
    )


@router.get(
    "/projects/{project_id}/speech-audio/{scene_id}/words",
    response_model=SceneSpeechWordsOut,
    responses={404: {"model": ErrorResponse, "description": "No such project or scene."}},
)
async def get_scene_words(
    project_id: int, scene_id: DiscoveryId, session: SessionDep
) -> SceneSpeechWordsOut:
    """The timed words of one scene's stored speech, for the players' word track (UX-021). A
    speech whose words are not timed (yet) is left out. Read-only.
    """
    project = await load_project(session, project_id)
    current = await speech_synthesis.state(session, project)
    scene = next(
        (item for item in current.scenes if item.scene.item["id"] == scene_id),
        None,
    )
    if scene is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"There is no scene '{scene_id}'.")
    timings = await word_timings.state(session, project) if word_timings.wanted(project) else {}
    take = _words_out(scene.take.audio if scene.take is not None else None, timings)
    spans: list[UnitSpanOut] = []
    if take is not None and scene.take is not None and scene.take.status == "ready":
        try:
            spans = [
                UnitSpanOut(unit_id=span.unit_id, start=span.start, end=span.end)
                for span in take_timings.unit_spans(
                    [unit.unit for unit in scene.units],
                    [word.model_dump() for word in take.words],
                )
            ]
        except WordTimingError:
            spans = []
    units: list[UnitWordsOut] = []
    if scene.take is None:
        for unit in scene.units:
            words = _words_out(unit.audio, timings)
            if words is not None:
                units.append(UnitWordsOut(unit_id=str(unit.unit["id"]), words=words))
    return SceneSpeechWordsOut(
        scene_id=scene_id,
        take=take,
        other_take=_words_out(
            scene.other_take.audio if scene.other_take is not None else None, timings
        ),
        take_spans=spans,
        units=units,
    )


@router.post(
    "/projects/{project_id}/speech-audio/run",
    response_model=SpeechAudioRunAllOut,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def run_all(project_id: int, session: SessionDep) -> SpeechAudioRunAllOut:
    """Starts the speech of every unit that has no current audio. Every other unit is skipped,
    with the reason.
    """
    project = await load_project(session, project_id)
    try:
        started = await speech_synthesis.start_all(session, project)
    except speech_synthesis.SpeechSynthesisError as exc:
        raise _refused(exc) from exc
    if started.job_ids:
        dispatcher.nudge()
    return SpeechAudioRunAllOut(
        job_ids=started.job_ids,
        skipped=[
            SpeechAudioSkippedOut(scene_id=item.scene_id, unit_id=item.unit_id, reason=item.reason)
            for item in started.skipped
        ],
    )


class SceneTakeSourceIn(BaseModel):
    """Which take of a scene of a recorded project goes into the video (REC-007)."""

    source: TakeSource


@router.put(
    "/projects/{project_id}/speech-audio/{scene_id}/take/source",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**_NOT_FOUND, **_INVALID},
)
async def put_take_source(
    project_id: int, scene_id: DiscoveryId, body: SceneTakeSourceIn, session: SessionDep
) -> None:
    """Switches one scene of a recorded project between its recorded take and its generated
    take. Nothing is made and nothing is deleted. Refused for a project whose voice is not
    recorded.
    """
    project = await load_project(session, project_id)
    try:
        await speech_synthesis.set_take_source(session, project, scene_id, body.source)
    except speech_synthesis.SpeechSynthesisError as exc:
        raise _refused(exc) from exc


# Declared before the unit's route: "take" would otherwise be read as a unit id.
@router.post(
    "/projects/{project_id}/speech-audio/{scene_id}/take/run",
    response_model=SpeechAudioRunOut,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def run_take(
    project_id: int, scene_id: DiscoveryId, session: SessionDep
) -> SpeechAudioRunOut:
    """Starts the take of one scene of a continuous explainer, again if it is made. Refused while
    that very take is already being made, and for a project that does not speak in takes.
    """
    project = await load_project(session, project_id)
    try:
        job = await speech_synthesis.start_take(session, project, scene_id)
    except speech_synthesis.SpeechSynthesisError as exc:
        raise _refused(exc) from exc
    dispatcher.nudge()
    return SpeechAudioRunOut(job_id=job.id)


@router.post(
    "/projects/{project_id}/speech-audio/{scene_id}/{unit_id}/run",
    response_model=SpeechAudioRunOut,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**_NOT_FOUND, **_INVALID},
)
async def run_one(
    project_id: int, scene_id: DiscoveryId, unit_id: UnitId, session: SessionDep
) -> SpeechAudioRunOut:
    """Starts the speech of one unit, again if it is made. Refused while that very speech is
    already being made.
    """
    project = await load_project(session, project_id)
    try:
        job = await speech_synthesis.start_unit(session, project, scene_id, unit_id)
    except speech_synthesis.SpeechSynthesisError as exc:
        raise _refused(exc) from exc
    dispatcher.nudge()
    return SpeechAudioRunOut(job_id=job.id)
