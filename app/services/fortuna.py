"""Optional server-side client for Fortuna social intelligence API."""

from __future__ import annotations

import asyncio
import logging
import re
import time
from collections import OrderedDict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

from app import db

logger = logging.getLogger(__name__)

SNAPSHOT_KEY = "fortuna_overview"
REQUEST_TIMEOUT_SECONDS = 12.0
SYMBOL_CACHE_SECONDS = 900
SYMBOL_CACHE_MAX = 64
ALLOWED_WINDOWS = {"1h", "6h", "24h", "7d", "30d"}
_SYMBOL_CLEAN_RE = re.compile(r"[^A-Z0-9]")


class FortunaService:
    """Cached, rate-limit-aware read-only wrapper over Fortuna Social API v2."""

    def __init__(
        self,
        database_path: Path,
        *,
        api_key: str = "",
        base_url: str = "https://social-api.fortuna.cc",
        cache_seconds: int = 600,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self.database_path = database_path
        self.api_key = api_key.strip()
        self.base_url = base_url.rstrip("/")
        self.cache_seconds = cache_seconds
        self._client = client
        self._overview_lock = asyncio.Lock()
        self._overview_cache: dict[str, tuple[float, dict[str, Any]]] = {}
        self._symbol_cache: OrderedDict[str, tuple[float, dict[str, Any]]] = OrderedDict()
        self._symbol_lock = asyncio.Lock()
        self._cooldown_until: float = 0.0
        loaded = db.load_service_snapshot(database_path, SNAPSHOT_KEY)
        if loaded is not None and self.api_key:
            updated_at, payload = loaded
            self._overview_cache["24h"] = (
                0.0,
                {**payload, "updated_at": updated_at, "is_stale": True},
            )

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    async def get_overview(
        self, window: str = "24h", *, force_refresh: bool = False
    ) -> dict[str, Any]:
        if not self.configured:
            return _unconfigured_overview()
        win = window if window in ALLOWED_WINDOWS else "24h"
        now_m = time.monotonic()
        cached = self._overview_cache.get(win)
        if (
            not force_refresh
            and cached is not None
            and cached[0] > 0
            and now_m - cached[0] < self.cache_seconds
        ):
            return cached[1]
        if now_m < self._cooldown_until:
            return self._stale_overview(win, "fortuna_rate_limited")
        async with self._overview_lock:
            now_m = time.monotonic()
            cached = self._overview_cache.get(win)
            if (
                not force_refresh
                and cached is not None
                and cached[0] > 0
                and now_m - cached[0] < self.cache_seconds
            ):
                return cached[1]
            if now_m < self._cooldown_until:
                return self._stale_overview(win, "fortuna_rate_limited")
            try:
                stories_raw, trends_raw = await asyncio.gather(
                    self._get_json("/v2/stories", {"page_size": 20, "window": win}),
                    self._get_json("/v2/trends", {"page_size": 20}),
                )
            except _RateLimitedError as exc:
                self._cooldown_until = time.monotonic() + exc.retry_after
                return self._stale_overview(win, "fortuna_rate_limited")
            except Exception as exc:
                return self._stale_overview(win, f"fortuna_fetch_failed: {type(exc).__name__}")

            updated_at = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
            payload: dict[str, Any] = {
                "status": "ok",
                "configured": True,
                "window": win,
                "updated_at": updated_at,
                "is_stale": False,
                "stories": _normalize_stories(stories_raw),
                "trends": _normalize_trends(trends_raw),
            }
            self._overview_cache[win] = (time.monotonic(), payload)
            if win == "24h":
                try:
                    await asyncio.to_thread(
                        db.save_service_snapshot,
                        self.database_path,
                        SNAPSHOT_KEY,
                        payload,
                        updated_at,
                    )
                except Exception:
                    logger.warning("fortuna overview snapshot persist failed", exc_info=True)
            return payload

    async def get_symbol(self, symbol: str) -> dict[str, Any]:
        norm = normalize_fortuna_symbol(symbol)
        if not self.configured:
            return {
                "status": "unconfigured",
                "configured": False,
                "symbol": norm,
                "feed": [],
                "mentions": [],
                "summary": None,
                "message": "Set FORTUNA_API_KEY in .env to enable Social Pulse.",
            }
        if not norm:
            return {
                "status": "ok",
                "configured": True,
                "symbol": "",
                "feed": [],
                "mentions": [],
                "summary": None,
            }
        now_m = time.monotonic()
        cached = self._symbol_cache.get(norm)
        if cached is not None and now_m - cached[0] < SYMBOL_CACHE_SECONDS:
            self._symbol_cache.move_to_end(norm)
            return cached[1]
        if now_m < self._cooldown_until:
            if cached is not None:
                return {**cached[1], "is_stale": True, "error": "fortuna_rate_limited"}
            return _error_symbol(norm, "fortuna_rate_limited")
        async with self._symbol_lock:
            now_m = time.monotonic()
            cached = self._symbol_cache.get(norm)
            if cached is not None and now_m - cached[0] < SYMBOL_CACHE_SECONDS:
                self._symbol_cache.move_to_end(norm)
                return cached[1]
            if now_m < self._cooldown_until:
                if cached is not None:
                    return {**cached[1], "is_stale": True, "error": "fortuna_rate_limited"}
                return _error_symbol(norm, "fortuna_rate_limited")
            try:
                feed_raw, mentions_raw = await asyncio.gather(
                    self._get_json(
                        "/v2/feed",
                        {"markets": norm, "page_size": 15, "include": "summary"},
                    ),
                    self._get_json(
                        "/v2/series/mentions",
                        {"markets": norm, "bucket": "day"},
                    ),
                )
            except _RateLimitedError as exc:
                self._cooldown_until = time.monotonic() + exc.retry_after
                if cached is not None:
                    return {**cached[1], "is_stale": True, "error": "fortuna_rate_limited"}
                return _error_symbol(norm, "fortuna_rate_limited")
            except Exception as exc:
                err = f"fortuna_fetch_failed: {type(exc).__name__}"
                if cached is not None:
                    return {**cached[1], "is_stale": True, "error": err}
                return _error_symbol(norm, err)

            payload: dict[str, Any] = {
                "status": "ok",
                "configured": True,
                "symbol": norm,
                "updated_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "is_stale": False,
                "feed": _normalize_feed(feed_raw),
                "mentions": _normalize_mentions(mentions_raw),
                "summary": feed_raw.get("summary") if isinstance(feed_raw, dict) else None,
            }
            self._symbol_cache[norm] = (time.monotonic(), payload)
            self._symbol_cache.move_to_end(norm)
            while len(self._symbol_cache) > SYMBOL_CACHE_MAX:
                self._symbol_cache.popitem(last=False)
            return payload

    def _stale_overview(self, window: str, error: str) -> dict[str, Any]:
        cached = self._overview_cache.get(window) or self._overview_cache.get("24h")
        if cached is not None:
            return {**cached[1], "is_stale": True, "error": error}
        return {
            "status": "unavailable",
            "configured": True,
            "window": window,
            "updated_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "is_stale": False,
            "error": error,
            "stories": [],
            "trends": [],
        }

    async def _get_json(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
        resp = await self._http().get(
            f"{self.base_url}{path}",
            params=params,
            headers={"Authorization": f"Bearer {self.api_key}"},
        )
        if resp.status_code == 429:
            retry_header = resp.headers.get("Retry-After", "60")
            try:
                retry_after = max(5.0, min(600.0, float(retry_header)))
            except ValueError:
                retry_after = 60.0
            raise _RateLimitedError(retry_after)
        resp.raise_for_status()
        parsed = resp.json()
        return parsed if isinstance(parsed, dict) else {}

    def _http(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(
                timeout=REQUEST_TIMEOUT_SECONDS,
                headers={"User-Agent": "SectorTracker/0.1"},
            )
        return self._client

    async def aclose(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None


class _RateLimitedError(RuntimeError):
    def __init__(self, retry_after: float) -> None:
        super().__init__(f"rate limited for {retry_after}s")
        self.retry_after = retry_after


def normalize_fortuna_symbol(raw: str) -> str:
    text = raw.strip().upper()
    if ":" in text:
        text = text.split(":", 1)[1]
    for suffix in ("-USD", "-USDT", "-PERP", "=F", ".NYB"):
        if text.endswith(suffix):
            text = text[: -len(suffix)]
            break
    text = text.lstrip("^")
    return _SYMBOL_CLEAN_RE.sub("", text)[:16]


def _unconfigured_overview() -> dict[str, Any]:
    return {
        "status": "unconfigured",
        "configured": False,
        "window": "24h",
        "updated_at": None,
        "is_stale": False,
        "stories": [],
        "trends": [],
        "message": (
            "Set FORTUNA_API_KEY in .env to enable Social Pulse "
            "(rising stories, theme trends, and per-symbol mention tape)."
        ),
    }


def _error_symbol(symbol: str, error: str) -> dict[str, Any]:
    return {
        "status": "unavailable",
        "configured": True,
        "symbol": symbol,
        "updated_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "is_stale": False,
        "error": error,
        "feed": [],
        "mentions": [],
        "summary": None,
    }


def _normalize_stories(payload: dict[str, Any]) -> list[dict[str, Any]]:
    raw = payload.get("data")
    if not isinstance(raw, list):
        return []
    out: list[dict[str, Any]] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        markets = []
        raw_markets = item.get("markets")
        if isinstance(raw_markets, list):
            for m in raw_markets[:6]:
                if isinstance(m, dict):
                    markets.append(
                        {
                            "id": m.get("id"),
                            "title": m.get("title"),
                            "kind": m.get("kind"),
                            "symbol": m.get("symbol") or m.get("ticker"),
                        }
                    )
        contributors = []
        raw_contribs = item.get("contributors")
        if isinstance(raw_contribs, list):
            for c in raw_contribs[:5]:
                if isinstance(c, dict):
                    contributors.append(
                        {
                            "handle": c.get("handle"),
                            "display_name": c.get("display_name"),
                        }
                    )
        out.append(
            {
                "headline": str(item.get("headline") or ""),
                "summary": item.get("summary"),
                "kind": str(item.get("kind") or "thesis"),
                "section": str(item.get("section") or "rising"),
                "burst": item.get("burst"),
                "n": item.get("n") or 0,
                "accounts": item.get("accounts") or 0,
                "long": item.get("long") or 0,
                "short": item.get("short") or 0,
                "markets": markets,
                "contributors": contributors,
            }
        )
    return out


def _normalize_trends(payload: dict[str, Any]) -> list[dict[str, Any]]:
    raw = payload.get("data")
    if not isinstance(raw, list):
        return []
    out: list[dict[str, Any]] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        out.append(
            {
                "slug": str(item.get("slug") or ""),
                "label": str(item.get("label") or ""),
                "description": str(item.get("description") or ""),
                "broad": bool(item.get("broad")),
                "thesis_count": item.get("thesis_count") or 0,
                "account_count": item.get("account_count") or 0,
                "avg_conviction": item.get("avg_conviction"),
            }
        )
    return out


def _normalize_feed(payload: dict[str, Any]) -> list[dict[str, Any]]:
    raw = payload.get("data")
    if not isinstance(raw, list):
        return []
    out: list[dict[str, Any]] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        thesis = item.get("thesis")
        if not isinstance(thesis, dict):
            continue
        match = item.get("match")
        direction = match.get("direction") if isinstance(match, dict) else None
        out.append(
            {
                "id": thesis.get("id"),
                "subject": str(thesis.get("subject") or ""),
                "prediction": str(thesis.get("prediction") or ""),
                "reasoning": thesis.get("reasoning"),
                "conviction": thesis.get("conviction"),
                "posted_at": thesis.get("posted_at") or thesis.get("created_at"),
                "source_url": thesis.get("source_url"),
                "account_name": thesis.get("account_name"),
                "handle": thesis.get("handle"),
                "direction": direction,
            }
        )
    return out


def _normalize_mentions(payload: dict[str, Any]) -> list[dict[str, Any]]:
    raw = payload.get("points")
    if not isinstance(raw, list):
        return []
    out: list[dict[str, Any]] = []
    for pt in raw:
        if not isinstance(pt, dict):
            continue
        out.append(
            {
                "t": pt.get("t"),
                "mentions": pt.get("mentions") or 0,
                "accounts": pt.get("accounts") or 0,
                "long": pt.get("long") or 0,
                "short": pt.get("short") or 0,
                "sentiment": pt.get("sentiment"),
            }
        )
    return out
