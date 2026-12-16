from __future__ import annotations

import hashlib
from collections.abc import AsyncIterator, Callable
from pathlib import Path

import httpx
import pytest

from app.core import outbound

pytestmark = pytest.mark.anyio

Handler = Callable[[httpx.Request], httpx.Response]

# Answers by path for the current test; any other path gets 200 {"ok": true}.
_RESPONSES: dict[str, Handler] = {}


@pytest.fixture
async def seen() -> AsyncIterator[list[httpx.Request]]:
    """Starts the outbound client on a mock transport; the list collects the requests sent."""
    requests: list[httpx.Request] = []
    _RESPONSES.clear()

    def handle(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        handler = _RESPONSES.get(request.url.path)
        return handler(request) if handler else httpx.Response(200, json={"ok": True})

    outbound.start(outbound.new_client(transport=httpx.MockTransport(handle)))
    yield requests
    await outbound.close()


def _respond(path: str, handler: Handler) -> None:
    _RESPONSES[path] = handler


@pytest.mark.parametrize(
    ("url", "gets_key"),
    [
        ("https://api-inference.bitdeer.ai/v1/chat/completions", True),
        ("https://api-inference.bitdeer.ai:443/v1/chat/completions", True),
        ("http://api-inference.bitdeer.ai/v1/chat/completions", False),
        ("https://api-inference.bitdeer.ai:8443/v1/chat/completions", False),
        ("https://api-inference.bitdeer.ai.evil.example/v1", False),
        ("https://evil.example/api-inference.bitdeer.ai", False),
        ("https://bitdeer.ai/v1", False),
    ],
)
async def test_key_goes_only_to_its_own_host(
    seen: list[httpx.Request], monkeypatch: pytest.MonkeyPatch, url: str, gets_key: bool
) -> None:
    monkeypatch.setenv("BITDEEP_API_KEY", "secret-key")
    await outbound.request("GET", url)
    sent = seen[-1].headers.get("authorization")
    assert sent == ("Bearer secret-key" if gets_key else None)


async def test_key_is_read_at_call_time(
    seen: list[httpx.Request], monkeypatch: pytest.MonkeyPatch
) -> None:
    url = "https://api-inference.bitdeer.ai/v1/models"
    monkeypatch.delenv("BITDEEP_API_KEY", raising=False)
    await outbound.request("GET", url)
    assert "authorization" not in seen[-1].headers
    monkeypatch.setenv("BITDEEP_API_KEY", "   ")
    await outbound.request("GET", url)
    assert "authorization" not in seen[-1].headers
    monkeypatch.setenv("BITDEEP_API_KEY", "new-key")
    await outbound.request("GET", url)
    assert seen[-1].headers["authorization"] == "Bearer new-key"


async def test_user_agent_is_explicit(seen: list[httpx.Request]) -> None:
    await outbound.request("GET", "https://example.org/x")
    assert seen[-1].headers["user-agent"] == outbound.USER_AGENT


async def test_redirect_is_refused(seen: list[httpx.Request]) -> None:
    _respond("/moved", lambda r: httpx.Response(302, headers={"location": "https://other/x"}))
    with pytest.raises(outbound.OutboundError) as caught:
        await outbound.request("GET", "https://example.org/moved")
    assert caught.value.reason == "redirect"
    assert len(seen) == 1


@pytest.mark.parametrize(
    "url", ["file:///etc/passwd", "ftp://example.org/x", "https://user:pw@example.org/x"]
)
async def test_bad_urls_are_refused(seen: list[httpx.Request], url: str) -> None:
    with pytest.raises(outbound.OutboundError) as caught:
        await outbound.request("GET", url)
    assert caught.value.reason == "url"
    assert seen == []


async def test_localhost_is_mapped_to_the_docker_host(seen: list[httpx.Request]) -> None:
    response = await outbound.request("GET", "http://localhost:8012/v1/x")
    assert seen[-1].url.host == "host.docker.internal"
    assert response.url == "http://host.docker.internal:8012/v1/x"


async def test_answer_size_is_limited(seen: list[httpx.Request]) -> None:
    _respond("/big", lambda r: httpx.Response(200, content=b"x" * 100))
    with pytest.raises(outbound.OutboundError) as caught:
        await outbound.request("GET", "https://example.org/big", max_bytes=10)
    assert caught.value.reason == "too_large"


async def test_non_2xx_is_returned(seen: list[httpx.Request]) -> None:
    _respond("/missing", lambda r: httpx.Response(404, json={"error": "nope"}))
    response = await outbound.request("GET", "https://example.org/missing")
    assert response.status_code == 404
    assert response.json() == {"error": "nope"}


async def test_download_writes_and_hashes(seen: list[httpx.Request], tmp_path: Path) -> None:
    content = b"contract " * 1000
    _respond("/file.zip", lambda r: httpx.Response(200, content=content))
    dest = tmp_path / "file.zip"
    result = await outbound.download_to_file("https://example.org/file.zip", dest)
    assert result.status_code == 200
    assert result.size_bytes == len(content)
    assert result.sha256 == hashlib.sha256(content).hexdigest()
    assert dest.read_bytes() == content


async def test_download_error_writes_nothing(seen: list[httpx.Request], tmp_path: Path) -> None:
    _respond("/gone.zip", lambda r: httpx.Response(410, content=b"gone"))
    dest = tmp_path / "gone.zip"
    result = await outbound.download_to_file("https://example.org/gone.zip", dest)
    assert result.status_code == 410
    assert result.error_body == b"gone"
    assert not dest.exists()


async def test_download_too_large_leaves_no_file(seen: list[httpx.Request], tmp_path: Path) -> None:
    _respond("/big.zip", lambda r: httpx.Response(200, content=b"x" * 1000))
    dest = tmp_path / "big.zip"
    with pytest.raises(outbound.OutboundError):
        await outbound.download_to_file("https://example.org/big.zip", dest, max_bytes=10)
    assert not dest.exists()


async def test_download_never_deletes_a_file_it_found(
    seen: list[httpx.Request], tmp_path: Path
) -> None:
    dest = tmp_path / "kept.zip"
    dest.write_bytes(b"already here")
    with pytest.raises(FileExistsError):
        await outbound.download_to_file("https://example.org/kept.zip", dest)
    assert dest.read_bytes() == b"already here"
