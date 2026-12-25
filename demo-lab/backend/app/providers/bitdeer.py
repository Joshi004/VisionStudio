"""Bitdeer: an OpenAI-compatible chat API (Demo_lab_mvp_implementation_phases.md §2.4, §4.6).

Copied from Vision AI STD's `backend/app/providers/llm.py` (`complete`, `_read_stream`,
`_read_whole_answer`, `_error_for`, `_StreamProgress`), changed for the lab. The lab never imports
Vision's code (CD-1), so a fix to one is checked against the other. The changes:

- one try per call; the engine retries and records each try;
- errors say whether a retry can help, and whether the model had started answering (`partial`);
- 401/403 are `auth`, so the run stops instead of failing every attempt;
- a stream that ends early is `cut_off` (retried), unless it sent `usage`, which makes it an
  answer whose cost counts (§4.6);
- the time to the first piece of answer **or** reasoning is measured while the stream arrives.

The call goes through `outbound.request`, which attaches the key only for Bitdeer's own host.
The `openai` SDK is not used: it would set `Authorization` itself and get around those rules.
"""

from __future__ import annotations

import json
import time
from collections.abc import Mapping
from typing import Any, Final

from app.core import outbound
from app.core.config import env_value
from app.core.urls import join_url
from app.families.base import ChatRequest
from app.providers.base import ChatResult, ProviderError

KEY: Final = "bitdeer"
BASE_URL: Final = "https://api-inference.bitdeer.ai/v1"
CHAT_PATH: Final = "/chat/completions"
# CD-11: the same for every model. Temperature and reasoning_effort are never sent.
MAX_TOKENS: Final = 16_000
# A streamed answer carries the reasoning too, about 250 bytes of JSON per token (measured on
# Bitdeer by Vision AI STD). 16,000 tokens is about 4 MB; this leaves room to spare.
ANSWER_MAX_BYTES: Final = 48 * 1024 * 1024
RETRY_AFTER_MAX_S: Final = 60.0

_OPTIONS: Final = frozenset({"json_object"})


class _StreamFollower:
    """Follows a streamed answer as it arrives, only to note when the first piece of answer or
    reasoning came. It never raises: `_read_stream` reads the same bytes again at the end.
    """

    def __init__(self, started: float) -> None:
        self._started = started
        self._buffer = b""
        self.ttft_s: float | None = None

    @property
    def got_piece(self) -> bool:
        return self.ttft_s is not None

    def feed(self, data: bytes) -> None:
        if self.ttft_s is not None:
            return
        self._buffer += data
        *lines, self._buffer = self._buffer.split(b"\n")  # the last piece may be half a line
        for raw_line in lines:
            if _has_piece(raw_line.decode("utf-8", errors="replace")):
                self.ttft_s = time.monotonic() - self._started
                self._buffer = b""
                return


def _has_piece(raw_line: str) -> bool:
    line = raw_line.rstrip("\r")
    if not line.startswith("data:"):
        return False
    try:
        chunk = json.loads(line[len("data:") :].strip())
    except (ValueError, RecursionError):
        return False
    choices = chunk.get("choices") if isinstance(chunk, dict) else None
    choice = choices[0] if isinstance(choices, list) and choices else None
    delta = choice.get("delta") if isinstance(choice, dict) else None
    if not isinstance(delta, dict):
        return False
    pieces = (delta.get("content"), delta.get("reasoning_content"), delta.get("reasoning"))
    return any(isinstance(piece, str) and piece for piece in pieces)


def _error_message(response: outbound.OutboundResponse) -> str:
    """The server's explanation of an error, in whichever form it came, or a plain fallback."""
    text = ""
    try:
        body = response.json()
    except (ValueError, RecursionError):
        body = None
    if isinstance(body, dict):
        error = body.get("error")
        candidates = [
            error.get("message") if isinstance(error, dict) else error,
            body.get("detail"),
            body.get("message"),
        ]
        text = next((item for item in candidates if isinstance(item, str) and item.strip()), "")
    return text.strip() or f"Bitdeer answered HTTP {response.status_code}."


