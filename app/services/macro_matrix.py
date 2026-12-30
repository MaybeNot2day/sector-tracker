"""Cross-asset macro z-score matrix and Fed net liquidity regression."""

from __future__ import annotations

import asyncio
import csv
import io
import logging
import math
import statistics
import subprocess
import time
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

import httpx

from app import db

logger = logging.getLogger(__name__)

FRED_CSV_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"
YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{symbol}"
USER_AGENT = "Mozilla/5.0"

CACHE_SECONDS = 4 * 3600
FAILURE_RETRY_SECONDS = 300
REQUEST_TIMEOUT_SECONDS = 15.0
MAX_CONCURRENCY = 8
SNAPSHOT_KEY = "macro_matrix"
MAX_SERIES_POINTS = 220

FRED_SERIES = (
    "BAMLH0A0HYM2",
    "BAMLH0A3HYC",
    "DFII10",
    "DFF",
    "CPIAUCSL",
    "M2SL",
    "WALCL",
    "WTREGEN",
    "RRPONTSYD",
)
YAHOO_SYMBOLS = (
    "^VIX",
    "^MOVE",
    "HYG",
    "TLT",
    "DX-Y.NYB",
    "GC=F",
    "BTC-USD",
)

SeriesPoint = tuple[date, float]


@dataclass(frozen=True)
class RowSpec:
    id: str
    label: str
    unit: str
    risk_off_high: bool
    week_change_unit: str | None
    description: str
    regime_high: str
    regime_low: str
    source_note: str


