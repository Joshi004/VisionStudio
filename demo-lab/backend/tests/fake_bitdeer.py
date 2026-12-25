"""A fake Bitdeer for tests, on `httpx.MockTransport`: it streams like Bitdeer (reasoning pieces,
answer pieces, `usage` in the last piece, `[DONE]`), and can answer 429, 5xx, cut a stream off,
or hold a stream open until a test lets it go. It counts the calls in flight, overall and per
model, so a test can check the worker's limits.
"""

from __future__ import annotations

import asyncio
import json
from collections import Counter
from collections.abc import AsyncIterator, Callable
from dataclasses import dataclass, field
from typing import Any

import httpx

from app.core import outbound

ANSWER = json.dumps({"parties": {"value": ["A", "B"], "quote": "A and B"}})
USAGE = {"prompt_tokens": 1000, "completion_tokens": 300, "reasoning_tokens": 200}


@dataclass
class Reply:
    """One scripted answer."""

    status: int = 200
    content: str = ANSWER
    reasoning: str = "Let me read the contract."
    usage: dict[str, Any] | None = field(default_factory=lambda: dict(USAGE))
    finish_reason: str | None = "stop"
    response_id: str = "chatcmpl-fake"
    headers: dict[str, str] = field(default_factory=dict)
    error_body: dict[str, Any] | None = None  # for a non-200 status
    error_piece: str | None = None  # an error piece after the first reasoning piece
    cut_off: bool = False  # the stream ends after the first answer piece, with no usage
    whole: bool = False  # one JSON object instead of a stream
    delay_s: float = 0.0  # before the first piece
    hold: asyncio.Event | None = None  # the stream waits for this before its last pieces


def _line(chunk: dict[str, Any] | str) -> bytes:
    payload = chunk if isinstance(chunk, str) else json.dumps(chunk)
    return f"data: {payload}\n\n".encode()


def _choice(delta: dict[str, Any], finish: str | None = None) -> dict[str, Any]:
    return {"index": 0, "delta": delta, "finish_reason": finish}


class FakeBitdeer:
    def __init__(self) -> None:
        self.requests: list[dict[str, Any]] = []
        self.headers: list[httpx.Headers] = []
        self.replies: list[Reply] = []  # used in order; then `default`
        self.default = Reply()
        # Per model: the reply for every call to that model (beats `default`, not `replies`).
        self.by_model: dict[str, Reply | Callable[[], Reply]] = {}
        self.in_flight = 0
        self.max_in_flight = 0
        self.in_flight_by_model: Counter[str] = Counter()
        self.max_in_flight_by_model: Counter[str] = Counter()

    def start(self) -> None:
        """Makes the lab's outbound client use this fake."""
        outbound._client = None
        outbound.start(outbound.new_client(transport=httpx.MockTransport(self.handle)))

    def _next(self, model: str) -> Reply:
        if self.replies:
            return self.replies.pop(0)
        chosen = self.by_model.get(model)
        if chosen is not None:
            return chosen() if callable(chosen) else chosen
        return self.default

    async def handle(self, request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        self.requests.append(body)
        self.headers.append(request.headers)
        model = str(body.get("model"))
        reply = self._next(model)
        if reply.status != 200:
            return httpx.Response(
                reply.status,
                json=reply.error_body or {"error": {"message": f"fake {reply.status}"}},
                headers=reply.headers,
            )
        if reply.whole:
            return httpx.Response(
                200,
                json={
                    "id": reply.response_id,
                    "choices": [
                        {
                            "message": {"content": reply.content},
                            "finish_reason": reply.finish_reason,
                        }
                    ],
                    "usage": reply.usage,
                },
            )
        return httpx.Response(
            200,
            headers={"content-type": "text/event-stream"},
            content=self._stream(model, reply),
        )

    async def _stream(self, model: str, reply: Reply) -> AsyncIterator[bytes]:
        self.in_flight += 1
        self.in_flight_by_model[model] += 1
        self.max_in_flight = max(self.max_in_flight, self.in_flight)
        self.max_in_flight_by_model[model] = max(
            self.max_in_flight_by_model[model], self.in_flight_by_model[model]
        )
        try:
            yield b": keep-alive\n\n"
            if reply.delay_s:
                await asyncio.sleep(reply.delay_s)
            rid = reply.response_id
            if reply.reasoning:
                half = len(reply.reasoning) // 2
                for piece in (reply.reasoning[:half], reply.reasoning[half:]):
                    yield _line({"id": rid, "choices": [_choice({"reasoning_content": piece})]})
            if reply.error_piece is not None:
                yield _line({"error": {"message": reply.error_piece}})
                return
            if reply.hold is not None:
                await reply.hold.wait()
            half = len(reply.content) // 2
            yield _line({"id": rid, "choices": [_choice({"content": reply.content[:half]})]})
            if reply.cut_off:
                return
            yield _line({"id": rid, "choices": [_choice({"content": reply.content[half:]})]})
            yield _line({"id": rid, "choices": [_choice({}, reply.finish_reason)]})
            if reply.usage is not None:
                yield _line({"id": rid, "choices": [], "usage": reply.usage})
            yield _line("[DONE]")
        finally:
            self.in_flight -= 1
            self.in_flight_by_model[model] -= 1
