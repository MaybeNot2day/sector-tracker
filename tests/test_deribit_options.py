from __future__ import annotations

from datetime import UTC, date, datetime
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from fastapi import FastAPI

from app import db
from app.routes.analytics import router
from app.services.deribit_options import (
    DeribitOptionsService,
    black_scholes_gamma,
    build_deribit_options_payload,
    classify_expiry_cadence,
    parse_instrument_name,
)


def test_parse_instrument_name_and_cadence() -> None:
    assert parse_instrument_name("BTC-26MAR27-100000-C") == (
        "BTC",
        date(2027, 3, 26),
        100000.0,
        "C",
    )
    assert parse_instrument_name("ETH-28DEC26-3500-P") == ("ETH", date(2026, 12, 28), 3500.0, "P")
    assert parse_instrument_name("INVALID") is None

    assert classify_expiry_cadence(date(2027, 3, 26)) == "Quarterly"
    assert classify_expiry_cadence(date(2027, 1, 29)) == "Monthly"
    assert classify_expiry_cadence(date(2027, 1, 8)) == "Weekly"
    assert classify_expiry_cadence(date(2026, 12, 29)) == "Daily"


def test_black_scholes_gamma_is_positive_and_peaks_atm() -> None:
    atm = black_scholes_gamma(50_000, 50_000, 30 / 365.25, 0.6)
    otm = black_scholes_gamma(50_000, 90_000, 30 / 365.25, 0.6)
    assert atm > otm > 0
    assert black_scholes_gamma(50_000, 50_000, 0.0, 0.6) == 0.0


def test_build_deribit_options_payload_shares_and_gex_walls() -> None:
    now = datetime(2026, 12, 29, 12, 0, tzinfo=UTC)
    items = [
        {
            "instrument_name": "BTC-1JAN27-50000-C",
            "open_interest": 1000.0,
            "underlying_price": 50000.0,
            "mark_iv": 55.0,
        },
        {
            "instrument_name": "BTC-1JAN27-48000-P",
            "open_interest": 1200.0,
            "underlying_price": 50000.0,
            "mark_iv": 60.0,
        },
        {
            "instrument_name": "BTC-26MAR27-60000-C",
            "open_interest": 2500.0,
            "underlying_price": 50000.0,
            "mark_iv": 65.0,
        },
        {
            "instrument_name": "BTC-26MAR27-40000-P",
            "open_interest": 1500.0,
            "underlying_price": 50000.0,
            "mark_iv": 70.0,
        },
    ]
    payload = build_deribit_options_payload("BTC", items, now=now)
    assert payload["status"] == "ok"
    assert payload["spot"] == 50000.0
    assert len(payload["expiries"]) == 2
    assert sum(e["oi_share_pct"] for e in payload["expiries"]) == pytest.approx(100.0, abs=0.2)
    assert sum(e["gamma_share_pct"] for e in payload["expiries"]) == pytest.approx(100.0, abs=0.2)

    all_gex = payload["gex_by_expiry"]["all"]
    assert all_gex["call_wall"] == 50000.0
    assert all_gex["put_wall"] == 48000.0
    assert all_gex["max_pain"] is not None
    assert payload["expiries"][1]["cadence"] == "Quarterly"


@pytest.mark.asyncio
async def test_deribit_route_rejects_invalid_currency(tmp_path: Path) -> None:
    app = FastAPI()
    app.include_router(router)
    db_path = tmp_path / "board.sqlite3"
    db.init_db(db_path)

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"result": []})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        app.state.deribit_options_service = DeribitOptionsService(db_path, client=client)
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as c:
            res = await c.get("/api/deribit-options?currency=DOGE")
            assert res.status_code == 400
    assert isinstance(SimpleNamespace(), object)
