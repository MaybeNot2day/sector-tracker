from __future__ import annotations

import asyncio
import logging
import math
import re
import statistics
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from app import db

logger = logging.getLogger(__name__)

FARSIDE_READER_URL = "https://r.jina.ai/http://{url}"
FARSIDE_ASSETS = {
    "BTC": {
        "name": "BTC Spot ETFs",
        "url": "https://farside.co.uk/bitcoin-etf-flow-all-data/",
    },
    "ETH": {
        "name": "ETH Spot ETFs",
        "url": "https://farside.co.uk/ethereum-etf-flow-all-data/",
    },
    "SOL": {
        "name": "SOL Spot ETFs",
        "url": "https://farside.co.uk/sol/",
    },
}
MILLION = 1_000_000
ISSUER_NAMES: dict[str, str] = {
    "IBIT": "BlackRock",
    "FBTC": "Fidelity",
    "GBTC": "Grayscale",
    "BTC": "Grayscale Mini",
    "BITB": "Bitwise",
    "ARKB": "ARK 21Shares",
    "TBIT": "21Shares",
    "HODL": "VanEck",
    "BRRR": "Valkyrie",
    "EZBC": "Franklin",
    "BTCO": "Invesco",
    "BTCW": "WisdomTree",
    "ETHA": "BlackRock",
    "FETH": "Fidelity",
    "ETHE": "Grayscale",
    "ETH": "Grayscale Mini",
    "ETHW": "Bitwise",
    "CETH": "21Shares",
    "QETH": "Invesco",
    "EZET": "Franklin",
    "ETHV": "VanEck",
    "BSOL": "Bitwise",
    "GSOL": "Grayscale",
    "VSOL": "VanEck",
    "FSOL": "Fidelity",
}


