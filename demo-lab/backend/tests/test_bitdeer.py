"""The Bitdeer provider against a fake server: streams, errors and the request body."""

from __future__ import annotations

from collections.abc import AsyncIterator

import pytest

from app.core import outbound
from app.families.base import ChatRequest
from app.providers.base import ProviderError, scrub_secrets, usage_counts
from app.providers.bitdeer import MAX_TOKENS, Bitdeer
from tests.fake_bitdeer import ANSWER, USAGE, FakeBitdeer, Reply

pytestmark = pytest.mark.anyio

MODEL = "deepseek-ai/DeepSeek-V4.1-Flash-1214"
REQUEST = ChatRequest(
    messages=({"role": "system", "content": "sys"}, {"role": "user", "content": "contract"}),
    json_output=True,
)


@pytest.fixture
async def fake(monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[FakeBitdeer]:
    monkeypatch.setenv("BITDEEP_API_KEY", "sk-test-provider")
    server = FakeBitdeer()
    server.start()
    yield server
    await outbound.close()


async def _chat(fake: FakeBitdeer, settings: dict[str, object] | None = None):  # type: ignore[no-untyped-def]
    provider = Bitdeer()
    body = provider.build_body(MODEL, REQUEST, settings or provider.request_settings({}))
    return await provider.chat(body, timeout_s=10, idle_timeout_s=5)


def test_request_settings() -> None:
    provider = Bitdeer()
    assert provider.request_settings({}) == {
        "max_tokens": MAX_TOKENS,
        "stream": True,
        "stream_options": {"include_usage": True},
        "response_format": {"type": "json_object"},
    }
    assert "response_format" not in provider.request_settings({"json_object": False})
    with pytest.raises(ValueError, match="temperature"):
        provider.request_settings({"temperature": 0.2})
    with pytest.raises(ValueError):
        provider.request_settings({"json_object": "yes"})


def test_body_never_sends_temperature_or_effort() -> None:
    provider = Bitdeer()
    body = provider.build_body(MODEL, REQUEST, provider.request_settings({}))
    assert body["model"] == MODEL
    assert body["messages"][1] == {"role": "user", "content": "contract"}
    assert body["max_tokens"] == 16_000
    assert "temperature" not in body and "reasoning_effort" not in body
    plain = ChatRequest(messages=REQUEST.messages, json_output=False)
    assert "response_format" not in provider.build_body(MODEL, plain, provider.request_settings({}))


async def test_stream_with_reasoning_answer_and_usage(fake: FakeBitdeer) -> None:
    fake.default = Reply(delay_s=0.05)
    result = await _chat(fake)
    assert result.content == ANSWER
    assert result.reasoning == "Let me read the contract."
    assert result.finish_reason == "stop"
    assert result.usage == USAGE
    assert result.response_id == "chatcmpl-fake"
    assert result.http_status == 200
    assert result.ttft_s is not None and 0.04 <= result.ttft_s <= result.total_s
    # The key went to Bitdeer's host, in the header only.
    assert fake.headers[-1]["authorization"] == "Bearer sk-test-provider"
    assert fake.requests[-1]["stream"] is True


async def test_ttft_counts_the_first_reasoning_piece(fake: FakeBitdeer) -> None:
    fake.default = Reply(content="{}", reasoning="thinking")
    result = await _chat(fake)
    assert result.ttft_s is not None


async def test_whole_answer_is_understood(fake: FakeBitdeer) -> None:
    fake.default = Reply(whole=True)
    result = await _chat(fake)
    assert result.content == ANSWER
    assert result.usage == USAGE
    assert result.finish_reason == "stop"


async def test_cut_off_at_max_tokens_is_an_answer(fake: FakeBitdeer) -> None:
    fake.default = Reply(content='{"parties": {"val', finish_reason="length")
    result = await _chat(fake)
    assert result.finish_reason == "length"
    assert result.usage == USAGE


async def test_stream_ended_early_with_usage_is_an_answer(fake: FakeBitdeer) -> None:
    fake.default = Reply(finish_reason=None)
    result = await _chat(fake)
    assert result.finish_reason is None
    assert result.usage == USAGE


async def test_stream_cut_off_without_usage(fake: FakeBitdeer) -> None:
    fake.default = Reply(cut_off=True)
    with pytest.raises(ProviderError) as caught:
        await _chat(fake)
    assert caught.value.kind == "cut_off"
    assert caught.value.retryable
    assert caught.value.partial  # the model had started: it may have been billed


async def test_error_piece(fake: FakeBitdeer) -> None:
    fake.default = Reply(error_piece="overloaded")
    with pytest.raises(ProviderError) as caught:
        await _chat(fake)
    assert caught.value.kind == "server_error"
    assert caught.value.retryable
    assert "overloaded" in str(caught.value)


@pytest.mark.parametrize(
    ("status", "kind", "retryable"),
    [
        (429, "rate_limited", True),
        (500, "server_error", True),
        (503, "server_error", True),
        (401, "auth", False),
        (403, "auth", False),
        (400, "refused", False),
        (404, "refused", False),
        (422, "refused", False),
    ],
)
async def test_status_codes(fake: FakeBitdeer, status: int, kind: str, retryable: bool) -> None:
    fake.default = Reply(status=status, error_body={"error": {"message": "nope"}})
    with pytest.raises(ProviderError) as caught:
        await _chat(fake)
    assert caught.value.kind == kind
    assert caught.value.retryable is retryable
    assert caught.value.status_code == status
    assert "nope" in str(caught.value)
    assert not caught.value.partial


async def test_retry_after_is_read_and_capped(fake: FakeBitdeer) -> None:
    fake.default = Reply(status=429, headers={"retry-after": "7"})
    with pytest.raises(ProviderError) as caught:
        await _chat(fake)
    assert caught.value.retry_after_s == 7
    fake.default = Reply(status=429, headers={"retry-after": "3600"})
    with pytest.raises(ProviderError) as caught:
        await _chat(fake)
    assert caught.value.retry_after_s == 60


async def test_a_server_echoing_the_key_is_scrubbed(fake: FakeBitdeer) -> None:
    fake.default = Reply(status=400, error_body={"error": {"message": "bad key sk-test-provider"}})
    with pytest.raises(ProviderError) as caught:
        await _chat(fake)
    assert "sk-test-provider" not in str(caught.value)
    assert "[key]" in str(caught.value)


def test_scrub_secrets(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("BITDEEP_API_KEY", "sk-abc")
    assert scrub_secrets("x sk-abc y") == "x [key] y"
    monkeypatch.delenv("BITDEEP_API_KEY")
    assert scrub_secrets("x sk-abc y") == "x sk-abc y"


def test_usage_counts() -> None:
    assert usage_counts(USAGE) == {
        "prompt_tokens": 1000,
        "completion_tokens": 300,
        "reasoning_tokens": 200,
        "cached_tokens": None,
    }
    openai_style = {
        "prompt_tokens": 10,
        "completion_tokens": 5,
        "completion_tokens_details": {"reasoning_tokens": 3},
        "prompt_tokens_details": {"cached_tokens": 4},
    }
    assert usage_counts(openai_style) == {
        "prompt_tokens": 10,
        "completion_tokens": 5,
        "reasoning_tokens": 3,
        "cached_tokens": 4,
    }
    assert usage_counts(None)["prompt_tokens"] is None
    assert usage_counts({"prompt_tokens": True})["prompt_tokens"] is None
