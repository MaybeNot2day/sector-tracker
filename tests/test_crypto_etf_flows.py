import asyncio
import threading
import time
from pathlib import Path
from typing import Any, cast

import pytest

import app.services.crypto_etf_flows as crypto_etf_flows
from app.services.crypto_etf_flows import (
    CryptoEtfFlowService,
    parse_farside_table,
    parse_pipe_table,
    parse_token_table,
    summarize_flow_asset,
)


def test_parse_token_table_normalizes_bitcoin_farside_rows() -> None:
    markdown = """
Bitcoin ETF Flow - All Data (US$m)
Date
IBIT
FBTC
GBTC
Total

11 Jan 2024
111.7
227.0
(95.1)
243.6

12 Jan 2024
386.0
195.3
(484.1)
97.2
"""

    rows = parse_token_table(markdown)
    payload = summarize_flow_asset("BTC", "BTC Spot ETFs", rows)

    assert rows[0]["date"] == "2024-01-11"
    assert rows[0]["flow_usd"] == 243_600_000
    assert rows[0]["etf_flows"][2]["flow_usd"] == -95_100_000  # type: ignore[index]
    assert payload["latest_date"] == "2024-01-12"
    assert payload["latest_flow_usd"] == 97_200_000
    assert payload["five_day_flow_usd"] == 340_800_000


def test_parse_pipe_table_normalizes_ethereum_farside_rows() -> None:
    markdown = """
|  | Blackrock | Fidelity | Grayscale | Total |
| --- | --- | --- | --- | --- |
|  | ETHA | FETH | ETHE |  |
| Fee | 0.25% | 0.25% | 2.50% |  |
| Seed | 10.6 | 4.4 | 9,199.3* | 10,360 |
| 23 Jul 2024 | 266.5 | 71.3 | (484.1) | (146.3) |
| 24 Jul 2024 | 17.4 | - | (326.9) | (309.5) |
"""

    rows = parse_pipe_table(markdown)
    payload = summarize_flow_asset("ETH", "ETH Spot ETFs", rows)

    assert rows[0]["date"] == "2024-07-23"
    assert rows[0]["flow_usd"] == -146_300_000
    assert rows[0]["etf_flows"][0]["ticker"] == "ETHA"  # type: ignore[index]
    assert rows[0]["etf_flows"][2]["flow_usd"] == -484_100_000  # type: ignore[index]
    assert payload["latest_date"] == "2024-07-24"
    assert payload["laggards"][0]["ticker"] == "ETHE"  # type: ignore[index]


def test_parse_pipe_table_handles_date_header_farside_rows() -> None:
    markdown = """
| Date | IBIT | FBTC | GBTC | BTC | Total |
| --- | --- | --- | --- | --- | --- |
| 26 Jun 2026 | (444.5) | - | 0.0 | - | (444.5) |
| 29 Jun 2026 | - | - | - | - | 0.0 |
"""

    rows = parse_pipe_table(markdown)
    payload = summarize_flow_asset("BTC", "BTC Spot ETFs", rows)

    assert rows[0]["date"] == "2026-06-26"
    assert rows[0]["flow_usd"] == -444_500_000
    assert rows[0]["etf_flows"][0]["ticker"] == "IBIT"  # type: ignore[index]
    assert payload["latest_date"] == "2026-06-26"
    assert payload["latest_flow_usd"] == -444_500_000
    assert payload["laggards"][0]["ticker"] == "IBIT"  # type: ignore[index]


def test_parse_token_table_handles_plain_text_farside_rows() -> None:
    markdown = """
Ethereum ETF Flow – All Data (US$m)

Blackrock
Fidelity
Grayscale
Total

ETHA
FETH
ETHE
ETH

Fee
0.25%
0.25%
2.50%
0.15%

Seed
10.6
4.4
9,199.3*
1,022.5*
10,360

23 Jul 2024
266.5
71.3
(484.1)
15.1
(131.2)

24 Jul 2024
17.4
74.5
(326.9)
-
(235.0)
"""

    rows = parse_token_table(markdown)
    payload = summarize_flow_asset("ETH", "ETH Spot ETFs", rows)

    assert rows[0]["date"] == "2024-07-23"
    assert rows[0]["flow_usd"] == -131_200_000
    assert rows[0]["etf_flows"][0]["ticker"] == "ETHA"  # type: ignore[index]
    assert rows[0]["etf_flows"][2]["flow_usd"] == -484_100_000  # type: ignore[index]
    assert payload["latest_date"] == "2024-07-24"
    assert payload["latest_flow_usd"] == -235_000_000
    assert payload["laggards"][0]["ticker"] == "ETHE"  # type: ignore[index]