class CryptoEtfFlowService:
    # A failed Farside cycle waits this long before the next attempt; every
    # request re-running three 30s curls during an outage (with no herd
    # guard) meant up to ~90s latency per caller, multiplied by clients.
    FAILURE_RETRY_SECONDS = 120
    SNAPSHOT_KEY = "crypto_etf_flows"

    def __init__(self, *, cache_seconds: int = 900, database_path: Path | None = None) -> None:
        self.cache_seconds = cache_seconds
        # When set, every successful fetch accrues its per-day rows into
        # etf_flow_history so /api/market-context can serve flows beyond
        # Farside's ~20-day scrape window, and persists the full payload in
        # service_snapshots for cold-start fallback across restarts.
        self.database_path = database_path
        self._cache_payload: dict[str, object] | None = None
        self._cache_time = 0.0
        # None (not 0.0): monotonic() is near-zero right after host boot,
        # which would otherwise read as a live failure cooldown.
        self._failed_time: float | None = None
        self._lock = asyncio.Lock()
        if database_path is not None:
            try:
                loaded = db.load_service_snapshot(database_path, self.SNAPSHOT_KEY)
            except Exception:
                logger.warning("etf flow snapshot load failed", exc_info=True)
                loaded = None
            if loaded is not None:
                updated_at, snapshot = loaded
                self._cache_payload = {**snapshot, "updated_at": updated_at, "is_stale": True}
                self._cache_time = 0.0

    async def get_flows(self) -> dict[str, object]:
        if self._cache_is_fresh():
            return self._cache_payload or {}
        if (
            self._failed_time is not None
            and time.monotonic() - self._failed_time < self.FAILURE_RETRY_SECONDS
        ):
            return self._degraded("farside_fetch_failed")
        async with self._lock:
            # Herd guard: concurrent callers wait here; whoever lost the
            # race returns the winner's fresh cache instead of refetching.
            if self._cache_is_fresh():
                return self._cache_payload or {}
            if (
                self._failed_time is not None
                and time.monotonic() - self._failed_time < self.FAILURE_RETRY_SECONDS
            ):
                return self._degraded("farside_fetch_failed")
            try:
                assets = await asyncio.to_thread(self._fetch_assets_sync)
            except Exception as exc:
                self._failed_time = time.monotonic()
                return self._degraded("farside_fetch_failed", detail=str(exc))
            if not assets:
                self._failed_time = time.monotonic()
                return self._degraded("farside_no_data")
            # A partial cycle (BTC ok, ETH/SOL curls die) must not overwrite
            # cached survivors with an "ok" payload missing them: carry the
            # previous entries forward for pages that failed this round and
            # mark the payload stale. Only a fully fresh fetch is is_stale
            # False.
            fetched = {str(entry["asset"]): entry for entry in assets}
            if self.database_path is not None:
                try:
                    await asyncio.to_thread(
                        db.upsert_etf_flow_history, self.database_path, _history_rows(assets)
                    )
                except Exception:
                    # History is a bonus; the flows payload must survive it.
                    logger.warning("etf flow history persist failed", exc_info=True)
            cached_assets = self._cache_payload.get("assets") if self._cache_payload else None
            cached_by_symbol = (
                {str(entry.get("asset")): entry for entry in cached_assets}
                if isinstance(cached_assets, list)
                else {}
            )
            missing = [symbol for symbol in FARSIDE_ASSETS if symbol not in fetched]
            merged: list[dict[str, object]] = []
            for symbol in FARSIDE_ASSETS:
                entry = fetched.get(symbol)
                if entry is None:
                    entry = cached_by_symbol.get(symbol)
                    if entry is None:
                        continue
                merged.append(entry)
            payload: dict[str, object] = {
                "status": "ok",
                "source": "farside",
                "updated_at": datetime.now(UTC).isoformat(),
                "is_stale": bool(missing),
                "assets": merged,
            }
            if missing:
                payload["error"] = "farside_partial_data"
                payload["missing_assets"] = missing
            self._cache_payload = payload
            self._cache_time = time.monotonic()
            if self.database_path is not None:
                try:
                    await asyncio.to_thread(
                        db.save_service_snapshot,
                        self.database_path,
                        self.SNAPSHOT_KEY,
                        payload,
                        str(payload["updated_at"]),
                    )
                except Exception:
                    logger.warning("etf flow snapshot persist failed", exc_info=True)
            return payload

    def _cache_is_fresh(self) -> bool:
        if self._cache_payload is None:
            return False
        ttl = (
            self.FAILURE_RETRY_SECONDS
            if self._cache_payload.get("is_stale")
            else self.cache_seconds
        )
        return time.monotonic() - self._cache_time < ttl

    def _degraded(self, error: str, detail: str | None = None) -> dict[str, object]:
        if self._cache_payload:
            cached = dict(self._cache_payload)
            cached["is_stale"] = True
            cached["error"] = error
            return cached
        return _unavailable(error, detail=detail)

    def _fetch_assets_sync(self) -> list[dict[str, object]]:
        """Fetch every Farside page concurrently, keeping partial results."""
        configured_assets = [
            (index, symbol, str(config["name"]), str(config["url"]))
            for index, (symbol, config) in enumerate(FARSIDE_ASSETS.items())
        ]
        if not configured_assets:
            return []

        def fetch_one(
            index: int, symbol: str, name: str, url: str
        ) -> tuple[int, dict[str, object] | None]:
            try:
                markdown = _fetch_markdown(url)
                rows = parse_farside_table(markdown)
                payload = summarize_flow_asset(symbol, name, rows) if rows else None
                if payload is not None and not payload["rows"]:
                    payload = None
            except Exception:
                payload = None
            return index, payload

        with ThreadPoolExecutor(max_workers=len(configured_assets)) as executor:
            futures = [
                executor.submit(fetch_one, index, symbol, name, url)
                for index, symbol, name, url in configured_assets
            ]
            completed = [future.result() for future in futures]

        return [payload for _, payload in sorted(completed) if payload is not None]


