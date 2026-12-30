from __future__ import annotations

import math
from datetime import date, timedelta
from pathlib import Path

import httpx
import pytest

from app import db
from app.services.macro_matrix import (
    MacroMatrixService,
    build_macro_matrix_payload,
    parse_fred_csv,
    parse_yahoo_daily_chart,
)


def _daily_series(
    start: date, count: int, fn: object
) -> list[tuple[date, float]]:
    out: list[tuple[date, float]] = []
    for i in range(count):
        out.append((start + timedelta(days=i), float(fn(i))))  # type: ignore[operator]
    return out


def _weekly_series(
    start: date, count: int, fn: object
) -> list[tuple[date, float]]:
    out: list[tuple[date, float]] = []
    for i in range(count):
        out.append((start + timedelta(days=7 * i), float(fn(i))))  # type: ignore[operator]
    return out


def test_parse_fred_csv_skips_missing_and_non_finite() -> None:
    raw = (
        "observation_date,BAMLH0A0HYM2\n"
        "2026-01-01,\n"
        "2026-01-02,.\n"
        "2026-01-03,3.50\n"
        "2026-01-04,NaN\n"
        "2026-01-05,3.75\n"
    )
    assert parse_fred_csv(raw) == [(date(2026, 1, 3), 3.5), (date(2026, 1, 5), 3.75)]


def test_parse_yahoo_daily_chart_handles_nulls_and_deduplicates() -> None:
    payload = {
        "chart": {
            "result": [
                {
                    "timestamp": [1704067200, 1704153600, 1704153600 + 3600],
                    "indicators": {"quote": [{"close": [12.5, None, 13.0]}]},
                }
            ]
        }
    }
    parsed = parse_yahoo_daily_chart(payload)
    assert parsed == [(date(2024, 1, 1), 12.5), (date(2024, 1, 2), 13.0)]


def test_build_macro_matrix_risk_signed_z_and_fed_liquidity_units() -> None:
    # 130 weeks of synthetic Wednesday data (2024-01-03 is a Wednesday).
    start_wed = date(2023, 1, 4)
    weeks = 160
    walcl = _weekly_series(start_wed, weeks, lambda i: 7_000_000 + i * 10_000)  # millions
    tga = _weekly_series(start_wed, weeks, lambda i: 500_000 + (i % 5) * 10_000)  # millions
    rrp = _weekly_series(start_wed, weeks, lambda i: 100.0 + (i % 4) * 10.0)  # billions

    # Daily BTC climbs with liquidity then dips sharply on the last Wednesday.
    btc_pts: list[tuple[date, float]] = []
    gold_pts: list[tuple[date, float]] = []
    vix_pts: list[tuple[date, float]] = []
    for i in range(weeks * 7):
        d = start_wed + timedelta(days=i)
        liq_b = (7_000_000 + (i / 7.0) * 10_000 - 520_000) / 1000.0 - 115.0
        base_btc = math.exp(7.0 + 0.0005 * liq_b + 0.02 * math.sin(i / 11.0))
        if i >= weeks * 7 - 10:
            base_btc *= 0.65
        btc_pts.append((d, base_btc))
        gold_pts.append((d, 2200.0 + i * 0.8))
        vix_pts.append((d, 18.0 + 2.0 * math.sin(i / 9.0) + (8.0 if i == weeks * 7 - 1 else 0.0)))

    payload = build_macro_matrix_payload(
        {"WALCL": walcl, "WTREGEN": tga, "RRPONTSYD": rrp},
        {"^VIX": vix_pts, "BTC-USD": btc_pts, "GC=F": gold_pts},
        updated_at="2026-12-29T12:00:00Z",
    )

    assert payload["status"] == "ok"
    vix_row = next(r for r in payload["rows"] if r["id"] == "vix")
    # VIX spiked upward -> risk_off_high=True -> negative risk-signed z-score.
    assert vix_row["z_2y"] < -1.0
    assert vix_row["state"] in {"BEAR", "EXTREME BEAR"}
    assert vix_row["percentile_normal"] < 20.0
    assert "2y" in vix_row["history"]

    btc_liq = payload["benchmarks"]["btc_vs_fed_liquidity"]
    # Expected latest net liquidity ~ (7_000_000 + 159*10_000 - 540_000)/1000 - 130 = 7920 B.
    assert 7000 < btc_liq["net_liquidity_b"] < 9000
    assert btc_liq["z"] < -1.5
    assert btc_liq["band"] == "far below"
    assert btc_liq["implied_price"] > btc_liq["btc_now"]
    assert btc_liq["figures_out_date"] == (
        date.fromisoformat(btc_liq["reading_date"]) + timedelta(days=1)
    ).isoformat()
    assert len(btc_liq["series"]) >= 20

    btc_gold = payload["benchmarks"]["btc_vs_gold"]
    assert btc_gold["z"] < 0


@pytest.mark.asyncio
async def test_macro_matrix_service_persists_snapshot_and_handles_outage(tmp_path: Path) -> None:
    db_path = tmp_path / "board.sqlite3"
    db.init_db(db_path)
    seeded_payload = {
        "status": "ok",
        "updated_at": "2026-12-28T00:00:00Z",
        "is_stale": False,
        "warnings": [],
        "rows": [{"id": "vix", "label": "VIX", "value": 15.0, "z_2y": 0.5}],
        "benchmarks": {},
    }
    db.save_service_snapshot(db_path, "macro_matrix", seeded_payload, "2026-12-28T00:00:00Z")

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, text="down")

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        service = MacroMatrixService(db_path, client=client, cache_seconds=60)
        result = await service.get_matrix(force_refresh=True)

    assert result["is_stale"] is True
    assert result["error"] == "macro_matrix_fetch_failed"
    assert result["rows"][0]["id"] == "vix"


@pytest.mark.asyncio
async def test_macro_matrix_custom_client_flag_survives_http_init(tmp_path: Path) -> None:
    db_path = tmp_path / "board.sqlite3"
    db.init_db(db_path)

    default_svc = MacroMatrixService(db_path)
    assert default_svc._custom_client is False
    try:
        default_svc._http()
        assert default_svc._client is not None
        assert default_svc._custom_client is False
    finally:
        await default_svc.aclose()

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text="observation_date,VALUE\n")

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as injected:
        test_svc = MacroMatrixService(db_path, client=injected)
        assert test_svc._custom_client is True
