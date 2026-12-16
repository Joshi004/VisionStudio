"""The one place the lab makes outbound HTTP calls.

Copied from Vision AI STD's `backend/app/core/outbound.py`, with less in it: `request()` and a
plain `download_to_file()` (no resume, no uploads). The lab never imports Vision's code (CD-1),
so a fix to one is checked against the other. Do not create another httpx client anywhere else.

What every call gets:

- `localhost` and `127.0.0.1` are mapped to `host.docker.internal`.
- Only `http` and `https`, and no user name or password in the URL.
- A time limit for the whole call and a limit on the size of the answer.
- Optionally, a limit on the silence: the longest wait for the first byte, or between two
  pieces of a streamed answer (`idle_timeout_s`).
- Redirects are never followed, not even to the same host.
- An explicit User-Agent, because Cloudflare rejects Python's default one with error 1010.
- A provider's key is attached only for that provider's own host (`PROVIDERS`), over https on
  port 443. It is read from the environment for each call, and is never stored, logged or
  returned. Callers cannot pass headers, so no other code can set `Authorization`.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import time
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass
from json import loads
from pathlib import Path
from typing import Any, Literal
from urllib.parse import urlsplit

import anyio
import httpx

from app.core.config import env_value
from app.core.urls import UrlError, check_request_url, docker_mapped

USER_AGENT = "DemoLab/0.1"


@dataclass(frozen=True)
class ProviderAuth:
    """Where one provider's key may go: only `https://<host>` on port 443."""

    host: str
    key_env: str


# One row per provider the lab calls with a key. Later: openrouter, openai, anthropic, google...
PROVIDERS: dict[str, ProviderAuth] = {
    "bitdeer": ProviderAuth(host="api-inference.bitdeer.ai", key_env="BITDEEP_API_KEY"),
}

# Small, for JSON answers. Downloads have their own, larger limits.
JSON_MAX_BYTES = 5 * 1024 * 1024
DEFAULT_TIMEOUT_S = 10.0
DOWNLOAD_MAX_BYTES = 1024 * 1024 * 1024
DOWNLOAD_TIMEOUT_S = 600.0

_READ_CHUNK_BYTES = 64 * 1024
_DOWNLOAD_CHUNK_BYTES = 256 * 1024
_MAX_LOCATION_CHARS = 200

_logger = logging.getLogger(__name__)
_client: httpx.AsyncClient | None = None


class OutboundError(Exception):
    """A call that did not produce an answer. `str(error)` is readable by the user."""

    def __init__(
        self,
        reason: Literal["url", "connection", "timeout", "redirect", "too_large"],
        message: str,
    ) -> None:
        super().__init__(message)
        self.reason = reason


@dataclass(frozen=True)
class OutboundResponse:
    url: str  # the address actually called, after Docker mapping
    status_code: int
    headers: httpx.Headers
    body: bytes

    def json(self) -> Any:
        """Parses the body as JSON. Raises ValueError when it is not valid JSON."""
        return loads(self.body)


@dataclass(frozen=True)
class DownloadResult:
    """A finished download: the file at `dest`, or the server's error answer."""

    url: str  # the address actually called, after Docker mapping
    status_code: int
    # Set only for a 200: the size and SHA-256 of the file that was written.
    size_bytes: int
    sha256: str
    # Set only for any other status: the answer, up to `JSON_MAX_BYTES`. No file is written.
    error_body: bytes


def new_client(**options: Any) -> httpx.AsyncClient:
    """The client every call uses. Tests pass a `transport` here."""
    return httpx.AsyncClient(
        follow_redirects=False,
        # Ignore proxy environment variables and ~/.netrc: they could add credentials or send
        # traffic somewhere unexpected.
        trust_env=False,
        headers={"User-Agent": USER_AGENT},
        **options,
    )


def start(client: httpx.AsyncClient | None = None) -> None:
    """Creates the shared client. Called once at app start (`app/main.py`)."""
    global _client
    if _client is None:
        _client = client or new_client()


async def close() -> None:
    """Closes the shared client. Called once at app shutdown."""
    global _client
    if _client is not None:
        await _client.aclose()
        _client = None