def _history_rows(assets: list[dict[str, object]]) -> list[tuple[str, str, float]]:
    """Flatten freshly fetched asset summaries into (asset, date, flow_usd) rows."""
    rows: list[tuple[str, str, float]] = []
    for entry in assets:
        asset = str(entry.get("asset") or "")
        day_rows = entry.get("rows")
        if not asset or not isinstance(day_rows, list):
            continue
        for day in day_rows:
            if not isinstance(day, dict):
                continue
            flow = day.get("flow_usd")
            date = day.get("date")
            if isinstance(date, str) and isinstance(flow, int | float):
                rows.append((asset, date, float(flow)))
    return rows


def parse_farside_table(markdown: str) -> list[dict[str, object]]:
    for parser in (parse_pipe_table, parse_tab_table, parse_token_table):
        rows = parser(markdown)
        if rows:
            return rows
    return []


def parse_tab_table(markdown: str) -> list[dict[str, object]]:
    """Parse the reader's tab layout: rows split by blank lines, cells by tabs.

    Each cell value sits on its own line between tab separators, so an empty
    cell (e.g. a fund with no seed) still holds its column position.
    """
    return _parse_cell_rows(_tab_rows(markdown))




def parse_token_table(markdown: str) -> list[dict[str, object]]:
    tokens = [_clean_token(line) for line in markdown.splitlines()]
    tokens = [token for token in tokens if token]
    return _parse_date_header_token_table(tokens) or _parse_fee_seed_token_table(tokens)


def _parse_date_header_token_table(tokens: list[str]) -> list[dict[str, object]]:
    try:
        header_start = tokens.index("Date")
        total_index = tokens.index("Total", header_start)
    except ValueError:
        return []

    tickers = tokens[header_start + 1 : total_index]
    if not _is_usable_ticker_list(tickers):
        return []
    return _parse_token_date_rows(tokens, total_index + 1, tickers)


def _parse_fee_seed_token_table(tokens: list[str]) -> list[dict[str, object]]:
    for fee_index, token in enumerate(tokens):
        if token != "Fee":
            continue
        tickers = _ticker_block_before(tokens, fee_index)
        if not _is_usable_ticker_list(tickers):
            continue
        try:
            seed_index = tokens.index("Seed", fee_index + 1)
        except ValueError:
            continue
        row_start = seed_index + len(tickers) + 2
        rows = _parse_token_date_rows(tokens, row_start, tickers)
        if rows:
            return rows
    return []


def parse_pipe_table(markdown: str) -> list[dict[str, object]]:
    return _parse_cell_rows(
        [_pipe_cells(line) for line in markdown.splitlines() if line.startswith("|")]
    )


def _parse_cell_rows(table_rows: list[list[str]]) -> list[dict[str, object]]:
    tickers = next((found for row in table_rows if (found := _header_tickers(row))), None)
    if tickers is None:
        return []

    total_index = 1 + len(tickers)
    rows: list[dict[str, object]] = []
    for row in table_rows:
        if len(row) <= total_index:
            continue
        date = _parse_date(row[0])
        if date is None:
            continue
        flow_values = [_parse_flow_millions(value) for value in row[1:total_index]]
        total = _parse_flow_millions(row[total_index])
        if total is not None:
            rows.append(_flow_row(date, tickers, flow_values, total))
    return rows


def _tab_rows(markdown: str) -> list[list[str]]:
    rows: list[list[str]] = []
    block: list[str] = []
    for line in [*markdown.splitlines(), ""]:
        if line.strip() or "\t" in line:
            block.append(line)
            continue
        cells = "\n".join(block).split("\t")
        if len(cells) > 1:
            # Text preceding the table (page title, nav) shares the header
            # row's block; only the last line is the row label.
            label = cells[0].strip().rsplit("\n", 1)[-1].strip()
            rows.append([label, *(cell.strip() for cell in cells[1:])])
        block = []
    return rows




