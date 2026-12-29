"""Deribit public options expiries and dealer gamma exposure (GEX) snapshot."""

from __future__ import annotations

import asyncio
import logging
import math
import re
import time
from calendar import monthrange
from collections import defaultdict
from datetime import UTC, date, datetime
from datetime import time as dt_time
from pathlib import Path
from typing import Any

import httpx

from app import db

logger = logging.getLogger(__name__)

DERIBIT_BOOK_URL = (
    "https://www.deribit.com/api/v2/public/get_book_summary_by_currency"
    "?currency={currency}&kind=option"
)
ALLOWED_CURRENCIES = ("BTC", "ETH")
CACHE_SECONDS = 300
FAILURE_RETRY_SECONDS = 60
REQUEST_TIMEOUT_SECONDS = 12.0
SECONDS_PER_YEAR = 365.25 * 86400.0

_MONTHS = {
    "JAN": 1,
    "FEB": 2,
    "MAR": 3,
    "APR": 4,
    "MAY": 5,
    "JUN": 6,
    "JUL": 7,
    "AUG": 8,
    "SEP": 9,
    "OCT": 10,
    "NOV": 11,
    "DEC": 12,
}
_INSTRUMENT_RE = re.compile(r"^(BTC|ETH)-(\d{1,2})([A-Z]{3})(\d{2})-(\d+(?:\.\d+)?)-(C|P)$")


class DeribitOptionsService:
    """Fetches BTC/ETH option books from Deribit and computes expiry GEX shares."""

    def __init__(
        self,
        database_path: Path,
        *,
        client: httpx.AsyncClient | None = None,
        cache_seconds: int = CACHE_SECONDS,
    ) -> None:
        self.database_path = database_path
        self._client = client
        self.cache_seconds = cache_seconds
        self._locks: dict[str, asyncio.Lock] = {c: asyncio.Lock() for c in ALLOWED_CURRENCIES}
        self._cache: dict[str, dict[str, Any]] = {}
        self._cache_time: dict[str, float] = {}
        self._failed_time: dict[str, float] = {}
        for currency in ALLOWED_CURRENCIES:
            loaded = db.load_service_snapshot(database_path, f"deribit_options_{currency}")
            if loaded is not None:
                updated_at, payload = loaded
                self._cache[currency] = {**payload, "updated_at": updated_at, "is_stale": True}

    async def get_options(
        self, currency: str = "BTC", *, force_refresh: bool = False
    ) -> dict[str, Any]:
        ccy = currency.strip().upper()
        if ccy not in ALLOWED_CURRENCIES:
            raise ValueError(f"unsupported currency: {currency}")
        if not force_refresh and self._is_fresh(ccy):
            return self._cache[ccy]
        failed_at = self._failed_time.get(ccy)
        if (
            not force_refresh
            and failed_at is not None
            and time.monotonic() - failed_at < FAILURE_RETRY_SECONDS
        ):
            return self._degraded(ccy, "deribit_retry_cooldown")
        async with self._locks[ccy]:
            if not force_refresh and self._is_fresh(ccy):
                return self._cache[ccy]
            failed_at = self._failed_time.get(ccy)
            if (
                not force_refresh
                and failed_at is not None
                and time.monotonic() - failed_at < FAILURE_RETRY_SECONDS
            ):
                return self._degraded(ccy, "deribit_retry_cooldown")
            try:
                resp = await self._http().get(DERIBIT_BOOK_URL.format(currency=ccy))
                resp.raise_for_status()
                body = resp.json()
                raw_items = body.get("result") if isinstance(body, dict) else None
                if not isinstance(raw_items, list) or not raw_items:
                    raise ValueError("deribit returned empty option book")
                now = datetime.now(UTC)
                payload = build_deribit_options_payload(ccy, raw_items, now=now)
                if not payload["expiries"]:
                    raise ValueError("deribit option book parsed zero expiries")
            except Exception as exc:
                self._failed_time[ccy] = time.monotonic()
                return self._degraded(ccy, f"deribit_fetch_failed: {type(exc).__name__}")
            self._cache[ccy] = payload
            self._cache_time[ccy] = time.monotonic()
            self._failed_time.pop(ccy, None)
            try:
                await asyncio.to_thread(
                    db.save_service_snapshot,
                    self.database_path,
                    f"deribit_options_{ccy}",
                    payload,
                    str(payload["updated_at"]),
                )
            except Exception:
                logger.warning("deribit snapshot persist failed for %s", ccy, exc_info=True)
            return payload

    def _is_fresh(self, ccy: str) -> bool:
        ts = self._cache_time.get(ccy)
        return ccy in self._cache and ts is not None and time.monotonic() - ts < self.cache_seconds

    def _degraded(self, ccy: str, error: str) -> dict[str, Any]:
        cached = self._cache.get(ccy)
        if cached is not None:
            return {**cached, "is_stale": True, "error": error}
        return {
            "status": "unavailable",
            "currency": ccy,
            "updated_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "is_stale": False,
            "error": error,
            "spot": None,
            "expiries": [],
            "totals": None,
            "gex_by_expiry": {},
        }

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