def _retry_after(response: outbound.OutboundResponse) -> float | None:
    """`Retry-After` in seconds, at most `RETRY_AFTER_MAX_S`. A date is ignored."""
    raw = response.headers.get("retry-after", "").strip()
    try:
        seconds = float(raw)
    except ValueError:
        return None
    return min(max(seconds, 0.0), RETRY_AFTER_MAX_S)


def _error_for(response: outbound.OutboundResponse, total_s: float) -> ProviderError:
    status = response.status_code
    message = _error_message(response)
    if status == 429:
        return ProviderError(
            "rate_limited",
            f"Bitdeer is rate limiting (HTTP 429): {message}",
            status_code=status,
            retry_after_s=_retry_after(response),
            total_s=total_s,
        )
    if status >= 500:
        return ProviderError(
            "server_error",
            f"Bitdeer error (HTTP {status}): {message}",
            status_code=status,
            total_s=total_s,
        )
    if status in (401, 403):
        return ProviderError(
            "auth",
            f"Bitdeer refused the key (HTTP {status}): {message}. Check BITDEEP_API_KEY in .env.",
            status_code=status,
            total_s=total_s,
        )
    if status >= 400:
        return ProviderError(
            "refused",
            f"Bitdeer refused the request (HTTP {status}): {message}",
            status_code=status,
            total_s=total_s,
        )
    return ProviderError(
        "bad_answer",
        f"Bitdeer answered HTTP {status}, which was not expected.",
        status_code=status,
        total_s=total_s,
    )


class Bitdeer:
    key = KEY

    def request_settings(self, options: Mapping[str, Any]) -> dict[str, Any]:
        unknown = set(options) - _OPTIONS
        if unknown:
            raise ValueError(f"Unknown setting(s) for Bitdeer: {', '.join(sorted(unknown))}.")
        json_object = options.get("json_object", True)
        if not isinstance(json_object, bool):
            raise ValueError("json_object must be true or false.")
        settings: dict[str, Any] = {
            "max_tokens": MAX_TOKENS,
            "stream": True,
            "stream_options": {"include_usage": True},
        }
        if json_object:
            settings["response_format"] = {"type": "json_object"}
        return settings

    def build_body(
        self, model: str, request: ChatRequest, settings: Mapping[str, Any]
    ) -> dict[str, Any]:
        body: dict[str, Any] = {
            "model": model,
            "messages": [dict(message) for message in request.messages],
            **settings,
        }
        if not request.json_output:
            body.pop("response_format", None)
        return body

    def key_present(self) -> bool:
        return env_value(outbound.PROVIDERS[KEY].key_env) is not None

    async def chat(
        self, body: Mapping[str, Any], *, timeout_s: float, idle_timeout_s: float
    ) -> ChatResult:
        started = time.monotonic()
        follower = _StreamFollower(started)
        try:
            response = await outbound.request(
                "POST",
                join_url(BASE_URL, CHAT_PATH),
                json=dict(body),
                timeout_s=timeout_s,
                idle_timeout_s=idle_timeout_s,
                max_bytes=ANSWER_MAX_BYTES,
                on_chunk=follower.feed,
            )
        except outbound.OutboundError as exc:
            total_s = time.monotonic() - started
            if exc.reason in ("connection", "timeout"):
                raise ProviderError(
                    "unreachable" if not follower.got_piece else "cut_off",
                    str(exc),
                    partial=follower.got_piece,
                    ttft_s=follower.ttft_s,
                    total_s=total_s,
                ) from None
            kind = "bad_answer" if exc.reason == "too_large" else "refused"
            raise ProviderError(
                kind,
                str(exc),
                partial=follower.got_piece,
                ttft_s=follower.ttft_s,
                total_s=total_s,
            ) from None

        total_s = time.monotonic() - started
        if response.status_code != 200:
            raise _error_for(response, total_s)
        text = response.body.decode("utf-8", errors="replace")
        if text.lstrip().startswith("{"):
            return _read_whole_answer(response, total_s)  # the server ignored "stream": true
        return _read_stream(text, follower.ttft_s, total_s)