def provider_for(url: str) -> ProviderAuth | None:
    """The provider whose key may go to `url`: an exact match of `https`, the provider's host
    and port 443 (written or implied). None for any other address.
    """
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        return None
    if parts.scheme != "https" or port not in (None, 443):
        return None
    for provider in PROVIDERS.values():
        if parts.hostname == provider.host:
            return provider
    return None


def auth_headers_for(url: str) -> dict[str, str]:
    """The Authorization header for `url`: its provider's key, read now, or nothing."""
    provider = provider_for(url)
    if provider is None:
        return {}
    key = env_value(provider.key_env)
    return {"Authorization": f"Bearer {key}"} if key else {}


def _get_client() -> httpx.AsyncClient:
    if _client is None:
        raise RuntimeError("outbound.start() has not been called")
    return _client


async def _read_limited(
    response: httpx.Response,
    max_bytes: int,
    on_chunk: Callable[[bytes], None] | None = None,
) -> bytes:
    """Reads the body, refusing to read past `max_bytes` (counted after decompression).

    `on_chunk`, when given, is told each piece as it arrives, so a caller can follow a streamed
    answer while it is still being written. The whole body is still returned at the end.
    """
    too_large = OutboundError("too_large", f"The answer is larger than {max_bytes:,} bytes.")

    declared = response.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > max_bytes:
        raise too_large

    chunks: list[bytes] = []
    size = 0
    # A caller that follows the answer as it arrives needs each piece as it comes (None).
    chunk_size = None if on_chunk is not None else _READ_CHUNK_BYTES
    async for chunk in response.aiter_bytes(chunk_size):
        size += len(chunk)
        if size > max_bytes:
            raise too_large
        chunks.append(chunk)
        if on_chunk is not None:
            on_chunk(chunk)
    return b"".join(chunks)


async def request(
    method: str,
    url: str,
    *,
    json: Any = None,
    params: Mapping[str, str] | None = None,
    timeout_s: float = DEFAULT_TIMEOUT_S,
    idle_timeout_s: float | None = None,
    max_bytes: int = JSON_MAX_BYTES,
    on_chunk: Callable[[bytes], None] | None = None,
) -> OutboundResponse:
    """Calls `url` and returns the answer, whatever its status code.

    `timeout_s` limits the whole call. `idle_timeout_s`, when given, also limits each wait for
    more data (the first byte included), so a streamed answer can run for `timeout_s` as long
    as it keeps arriving. `on_chunk`, when given, is told each piece of the answer as it
    arrives. A non-2xx answer is returned, not raised: the caller decides what it means.
    Raises `OutboundError` when there is no usable answer at all.
    """

    async def read_body(response: httpx.Response, final_url: str) -> OutboundResponse:
        body = await _read_limited(response, max_bytes, on_chunk)
        return OutboundResponse(
            url=final_url, status_code=response.status_code, headers=response.headers, body=body
        )

    return await _call(
        method,
        url,
        json=json,
        params=params,
        timeout_s=timeout_s,
        idle_timeout_s=idle_timeout_s,
        handle=read_body,
    )


