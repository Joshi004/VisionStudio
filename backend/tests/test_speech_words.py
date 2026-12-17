"""The timed words the speech players' word track reads (UX-021, `GET .../{scene}/words`)."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any, cast

from app.api.speech_audio import _words_out
from app.services import take_timings, word_timings

WORDS = [
    {"text": "Hello", "start": 0.1, "end": 0.4},
    {"text": "there.", "start": 0.45, "end": 0.8},
    {"text": "Bye.", "start": 1.2, "end": 1.5},
]


def _entry(source: str, words: list[dict[str, Any]]) -> word_timings.TimingEntry:
    timing = SimpleNamespace(source=source, words=words)
    return word_timings.TimingEntry(status="timed", timing=cast(Any, timing), error=None, job=None)


def _audio(audio_id: int, path: str | None) -> Any:
    return SimpleNamespace(id=audio_id, path=path)


def test_words_of_a_timed_speech() -> None:
    out = _words_out(_audio(7, "98/take.wav"), {7: _entry(word_timings.SOURCE_PARAKEET, WORDS)})
    assert out is not None
    assert out.source == "timed"
    assert out.url.endswith("98/take.wav")
    assert [word.text for word in out.words] == ["Hello", "there.", "Bye."]
    assert out.words[2].start == 1.2


def test_estimated_timing_says_so() -> None:
    out = _words_out(_audio(7, "98/take.wav"), {7: _entry(word_timings.SOURCE_ESTIMATED, WORDS)})
    assert out is not None and out.source == "estimated"


def test_no_words_without_stored_audio_or_timing() -> None:
    assert _words_out(None, {}) is None
    assert _words_out(_audio(7, None), {7: _entry(word_timings.SOURCE_PARAKEET, WORDS)}) is None
    assert _words_out(_audio(8, "98/take.wav"), {}) is None


def test_unit_spans_from_the_words() -> None:
    units = [{"id": "su_1", "text": "Hello there."}, {"id": "su_2", "text": "Bye."}]
    spans = take_timings.unit_spans(units, WORDS)
    assert [(span.unit_id, span.start, span.end) for span in spans] == [
        ("su_1", 0.1, 0.8),
        ("su_2", 1.2, 1.5),
    ]