def _read_stream(text: str, ttft_s: float | None, total_s: float) -> ChatResult:
    """Joins a streamed answer (server-sent events) into one `ChatResult`.

    Each piece is a line `data: {json}`. `choices[0].delta.content` is a piece of the answer and
    `delta.reasoning_content` (or `delta.reasoning`) a piece of the reasoning. The piece with the
    `finish_reason`, and the last one with the token counts and no choices, are read the same way.
    The stream ends with `data: [DONE]`. Blank lines and `:` lines (keep-alives) are skipped.
    """
    parts: list[str] = []
    thinking_parts: list[str] = []
    finish_reason: str | None = None
    usage: dict[str, Any] | None = None
    response_id: str | None = None
    pieces = 0

    def error(kind: Any, message: str) -> ProviderError:
        partial = bool(parts or thinking_parts)
        return ProviderError(
            kind, message, partial=partial, ttft_s=ttft_s, total_s=total_s, status_code=200
        )

    for raw_line in text.split("\n"):
        line = raw_line.rstrip("\r")
        if not line.startswith("data:"):
            continue
        payload = line[len("data:") :].strip()
        if payload == "[DONE]":
            break
        try:
            chunk = json.loads(payload)
        except (ValueError, RecursionError):
            chunk = None
        if not isinstance(chunk, dict):
            raise error("bad_answer", "Bitdeer's answer held a piece that was not JSON.")
        if chunk.get("error"):
            raw = chunk["error"]
            message = raw.get("message") if isinstance(raw, dict) else raw
            if not (isinstance(message, str) and message.strip()):
                message = "Bitdeer reported an error while it was answering."
            raise error("server_error", f"Bitdeer error during the answer: {message.strip()}")
        pieces += 1

        if response_id is None and isinstance(chunk.get("id"), str):
            response_id = chunk["id"]
        if isinstance(chunk.get("usage"), dict):
            usage = chunk["usage"]
        choices = chunk.get("choices")
        choice = choices[0] if isinstance(choices, list) and choices else None
        if not isinstance(choice, dict):
            continue  # the last piece carries the token counts and no choice
        delta = choice.get("delta")
        if isinstance(delta, dict):
            piece = delta.get("content")
            if isinstance(piece, str):
                parts.append(piece)
            thinking = delta.get("reasoning_content") or delta.get("reasoning")
            if isinstance(thinking, str):
                thinking_parts.append(thinking)
        if isinstance(choice.get("finish_reason"), str):
            finish_reason = choice["finish_reason"]

    if pieces == 0:
        raise error("bad_answer", "Bitdeer's answer was not a stream of answer pieces.")
    if finish_reason is None and usage is None:
        raise error("cut_off", "Bitdeer's answer ended before the model had finished.")
    return ChatResult(
        content="".join(parts),
        reasoning="".join(thinking_parts),
        finish_reason=finish_reason,
        usage=usage,
        response_id=response_id,
        http_status=200,
        ttft_s=ttft_s,
        total_s=total_s,
    )


def _read_whole_answer(response: outbound.OutboundResponse, total_s: float) -> ChatResult:
    """Reads an answer that came as one JSON object instead of a stream."""
    try:
        data = response.json()
    except (ValueError, RecursionError):
        raise ProviderError(
            "bad_answer", "Bitdeer's answer was not valid JSON.", status_code=200, total_s=total_s
        ) from None

    choices = data.get("choices") if isinstance(data, dict) else None
    first = choices[0] if isinstance(choices, list) and choices else None
    message = first.get("message") if isinstance(first, dict) else None
    if not isinstance(message, dict):
        raise ProviderError(
            "bad_answer", "Bitdeer's answer had no message.", status_code=200, total_s=total_s
        )
    content = message.get("content")
    reasoning = message.get("reasoning_content") or message.get("reasoning")
    finish_reason = first.get("finish_reason") if isinstance(first, dict) else None
    usage = data.get("usage")
    response_id = data.get("id")
    return ChatResult(
        content=content if isinstance(content, str) else "",
        reasoning=reasoning if isinstance(reasoning, str) else "",
        finish_reason=finish_reason if isinstance(finish_reason, str) else None,
        usage=usage if isinstance(usage, dict) else None,
        response_id=response_id if isinstance(response_id, str) else None,
        http_status=200,
        ttft_s=total_s,  # one piece: the first byte is the whole answer
        total_s=total_s,
    )