def test_parse_farside_table_falls_back_between_table_shapes() -> None:
    pipe_markdown = """
| Date | IBIT | FBTC | Total |
| --- | --- | --- | --- |
| 26 Jun 2026 | (444.5) | - | (444.5) |
"""
    text_markdown = """
Ethereum ETF Flow – All Data (US$m)
Blackrock
Total
ETHA
Fee
0.25%
Seed
10.6
10.6
23 Jul 2024
266.5
266.5
"""

    assert parse_farside_table(pipe_markdown)[0]["date"] == "2026-06-26"
    assert parse_farside_table(text_markdown)[0]["date"] == "2024-07-23"


def test_parse_pipe_table_handles_solana_farside_rows() -> None:
    markdown = """
|  | Bitwise | VanEck | Grayscale | Total |
| --- | --- | --- | --- | --- |
|  | BSOL | VSOL | GSOL |  |
| 25 Jun 2026 | (3.9) | 0.0 | 0.0 | (3.9) |
| 26 Jun 2026 | 2.0 | - | 0.0 | 2.0 |
"""

    rows = parse_pipe_table(markdown)
    payload = summarize_flow_asset("SOL", "SOL Spot ETFs", rows)

    assert rows[-1]["date"] == "2026-06-26"
    assert rows[-1]["flow_usd"] == 2_000_000
    assert payload["leaders"][0]["ticker"] == "BSOL"  # type: ignore[index]


def test_summarize_ignores_blank_current_day_placeholder() -> None:
    markdown = """
|  | Bitwise | VanEck | Grayscale | Total |
| --- | --- | --- | --- | --- |
|  | BSOL | VSOL | GSOL |  |
| 25 Jun 2026 | (3.9) | 0.0 | 0.0 | (3.9) |
| 26 Jun 2026 | 2.0 | - | 0.0 | 2.0 |
| 29 Jun 2026 | - | - | - | 0.0 |
"""

    rows = parse_pipe_table(markdown)
    payload = summarize_flow_asset("SOL", "SOL Spot ETFs", rows)

    assert rows[-1]["date"] == "2026-06-29"
    assert rows[-1]["etf_flows"] == []
    assert payload["latest_date"] == "2026-06-26"
    assert payload["latest_flow_usd"] == 2_000_000
    assert payload["five_day_flow_usd"] == -1_900_000
    assert payload["leaders"][0]["ticker"] == "BSOL"  # type: ignore[index]
    assert payload["rows"][-1]["date"] == "2026-06-26"  # type: ignore[index]


_FIXTURES = Path(__file__).resolve().parent / "fixtures" / "farside"


def _fixture(name: str) -> str:
    return (_FIXTURES / name).read_text(encoding="utf-8")


def _assert_etf_flows_add_up(rows: list[dict[str, object]]) -> None:
    # Every per-ETF value landing in its own column makes each day's fund
    # flows sum to Farside's Total cell (within its 0.1m rounding).
    for row in rows:
        etf_flows = cast(list[dict[str, Any]], row["etf_flows"])
        if etf_flows:
            fund_sum = sum(flow["flow_usd"] for flow in etf_flows)
            assert abs(fund_sum - cast(int, row["flow_usd"])) <= 250_000, row["date"]


def test_parse_farside_table_reads_ethereum_tab_cell_layout() -> None:
    # Regression: the reader now returns the ETH page as tab-separated cells
    # (no pipes, no Date header, a blank MSSE seed cell); ETH dropped out as
    # farside_partial_data.
    rows = parse_farside_table(_fixture("eth.md"))
    payload = summarize_flow_asset("ETH", "ETH Spot ETFs", rows)

    first_flows = {
        flow["ticker"]: flow["flow_usd"]
        for flow in cast(list[dict[str, Any]], rows[0]["etf_flows"])
    }
    assert rows[0]["date"] == "2024-07-23"
    assert rows[0]["flow_usd"] == 106_600_000
    assert first_flows["ETHA"] == 266_500_000
    assert first_flows["ETHE"] == -484_100_000
    assert first_flows["ETH"] == 15_100_000
    assert "MSSE" not in first_flows
    _assert_etf_flows_add_up(rows)
    assert payload["latest_date"] == "2026-10-29"
    assert payload["latest_flow_usd"] == -105_500_000
    assert payload["five_day_flow_usd"] == -271_300_000
    assert payload["laggards"][0]["ticker"] == "ETHA"  # type: ignore[index]