def summarize_flow_asset(
    asset: str,
    name: str,
    rows: list[dict[str, object]],
) -> dict[str, object]:
    rows = sorted(rows, key=lambda item: str(item["date"]))
    populated_rows = [row for row in rows if _is_populated_flow_row(row)]
    summary_rows = populated_rows
    latest = summary_rows[-1] if summary_rows else None
    latest_etf_flows = latest["etf_flows"] if latest else []
    recent_dates, by_fund, other_funds, all_funds = _build_by_fund_table(summary_rows)
    weekly_series, weekly_span = _build_weekly_series(summary_rows)

    return {
        "asset": asset,
        "name": name,
        "latest_date": latest["date"] if latest else None,
        "settled_up_to": latest["date"] if latest else None,
        "latest_flow_usd": latest["flow_usd"] if latest else None,
        "latest_price_usd": None,
        "five_day_flow_usd": _sum_recent(summary_rows, 5),
        "ten_day_flow_usd": _sum_recent(summary_rows, 10),
        "leaders": _rank_etf_flows(latest_etf_flows, reverse=True),
        "laggards": _rank_etf_flows(latest_etf_flows, reverse=False),
        "rows": summary_rows[-20:],
        "summary": _build_flow_summary(summary_rows),
        "weekly_series": weekly_series,
        "weekly_span": weekly_span,
        "recent_dates": recent_dates,
        "by_fund": by_fund,
        "other_funds": other_funds,
        "all_funds": all_funds,
    }


def _flow_z_label(z_score: float | None) -> str:
    if z_score is None:
        return "Insufficient history"
    if z_score >= 1.5:
        return "Heavy inflow"
    if z_score >= 0.5:
        return "Above average"
    if z_score <= -1.5:
        return "Heavy outflow"
    if z_score <= -0.5:
        return "Below average"
    return "Near average"


def _rolling_window_stats(values: list[float], window: int) -> dict[str, object]:
    if len(values) < window:
        return {
            "flow_usd": None,
            "avg_usd": None,
            "std_usd": None,
            "z_score": None,
            "label": "Insufficient history",
        }
    rolling = [sum(values[i - window + 1 : i + 1]) for i in range(window - 1, len(values))]
    current = rolling[-1]
    if len(rolling) < 2:
        return {
            "flow_usd": round(current),
            "avg_usd": round(current),
            "std_usd": None,
            "z_score": None,
            "label": "Insufficient history",
        }
    avg = statistics.fmean(rolling)
    sd = statistics.stdev(rolling)
    z = (current - avg) / sd if sd > 1e-6 and math.isfinite(sd) else 0.0
    return {
        "flow_usd": round(current),
        "avg_usd": round(avg),
        "std_usd": round(sd),
        "z_score": round(z, 2),
        "label": _flow_z_label(z),
    }


def _build_flow_summary(rows: list[dict[str, object]]) -> dict[str, dict[str, object]]:
    flows: list[float] = []
    for row in rows:
        val = row.get("flow_usd")
        if isinstance(val, int | float):
            flows.append(float(val))
    return {
        "day": _rolling_window_stats(flows, 1),
        "week": _rolling_window_stats(flows, 5),
        "month": _rolling_window_stats(flows, 21),
    }


def _build_weekly_series(
    rows: list[dict[str, object]],
) -> tuple[list[dict[str, object]], dict[str, object] | None]:
    buckets: dict[tuple[int, int], list[tuple[date, float]]] = {}
    for row in rows:
        raw_date = row.get("date")
        flow = row.get("flow_usd")
        if not isinstance(raw_date, str) or not isinstance(flow, int | float):
            continue
        try:
            obs = date.fromisoformat(raw_date)
        except ValueError:
            continue
        iso = obs.isocalendar()
        buckets.setdefault((iso.year, iso.week), []).append((obs, float(flow)))

    if not buckets:
        return [], None
    ordered_keys = sorted(buckets.keys())[-75:]
    cumulative = 0.0
    series: list[dict[str, object]] = []
    min_flow = math.inf
    max_flow = -math.inf
    for key in ordered_keys:
        entries = sorted(buckets[key], key=lambda item: item[0])
        monday = date.fromisocalendar(key[0], key[1], 1)
        friday = monday + timedelta(days=4)
        total = sum(val for _, val in entries)
        cumulative += total
        min_flow = min(min_flow, total)
        max_flow = max(max_flow, total)
        series.append(
            {
                "week_start": monday.isoformat(),
                "week_end": entries[-1][0].isoformat() if entries else friday.isoformat(),
                "flow_usd": round(total),
                "cumulative_usd": round(cumulative),
            }
        )
    span: dict[str, object] = {
        "start_date": series[0]["week_start"],
        "end_date": series[-1]["week_end"],
        "min_usd": round(min_flow) if math.isfinite(min_flow) else 0,
        "max_usd": round(max_flow) if math.isfinite(max_flow) else 0,
    }
    return series, span