def parse_instrument_name(name: str) -> tuple[str, date, float, str] | None:
    match = _INSTRUMENT_RE.match(name.strip().upper())
    if not match:
        return None
    ccy, day_s, mon_s, yr_s, strike_s, cp = match.groups()
    month = _MONTHS.get(mon_s)
    if month is None:
        return None
    try:
        expiry = date(2000 + int(yr_s), month, int(day_s))
        strike = float(strike_s)
    except ValueError:
        return None
    if strike <= 0:
        return None
    return ccy, expiry, strike, cp


def classify_expiry_cadence(expiry: date) -> str:
    if expiry.weekday() != 4:
        return "Daily"
    last_day = monthrange(expiry.year, expiry.month)[1]
    is_last_friday = expiry.day + 7 > last_day
    if is_last_friday and expiry.month in (3, 6, 9, 12):
        return "Quarterly"
    if is_last_friday:
        return "Monthly"
    return "Weekly"


def black_scholes_gamma(spot: float, strike: float, t_years: float, iv: float) -> float:
    if spot <= 0 or strike <= 0 or t_years <= 0 or iv <= 0:
        return 0.0
    sqrt_t = math.sqrt(t_years)
    d1 = (math.log(spot / strike) + 0.5 * iv * iv * t_years) / (iv * sqrt_t)
    # Guard exp overflow on extreme OTM strikes.
    if abs(d1) > 40:
        return 0.0
    pdf = math.exp(-0.5 * d1 * d1) / math.sqrt(2.0 * math.pi)
    gamma = pdf / (spot * iv * sqrt_t)
    return gamma if math.isfinite(gamma) else 0.0


def _compute_strike_summary(
    strike_map: dict[float, dict[str, float]], spot: float
) -> dict[str, Any]:
    if not strike_map or spot <= 0:
        return {
            "strikes": [],
            "call_wall": None,
            "put_wall": None,
            "zero_gamma": None,
            "max_pain": None,
        }

    lo = spot * 0.6
    hi = spot * 1.4
    in_band = [(k, v) for k, v in strike_map.items() if lo <= k <= hi]
    if not in_band:
        in_band = list(strike_map.items())
    in_band.sort(key=lambda item: item[1]["abs_gex"], reverse=True)
    selected = sorted(in_band[:50], key=lambda item: item[0])

    strikes_out = [
        {
            "strike": round(k, 2),
            "call_oi": round(v["call_oi"], 2),
            "put_oi": round(v["put_oi"], 2),
            "call_gex_usd": round(v["call_gex"], 2),
            "put_gex_usd": round(v["put_gex"], 2),
            "net_gex_usd": round(v["call_gex"] + v["put_gex"], 2),
            "abs_gex_usd": round(v["abs_gex"], 2),
        }
        for k, v in selected
    ]

    all_sorted = sorted(strike_map.items(), key=lambda item: item[0])
    call_wall_k = max(all_sorted, key=lambda item: item[1]["call_gex"])[0]
    put_wall_k = min(all_sorted, key=lambda item: item[1]["put_gex"])[0]

    # Zero gamma: crossing of cumulative net GEX (within ±35% of spot).
    zero_gamma: float | None = None
    cum = 0.0
    prev_k: float | None = None
    prev_cum: float | None = None
    for k, v in all_sorted:
        if k < spot * 0.65 or k > spot * 1.35:
            continue
        cum += v["call_gex"] + v["put_gex"]
        if prev_cum is not None and prev_k is not None:
            if (prev_cum < 0 <= cum) or (prev_cum > 0 >= cum):
                span = cum - prev_cum
                frac = (-prev_cum / span) if abs(span) > 1e-12 else 0.0
                zero_gamma = round(prev_k + frac * (k - prev_k), 2)
                break
        prev_k = k
        prev_cum = cum

    # Max pain: strike minimizing total intrinsic payout to holders.
    max_pain: float | None = None
    best_payout = math.inf
    candidate_strikes = [k for k, _ in all_sorted]
    for s in candidate_strikes:
        payout = 0.0
        for k, v in all_sorted:
            if s > k:
                payout += (s - k) * v["call_oi"]
            elif s < k:
                payout += (k - s) * v["put_oi"]
        if payout < best_payout:
            best_payout = payout
            max_pain = round(s, 2)

    return {
        "strikes": strikes_out,
        "call_wall": round(call_wall_k, 2),
        "put_wall": round(put_wall_k, 2),
        "zero_gamma": zero_gamma,
        "max_pain": max_pain,
    }


