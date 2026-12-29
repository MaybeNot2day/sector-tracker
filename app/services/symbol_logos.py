"""Same-origin proxy for asset logos.

The CSP pins img-src to 'self', so the browser can never hotlink third-party
logo CDNs directly (same reasoning as the PCPartPicker trend-image proxy).
Two upstream sources cover the board's asset classes:

- crypto perps: Hyperliquid's own coin icons (SVG), which exist for every
  market the board can quote through the Hyperliquid provider;
- equities/ETFs: Parqet's public ticker logo CDN (PNG).

Logos are immutable in practice, so hits cache for a week in memory and ship
with a long client Cache-Control. Definitive misses (404/410, non-image) are
negative-cached for six hours so unknown tickers do not hammer the upstreams
on every board render; transient failures (429, 5xx, network) only briefly.
"""

from __future__ import annotations

import asyncio
import logging
from time import monotonic
from urllib.parse import urljoin, urlparse

import httpx

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT_SECONDS = 8.0
LOGO_MAX_BYTES = 512 * 1024
LOGO_KINDS = ("crypto", "stock")
MAX_REDIRECTS = 3
MAX_CONCURRENT_FETCHES = 8

_SOURCES: dict[str, str] = {
    "crypto": "https://app.hyperliquid.xyz/coins/{symbol}.svg",
    "stock": "https://assets.parqet.com/logos/symbol/{symbol}?format=png",
}
_ALLOWED_REDIRECT_SUFFIXES = ("hyperliquid.xyz", "parqet.com")

_CACHE_MAX = 600
_HIT_TTL_SECONDS = 7 * 24 * 3600.0
_MISS_TTL_SECONDS = 6 * 3600.0
_TRANSIENT_MISS_TTL_SECONDS = 60.0
_DEFINITIVE_MISS_STATUSES = frozenset({404, 410})
# key -> (fetched_at, body or None for a negative entry, content type, ttl)
_logo_cache: dict[str, tuple[float, bytes | None, str, float]] = {}
_inflight: dict[str, asyncio.Future[tuple[bytes, str] | None]] = {}
_fetch_semaphore = asyncio.Semaphore(MAX_CONCURRENT_FETCHES)
_default_client_cls = httpx.AsyncClient
_shared_client: httpx.AsyncClient | None = None


class _TransientLogoError(Exception):
    """Upstream failure that says nothing about whether the logo exists."""


def _allowed_logo_url(url: str) -> bool:
    parsed = urlparse(url)
    if parsed.scheme != "https" or not parsed.hostname:
        return False
    host = parsed.hostname.lower()
    return any(
        host == suffix or host.endswith(f".{suffix}") for suffix in _ALLOWED_REDIRECT_SUFFIXES
    )


async def fetch_symbol_logo(symbol: str, kind: str) -> tuple[bytes, str] | None:
    """Logo bytes and content type, or None when the upstream has no logo."""
    template = _SOURCES.get(kind)
    if template is None:
        return None
    key = f"{kind}:{symbol}"
    now = monotonic()
    cached = _logo_cache.get(key)
    if cached is not None:
        fetched_at, body, content_type, ttl = cached
        if now - fetched_at < ttl:
            return (body, content_type) if body is not None else None
    existing = _inflight.get(key)
    if existing is not None:
        return await asyncio.shield(existing)
    loop = asyncio.get_running_loop()
    future: asyncio.Future[tuple[bytes, str] | None] = loop.create_future()
    _inflight[key] = future
    try:
        result = await _fetch_and_store(key, template.format(symbol=symbol), cached, now)
        future.set_result(result)
        return result
    except Exception as exc:
        future.set_exception(exc)
        raise
    finally:
        _inflight.pop(key, None)


async def _fetch_and_store(
    key: str,
    url: str,
    cached: tuple[float, bytes | None, str, float] | None,
    now: float,
) -> tuple[bytes, str] | None:
    try:
        async with _fetch_semaphore:
            result = await _fetch_upstream(url)
        miss_ttl = _MISS_TTL_SECONDS
    except _TransientLogoError:
        result = None
        miss_ttl = _TRANSIENT_MISS_TTL_SECONDS
    if result is None and cached is not None and cached[1] is not None:
        # Upstream hiccup: keep serving the stale logo rather than flashing
        # the fallback monogram across the board.
        return cached[1], cached[2]
    while len(_logo_cache) >= _CACHE_MAX:
        oldest = min(_logo_cache, key=lambda item: _logo_cache[item][0])
        del _logo_cache[oldest]
    if result is None:
        _logo_cache[key] = (now, None, "", miss_ttl)
        return None
    _logo_cache[key] = (now, result[0], result[1], _HIT_TTL_SECONDS)
    return result


async def _stream_logo(client: httpx.AsyncClient, url: str) -> tuple[bytes, str] | None:
    current_url = url
    for _ in range(MAX_REDIRECTS + 1):
        if not _allowed_logo_url(current_url):
            return None
        async with client.stream("GET", current_url) as response:
            if response.status_code in {301, 302, 303, 307, 308}:
                location = response.headers.get("location")
                if not location:
                    return None
                next_url = urljoin(current_url, location)
                if not _allowed_logo_url(next_url):
                    return None
                current_url = next_url
                continue
            if response.status_code in _DEFINITIVE_MISS_STATUSES:
                return None
            if response.status_code != 200:
                raise _TransientLogoError(f"{current_url}: HTTP {response.status_code}")
            content_type = response.headers.get("content-type", "").split(";")[0].strip()
            if not content_type.startswith("image/"):
                return None
            content_length = response.headers.get("content-length")
            if content_length is not None:
                try:
                    if int(content_length) > LOGO_MAX_BYTES:
                        return None
                except ValueError:
                    pass
            chunks: list[bytes] = []
            size = 0
            async for chunk in response.aiter_bytes():
                size += len(chunk)
                if size > LOGO_MAX_BYTES:
                    return None
                chunks.append(chunk)
            content = b"".join(chunks)
            return (content, content_type) if content else None
    return None


async def _fetch_upstream(url: str) -> tuple[bytes, str] | None:
    """Logo, None for a definitive miss; raises _TransientLogoError otherwise."""
    global _shared_client
    try:
        if httpx.AsyncClient is _default_client_cls:
            if _shared_client is None or _shared_client.is_closed:
                _shared_client = _default_client_cls(
                    timeout=REQUEST_TIMEOUT_SECONDS, follow_redirects=False
                )
            return await _stream_logo(_shared_client, url)
        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT_SECONDS, follow_redirects=False
        ) as client:
            return await _stream_logo(client, url)
    except httpx.HTTPError as exc:
        logger.warning("symbol logo fetch failed for %s", url)
        raise _TransientLogoError(url) from exc