def _build_by_fund_table(
    rows: list[dict[str, object]],
) -> tuple[list[str], list[dict[str, object]], dict[str, object], dict[str, object]]:
    recent_5 = rows[-5:]
    recent_dates = [str(row["date"]) for row in recent_5]
    recent_20 = rows[-20:]
    totals_abs: dict[str, float] = {}
    for row in recent_20:
        etf_flows = row.get("etf_flows")
        if not isinstance(etf_flows, list):
            continue
        for entry in etf_flows:
            if not isinstance(entry, dict):
                continue
            ticker = str(entry.get("ticker") or "")
            val = entry.get("flow_usd")
            if ticker and isinstance(val, int | float):
                totals_abs[ticker] = totals_abs.get(ticker, 0.0) + abs(float(val))
    ranked_tickers = sorted(totals_abs.keys(), key=lambda t: (-totals_abs[t], t))
    top_tickers = ranked_tickers[:6]
    other_tickers = ranked_tickers[6:]

    day_maps: list[dict[str, float]] = []
    all_totals: list[int] = []
    for row in recent_5:
        mapping: dict[str, float] = {}
        etf_flows = row.get("etf_flows")
        if isinstance(etf_flows, list):
            for entry in etf_flows:
                if isinstance(entry, dict) and isinstance(entry.get("flow_usd"), int | float):
                    mapping[str(entry.get("ticker") or "")] = float(entry["flow_usd"])
        day_maps.append(mapping)
        total = row.get("flow_usd")
        all_totals.append(round(float(total)) if isinstance(total, int | float) else 0)

    by_fund: list[dict[str, object]] = [
        {
            "ticker": ticker,
            "issuer": ISSUER_NAMES.get(ticker, ticker),
            "flows": [round(day_map.get(ticker, 0.0)) for day_map in day_maps],
        }
        for ticker in top_tickers
    ]
    other_flows = [
        round(sum(day_map.get(ticker, 0.0) for ticker in other_tickers))
        for day_map in day_maps
    ]
    return (
        recent_dates,
        by_fund,
        {"count": len(other_tickers), "flows": other_flows},
        {"flows": all_totals},
    )


def _fetch_markdown(url: str) -> str:
    reader_url = FARSIDE_READER_URL.format(url=url)
    # Jina/Cloudflare blocks a bare "Mozilla/5.0" UA with HTTP 403 challenge;
    # default curl receives HTTP 200 markdown cleanly.
    completed = subprocess.run(
        [
            "curl",
            "-fsSL",
            "--max-time",
            "30",
            reader_url,
        ],
        capture_output=True,
        check=True,
        text=True,
    )
    return completed.stdout


def _flow_row(
    date: datetime,
    tickers: list[str],
    flow_values: list[float | None],
    total: float,
) -> dict[str, object]:
    return {
        "date": date.date().isoformat(),
        "flow_usd": _millions_to_usd(total),
        "price_usd": None,
        "etf_flows": [
            {"ticker": ticker, "flow_usd": _millions_to_usd(flow)}
            for ticker, flow in zip(tickers, flow_values, strict=False)
            if flow is not None
        ],
    }


def _millions_to_usd(value: float) -> int:
    return round(value * MILLION)


def _clean_token(value: str) -> str:
    return value.strip().strip("|").strip()


def _pipe_cells(line: str) -> list[str]:
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


def _header_tickers(row: list[str]) -> list[str]:
    """Tickers of a header row: label cell, ticker cells, then a Total/blank cell."""
    if len(row) < 3 or row[-1] not in {"Total", ""} or _parse_date(row[0]) is not None:
        return []
    tickers = row[1:-1]
    return tickers if _is_usable_ticker_list(tickers) else []


