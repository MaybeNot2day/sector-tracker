from __future__ import annotations

from pathlib import Path

import httpx
import pytest

from app import db
from app.services.fortuna import FortunaService, normalize_fortuna_symbol


def test_normalize_fortuna_symbol() -> None:
    assert normalize_fortuna_symbol("BTC-USD") == "BTC"
    assert normalize_fortuna_symbol("xyz:NVDA") == "NVDA"
    assert normalize_fortuna_symbol("^VIX") == "VIX"
    assert normalize_fortuna_symbol("GC=F") == "GC"


@pytest.mark.asyncio
async def test_fortuna_unconfigured_makes_no_http_calls(tmp_path: Path) -> None:
    db_path = tmp_path / "board.sqlite3"
    db.init_db(db_path)
    called = False

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal called
        called = True
        return httpx.Response(500)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        svc = FortunaService(db_path, api_key="", client=client)
        overview = await svc.get_overview()
        symbol = await svc.get_symbol("NVDA")

    assert called is False
    assert overview["status"] == "unconfigured"
    assert overview["configured"] is False
    assert symbol["status"] == "unconfigured"


@pytest.mark.asyncio
async def test_fortuna_overview_caching_and_429_cooldown(tmp_path: Path) -> None:
    db_path = tmp_path / "board.sqlite3"
    db.init_db(db_path)
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        assert request.headers["authorization"] == "Bearer FORTUNA-testkey"
        if len(calls) > 2:
            return httpx.Response(429, headers={"Retry-After": "120"}, json={"error": "slow down"})
        if request.url.path == "/v2/stories":
            return httpx.Response(
                200,
                json={
                    "data": [
                        {
                            "headline": "AI capex climbs",
                            "summary": "Hyperscalers raise guidance",
                            "kind": "thesis",
                            "section": "rising",
                            "burst": 2.4,
                            "n": 18,
                            "accounts": 12,
                            "long": 14,
                            "short": 4,
                            "markets": [{"id": 1, "title": "NVDA", "kind": "equity"}],
                            "contributors": [{"handle": "alice", "display_name": "Alice"}],
                        }
                    ]
                },
            )
        return httpx.Response(
            200,
            json={
                "data": [
                    {
                        "slug": "neoclouds",
                        "label": "Neoclouds",
                        "description": "GPU cloud buildout",
                        "broad": False,
                        "thesis_count": 42,
                        "account_count": 19,
                        "avg_conviction": 0.78,
                    }
                ]
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        svc = FortunaService(db_path, api_key="FORTUNA-testkey", client=client, cache_seconds=600)
        first = await svc.get_overview("24h")
        second = await svc.get_overview("24h")
        assert len(calls) == 2
        assert first["status"] == "ok"
        assert second["stories"][0]["headline"] == "AI capex climbs"
        assert second["trends"][0]["slug"] == "neoclouds"

        # Force refresh hits 429 -> serves stale cached data and activates cooldown.
        third = await svc.get_overview("24h", force_refresh=True)
        assert third["is_stale"] is True
        assert third["error"] == "fortuna_rate_limited"
        # Next call stays on cooldown without issuing new HTTP requests.
        count_after_429 = len(calls)
        fourth = await svc.get_overview("24h", force_refresh=True)
        assert len(calls) == count_after_429
        assert fourth["error"] == "fortuna_rate_limited"
