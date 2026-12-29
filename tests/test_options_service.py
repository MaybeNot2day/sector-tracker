from __future__ import annotations

import asyncio
import logging
from collections import Counter
from collections.abc import Iterator
from datetime import datetime
from typing import Any, cast
from zoneinfo import ZoneInfo

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models import AssetConfig, GroupConfig
from app.services import options as options_module
from app.services.options import (
    MarketDataOptionsService,
    OptionsDataError,
    build_options_snapshot,
)


def _contract(
    strike: float,
    option_type: str,
    open_interest: int,
    gamma: float,
    iv: float,
) -> dict[str, object]:
    return {
        "strike": strike,
        "option_type": option_type,
        "open_interest": open_interest,
        "contract_size": 100,
        "greeks": {"gamma": gamma, "mid_iv": iv},
    }


def _chain() -> list[dict[str, object]]:
    return [
        _contract(95, "call", 10, 0.01, 0.24),
        _contract(95, "put", 400, 0.01, 0.25),
        _contract(100, "call", 200, 0.02, 0.20),
        _contract(100, "put", 150, 0.02, 0.22),
        _contract(105, "call", 500, 0.01, 0.23),
        _contract(105, "put", 10, 0.01, 0.24),
    ]


def test_snapshot_calculates_positioning_metrics_and_signed_strike_gex() -> None:
    payload = build_options_snapshot(
        "SPY",
        "2099-01-17",
        ["2099-01-17", "2099-01-24"],
        100.0,
        cast(list[dict[str, Any]], _chain()),
        source="marketdata",
    )

    metrics = cast(dict[str, object], payload["metrics"])
    strikes = cast(list[dict[str, object]], payload["strikes"])
    by_strike = {float(cast(float | int, row["strike"])): row for row in strikes}

    assert metrics == {
        "atm_iv": 0.21,
        "put_call_oi": 0.7887,
        "net_gex": 20_000.0,
        "call_wall": 105.0,
        "put_wall": 95.0,
        "max_pain": 100.0,
        "call_oi": 710,
        "put_oi": 560,
    }
    assert by_strike[95.0]["net_gex"] == -39_000.0
    assert by_strike[100.0]["net_gex"] == 10_000.0
    assert by_strike[105.0]["net_gex"] == 49_000.0
    assert payload["methodology"] == "dealer_gamma_proxy"


@pytest.mark.asyncio
async def test_marketdata_service_selects_expiration_and_caches_each_snapshot() -> None:
    calls: Counter[str] = Counter()
    chain_expirations: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls[request.url.path] += 1
        assert request.headers["Authorization"] == "Bearer token"
        if "/expirations/" in request.url.path:
            return httpx.Response(
                200,
                json={"s": "ok", "expirations": ["2099-01-17", "2099-01-24"]},
            )
        if "/chain/" in request.url.path:
            chain_expirations.append(request.url.params["expiration"])
            contracts = _chain()
            return httpx.Response(
                200,
                json={
                    "s": "ok",
                    "side": [contract["option_type"] for contract in contracts],
                    "strike": [contract["strike"] for contract in contracts],
                    "openInterest": [contract["open_interest"] for contract in contracts],
                    "gamma": [
                        cast(dict[str, object], contract["greeks"])["gamma"]
                        for contract in contracts
                    ],
                    "iv": [
                        cast(dict[str, object], contract["greeks"])["mid_iv"]
                        for contract in contracts
                    ],
                    "underlyingPrice": [100.0] * len(contracts),
                    "updated": [4_071_398_400] * len(contracts),
                },
            )
        return httpx.Response(404)

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    service = MarketDataOptionsService(
        "token",
        base_url="https://marketdata.test",
        cache_seconds=60,
        client=client,
    )

    first = await service.get_snapshot("spy")
    cached = await service.get_snapshot("SPY")
    second_expiration = await service.get_snapshot("SPY", "2099-01-24")
    await service.aclose()

    assert first == cached
    assert first["source"] == "marketdata"
    assert first["expiration"] == "2099-01-17"
    assert first["updated_at"] == "2099-01-06T16:00:00+00:00"
    assert second_expiration["expiration"] == "2099-01-24"
    assert chain_expirations == ["2099-01-17", "2099-01-24"]
    assert calls == {
        "/v1/options/expirations/SPY/": 1,
        "/v1/options/chain/SPY/": 2,
    }