def test_parse_farside_table_reads_bitcoin_pipe_layout() -> None:
    rows = parse_farside_table(_fixture("btc.md"))
    payload = summarize_flow_asset("BTC", "BTC Spot ETFs", rows)

    assert rows[0]["date"] == "2024-01-11"
    assert rows[0]["flow_usd"] == 655_300_000
    _assert_etf_flows_add_up(rows)
    dates = [row["date"] for row in cast(list[dict[str, Any]], payload["rows"])]
    assert "2024-01-15" not in dates  # market holiday: every fund cell is "-"
    assert payload["latest_date"] == "2026-10-29"
    assert payload["latest_flow_usd"] == 17_200_000
    assert payload["five_day_flow_usd"] == 302_900_000


def test_summarize_counts_all_zero_trading_day_but_skips_blank_placeholder() -> None:
    # Regression: SOL's 23 Oct 2026 (every fund 0.0) was dropped as a
    # placeholder, stretching the 5-day window back to 22 Oct (-69.7m).
    rows = parse_farside_table(_fixture("sol.md"))
    payload = summarize_flow_asset("SOL", "SOL Spot ETFs", rows)

    dates = [row["date"] for row in cast(list[dict[str, Any]], payload["rows"])]
    assert "2026-10-23" in dates
    assert "2026-10-30" not in dates  # today's row: every fund cell is "-"
    _assert_etf_flows_add_up(rows)
    assert payload["latest_date"] == "2026-10-29"
    assert payload["latest_flow_usd"] == -27_700_000
    assert payload["five_day_flow_usd"] == -60_800_000
    assert payload["laggards"][0]["ticker"] == "BSOL"  # type: ignore[index]