ROW_SPECS: tuple[RowSpec, ...] = (
    RowSpec(
        id="vix",
        label="VIX",
        unit="index",
        risk_off_high=True,
        week_change_unit="%",
        description=(
            "The price of a month of protection on the S&P 500: how far stock "
            "options expect the index to move, in percent a year."
        ),
        regime_high=(
            "Stock options are priced for larger moves than usual: elevated "
            "demand for protection and stress in equities."
        ),
        regime_low=(
            "Stock options are priced for smaller moves than usual: little "
            "demand for protection. Calm in stocks, or extreme complacency."
        ),
        source_note="Yahoo Finance (^VIX)",
    ),
    RowSpec(
        id="move",
        label="MOVE",
        unit="index",
        risk_off_high=True,
        week_change_unit="%",
        description=(
            "ICE BofA option-implied volatility of US Treasury yields across "
            "the curve: the bond market's equivalent of the VIX."
        ),
        regime_high="Treasury volatility is elevated; rate swings tighten financial conditions.",
        regime_low="Bond volatility is muted, leaving collateral and carry conditions calmer.",
        source_note="Yahoo Finance (^MOVE)",
    ),
    RowSpec(
        id="vix_move",
        label="VIX / MOVE",
        unit="ratio",
        risk_off_high=True,
        week_change_unit="%",
        description=(
            "Ratio of equity implied volatility to Treasury implied volatility. "
            "Measures whether stress sits more in stocks or in rates."
        ),
        regime_high="Equity stress is elevated relative to bond market volatility.",
        regime_low="Equity vol looks cheap relative to rate volatility.",
        source_note="Yahoo Finance (^VIX / ^MOVE)",
    ),
    RowSpec(
        id="vix_less_move_wk",
        label="VIX less MOVE, week",
        unit="pp",
        risk_off_high=True,
        week_change_unit=None,
        description=(
            "One-week percent change in VIX minus the one-week percent change "
            "in MOVE, capturing relative short-term repricing of equity vs rate fear."
        ),
        regime_high="Equity volatility jumped faster than rate volatility over the past week.",
        regime_low="Equity volatility eased faster than rate volatility over the past week.",
        source_note="Derived (^VIX, ^MOVE)",
    ),
    RowSpec(
        id="hy_oas",
        label="HY OAS",
        unit="%",
        risk_off_high=True,
        week_change_unit="pp",
        description=(
            "ICE BofA US High Yield option-adjusted spread over Treasuries. "
            "Tracks how much extra yield junk borrowers must pay for credit risk."
        ),
        regime_high="High-yield credit spreads are wide, signaling tighter corporate funding.",
        regime_low="High-yield credit spreads are tight, reflecting easy credit appetite.",
        source_note="FRED (BAMLH0A0HYM2)",
    ),
    RowSpec(
        id="ccc_oas",
        label="CCC OAS",
        unit="%",
        risk_off_high=True,
        week_change_unit="pp",
        description=(
            "ICE BofA CCC & Lower US High Yield option-adjusted spread. "
            "The sharpest gauge of stress among the weakest corporate issuers."
        ),
        regime_high="Distressed credit spreads are wide; refinancing risk is elevated.",
        regime_low="Lower-tier credit spreads are compressed; risk appetite reaches down-quality.",
        source_note="FRED (BAMLH0A3HYC)",
    ),
    RowSpec(
        id="hyg_tlt",
        label="HYG / TLT",
        unit="ratio",
        risk_off_high=False,
        week_change_unit="%",
        description=(
            "Ratio of high-yield corporate bond ETF (HYG) to long-duration US "
            "Treasury ETF (TLT): a market-implied credit risk-on ratio."
        ),
        regime_high="High-yield credit is outperforming long Treasuries (risk-on preference).",
        regime_low="Long Treasuries are outperforming high-yield credit (defensive rotation).",
        source_note="Yahoo Finance (HYG / TLT)",
    ),
    RowSpec(
        id="dxy",
        label="DXY",
        unit="index",
        risk_off_high=True,
        week_change_unit="%",
        description=(
            "US Dollar Index against a basket of six major currencies. "
            "A rising dollar generally tightens global dollar liquidity."
        ),
        regime_high=(
            "The dollar is strong, acting as a headwind to global liquidity and risk assets."
        ),
        regime_low="The dollar is softer, easing global financial conditions.",
        source_note="Yahoo Finance (DX-Y.NYB)",
    ),
    RowSpec(
        id="real_yield_10y",
        label="Real yield 10y",
        unit="%",
        risk_off_high=True,
        week_change_unit="pp",
        description=(
            "Market yield on 10-year US Treasury inflation-indexed securities (TIPS). "
            "Sets the inflation-adjusted discount rate for long-duration assets."
        ),
        regime_high="Real yields are high, increasing the hurdle rate for equities and gold/BTC.",
        regime_low="Real yields are low, supporting long-duration growth and scarce assets.",
        source_note="FRED (DFII10)",
    ),
    RowSpec(
        id="fed_funds",
        label="Fed funds",
        unit="%",
        risk_off_high=True,
        week_change_unit="pp",
        description=(
            "Effective Federal Funds Rate: the overnight unsecured rate at which "
            "depository institutions lend balances at the Federal Reserve."
        ),
        regime_high="Overnight policy rates sit near restrictive levels relative to history.",
        regime_low="Policy rates are accommodative relative to the lookback average.",
        source_note="FRED (DFF)",
    ),
    RowSpec(
        id="cpi_yoy",
        label="CPI YoY",
        unit="%",
        risk_off_high=True,
        week_change_unit=None,
        description=(
            "Headline US Consumer Price Index, year-over-year percent change. "
            "Shapes how aggressively the Fed must hold or shift policy."
        ),
        regime_high="Headline inflation runs above its lookback mean, limiting policy easing.",
        regime_low="Inflation runs cooler than its lookback mean, creating easing room.",
        source_note="FRED (CPIAUCSL)",
    ),
    RowSpec(
        id="m2_yoy",
        label="M2 YoY",
        unit="%",
        risk_off_high=False,
        week_change_unit=None,
        description=(
            "US M2 money supply, year-over-year percent change. "
            "Tracks broad cash, checking, savings, and retail money-market liquidity."
        ),
        regime_high="Broad money growth is running above trend, expanding nominal liquidity.",
        regime_low="Money supply growth is subdued or contracting relative to trend.",
        source_note="FRED (M2SL)",
    ),
    RowSpec(
        id="fed_assets_yoy",
        label="Fed assets YoY",
        unit="%",
        risk_off_high=False,
        week_change_unit=None,
        description=(
            "Federal Reserve total balance sheet assets (WALCL), 52-week "
            "year-over-year percent change (QE expansion vs QT runoff)."
        ),
        regime_high="The Fed's balance sheet is expanding faster than its lookback mean.",
        regime_low="Balance sheet contraction (QT) runs deeper than the lookback average.",
        source_note="FRED (WALCL)",
    ),
)