@pytest.mark.asyncio
async def test_different_symbols_fetch_options_concurrently() -> None:
    chain_symbols: set[str] = set()
    both_chains_started = asyncio.Event()

    async def handler(request: httpx.Request) -> httpx.Response:
        if "/expirations/" in request.url.path:
            return httpx.Response(200, json={"s": "ok", "expirations": ["2099-01-17"]})
        symbol = request.url.path.rstrip("/").rsplit("/", 1)[-1]
        chain_symbols.add(symbol)
        if len(chain_symbols) == 2:
            both_chains_started.set()
        await asyncio.wait_for(both_chains_started.wait(), timeout=0.5)
        contracts = _chain()
        return httpx.Response(
            200,
            json={
                "s": "ok",
                "side": [contract["option_type"] for contract in contracts],
                "strike": [contract["strike"] for contract in contracts],
                "openInterest": [contract["open_interest"] for contract in contracts],
                "gamma": [
                    cast(dict[str, object], contract["greeks"])["gamma"] for contract in contracts
                ],
                "iv": [
                    cast(dict[str, object], contract["greeks"])["mid_iv"] for contract in contracts
                ],
                "underlyingPrice": [100.0] * len(contracts),
            },
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    service = MarketDataOptionsService("token", client=client)

    snapshots = await asyncio.gather(
        service.get_snapshot("SPY"),
        service.get_snapshot("QQQ"),
    )
    await service.aclose()

    assert chain_symbols == {"SPY", "QQQ"}
    assert {str(snapshot["symbol"]) for snapshot in snapshots} == {"SPY", "QQQ"}


@pytest.mark.asyncio
async def test_chain_failure_cooldown_skips_the_second_http_attempt() -> None:
    calls: Counter[str] = Counter()

    def handler(request: httpx.Request) -> httpx.Response:
        calls[request.url.path] += 1
        if "/expirations/" in request.url.path:
            return httpx.Response(200, json={"s": "ok", "expirations": ["2099-01-17"]})
        return httpx.Response(503)

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    service = MarketDataOptionsService("token", client=client)

    with pytest.raises(OptionsDataError, match="marketdata_request_failed"):
        await service.get_snapshot("SPY")
    with pytest.raises(OptionsDataError, match="marketdata_request_failed"):
        await service.get_snapshot("SPY")
    await service.aclose()

    assert calls["/v1/options/expirations/SPY/"] == 1
    assert calls["/v1/options/chain/SPY/"] == 1


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("failure", "code", "status_code"),
    [
        ("http", "marketdata_request_failed", 502),
        ("auth", "marketdata_auth_failed", 502),
        ("forbidden", "marketdata_auth_failed", 502),
        ("rate-limit", "marketdata_rate_limited", 502),
        ("json", "marketdata_invalid_payload", 502),
        ("empty", "options_expirations_unavailable", 404),
        ("no-data", "marketdata_no_data", 404),
    ],
)
async def test_cold_expiration_failures_have_cooldown_and_recover(
    monkeypatch: pytest.MonkeyPatch, failure: str, code: str, status_code: int
) -> None:
    now = 1000.0
    healthy = False
    calls: Counter[str] = Counter()
    monkeypatch.setattr("app.services.options.monotonic", lambda: now)

    def handler(request: httpx.Request) -> httpx.Response:
        calls[request.url.path] += 1
        if "/expirations/" in request.url.path:
            if healthy:
                return httpx.Response(200, json={"expirations": ["2099-01-17"]})
            if failure == "http":
                return httpx.Response(503)
            if failure == "auth":
                return httpx.Response(401)
            if failure == "forbidden":
                return httpx.Response(403, json={"s": "error", "errmsg": "Forbidden"})
            if failure == "rate-limit":
                return httpx.Response(429)
            if failure == "json":
                return httpx.Response(200, text="<html>gateway error</html>")
            if failure == "no-data":
                return httpx.Response(204)
            return httpx.Response(200, json={"expirations": []})
        return httpx.Response(
            200,
            json={"underlyingPrice": [100], "side": ["call"], "strike": [100]},
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    service = MarketDataOptionsService("token", client=client)
    try:
        failures = await asyncio.gather(
            *(service.get_snapshot("SPY") for _ in range(5)), return_exceptions=True
        )
        for error in failures:
            assert isinstance(error, OptionsDataError)
            assert error.code == code
            assert error.status_code == status_code
        assert calls == {"/v1/options/expirations/SPY/": 1}
        now += service.FAILURE_COOLDOWN_SECONDS + 1
        healthy = True
        recovered = await service.get_snapshot("SPY")
        assert recovered["expiration"] == "2099-01-17"
        assert recovered["spot"] == 100
        assert calls["/v1/options/expirations/SPY/"] == 2
        assert calls["/v1/options/chain/SPY/"] == 1
    finally:
        await service.aclose()


@pytest.mark.asyncio
async def test_failed_expiration_refresh_preserves_stale_chain_during_cooldown(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    now = 1000.0
    healthy = True
    calls: Counter[str] = Counter()
    monkeypatch.setattr("app.services.options.monotonic", lambda: now)

    def handler(request: httpx.Request) -> httpx.Response:
        calls[request.url.path] += 1
        if not healthy:
            return httpx.Response(503)
        if "/expirations/" in request.url.path:
            return httpx.Response(200, json={"expirations": ["2099-01-17", "2099-01-24"]})
        return httpx.Response(
            200,
            json={
                "underlyingPrice": [100],
                "side": ["call"],
                "strike": [100],
                "openInterest": [42],
                "gamma": [0.02],
            },
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    service = MarketDataOptionsService("token", cache_seconds=1, client=client)
    try:
        first = await service.get_snapshot("SPY")
        now += service.EXPIRATIONS_CACHE_SECONDS + 1
        healthy = False
        stale = await service.get_snapshot("SPY")
        repeated = await service.get_snapshot("SPY")
        assert stale == repeated
        assert stale["is_stale"] is True
        assert stale["error"] == "marketdata_request_failed"
        assert stale["expirations"] == ["2099-01-17", "2099-01-24"]
        assert stale["metrics"] == first["metrics"]
        assert stale["strikes"] == first["strikes"]
        assert first["is_stale"] is False
        assert calls == {
            "/v1/options/expirations/SPY/": 2,
            "/v1/options/chain/SPY/": 2,
        }
        now += service.FAILURE_COOLDOWN_SECONDS + 1
        healthy = True
        recovered = await service.get_snapshot("SPY")
        assert recovered["is_stale"] is False
        assert "error" not in recovered
        assert calls == {
            "/v1/options/expirations/SPY/": 3,
            "/v1/options/chain/SPY/": 3,
        }
    finally:
        await service.aclose()


@pytest.mark.asyncio
async def test_service_fails_explicitly_without_marketdata_token() -> None:
    service = MarketDataOptionsService("")

    with pytest.raises(OptionsDataError) as error:
        await service.get_snapshot("SPY")

    assert error.value.code == "options_not_configured"
    assert error.value.status_code == 503


@pytest.mark.asyncio
async def test_marketdata_service_maps_rejected_token_to_provider_error() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"s": "error", "errmsg": "Unauthorized"})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    service = MarketDataOptionsService("bad-token", client=client)

    with pytest.raises(OptionsDataError) as error:
        await service.get_snapshot("SPY")
    await service.aclose()

    assert error.value.code == "marketdata_auth_failed"
    assert error.value.status_code == 502


# MarketData's answer when the token was last used from another machine.
DEVICE_LOCK_BODY = {
    "s": "error",
    "errmsg": (
        "Only one device is permitted to access the API at a time. "
        "authorizedIP: 203.0.113.7, blockedIP: 198.51.100.4"
    ),
}


def _chain_response() -> httpx.Response:
    return httpx.Response(
        200,
        json={"underlyingPrice": [100], "side": ["call"], "strike": [100], "openInterest": [1]},
    )


@pytest.mark.asyncio
async def test_device_locked_token_is_its_own_error_with_a_long_cooldown(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    now = 1000.0
    locked = True
    calls: Counter[str] = Counter()
    monkeypatch.setattr("app.services.options.monotonic", lambda: now)

    def handler(request: httpx.Request) -> httpx.Response:
        calls[request.url.path] += 1
        if locked:
            return httpx.Response(403, json=DEVICE_LOCK_BODY)
        if "/expirations/" in request.url.path:
            return httpx.Response(200, json={"expirations": ["2099-01-17"]})
        return _chain_response()

    service = MarketDataOptionsService(
        "token", client=httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )
    try:
        with caplog.at_level(logging.WARNING, logger=options_module.__name__):
            with pytest.raises(OptionsDataError) as error:
                await service.get_snapshot("NVDA")
        assert error.value.code == "marketdata_device_locked"
        assert any(record.levelno == logging.WARNING for record in caplog.records)

        # The lock is token-wide and outlives the short per-symbol cooldown:
        # other symbols fail fast without touching the network.
        now += service.FAILURE_COOLDOWN_SECONDS * 10
        with pytest.raises(OptionsDataError) as error:
            await service.get_snapshot("SPY")
        assert error.value.code == "marketdata_device_locked"
        assert sum(calls.values()) == 1

        now += service.DEVICE_LOCK_COOLDOWN_SECONDS
        locked = False
        recovered = await service.get_snapshot("SPY")
        assert recovered["status"] == "ok"
    finally:
        await service.aclose()


@pytest.mark.asyncio
async def test_rate_limited_responses_are_logged(caplog: pytest.LogCaptureFixture) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            429,
            headers={"x-api-ratelimit-remaining": "0", "x-api-ratelimit-reset": "1787146200"},
            json={"s": "error", "errmsg": "Daily request limit exceeded."},
        )

    service = MarketDataOptionsService(
        "token", client=httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )
    try:
        with caplog.at_level(logging.WARNING, logger=options_module.__name__):
            with pytest.raises(OptionsDataError) as error:
                await service.get_snapshot("NVDA")
    finally:
        await service.aclose()

    assert error.value.code == "marketdata_rate_limited"
    assert any(record.levelno == logging.WARNING for record in caplog.records)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("hour", "minute", "expected"),
    [
        (15, 59, "2026-08-21"),  # Friday's chain still trades
        # 17:00 ET is still Friday in UTC, but Friday's chain has expired.
        (17, 0, "2026-08-28"),
    ],
)
async def test_default_expiration_follows_the_eastern_close(
    monkeypatch: pytest.MonkeyPatch, hour: int, minute: int, expected: str
) -> None:
    moment = datetime(2026, 8, 21, hour, minute, tzinfo=ZoneInfo("America/New_York"))

    class Clock(datetime):
        @classmethod
        def now(cls, tz: Any = None) -> datetime:
            return moment.astimezone(tz)

    monkeypatch.setattr(options_module, "datetime", Clock)

    def handler(request: httpx.Request) -> httpx.Response:
        if "/expirations/" in request.url.path:
            return httpx.Response(200, json={"expirations": ["2026-08-21", "2026-08-28"]})
        return _chain_response()

    service = MarketDataOptionsService(
        "token", client=httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )
    try:
        snapshot = await service.get_snapshot("SPY")
    finally:
        await service.aclose()

    assert snapshot["expiration"] == expected