def build_deribit_options_payload(
    currency: str,
    raw_items: list[Any],
    *,
    now: datetime,
) -> dict[str, Any]:
    exp_buckets: dict[date, dict[str, float]] = defaultdict(
        lambda: {"calls_oi": 0.0, "puts_oi": 0.0, "abs_gex": 0.0, "net_gex": 0.0}
    )
    strikes_all: dict[float, dict[str, float]] = defaultdict(
        lambda: {"call_oi": 0.0, "put_oi": 0.0, "call_gex": 0.0, "put_gex": 0.0, "abs_gex": 0.0}
    )
    strikes_by_exp: dict[date, dict[float, dict[str, float]]] = defaultdict(
        lambda: defaultdict(
            lambda: {
                "call_oi": 0.0,
                "put_oi": 0.0,
                "call_gex": 0.0,
                "put_gex": 0.0,
                "abs_gex": 0.0,
            }
        )
    )
    spot_samples: list[float] = []

    for item in raw_items:
        if not isinstance(item, dict):
            continue
        inst_name = item.get("instrument_name")
        if not isinstance(inst_name, str):
            continue
        parsed = parse_instrument_name(inst_name)
        if parsed is None:
            continue
        item_ccy, expiry, strike, cp = parsed
        if item_ccy != currency:
            continue
        oi_raw = item.get("open_interest")
        if not isinstance(oi_raw, (int, float)) or oi_raw <= 0:
            continue
        oi = float(oi_raw)
        underlying_raw = item.get("underlying_price")
        if not isinstance(underlying_raw, (int, float)) or underlying_raw <= 0:
            continue
        spot = float(underlying_raw)
        spot_samples.append(spot)
        iv_raw = item.get("mark_iv")
        iv = float(iv_raw) / 100.0 if isinstance(iv_raw, (int, float)) and iv_raw > 0 else 0.0

        expiry_dt = datetime.combine(expiry, dt_time(8, 0), tzinfo=UTC)
        t_years = max((expiry_dt - now).total_seconds() / SECONDS_PER_YEAR, 1e-6)
        gamma = black_scholes_gamma(spot, strike, t_years, iv)
        abs_gex = oi * gamma * spot * spot * 0.01
        signed_gex = abs_gex if cp == "C" else -abs_gex

        exp = exp_buckets[expiry]
        if cp == "C":
            exp["calls_oi"] += oi
            strikes_all[strike]["call_oi"] += oi
            strikes_all[strike]["call_gex"] += signed_gex
            strikes_by_exp[expiry][strike]["call_oi"] += oi
            strikes_by_exp[expiry][strike]["call_gex"] += signed_gex
        else:
            exp["puts_oi"] += oi
            strikes_all[strike]["put_oi"] += oi
            strikes_all[strike]["put_gex"] += signed_gex
            strikes_by_exp[expiry][strike]["put_oi"] += oi
            strikes_by_exp[expiry][strike]["put_gex"] += signed_gex
        exp["abs_gex"] += abs_gex
        exp["net_gex"] += signed_gex
        strikes_all[strike]["abs_gex"] += abs_gex
        strikes_by_exp[expiry][strike]["abs_gex"] += abs_gex

    if not exp_buckets:
        return {
            "status": "unavailable",
            "currency": currency,
            "updated_at": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "is_stale": False,
            "spot": None,
            "expiries": [],
            "totals": None,
            "gex_by_expiry": {},
        }

    spot_samples.sort()
    median_spot = spot_samples[len(spot_samples) // 2]
    total_calls = sum(v["calls_oi"] for v in exp_buckets.values())
    total_puts = sum(v["puts_oi"] for v in exp_buckets.values())
    total_oi = total_calls + total_puts
    total_abs_gex = sum(v["abs_gex"] for v in exp_buckets.values())

    expiries_out: list[dict[str, Any]] = []
    gex_by_expiry: dict[str, Any] = {
        "all": _compute_strike_summary(strikes_all, median_spot)
    }

    for expiry in sorted(exp_buckets.keys()):
        data = exp_buckets[expiry]
        exp_total = data["calls_oi"] + data["puts_oi"]
        expiry_dt = datetime.combine(expiry, dt_time(8, 0), tzinfo=UTC)
        expiry_key = expiry.isoformat()
        expiries_out.append(
            {
                "expiry_date": expiry_key,
                "expiry_utc": expiry_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "cadence": classify_expiry_cadence(expiry),
                "calls_oi": round(data["calls_oi"], 1),
                "puts_oi": round(data["puts_oi"], 1),
                "total_oi": round(exp_total, 1),
                "notional_usd": round(exp_total * median_spot, 2),
                "oi_share_pct": round((exp_total / total_oi) * 100.0, 2) if total_oi > 0 else 0.0,
                "gamma_share_pct": (
                    round((data["abs_gex"] / total_abs_gex) * 100.0, 2)
                    if total_abs_gex > 0
                    else 0.0
                ),
                "net_gex_usd": round(data["net_gex"], 2),
            }
        )
        gex_by_expiry[expiry_key] = _compute_strike_summary(strikes_by_exp[expiry], median_spot)

    return {
        "status": "ok",
        "currency": currency,
        "updated_at": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "is_stale": False,
        "spot": round(median_spot, 2),
        "expiries": expiries_out,
        "totals": {
            "calls_oi": round(total_calls, 1),
            "puts_oi": round(total_puts, 1),
            "total_oi": round(total_oi, 1),
            "notional_usd": round(total_oi * median_spot, 2),
            "oi_share_pct": 100.0,
            "gamma_share_pct": 100.0,
        },
        "gex_by_expiry": gex_by_expiry,
    }