class MacroMatrixService:
    """Computes risk-oriented multi-horizon z-scores and BTC/Fed liquidity regression."""

    def __init__(
        self,
        database_path: Path,
        *,
        client: httpx.AsyncClient | None = None,
        cache_seconds: int = CACHE_SECONDS,
    ) -> None:
        self.database_path = database_path
        self._client = client
        self._custom_client: bool = client is not None
        self.cache_seconds = cache_seconds
        self._lock = asyncio.Lock()
        self._cache_time: float | None = None
        self._failed_time: float | None = None
        self._payload: dict[str, Any] | None = None
        loaded = db.load_service_snapshot(database_path, SNAPSHOT_KEY)
        if loaded is not None:
            updated_at, payload = loaded
            self._payload = {**payload, "updated_at": updated_at, "is_stale": True}

    async def get_matrix(self, *, force_refresh: bool = False) -> dict[str, Any]:
        if not force_refresh and self._is_fresh():
            return self._payload or _empty_payload("unavailable")
        if (
            not force_refresh
            and self._failed_time is not None
            and time.monotonic() - self._failed_time < FAILURE_RETRY_SECONDS
        ):
            return self._degraded("macro_matrix_retry_cooldown")
        async with self._lock:
            if not force_refresh and self._is_fresh():
                return self._payload or _empty_payload("unavailable")
            if (
                not force_refresh
                and self._failed_time is not None
                and time.monotonic() - self._failed_time < FAILURE_RETRY_SECONDS
            ):
                return self._degraded("macro_matrix_retry_cooldown")
            fred_data, yahoo_data, warnings = await self._fetch_all()
            if not fred_data and not yahoo_data:
                self._failed_time = time.monotonic()
                return self._degraded("macro_matrix_fetch_failed", warnings=warnings)
            updated_at = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
            payload = build_macro_matrix_payload(
                fred_data,
                yahoo_data,
                updated_at=updated_at,
                warnings=warnings,
                is_stale=bool(warnings),
            )
            if not payload["rows"]:
                self._failed_time = time.monotonic()
                return self._degraded("macro_matrix_empty", warnings=warnings)
            self._payload = payload
            self._cache_time = time.monotonic()
            self._failed_time = None
            try:
                await asyncio.to_thread(
                    db.save_service_snapshot,
                    self.database_path,
                    SNAPSHOT_KEY,
                    payload,
                    updated_at,
                )
            except Exception:
                logger.warning("macro_matrix snapshot persist failed", exc_info=True)
            return payload

    def _is_fresh(self) -> bool:
        if self._payload is None or self._cache_time is None:
            return False
        ttl = FAILURE_RETRY_SECONDS if self._payload.get("is_stale") else self.cache_seconds
        return time.monotonic() - self._cache_time < ttl

    def _degraded(
        self, error: str, *, warnings: list[str] | None = None
    ) -> dict[str, Any]:
        if self._payload is not None:
            out = {**self._payload, "is_stale": True, "error": error}
            if warnings:
                out["warnings"] = warnings
            return out
        return _empty_payload(error, warnings=warnings)

    def _http(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(
                timeout=REQUEST_TIMEOUT_SECONDS,
                headers={"User-Agent": USER_AGENT},
                follow_redirects=True,
            )
        return self._client

    async def _fetch_all(
        self,
    ) -> tuple[dict[str, list[SeriesPoint]], dict[str, list[SeriesPoint]], list[str]]:
        semaphore = asyncio.Semaphore(MAX_CONCURRENCY)
        use_curl_for_fred = not self._custom_client
        client = self._http()
        now_ts = int(time.time())
        fred_data: dict[str, list[SeriesPoint]] = {}
        yahoo_data: dict[str, list[SeriesPoint]] = {}
        warnings: list[str] = []

        async def fetch_fred(series_id: str) -> None:
            url = FRED_CSV_URL.format(series_id=series_id)
            async with semaphore:
                try:
                    if use_curl_for_fred:
                        # FRED sits behind Akamai, which tarpits httpx's Python TLS
                        # fingerprint and rejects a bare "Mozilla/5.0" UA; default
                        # curl fetches HTTP/2 200 cleanly.
                        text = await asyncio.to_thread(_fetch_fred_csv_curl, url)
                    else:
                        resp = await client.get(url)
                        resp.raise_for_status()
                        text = resp.text
                    parsed = parse_fred_csv(text)
                    if parsed:
                        fred_data[series_id] = parsed
                    else:
                        warnings.append(f"FRED {series_id}: empty")
                except Exception as exc:
                    warnings.append(f"FRED {series_id}: {type(exc).__name__}")

        async def fetch_yahoo(symbol: str) -> None:
            url = YAHOO_CHART_URL.format(symbol=symbol)
            async with semaphore:
                try:
                    resp = await client.get(
                        url, params={"period1": 0, "period2": now_ts, "interval": "1d"}
                    )
                    resp.raise_for_status()
                    parsed = parse_yahoo_daily_chart(resp.json())
                    if parsed:
                        yahoo_data[symbol] = parsed
                    else:
                        warnings.append(f"Yahoo {symbol}: empty")
                except Exception as exc:
                    warnings.append(f"Yahoo {symbol}: {type(exc).__name__}")

        await asyncio.gather(
            *(fetch_fred(sid) for sid in FRED_SERIES),
            *(fetch_yahoo(sym) for sym in YAHOO_SYMBOLS),
        )
        return fred_data, yahoo_data, warnings

    async def aclose(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None


def _fetch_fred_csv_curl(url: str) -> str:
    completed = subprocess.run(
        ["curl", "-fsSL", "--max-time", str(int(REQUEST_TIMEOUT_SECONDS)), url],
        capture_output=True,
        check=True,
        text=True,
    )
    return completed.stdout


def parse_fred_csv(text: str) -> list[SeriesPoint]:
    """Parse FRED CSV (observation_date,VALUE), skipping missing or non-finite rows."""
    rows: list[SeriesPoint] = []
    reader = csv.reader(io.StringIO(text))
    next(reader, None)  # header
    for parts in reader:
        if len(parts) < 2:
            continue
        raw_date = parts[0].strip()
        raw_val = parts[1].strip()
        if not raw_date or not raw_val or raw_val == ".":
            continue
        try:
            obs_date = date.fromisoformat(raw_date)
            value = float(raw_val)
        except ValueError:
            continue
        if math.isfinite(value):
            rows.append((obs_date, value))
    rows.sort(key=lambda item: item[0])
    return rows


def parse_yahoo_daily_chart(payload: Any) -> list[SeriesPoint]:
    """Parse Yahoo v8 chart JSON into sorted unique (date, close) points."""
    if not isinstance(payload, dict):
        return []
    chart = payload.get("chart")
    if not isinstance(chart, dict):
        return []
    results = chart.get("result")
    if not isinstance(results, list) or not results:
        return []
    first = results[0]
    if not isinstance(first, dict):
        return []
    timestamps = first.get("timestamp")
    indicators = first.get("indicators")
    if not isinstance(timestamps, list) or not isinstance(indicators, dict):
        return []
    quotes = indicators.get("quote")
    if not isinstance(quotes, list) or not quotes or not isinstance(quotes[0], dict):
        return []
    closes = quotes[0].get("close")
    if not isinstance(closes, list):
        return []
    by_date: dict[date, float] = {}
    for ts, close in zip(timestamps, closes, strict=False):
        if not isinstance(ts, (int, float)) or not isinstance(close, (int, float)):
            continue
        val = float(close)
        if not math.isfinite(val):
            continue
        obs_date = datetime.fromtimestamp(float(ts), tz=UTC).date()
        by_date[obs_date] = val
    return sorted(by_date.items(), key=lambda item: item[0])


def build_macro_matrix_payload(
    fred_data: dict[str, list[SeriesPoint]],
    yahoo_data: dict[str, list[SeriesPoint]],
    *,
    updated_at: str,
    warnings: list[str] | None = None,
    is_stale: bool = False,
) -> dict[str, Any]:
    series_map: dict[str, list[SeriesPoint]] = {}
    if "^VIX" in yahoo_data:
        series_map["vix"] = yahoo_data["^VIX"]
    if "^MOVE" in yahoo_data:
        series_map["move"] = yahoo_data["^MOVE"]
    if "^VIX" in yahoo_data and "^MOVE" in yahoo_data:
        vix_move = _align_ratio(yahoo_data["^VIX"], yahoo_data["^MOVE"])
        if vix_move:
            series_map["vix_move"] = vix_move
        vix_less_move = _compute_vix_less_move_wk(yahoo_data["^VIX"], yahoo_data["^MOVE"])
        if vix_less_move:
            series_map["vix_less_move_wk"] = vix_less_move
    if "BAMLH0A0HYM2" in fred_data:
        series_map["hy_oas"] = fred_data["BAMLH0A0HYM2"]
    if "BAMLH0A3HYC" in fred_data:
        series_map["ccc_oas"] = fred_data["BAMLH0A3HYC"]
    if "HYG" in yahoo_data and "TLT" in yahoo_data:
        hyg_tlt = _align_ratio(yahoo_data["HYG"], yahoo_data["TLT"])
        if hyg_tlt:
            series_map["hyg_tlt"] = hyg_tlt
    if "DX-Y.NYB" in yahoo_data:
        series_map["dxy"] = yahoo_data["DX-Y.NYB"]
    if "DFII10" in fred_data:
        series_map["real_yield_10y"] = fred_data["DFII10"]
    if "DFF" in fred_data:
        series_map["fed_funds"] = fred_data["DFF"]
    if "CPIAUCSL" in fred_data:
        cpi_yoy = _monthly_yoy(fred_data["CPIAUCSL"])
        if cpi_yoy:
            series_map["cpi_yoy"] = cpi_yoy
    if "M2SL" in fred_data:
        m2_yoy = _monthly_yoy(fred_data["M2SL"])
        if m2_yoy:
            series_map["m2_yoy"] = m2_yoy
    if "WALCL" in fred_data:
        fed_yoy = _weekly_yoy(fred_data["WALCL"])
        if fed_yoy:
            series_map["fed_assets_yoy"] = fed_yoy

    rows: list[dict[str, Any]] = []
    for spec in ROW_SPECS:
        pts = series_map.get(spec.id)
        if not pts:
            continue
        row = _build_row(spec, pts)
        if row is not None:
            rows.append(row)

    benchmarks: dict[str, Any] = {}
    if "BTC-USD" in yahoo_data and "GC=F" in yahoo_data:
        btc_gold = _build_btc_vs_gold(yahoo_data["BTC-USD"], yahoo_data["GC=F"])
        if btc_gold is not None:
            benchmarks["btc_vs_gold"] = btc_gold
    if (
        "BTC-USD" in yahoo_data
        and "WALCL" in fred_data
        and "WTREGEN" in fred_data
        and "RRPONTSYD" in fred_data
    ):
        btc_liq = _build_btc_vs_fed_liquidity(
            yahoo_data["BTC-USD"],
            fred_data["WALCL"],
            fred_data["WTREGEN"],
            fred_data["RRPONTSYD"],
        )
        if btc_liq is not None:
            benchmarks["btc_vs_fed_liquidity"] = btc_liq

    return {
        "status": "ok" if rows else "unavailable",
        "updated_at": updated_at,
        "is_stale": is_stale,
        "warnings": list(warnings or []),
        "rows": rows,
        "benchmarks": benchmarks,
    }


def _empty_payload(error: str, *, warnings: list[str] | None = None) -> dict[str, Any]:
    return {
        "status": "unavailable",
        "updated_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "is_stale": False,
        "error": error,
        "warnings": list(warnings or []),
        "rows": [],
        "benchmarks": {},
    }


def _align_ratio(num: list[SeriesPoint], den: list[SeriesPoint]) -> list[SeriesPoint]:
    """Compute numerator / denominator on common trading dates."""
    den_map = {d: v for d, v in den if v > 0}
    out: list[SeriesPoint] = []
    for d, v in num:
        denom = den_map.get(d)
        if denom is not None and denom > 0 and math.isfinite(v / denom):
            out.append((d, v / denom))
    return out


def _compute_vix_less_move_wk(
    vix: list[SeriesPoint], move: list[SeriesPoint]
) -> list[SeriesPoint]:
    vix_map = dict(vix)
    move_map = dict(move)
    common_dates = sorted(set(vix_map) & set(move_map))
    if len(common_dates) < 6:
        return []
    out: list[SeriesPoint] = []
    for d in common_dates:
        prior_vix = _value_on_or_before(vix, d - timedelta(days=7))
        prior_move = _value_on_or_before(move, d - timedelta(days=7))
        if prior_vix is None or prior_move is None or prior_vix <= 0 or prior_move <= 0:
            continue
        vix_wk = (vix_map[d] / prior_vix - 1.0) * 100.0
        move_wk = (move_map[d] / prior_move - 1.0) * 100.0
        out.append((d, vix_wk - move_wk))
    return out


def _monthly_yoy(points: list[SeriesPoint]) -> list[SeriesPoint]:
    out: list[SeriesPoint] = []
    for i, (d, v) in enumerate(points):
        if i < 12:
            continue
        prev_d, prev_v = points[i - 12]
        if prev_v <= 0:
            continue
        if 330 <= (d - prev_d).days <= 400:
            out.append((d, (v / prev_v - 1.0) * 100.0))
    return out


def _weekly_yoy(points: list[SeriesPoint]) -> list[SeriesPoint]:
    out: list[SeriesPoint] = []
    for d, v in points:
        target = d - timedelta(days=364)
        prev = _value_on_or_before(points, target, max_gap_days=21)
        if prev is not None and prev > 0:
            out.append((d, (v / prev - 1.0) * 100.0))
    return out


def _value_on_or_before(
    points: list[SeriesPoint], target: date, *, max_gap_days: int = 14
) -> float | None:
    lo, hi = 0, len(points) - 1
    found: int | None = None
    while lo <= hi:
        mid = (lo + hi) // 2
        if points[mid][0] <= target:
            found = mid
            lo = mid + 1
        else:
            hi = mid - 1
    if found is None:
        return None
    if (target - points[found][0]).days > max_gap_days:
        return None
    return points[found][1]


def _window_z(
    points: list[SeriesPoint],
    *,
    years: int,
    min_span_years: float,
    min_obs: int,
    risk_off_high: bool,
) -> float | None:
    if len(points) < min_obs:
        return None
    end_date, current = points[-1]
    start_date = end_date - timedelta(days=int(round(years * 365.25)))
    span_years = (end_date - points[0][0]).days / 365.25
    if span_years < min_span_years:
        return None
    vals = [v for d, v in points if d >= start_date]
    if len(vals) < min_obs:
        return None
    mean = statistics.fmean(vals)
    sd = statistics.stdev(vals)
    if sd <= 1e-12 or not math.isfinite(sd):
        return None
    z_raw = (current - mean) / sd
    z = -z_raw if risk_off_high else z_raw
    return round(z, 3) if math.isfinite(z) else None


def _normal_cdf_pct(z: float) -> float:
    return round(0.5 * (1.0 + math.erf(z / math.sqrt(2.0))) * 100.0, 1)


def _state_label(z: float | None) -> str:
    if z is None:
        return "NEUTRAL"
    if z >= 1.5:
        return "EXTREME BULL"
    if z >= 0.5:
        return "BULL"
    if z <= -1.5:
        return "EXTREME BEAR"
    if z <= -0.5:
        return "BEAR"
    return "NEUTRAL"


def _verbal_band(z: float | None) -> str:
    if z is None:
        return "near"
    if z >= 1.5:
        return "far above"
    if z >= 0.5:
        return "above"
    if z <= -1.5:
        return "far below"
    if z <= -0.5:
        return "below"
    return "near"


def _downsample(points: list[SeriesPoint], limit: int = MAX_SERIES_POINTS) -> list[dict[str, Any]]:
    if len(points) <= limit:
        return [{"date": d.isoformat(), "value": round(v, 4)} for d, v in points]
    step = (len(points) - 1) / (limit - 1)
    picked: list[dict[str, Any]] = []
    seen: set[int] = set()
    for i in range(limit):
        idx = round(i * step)
        if idx in seen:
            continue
        seen.add(idx)
        d, v = points[idx]
        picked.append({"date": d.isoformat(), "value": round(v, 4)})
    return picked


def _build_history_horizons(points: list[SeriesPoint]) -> dict[str, Any]:
    end_date = points[-1][0]
    horizons: dict[str, Any] = {}
    for label, years in (("2y", 2), ("5y", 5), ("10y", 10), ("max", None)):
        if years is None:
            subset = points
        else:
            cutoff = end_date - timedelta(days=int(round(years * 365.25)))
            subset = [(d, v) for d, v in points if d >= cutoff]
        if not subset:
            continue
        vals = [v for _, v in subset]
        horizons[label] = {
            "points": _downsample(subset),
            "start": subset[0][0].isoformat(),
            "end": subset[-1][0].isoformat(),
            "low": round(min(vals), 4),
            "high": round(max(vals), 4),
        }
    return horizons


def _build_row(spec: RowSpec, points: list[SeriesPoint]) -> dict[str, Any] | None:
    if len(points) < 12:
        return None
    end_date, current = points[-1]
    span_years = (end_date - points[0][0]).days / 365.25

    cutoff_2y = end_date - timedelta(days=int(round(2 * 365.25)))
    vals_2y = [v for d, v in points if d >= cutoff_2y]
    mean_2y = statistics.fmean(vals_2y) if len(vals_2y) >= 2 else None
    sd_2y = statistics.stdev(vals_2y) if len(vals_2y) >= 2 else None

    z_2y = _window_z(
        points, years=2, min_span_years=1.5, min_obs=12, risk_off_high=spec.risk_off_high
    )
    z_10y = _window_z(
        points, years=10, min_span_years=7.0, min_obs=40, risk_off_high=spec.risk_off_high
    )
    z_30y = _window_z(
        points, years=30, min_span_years=20.0, min_obs=100, risk_off_high=spec.risk_off_high
    )
    z_50y = _window_z(
        points, years=50, min_span_years=35.0, min_obs=150, risk_off_high=spec.risk_off_high
    )

    week_before: float | None = None
    week_change: float | None = None
    week_sd: float | None = None
    week_in_sd: float | None = None
    if spec.week_change_unit is not None:
        week_before = _value_on_or_before(points, end_date - timedelta(days=7), max_gap_days=14)
        if week_before is not None:
            if spec.week_change_unit == "%" and week_before > 0:
                week_change = (current / week_before - 1.0) * 100.0
            elif spec.week_change_unit == "pp":
                week_change = current - week_before
        wk_changes: list[float] = []
        pts_2y = [(d, v) for d, v in points if d >= cutoff_2y]
        for d, v in pts_2y:
            prev = _value_on_or_before(points, d - timedelta(days=7), max_gap_days=14)
            if prev is None:
                continue
            if spec.week_change_unit == "%" and prev > 0:
                wk_changes.append((v / prev - 1.0) * 100.0)
            elif spec.week_change_unit == "pp":
                wk_changes.append(v - prev)
        if len(wk_changes) >= 12:
            sd_wk = statistics.stdev(wk_changes)
            if sd_wk > 1e-12:
                week_sd = sd_wk
                if week_change is not None:
                    week_in_sd = week_change / sd_wk

    percentile_empirical: float | None = None
    if vals_2y:
        # Share of 2y observations on the risk-off side of current value.
        if spec.risk_off_high:
            risk_off_count = sum(1 for v in vals_2y if v >= current)
        else:
            risk_off_count = sum(1 for v in vals_2y if v <= current)
        percentile_empirical = round((risk_off_count / len(vals_2y)) * 100.0, 1)

    regime_note = ""
    if z_2y is not None:
        if z_2y >= 0.5:
            regime_note = spec.regime_low if spec.risk_off_high else spec.regime_high
        elif z_2y <= -0.5:
            regime_note = spec.regime_high if spec.risk_off_high else spec.regime_low
        else:
            regime_note = "Reading sits close to its two-year mean without directional stretch."

    return {
        "id": spec.id,
        "label": spec.label,
        "unit": spec.unit,
        "risk_off_high": spec.risk_off_high,
        "value": round(current, 4),
        "week_before": round(week_before, 4) if week_before is not None else None,
        "week_change": round(week_change, 4) if week_change is not None else None,
        "week_change_unit": spec.week_change_unit,
        "week_sd": round(week_sd, 4) if week_sd is not None else None,
        "week_in_sd": round(week_in_sd, 2) if week_in_sd is not None else None,
        "z_2y": z_2y,
        "z_10y": z_10y,
        "z_30y": z_30y,
        "z_50y": z_50y,
        "span_years": round(span_years, 1),
        "mean_2y": round(mean_2y, 4) if mean_2y is not None else None,
        "sd_2y": round(sd_2y, 4) if sd_2y is not None else None,
        "readings_2y": len(vals_2y),
        "percentile_normal": _normal_cdf_pct(z_2y) if z_2y is not None else None,
        "percentile_empirical": percentile_empirical,
        "state": _state_label(z_2y),
        "as_of": end_date.isoformat(),
        "description": spec.description,
        "regime_note": regime_note,
        "source_note": spec.source_note,
        "history": _build_history_horizons(points),
    }


def _build_btc_vs_gold(
    btc: list[SeriesPoint], gold: list[SeriesPoint]
) -> dict[str, Any] | None:
    ratio = _align_ratio(btc, gold)
    if len(ratio) < 30:
        return None
    end_date, current = ratio[-1]
    cutoff_2y = end_date - timedelta(days=int(round(2 * 365.25)))
    vals_2y = [v for d, v in ratio if d >= cutoff_2y]
    if len(vals_2y) < 30:
        return None
    mean_2y = statistics.fmean(vals_2y)
    sd_2y = statistics.stdev(vals_2y)
    z = (current - mean_2y) / sd_2y if sd_2y > 1e-12 else 0.0
    horizons = _build_history_horizons(ratio)
    return {
        "id": "btc_vs_gold",
        "label": "Gold (2 years)",
        "current_ratio": round(current, 4),
        "mean_2y": round(mean_2y, 4),
        "sd_2y": round(sd_2y, 4),
        "z": round(z, 2),
        "band": _verbal_band(z),
        "state": _state_label(z),
        "as_of": end_date.isoformat(),
        "description": (
            "BTC priced in ounces of gold compared against its rolling two-year average."
        ),
        "history": {k: horizons[k] for k in ("2y", "5y", "max") if k in horizons},
    }


def _ols_fit(xs: list[float], ys: list[float]) -> tuple[float, float, float] | None:
    """Return (intercept, slope, residual_sd) for simple OLS y = a + b*x."""
    n = len(xs)
    if n < 10:
        return None
    mean_x = math.fsum(xs) / n
    mean_y = math.fsum(ys) / n
    var_x = math.fsum((x - mean_x) ** 2 for x in xs)
    if var_x <= 1e-12:
        return None
    cov_xy = math.fsum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys, strict=True))
    slope = cov_xy / var_x
    intercept = mean_y - slope * mean_x
    residuals = [y - (intercept + slope * x) for x, y in zip(xs, ys, strict=True)]
    res_var = math.fsum(r * r for r in residuals) / (n - 2)
    res_sd = math.sqrt(max(res_var, 0.0))
    if res_sd <= 1e-12 or not math.isfinite(res_sd):
        return None
    return intercept, slope, res_sd