@pytest.mark.asyncio
async def test_chain_request_leaves_out_per_contract_billed_price_columns() -> None:
    """MarketData bills a chain per contract when it carries bid/ask/mid/last."""
    requested_columns: list[str | None] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if "/expirations/" in request.url.path:
            return httpx.Response(200, json={"expirations": ["2099-01-17"]})
        requested_columns.append(request.url.params.get("columns"))
        return _chain_response()

    service = MarketDataOptionsService(
        "token", client=httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )
    try:
        await service.get_snapshot("SPY")
    finally:
        await service.aclose()

    assert len(requested_columns) == 1 and requested_columns[0] is not None
    columns = set(requested_columns[0].split(","))
    assert columns.isdisjoint({"bid", "ask", "mid", "last"})
    assert {"side", "strike", "openInterest", "gamma", "iv", "underlyingPrice"} <= columns


class StubOptionsService:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str | None]] = []
        self.error: OptionsDataError | None = None

    async def get_snapshot(self, symbol: str, expiration: str | None = None) -> dict[str, object]:
        self.calls.append((symbol, expiration))
        if self.error is not None:
            raise self.error
        return {
            "status": "ok",
            "symbol": symbol,
            "expiration": expiration or "2099-01-17",
        }


@pytest.fixture
def options_api_state() -> Iterator[StubOptionsService]:
    tracked = ("groups", "options_service")
    saved = {name: getattr(app.state, name) for name in tracked if hasattr(app.state, name)}
    service = StubOptionsService()
    app.state.groups = [
        GroupConfig(
            name="OPTIONS",
            assets=[
                AssetConfig(
                    symbol="SPY",
                    type="etf",
                    source="yahoo",
                    exchange="NYSEARCA",
                ),
                AssetConfig(
                    symbol="005930.KS",
                    type="equity",
                    source="yahoo",
                    exchange="KRX",
                ),
            ],
        )
    ]
    app.state.options_service = service
    yield service
    for name in tracked:
        if name in saved:
            setattr(app.state, name, saved[name])
        elif hasattr(app.state, name):
            delattr(app.state, name)