def _is_usable_ticker_list(tickers: list[str]) -> bool:
    return bool(tickers) and all(_is_ticker_symbol(ticker) for ticker in tickers)


def _is_ticker_symbol(value: str) -> bool:
    return bool(re.fullmatch(r"[A-Z0-9]{2,8}", value))


def _ticker_block_before(tokens: list[str], end_index: int) -> list[str]:
    tickers: list[str] = []
    index = end_index - 1
    while index >= 0 and _is_ticker_symbol(tokens[index]):
        tickers.append(tokens[index])
        index -= 1
    return list(reversed(tickers))


def _parse_token_date_rows(
    tokens: list[str],
    start_index: int,
    tickers: list[str],
) -> list[dict[str, object]]:
    rows: list[dict[str, object]] = []
    index = start_index
    row_size = len(tickers) + 2
    while index + row_size <= len(tokens):
        date = _parse_date(tokens[index])
        if date is None:
            index += 1
            continue
        flow_start = index + 1
        total_index = flow_start + len(tickers)
        flow_values = [_parse_flow_millions(value) for value in tokens[flow_start:total_index]]
        total = _parse_flow_millions(tokens[total_index])
        if total is not None:
            rows.append(_flow_row(date, tickers, flow_values, total))
        index = total_index + 1
    return rows


# strptime's %b matches LC_TIME month names, so under a non-English locale
# every Farside "11 Jan 2024" date failed to parse and the service reported
# no data. Map the English abbreviations explicitly instead.
_ENGLISH_MONTHS = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
}


def _parse_date(value: str) -> datetime | None:
    parts = value.strip().split()
    if len(parts) != 3:
        return None
    day_text, month_text, year_text = parts
    month = _ENGLISH_MONTHS.get(month_text.lower())
    if month is None or not day_text.isdigit() or not year_text.isdigit():
        return None
    try:
        return datetime(int(year_text), month, int(day_text), tzinfo=UTC)
    except ValueError:
        return None


def _parse_flow_millions(value: str) -> float | None:
    cleaned = value.strip().replace(",", "").replace("*", "")
    if not cleaned or cleaned in {"-", "–", "—"}:
        return None
    negative = cleaned.startswith("(") and cleaned.endswith(")")
    cleaned = cleaned.strip("()")
    try:
        parsed = float(cleaned)
    except ValueError:
        return None
    return -parsed if negative else parsed


def _rank_etf_flows(
    flows: object,
    *,
    reverse: bool,
    limit: int = 4,
) -> list[dict[str, object]]:
    if not isinstance(flows, list):
        return []
    usable = [
        flow
        for flow in flows
        if isinstance(flow, dict) and isinstance(flow.get("flow_usd"), int | float)
    ]
    filtered = [
        flow
        for flow in usable
        if (float(flow["flow_usd"]) > 0 if reverse else float(flow["flow_usd"]) < 0)
    ]
    return sorted(filtered, key=lambda item: float(item["flow_usd"]), reverse=reverse)[:limit]


def _is_populated_flow_row(row: dict[str, object]) -> bool:
    # Farside pre-lists the current day (and market holidays) with "-" in
    # every fund column; those placeholders parse to no per-ETF flows. A day
    # where every fund reported 0.0 is a real, flat trading day.
    etf_flows = row.get("etf_flows")
    return isinstance(etf_flows, list) and bool(etf_flows)


def _sum_recent(rows: list[dict[str, object]], count: int) -> float | None:
    flows: list[float] = []
    for row in rows[-count:]:
        value = row.get("flow_usd")
        if isinstance(value, int | float):
            flows.append(float(value))
    return sum(flows) if flows else None


def _unavailable(error: str, *, detail: str | None = None) -> dict[str, object]:
    payload: dict[str, object] = {
        "status": "unavailable",
        "source": "farside",
        "updated_at": datetime.now(UTC).isoformat(),
        "is_stale": False,
        "assets": [],
        "error": error,
    }
    if detail:
        payload["detail"] = detail
    return payload