def _extract_streaks(
    series: list[dict[str, Any]],
) -> tuple[dict[str, Any] | None, list[dict[str, Any]]]:
    """Find current and notable prior multi-week streaks outside ±1 sigma."""
    if not series:
        return None, []
    runs: list[dict[str, Any]] = []
    cur_sign = 0
    start_idx = 0
    for idx, point in enumerate(series):
        z = float(point["z"])
        sign = 1 if z >= 1.0 else (-1 if z <= -1.0 else 0)
        if sign != cur_sign:
            if cur_sign != 0:
                runs.append(
                    {
                        "direction": "above" if cur_sign > 0 else "below",
                        "weeks": idx - start_idx,
                        "start": series[start_idx]["date"],
                        "end": series[idx - 1]["date"],
                    }
                )
            cur_sign = sign
            start_idx = idx
    if cur_sign != 0:
        runs.append(
            {
                "direction": "above" if cur_sign > 0 else "below",
                "weeks": len(series) - start_idx,
                "start": series[start_idx]["date"],
                "end": series[-1]["date"],
            }
        )
    latest_z = float(series[-1]["z"])
    current_run: dict[str, Any] | None = None
    prior_runs = runs
    if runs and (
        (latest_z >= 1.0 and runs[-1]["direction"] == "above")
        or (latest_z <= -1.0 and runs[-1]["direction"] == "below")
    ):
        current_run = runs[-1]
        prior_runs = runs[:-1]
    notable_prior = [r for r in reversed(prior_runs) if r["weeks"] >= 3][:2]
    return current_run, notable_prior