def test_fetch_assets_sync_is_bounded_concurrent_ordered_and_best_effort(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    service = CryptoEtfFlowService()
    lock = threading.Lock()
    barrier = threading.Barrier(3)
    active = 0
    max_active = 0
    calls: list[str] = []
    completed: list[str] = []
    delays = {"BTC": 0.15, "ETH": 0.10, "SOL": 0.05}
    failure: str | None = None

    def fake_fetch_markdown(url: str) -> str:
        nonlocal active, max_active
        symbol = next(
            symbol
            for symbol, config in crypto_etf_flows.FARSIDE_ASSETS.items()
            if config["url"] == url
        )
        with lock:
            calls.append(symbol)
            active += 1
            max_active = max(max_active, active)
        try:
            barrier.wait(timeout=1)
            time.sleep(delays[symbol])
            if symbol == failure:
                raise RuntimeError(f"{symbol} failed")
            with lock:
                completed.append(symbol)
            return """
| Date | FUND | Total |
| --- | --- | --- |
| 1 Jul 2026 | 1.0 | 1.0 |
"""
        finally:
            with lock:
                active -= 1

    monkeypatch.setattr(crypto_etf_flows, "_fetch_markdown", fake_fetch_markdown)

    started = time.monotonic()
    assets = service._fetch_assets_sync()
    elapsed = time.monotonic() - started

    assert max_active == 3
    assert sorted(calls) == ["BTC", "ETH", "SOL"]
    assert completed == ["SOL", "ETH", "BTC"]
    assert [asset["asset"] for asset in assets] == ["BTC", "ETH", "SOL"]
    assert elapsed < 0.30  # bounded by the slowest 0.15s request, not their 0.30s sum

    calls.clear()
    completed.clear()
    barrier = threading.Barrier(3)
    failure = "ETH"
    surviving_assets = service._fetch_assets_sync()

    assert sorted(calls) == ["BTC", "ETH", "SOL"]
    assert [asset["asset"] for asset in surviving_assets] == ["BTC", "SOL"]


def test_cold_partial_fetch_reports_missing_assets_as_stale() -> None:
    service = CryptoEtfFlowService()
    service._fetch_assets_sync = lambda: [  # type: ignore[method-assign]
        {"asset": "BTC", "name": "BTC Spot ETFs"},
    ]

    payload = asyncio.run(service.get_flows())

    assert payload["is_stale"] is True
    assert payload["error"] == "farside_partial_data"
    assert payload["missing_assets"] == ["ETH", "SOL"]
    assets = cast(list[dict[str, Any]], payload["assets"])
    assert [entry["asset"] for entry in assets] == ["BTC"]


def test_get_flows_carries_cached_assets_through_partial_fetch() -> None:
    # Regression: a partial cycle (only BTC survives) used to replace the
    # full cached payload with status ok / is_stale False, hiding the good
    # ETH/SOL data for the whole cache TTL.
    service = CryptoEtfFlowService()
    service._fetch_assets_sync = lambda: [  # type: ignore[method-assign]
        {"asset": "BTC", "name": "BTC Spot ETFs"},
        {"asset": "ETH", "name": "ETH Spot ETFs"},
        {"asset": "SOL", "name": "SOL Spot ETFs"},
    ]
    first = asyncio.run(service.get_flows())
    assert first["is_stale"] is False

    service._cache_time = -1e9  # expire the TTL so the next call refetches
    service._fetch_assets_sync = lambda: [  # type: ignore[method-assign]
        {"asset": "BTC", "name": "BTC Spot ETFs"},
    ]
    second = asyncio.run(service.get_flows())

    assert second["is_stale"] is True
    assets = cast(list[dict[str, Any]], second["assets"])
    assert [entry["asset"] for entry in assets] == ["BTC", "ETH", "SOL"]


def test_summarize_all_placeholder_rows_stays_empty_instead_of_zero() -> None:
    placeholder_rows: list[dict[str, object]] = [
        {"date": "2026-10-30", "flow_usd": 0, "etf_flows": []}
    ]
    summary = summarize_flow_asset("BTC", "BTC Spot ETFs", placeholder_rows)
    assert summary["latest_date"] is None
    assert summary["latest_flow_usd"] is None
    assert summary["rows"] == []


def test_summarize_builds_z_scores_weekly_series_and_by_fund_table() -> None:
    rows = parse_farside_table(_fixture("btc.md"))
    payload = summarize_flow_asset("BTC", "BTC Spot ETFs", rows)

    assert payload["settled_up_to"] == "2026-10-29"
    summary = cast(dict[str, dict[str, Any]], payload["summary"])
    assert set(summary.keys()) == {"day", "week", "month"}
    assert summary["day"]["flow_usd"] == 17_200_000
    assert summary["week"]["flow_usd"] == 302_900_000
    assert isinstance(summary["day"]["z_score"], float)
    assert isinstance(summary["week"]["z_score"], float)
    # btc.md fixture holds only 15 populated sessions (< 21d month window).
    assert summary["month"]["z_score"] is None
    assert summary["month"]["label"] == "Insufficient history"

    # With 35 sessions, rolling 21-day month z-score populates cleanly.
    synth_rows = [
        {
            "date": f"2026-09-{(i % 28) + 1:02d}" if i < 28 else f"2026-10-{i - 27:02d}",
            "flow_usd": (i + 1) * 1_000_000,
            "etf_flows": [{"ticker": "IBIT", "flow_usd": (i + 1) * 1_000_000}],
        }
        for i in range(35)
    ]
    synth_summary = cast(
        dict[str, dict[str, Any]],
        summarize_flow_asset("BTC", "BTC Spot ETFs", synth_rows)["summary"],
    )
    assert isinstance(synth_summary["month"]["z_score"], float)
    assert synth_summary["month"]["z_score"] > 1.0

    weekly_series = cast(list[dict[str, Any]], payload["weekly_series"])
    assert weekly_series
    assert len(weekly_series) <= 75
    assert "cumulative_usd" in weekly_series[-1]

    recent_dates = cast(list[str], payload["recent_dates"])
    assert len(recent_dates) == 5
    assert recent_dates[-1] == "2026-10-29"

    by_fund = cast(list[dict[str, Any]], payload["by_fund"])
    assert len(by_fund) == 6
    assert any(row["ticker"] == "IBIT" and row["issuer"] == "BlackRock" for row in by_fund)
    other_funds = cast(dict[str, Any], payload["other_funds"])
    all_funds = cast(dict[str, Any], payload["all_funds"])
    assert len(other_funds["flows"]) == 5
    assert len(all_funds["flows"]) == 5
    assert all_funds["flows"][-1] == 17_200_000


def test_get_flows_persists_snapshot_and_uses_cold_start_fallback(tmp_path: object) -> None:
    from pathlib import Path

    db_path = Path(str(tmp_path)) / "board.sqlite3"
    rows = parse_farside_table(_fixture("btc.md"))
    btc_summary = summarize_flow_asset("BTC", "BTC Spot ETFs", rows)

    writer = CryptoEtfFlowService(database_path=db_path)
    writer._fetch_assets_sync = lambda: [btc_summary]  # type: ignore[method-assign]
    first = asyncio.run(writer.get_flows())
    assert first["status"] == "ok"
    assert first["assets"]

    # New instance loads persisted snapshot on cold start and keeps serving it
    # as stale if live Farside fetches fail.
    reader = CryptoEtfFlowService(database_path=db_path)
    reader._fetch_assets_sync = lambda: []  # type: ignore[method-assign]
    second = asyncio.run(reader.get_flows())
    assert second["status"] == "ok"
    assert second["is_stale"] is True
    assert second["error"] == "farside_no_data"
    assets = cast(list[dict[str, Any]], second["assets"])
    assert assets[0]["asset"] == "BTC"