async def download_to_file(
    url: str,
    dest: Path,
    *,
    timeout_s: float = DOWNLOAD_TIMEOUT_S,
    max_bytes: int = DOWNLOAD_MAX_BYTES,
) -> DownloadResult:
    """GETs `url` and streams a 200 answer into the new file `dest`, counting and hashing.

    `dest` must not exist: it is created with "xb" and removed again on any failure, so a
    half-written file never stays behind. Any status other than 200 is returned with its body
    in `error_body`, and nothing is written. Raises `OutboundError` when there is no usable
    answer (a redirect included), or the file is larger than `max_bytes`.
    """

    async def write_file(response: httpx.Response, final_url: str) -> DownloadResult:
        if response.status_code != 200:
            error_body = await _read_limited(response, JSON_MAX_BYTES)
            return DownloadResult(final_url, response.status_code, 0, "", error_body)

        too_large = OutboundError("too_large", f"The file is larger than {max_bytes:,} bytes.")
        declared = response.headers.get("content-length", "")
        if declared.isdigit() and int(declared) > max_bytes:
            raise too_large
        digest = hashlib.sha256()
        size = 0
        try:
            async with await anyio.open_file(dest, "xb") as file:
                created.append(dest)
                async for chunk in response.aiter_bytes(_DOWNLOAD_CHUNK_BYTES):
                    size += len(chunk)
                    if size > max_bytes:
                        raise too_large
                    digest.update(chunk)
                    await file.write(chunk)
        except BaseException:
            if created:
                dest.unlink(missing_ok=True)
            raise
        return DownloadResult(final_url, 200, size, digest.hexdigest(), b"")

    created: list[Path] = []  # set once this call has created `dest`, never for a file it found
    try:
        return await _call(
            "GET",
            url,
            json=None,
            params=None,
            timeout_s=timeout_s,
            idle_timeout_s=None,
            handle=write_file,
            # Bytes are counted on disk, so the server must not compress them.
            extra_headers={"Accept-Encoding": "identity"},
        )
    except BaseException:
        # A timeout can stop the call between the file's creation and the handler's cleanup.
        if created:
            dest.unlink(missing_ok=True)
        raise


async def _call[T](
    method: str,
    url: str,
    *,
    json: Any,
    params: Mapping[str, str] | None,
    timeout_s: float,
    idle_timeout_s: float | None,
    handle: Callable[[httpx.Response, str], Awaitable[T]],
    extra_headers: Mapping[str, str] | None = None,
) -> T:
    """Makes one call with every check of this module, and lets `handle` read the answer.

    Everything that applies to a call lives here once: the URL rules, the Docker mapping, the
    time limits, no redirects, a key only for its own host, and the mapping of transport
    problems to `OutboundError`. `extra_headers` is only for headers this module builds itself;
    `Authorization` is always the one decided here.
    """
    final_url = docker_mapped(url)
    try:
        check_request_url(final_url)
    except UrlError as exc:
        raise OutboundError("url", str(exc)) from exc

    client = _get_client()
    headers = {k: v for k, v in (extra_headers or {}).items() if k.lower() != "authorization"}
    headers.update(auth_headers_for(final_url))
    netloc = urlsplit(final_url).netloc
    started = time.monotonic()
    timeout = timeout_s if idle_timeout_s is None else httpx.Timeout(timeout_s, read=idle_timeout_s)

    try:
        async with asyncio.timeout(timeout_s):
            async with client.stream(
                method, final_url, json=json, params=params, headers=headers, timeout=timeout
            ) as response:
                if response.is_redirect:
                    location = response.headers.get("location", "")[:_MAX_LOCATION_CHARS]
                    raise OutboundError(
                        "redirect",
                        f"The server answered with a redirect to {location}. "
                        "Redirects are not followed.",
                    )
                result = await handle(response, final_url)
                status_code = response.status_code
    except OutboundError as exc:
        _log_call(method, final_url, started, f"refused ({exc.reason})")
        raise
    except (TimeoutError, httpx.TimeoutException) as exc:
        if idle_timeout_s is not None and isinstance(exc, httpx.ReadTimeout):
            _log_call(method, final_url, started, "stalled")
            raise OutboundError(
                "timeout", f"{netloc} stopped sending for {idle_timeout_s:g} s."
            ) from None
        _log_call(method, final_url, started, "timeout")
        raise OutboundError("timeout", f"No answer from {netloc} within {timeout_s:g} s.") from None
    except httpx.TransportError as exc:
        _log_call(method, final_url, started, "connection error")
        detail = str(exc) or type(exc).__name__
        raise OutboundError("connection", f"Could not reach {netloc} ({detail}).") from exc

    _log_call(method, final_url, started, str(status_code))
    return result


def _log_call(method: str, url: str, started: float, outcome: str) -> None:
    # Method, URL, outcome and time only. Never headers or bodies, which can hold secrets.
    elapsed_ms = round((time.monotonic() - started) * 1000)
    _logger.info("outbound %s %s -> %s in %d ms", method, url, outcome, elapsed_ms)