def _build_btc_vs_fed_liquidity(
    btc: list[SeriesPoint],
    walcl: list[SeriesPoint],
    tga: list[SeriesPoint],
    rrp: list[SeriesPoint],
) -> dict[str, Any] | None:
    """Compute Wednesday-aligned 104-week rolling OLS of ln(BTC) vs Fed Net Liquidity."""
    tga_map = dict(tga)
    weekly: list[tuple[date, float, float]] = []
    for obs_date, walcl_m in walcl:
        tga_m = tga_map.get(obs_date)
        rrp_b = _value_on_or_before(rrp, obs_date, max_gap_days=14)
        btc_price = _value_on_or_before(btc, obs_date, max_gap_days=7)
        if tga_m is None or rrp_b is None or btc_price is None or btc_price <= 0:
            continue
        # WALCL and WTREGEN are reported in millions of USD; RRPONTSYD in billions.
        net_liq_b = (walcl_m - tga_m) / 1000.0 - rrp_b
        if math.isfinite(net_liq_b):
            weekly.append((obs_date, net_liq_b, btc_price))

    window = 104
    if len(weekly) <= window:
        return None

    computed: list[dict[str, Any]] = []
    for idx in range(window, len(weekly)):
        obs_date, liq_b, btc_price = weekly[idx]
        train = weekly[idx - window : idx]
        xs = [row[1] for row in train]
        ys = [math.log(row[2]) for row in train]
        fit = _ols_fit(xs, ys)
        if fit is None:
            continue
        intercept, slope, res_sd = fit
        pred_log = intercept + slope * liq_b
        # Guard against exp overflow on degenerate synthetic series.
        if abs(pred_log) > 50:
            continue
        implied_price = math.exp(pred_log)
        z = (math.log(btc_price) - pred_log) / res_sd
        computed.append(
            {
                "date": obs_date.isoformat(),
                "btc_price": round(btc_price, 2),
                "implied_price": round(implied_price, 2),
                "net_liquidity_b": round(liq_b, 2),
                "z": round(z, 2),
            }
        )

    if not computed:
        return None

    series_from_2018 = [item for item in computed if item["date"] >= "2018-01-01"]
    display_series = series_from_2018 if series_from_2018 else computed[-260:]
    latest = computed[-1]
    reading_date = date.fromisoformat(str(latest["date"]))
    figures_out_date = reading_date + timedelta(days=1)
    btc_now = btc[-1][1]
    current_streak, prior_streaks = _extract_streaks(display_series)

    z_vals = [float(p["z"]) for p in display_series]
    prices = [float(p["btc_price"]) for p in display_series] + [
        float(p["implied_price"]) for p in display_series
    ]
    z_latest = float(latest["z"])
    return {
        "id": "btc_vs_fed_liquidity",
        "label": "Fed net liquidity",
        "z": round(z_latest, 2),
        "band": _verbal_band(z_latest),
        "state": _state_label(z_latest),
        "btc_now": round(btc_now, 2),
        "implied_price": latest["implied_price"],
        "reading_date": latest["date"],
        "btc_that_wednesday": latest["btc_price"],
        "figures_out_date": figures_out_date.isoformat(),
        "net_liquidity_b": latest["net_liquidity_b"],
        "streak_weeks": current_streak["weeks"] if current_streak else 0,
        "streak_since": current_streak["start"] if current_streak else None,
        "streak_direction": current_streak["direction"] if current_streak else None,
        "prior_streaks": prior_streaks,
        "z_low": round(min(z_vals), 2),
        "z_high": round(max(z_vals), 2),
        "price_low": round(min(prices), 2),
        "price_high": round(max(prices), 2),
        "description": (
            "Fed net liquidity is the Federal Reserve's assets less the Treasury's "
            "account and the reverse repos, each Wednesday. A straight line laid "
            "through the logarithm of Bitcoin's price against it over the last 104 "
            "weeks, anew each week, gives the Fed liquidity implied price. The z "
            "says how far Bitcoin stood from that price, in the spread of the 104 weeks before."
        ),
        "as_of": latest["date"],
        "series": display_series,
    }