def test_options_route_forwards_symbol_and_expiration(
    options_api_state: StubOptionsService,
) -> None:
    response = TestClient(app).get("/api/options/spy?expiration=2099-01-24")

    assert response.status_code == 200
    assert response.json()["expiration"] == "2099-01-24"
    assert options_api_state.calls == [("SPY", "2099-01-24")]


def test_options_route_rejects_non_us_listing(
    options_api_state: StubOptionsService,
) -> None:
    response = TestClient(app).get("/api/options/005930.KS")

    assert response.status_code == 422
    assert response.json() == {"detail": "options_asset_unsupported"}
    assert options_api_state.calls == []


def test_options_route_preserves_provider_error_contract(
    options_api_state: StubOptionsService,
) -> None:
    options_api_state.error = OptionsDataError("marketdata_auth_failed", status_code=502)

    response = TestClient(app).get("/api/options/SPY")

    assert response.status_code == 502
    assert response.json() == {"detail": "marketdata_auth_failed"}


@pytest.mark.asyncio
async def test_expired_expirations_force_refresh_then_return_404() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        return httpx.Response(200, json={"expirations": ["2001-01-19", "2001-02-16"]})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    service = MarketDataOptionsService("token", client=client)
    try:
        with pytest.raises(OptionsDataError) as excinfo:
            await service.get_snapshot("SPY")
        assert excinfo.value.code == "options_no_active_expiration"
        assert excinfo.value.status_code == 404
        assert calls == ["/v1/options/expirations/SPY/", "/v1/options/expirations/SPY/"]
    finally:
        await service.aclose()
