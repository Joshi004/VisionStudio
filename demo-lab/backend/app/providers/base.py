"""What every provider gives the engine (Demo_lab_mvp_implementation_phases.md §4.6).

A provider is a module in `app/providers/` with its host (the only address its key goes to, in
`app/core/outbound.py`'s `PROVIDERS`), its key's environment variable, and a call that returns the
answer, the reasoning, `usage`, `finish_reason` and timings. A call makes **one** try: retries
belong to the engine (`app/engine/attempts.py`), which records every try on the attempt.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Literal, Protocol

from app.core import outbound
from app.core.config import env_value
from app.families.base import ChatRequest

# What went wrong with a try, and so what happens next:
# - unreachable, rate_limited, server_error, cut_off: a transport failure, retried;
# - auth: the key is missing or refused; the run stops, the attempt waits for Resume;
# - refused: the server rejected the request (400, 404, 422, ...); never retried;
# - bad_answer: an answer that cannot be read; never retried.
ErrorKind = Literal[
    "unreachable", "rate_limited", "server_error", "cut_off", "auth", "refused", "bad_answer"
]
RETRYABLE_KINDS: tuple[ErrorKind, ...] = ("unreachable", "rate_limited", "server_error", "cut_off")

MESSAGE_MAX_CHARS = 500


def scrub_secrets(text: str) -> str:
    """`text` with every provider key's value replaced, so an error a server echoes back (or an
    exception's text) can never put a key into a row, a file or a log line.
    """
    for provider in outbound.PROVIDERS.values():
        key = env_value(provider.key_env)
        if key and len(key) >= 4 and key in text:
            text = text.replace(key, "[key]")
    return text


@dataclass(frozen=True)
class ChatResult:
    """One answer, read to its end."""

    content: str  # may be empty, e.g. when the answer was cut off at max_tokens
    reasoning: str  # the model thinking aloud, when the server sends it
    finish_reason: str | None  # None only when a stream ended early but did send `usage`
    usage: dict[str, Any] | None  # the server's own block, as it came
    response_id: str | None
    http_status: int
    ttft_s: float | None  # to the first piece of answer or reasoning
    total_s: float


class ProviderError(Exception):
    """A try that gave no usable answer. `str(error)` is readable by the user, and has no key."""

    def __init__(
        self,
        kind: ErrorKind,
        message: str,
        *,
        status_code: int | None = None,
        partial: bool = False,
        retry_after_s: float | None = None,
        ttft_s: float | None = None,
        total_s: float | None = None,
    ) -> None:
        message = scrub_secrets(message)[:MESSAGE_MAX_CHARS]
        super().__init__(message)
        self.kind: ErrorKind = kind
        self.message = message
        self.status_code = status_code
        # Pieces of the answer or the reasoning had arrived: the model was working, so the try
        # may have been billed although no `usage` came back.
        self.partial = partial
        self.retry_after_s = retry_after_s
        self.ttft_s = ttft_s
        self.total_s = total_s

    @property
    def retryable(self) -> bool:
        return self.kind in RETRYABLE_KINDS


class Provider(Protocol):
    """A model API. One instance per provider, in `app/providers/registry.py`."""

    key: str  # e.g. bitdeer; also its row in outbound.PROVIDERS

    def request_settings(self, options: Mapping[str, Any]) -> dict[str, Any]:
        """The exact body of a request, minus `model` and `messages`, for a target's options
        (e.g. `{"json_object": false}`). Saved on the run, so every attempt sends it. Raises
        ValueError for an option it does not know.
        """
        ...

    def build_body(
        self, model: str, request: ChatRequest, settings: Mapping[str, Any]
    ) -> dict[str, Any]:
        """The request body for one attempt."""
        ...

    def key_present(self) -> bool:
        """Whether the provider's key is set (read now, never stored)."""
        ...

    async def chat(
        self, body: Mapping[str, Any], *, timeout_s: float, idle_timeout_s: float
    ) -> ChatResult:
        """Makes one try. Raises `ProviderError` when there is no usable answer."""
        ...


def usage_counts(usage: object) -> dict[str, int | None]:
    """Prompt, completion, reasoning and cached tokens from a `usage` block.

    Copied from Vision AI STD's `backend/app/providers/llm.py` (`usage_counts`), plus cached tokens.
    Bitdeer puts `reasoning_tokens` at the top level of `usage`; OpenAI-style servers put it under
    `completion_tokens_details`. Reasoning tokens are part of `completion_tokens`. Cached tokens
    are part of `prompt_tokens` (`prompt_tokens_details.cached_tokens`).
    """
    counts: dict[str, int | None] = {
        "prompt_tokens": None,
        "completion_tokens": None,
        "reasoning_tokens": None,
        "cached_tokens": None,
    }
    if not isinstance(usage, dict):
        return counts

    def number(value: object) -> int | None:
        return value if isinstance(value, int) and not isinstance(value, bool) else None

    counts["prompt_tokens"] = number(usage.get("prompt_tokens"))
    counts["completion_tokens"] = number(usage.get("completion_tokens"))
    reasoning = number(usage.get("reasoning_tokens"))
    if reasoning is None:
        details = usage.get("completion_tokens_details")
        if isinstance(details, dict):
            reasoning = number(details.get("reasoning_tokens"))
    counts["reasoning_tokens"] = reasoning
    cached = number(usage.get("cached_tokens"))
    if cached is None:
        details = usage.get("prompt_tokens_details")
        if isinstance(details, dict):
            cached = number(details.get("cached_tokens"))
    counts["cached_tokens"] = cached
    return counts
