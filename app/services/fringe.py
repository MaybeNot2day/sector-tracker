"""Fringe Corner: a Hermes-managed daily trading-ideas ledger.

Hermes pushes a markdown report through the normal reports pipeline; any
section whose heading mentions "fringe" feeds the book, one action per
bullet::

    - OPEN LONG CIFR — thesis text [target: $12] [horizon: 2w]
    - HOLD SHORT XLU — updated note
    - CLOSE LONG NVDA — reason text

ACTION is OPEN/HOLD/CLOSE (case-insensitive), DIRECTION LONG/SHORT, the
ticker an uppercase [A-Z0-9.-=] token, then an em-dash/colon (or a spaced
hyphen — tickers like BRK-B own the unspaced one) before the free text,
with optional trailing ``[horizon: ...]`` / ``[target: ...]`` tags in any
order. The target is free text (usually a price); a price-looking number
inside it is parsed out for the distance-to-target read. Malformed bullets
are skipped, never fatal — same forgiveness as key_dates.

Unlike the key-dates mirror, the ledger ACCRUES: the agent manages its own
book with explicit actions, unmentioned ideas stay open (flagged stale),
and deleting a report leaves the book intact. Reconcile semantics live in
db.apply_fringe_actions.

Price stamping is best-effort: entry at ingest, exit at close, both left
null on provider failure and lazily retried on the next /api/fringe build.
Mark-to-market quotes sit behind a short TTL cache so panel refreshes and
the market-context digest never hammer the providers.
"""

from __future__ import annotations

import asyncio
import logging
import re
from dataclasses import dataclass
from datetime import UTC, date, datetime
from math import isfinite, sqrt
from pathlib import Path
from time import monotonic
from typing import cast

from app import db
from app.fringe_grammar import has_fringe_section, iter_fringe_actions
from app.models import AssetConfig, AssetType, ProviderName, Quote
from app.providers.base import QuoteProvider
from app.providers.hyperliquid import HyperliquidProvider

logger = logging.getLogger(__name__)

MAX_ACTIONS = 50
_MAX_TEXT = 500
_MAX_HORIZON = 40
_MAX_TARGET = 40
_MAX_STOP = 40

# --- Paper portfolio --------------------------------------------------------
# The book manages a fixed paper bankroll. Position sizes are computed HERE,
# not by the agent: the agent declares its edge ([conf: 60%], [stop: $X],
# [target: $Y]) and the ledger derives a half-Kelly fraction from it, so the
# arithmetic is deterministic and auditable. Sizes are set once, when the
# entry price is stamped, and never change on HOLD.
STARTING_CAPITAL = 10_000.0
KELLY_MULTIPLIER = 0.5  # half-Kelly: declared p and b are estimates
MAX_POSITION_FRACTION = 0.25
MIN_POSITION_FRACTION = 0.02  # floor for ideas Kelly grades at <= 0
DEFAULT_POSITION_FRACTION = 0.05  # OPEN without usable conf/stop inputs

# --- Calibration and circuit breakers --------------------------------------
# Sizing reads the book's own track record. While the realized win rate is
# unproven, positions size off a fixed risk budget instead of the agent's
# optimistic confidence; loss streaks throttle new risk, then halt it. A
# negative all-time expectancy forces the calibration cap (not a halt): a
# halt would freeze expectancy forever, deadlocking the book with no way to
# trade its way back out.
CALIBRATION_MIN_CLOSED = 5
CALIBRATION_WIN_RATE = 0.35
CALIBRATION_RISK_FRACTION = 0.0075  # max equity risked per OPEN while uncalibrated
BREAKER_HALF_STREAK = 3
BREAKER_HALT_STREAK = 5
EXPECTANCY_CAP_MIN_CLOSED = 8  # negative expectancy past this forces the cap
GAP_RISK_STOP_PCT = 5.0  # wider stops gap through: linear notional haircut

# Trailing metadata tags, stripped right-to-left so both may appear in any
# order; the rightmost occurrence of a duplicated key wins.
_TRAILING_TAG = re.compile(
    r"\[\s*(?P<key>horizon|target|conf|stop)\s*:\s*(?P<value>[^\]]*?)\s*\]\s*$",
    re.IGNORECASE,
)
# First price-looking number in the target's free text ("$120", "0.55-0.60",
# "75k"); a k suffix scales by a thousand.
# The k must stand alone ("120 key level" is 120, not 120k) and a number
# followed by % is a relative move, not a price ("+20% from entry").
_TARGET_PRICE = re.compile(
    r"\$?\s*(?<![\d.])(\d+(?:,\d{3})*(?:\.\d+)?)(?![\d.]|,\d)"
    r"(?:\s*([kK])(?![A-Za-z]))?(?!\s*%)"
)
_CONFIDENCE = re.compile(r"(\d+(?:\.\d+)?)\s*(%)?")


@dataclass(frozen=True, slots=True)
class FringeAction:
    action: str  # open | hold | close
    ticker: str
    direction: str  # long | short
    text: str  # thesis / updated note / close reason
    horizon: str | None
    target: str | None
    confidence: float | None  # declared win probability, percent (5-95)
    stop: str | None


def parse_fringe_actions(body: str) -> list[FringeAction] | None:
    """Actions under fringe headings, in report order, capped.

    Returns None when the report has NO fringe section at all — the ledger
    must not be touched (in particular the same-day mirror must not delete
    today's ideas) just because a brief skipped the section. An empty list
    means the section exists but carries no valid bullets.
    """
    if not has_fringe_section(body):
        return None
    actions: list[FringeAction] = []
    for action, direction, ticker, text in iter_fringe_actions(body):
        actions.append(_parse_bullet(action, direction, ticker, text))
        if len(actions) >= MAX_ACTIONS:
            break
    return actions


def _parse_bullet(action: str, direction: str, ticker: str, text: str) -> FringeAction:
    remainder = text.strip()
    limits = {"horizon": _MAX_HORIZON, "target": _MAX_TARGET, "conf": 12, "stop": _MAX_STOP}
    tags: dict[str, str | None] = {"horizon": None, "target": None, "conf": None, "stop": None}
    while (tag := _TRAILING_TAG.search(remainder)) is not None:
        key = tag.group("key").lower()
        if tags[key] is None:
            tags[key] = tag.group("value")[: limits[key]] or None
        remainder = remainder[: tag.start()].rstrip()
    return FringeAction(
        action=action,
        ticker=ticker,
        direction=direction,
        text=remainder[:_MAX_TEXT],
        horizon=tags["horizon"],
        target=tags["target"],
        confidence=_confidence_pct(tags["conf"]),
        stop=tags["stop"],
    )


def _confidence_pct(raw: str | None) -> float | None:
    """`60%`, `60`, or `0.6` -> percent, clamped to a sane 5-95 band."""
    if raw is None:
        return None
    match = _CONFIDENCE.match(raw.strip())
    if match is None:
        return None
    value = float(match.group(1))
    if match.group(2) is None and value <= 1.0:
        value *= 100.0
    return round(min(max(value, 5.0), 95.0), 1)


class FringeService:
    """Ledger ingest, price stamping, and the /api/fringe payload."""

    QUOTE_TTL_SECONDS = 60.0

    def __init__(self, database_path: Path, providers: dict[ProviderName, QuoteProvider]) -> None:
        self.database_path = database_path
        self.providers = providers
        # symbol -> (last price, fetched monotonic); mark-to-market cache.
        self._quote_cache: dict[str, tuple[float, float]] = {}

    async def resolve_known_asset(self, ticker: str) -> AssetConfig | None:
        """Resolve only symbols already present in the Fringe ledger."""
        normalized = ticker.upper()
        known = await asyncio.to_thread(db.fringe_ticker_exists, self.database_path, normalized)
        if not known:
            return None
        identity = await asyncio.to_thread(
            db.load_fringe_asset_identity, self.database_path, normalized
        )
        if identity is not None:
            provider, asset_type = identity
            return AssetConfig(symbol=normalized, type=asset_type, source=provider)
        return await self._asset_for(normalized)

    async def stamp_prices(self) -> None:
        """Stamp missing entry/exit prices right after ingest (freshest fill)."""
        await self._load_and_restamp()

    async def payload(self) -> dict[str, object]:
        """The /api/fringe contract: marked book, performance, history, curve."""
        open_rows, closed_rows = await self._load_and_restamp()
        latest = await asyncio.to_thread(db.latest_fringe_mention, self.database_path)
        assets_by_ticker = _assets_by_ticker(open_rows)
        prices = await self._prices_for(
            {str(row["ticker"]) for row in open_rows},
            assets_by_ticker=assets_by_ticker,
        )
        open_items = [_open_item(row, prices.get(str(row["ticker"])), latest) for row in open_rows]
        closed_items = [_closed_item(row) for row in closed_rows]
        summary = _performance_summary(open_items, closed_items)
        portfolio = cast(dict[str, object], summary["portfolio"])
        today = datetime.now(UTC).date().isoformat()
        equity_now = float(str(portfolio["equity"]))
        marks_complete = all(
            item["entry_price"] is None
            or item["size_notional"] is None
            or item["unrealized_usd"] is not None
            for item in open_items
        )
        if marks_complete:
            await asyncio.to_thread(
                db.upsert_fringe_equity,
                self.database_path,
                date_text=today,
                equity=equity_now,
                realized_usd=float(str(portfolio["realized_usd"])),
                unrealized_usd=float(str(portfolio["unrealized_usd"])),
                invested_notional=float(str(portfolio["invested_notional"])),
                open_count=len(open_items),
            )
        stored = await asyncio.to_thread(db.load_fringe_equity, self.database_path)
        curve = _equity_curve(
            stored,
            open_items,
            closed_items,
            today,
            equity_now if marks_complete else None,
        )
        return {
            "as_of": datetime.now(UTC).isoformat(),
            "summary": summary,
            "open": open_items,
            "closed": closed_items,
            "equity_curve": curve,
            "stats": _trade_stats(closed_items, curve),
        }

    async def _load_and_restamp(
        self,
    ) -> tuple[list[dict[str, object]], list[dict[str, object]]]:
        """Load both books, lazily re-stamping prices a past ingest missed."""
        open_rows = await asyncio.to_thread(db.load_fringe_ideas, self.database_path, status="open")
        closed_rows = await asyncio.to_thread(
            db.load_fringe_ideas, self.database_path, status="closed"
        )
        need_entry = [row for row in open_rows if row["entry_price"] is None]
        need_exit = [row for row in closed_rows if row["exit_price"] is None]
        if need_entry or need_exit:
            await self._stamp_missing(need_entry, need_exit)
        await self._size_new_positions(open_rows, closed_rows)
        need_excursion = [
            row
            for row in closed_rows
            if row.get("mae_pct") is None
            and isinstance(row["entry_price"], int | float)
            and isinstance(row["exit_price"], int | float)
            and row["closed_date"] is not None
        ]
        if need_excursion:
            await self._stamp_excursions(need_excursion)
        return open_rows, closed_rows

    async def _stamp_excursions(self, rows: list[dict[str, object]]) -> None:
        """Fill MAE/MFE for closed ideas from cached daily bars (best-effort)."""
        computed: list[tuple[int, float | None, float | None]] = []
        for row in rows:
            mae, mfe = await asyncio.to_thread(
                db.fringe_excursions,
                self.database_path,
                symbol=str(row["ticker"]),
                direction=str(row["direction"]),
                entry_price=float(str(row["entry_price"])),
                opened_date=str(row["opened_date"]),
                closed_date=str(row["closed_date"]),
            )
            row["mae_pct"] = mae
            row["mfe_pct"] = mfe
            computed.append((int(str(row["id"])), mae, mfe))
        await asyncio.to_thread(db.set_fringe_excursions, self.database_path, computed)

    async def _stamp_missing(
        self,
        need_entry: list[dict[str, object]],
        need_exit: list[dict[str, object]],
    ) -> None:
        all_rows = need_entry + need_exit
        assets_by_ticker: dict[str, AssetConfig] = {}
        for row in all_rows:
            ticker = str(row["ticker"])
            if ticker in assets_by_ticker:
                continue
            asset = _asset_for_row(row) or await self._asset_for(ticker)
            if asset is not None:
                assets_by_ticker[ticker] = asset
        prices = await self._prices_for(
            {str(row["ticker"]) for row in all_rows},
            fresh=True,
            assets_by_ticker=assets_by_ticker,
        )
        entries = _stampable(need_entry, prices)
        exits = _stampable(need_exit, prices)
        identities: list[tuple[int, str, str]] = []
        stamped_ids = {idea_id for idea_id, _ in entries} | {idea_id for idea_id, _ in exits}
        for row in all_rows:
            idea_id = int(str(row["id"]))
            ticker = str(row["ticker"])
            asset = assets_by_ticker.get(ticker)
            if idea_id in stamped_ids and asset is not None and not row.get("provider"):
                identities.append((idea_id, asset.source, asset.type))
        if entries or exits or identities:
            await asyncio.to_thread(
                db.stamp_fringe_prices,
                self.database_path,
                entries=entries,
                exits=exits,
                identities=identities,
            )
            # Reflect the stamp locally instead of re-reading the table.
            for row, (_, price) in zip(need_entry, _paired(need_entry, prices), strict=True):
                row["entry_price"] = price
                if price is not None and not row.get("provider"):
                    asset = assets_by_ticker.get(str(row["ticker"]))
                    if asset is not None:
                        row["provider"] = asset.source
                        row["asset_type"] = asset.type
            for row, (_, price) in zip(need_exit, _paired(need_exit, prices), strict=True):
                row["exit_price"] = price
                if price is not None and not row.get("provider"):
                    asset = assets_by_ticker.get(str(row["ticker"]))
                    if asset is not None:
                        row["provider"] = asset.source
                        row["asset_type"] = asset.type

    async def _size_new_positions(
        self,
        open_rows: list[dict[str, object]],
        closed_rows: list[dict[str, object]],
    ) -> None:
        """Kelly-size freshly stamped opens against the paper bankroll.

        Bankroll = starting capital + cumulative realized dollars. New
        positions claim min(fraction x bankroll, uncommitted bankroll) so
        gross exposure never exceeds 100% of the paper book.
        """
        unsized = [
            row
            for row in open_rows
            if row["entry_price"] is not None and row["size_notional"] is None
        ]
        if not unsized:
            return
        realized = sum(usd for row in closed_rows if (usd := _realized_usd(row)) is not None)
        bankroll = STARTING_CAPITAL + realized
        mode = _risk_mode(_realized_entries(closed_rows))
        committed = sum(
            float(str(row["size_notional"]))
            for row in open_rows
            if row["size_notional"] is not None
        )
        sizes: list[tuple[int, float]] = []
        for row in unsized:
            available = max(bankroll - committed, 0.0)
            notional = round(min(_position_notional(row, bankroll, mode), available), 2)
            row["size_notional"] = notional
            committed += notional
            sizes.append((int(str(row["id"])), notional))
        await asyncio.to_thread(db.set_fringe_sizes, self.database_path, sizes=sizes)

    async def close_at_market(self, idea_id: int, reason: str) -> dict[str, object]:
        """Close one open idea at the board's own fresh mark (auto-stop path).

        Raises LookupError for an unknown/already-closed id and RuntimeError
        when no provider can price the ticker right now — the monitor simply
        retries on its next tick.
        """
        open_rows = await asyncio.to_thread(db.load_fringe_ideas, self.database_path, status="open")
        row = next((r for r in open_rows if int(str(r["id"])) == idea_id), None)
        if row is None:
            raise LookupError("idea_not_open")
        ticker = str(row["ticker"])
        pinned = _asset_for_row(row)
        assets_by_ticker = {ticker: pinned} if pinned is not None else None
        fetched = await self._prices_for(
            {ticker}, fresh=True, assets_by_ticker=assets_by_ticker
        )
        price = fetched.get(ticker)
        if price is None:
            raise RuntimeError("mark_unavailable")
        closed_date = datetime.now(UTC).date().isoformat()
        closed = await asyncio.to_thread(
            db.close_fringe_idea,
            self.database_path,
            idea_id=idea_id,
            exit_price=price,
            closed_date=closed_date,
            reason=reason,
        )
        if not closed:
            raise LookupError("idea_not_open")
        row["exit_price"] = price
        row["closed_date"] = closed_date
        row["close_reason"] = reason
        return _closed_item(row)

    async def _prices_for(
        self,
        tickers: set[str],
        *,
        fresh: bool = False,
        assets_by_ticker: dict[str, AssetConfig] | None = None,
    ) -> dict[str, float | None]:
        """Last prices for arbitrary tickers; rejects stale/non-finite marks."""
        now = monotonic()
        prices: dict[str, float | None] = {}
        missing: list[str] = []
        for ticker in sorted(tickers):
            cached = None if fresh else self._quote_cache.get(ticker)
            if cached is not None and now - cached[1] < self.QUOTE_TTL_SECONDS:
                prices[ticker] = cached[0]
            else:
                missing.append(ticker)
        if not missing:
            return prices
        by_source: dict[ProviderName, list[AssetConfig]] = {}
        for ticker in missing:
            prices[ticker] = None  # provider failure leaves the price null
            asset = (
                assets_by_ticker.get(ticker)
                if assets_by_ticker is not None
                else None
            )
            if asset is None:
                asset = await self._asset_for(ticker)
            if asset is None:
                continue
            by_source.setdefault(asset.source, []).append(asset)
        results = await asyncio.gather(
            *(self._fetch_quotes(source, assets) for source, assets in by_source.items()),
        )
        for quotes in results:
            for quote in quotes:
                if (
                    quote.error is None
                    and not quote.is_stale
                    and isfinite(quote.last)
                    and quote.last > 0
                ):
                    prices[quote.symbol] = quote.last
                    self._quote_cache[quote.symbol] = (quote.last, monotonic())
        return prices

    async def _asset_for(self, ticker: str) -> AssetConfig | None:
        """Route arbitrary (non-watchlist) tickers to a provider.

        Hyperliquid serves it only when it both lists the market AND classifies
        it as crypto: its TradFi synthetics collide with exchange tickers
        (Hyperliquid's ROBO token is not the robotics ETF). On lookup error
        return None so a crypto ticker never silently flips to Yahoo.
        """
        hyperliquid = self.providers.get("hyperliquid")
        if isinstance(hyperliquid, HyperliquidProvider):
            try:
                if await hyperliquid.has_market(ticker) and hyperliquid.is_crypto_market(ticker):
                    return AssetConfig(symbol=ticker, type="crypto_perp", source="hyperliquid")
            except Exception:
                logger.warning("hyperliquid market lookup failed for %s", ticker, exc_info=True)
                return None
        return AssetConfig(symbol=ticker, type="equity", source="yahoo")

    async def _fetch_quotes(self, source: ProviderName, assets: list[AssetConfig]) -> list[Quote]:
        provider = self.providers.get(source)
        if provider is None:
            return []
        try:
            return await provider.get_quotes(assets)
        except Exception:
            logger.warning("fringe quote fetch via %s failed", source, exc_info=True)
            return []


def _asset_for_row(row: dict[str, object]) -> AssetConfig | None:
    provider = row.get("provider")
    asset_type = row.get("asset_type")
    if isinstance(provider, str) and isinstance(asset_type, str) and provider and asset_type:
        return AssetConfig(
            symbol=str(row["ticker"]),
            type=cast(AssetType, asset_type),
            source=cast(ProviderName, provider),
        )
    return None


def _assets_by_ticker(rows: list[dict[str, object]]) -> dict[str, AssetConfig]:
    resolved: dict[str, AssetConfig] = {}
    for row in rows:
        asset = _asset_for_row(row)
        if asset is not None:
            resolved[str(row["ticker"])] = asset
    return resolved


def _stampable(
    rows: list[dict[str, object]], prices: dict[str, float | None]
) -> list[tuple[int, float]]:
    return [(idea_id, price) for idea_id, price in _paired(rows, prices) if price is not None]


def _paired(
    rows: list[dict[str, object]], prices: dict[str, float | None]
) -> list[tuple[int, float | None]]:
    return [(int(str(row["id"])), prices.get(str(row["ticker"]))) for row in rows]


def _open_item(
    row: dict[str, object], last: float | None, latest_mention: str | None
) -> dict[str, object]:
    entry = row["entry_price"]
    direction = str(row["direction"])
    last_mentioned = str(row["last_mentioned"])
    target_price = _directional_level(
        direction, entry, _target_price(row["target"]), favorable=True
    )
    stop_price = _directional_level(direction, entry, _target_price(row["stop"]), favorable=False)
    unrealized_pct = _pnl_pct(direction, entry, last)
    return {
        "id": row["id"],
        "ticker": row["ticker"],
        "direction": row["direction"],
        "thesis": row["thesis"],
        "horizon": row["horizon"],
        "target": row["target"],
        "target_price": _round_price(target_price),
        "opened": row["opened_date"],
        "last_mentioned": last_mentioned,
        # Open but not refreshed by the newest report that fed the book.
        "stale": latest_mention is not None and last_mentioned < latest_mention,
        "entry_price": _round_price(entry),
        "last": _round_price(last),
        "unrealized_pct": unrealized_pct,
        # Signed % from the current mark to the target in the idea's
        # direction — the move still on the table; null without both.
        "to_target_pct": _pnl_pct(direction, last, target_price),
        "confidence": row["confidence"],
        "stop": row["stop"],
        "stop_price": _round_price(stop_price),
        "size_notional": _round_usd(row["size_notional"]),
        "unrealized_usd": _position_usd(row["size_notional"], unrealized_pct),
        "source_slug": row["source_slug"],
    }


def _closed_item(row: dict[str, object]) -> dict[str, object]:
    realized_pct = _pnl_pct(str(row["direction"]), row["entry_price"], row["exit_price"])
    return {
        "id": row["id"],
        "ticker": row["ticker"],
        "direction": row["direction"],
        "thesis": row["thesis"],
        "target": row["target"],
        "opened": row["opened_date"],
        "closed": row["closed_date"],
        "entry_price": _round_price(row["entry_price"]),
        "exit_price": _round_price(row["exit_price"]),
        "realized_pct": realized_pct,
        "size_notional": _round_usd(row["size_notional"]),
        "realized_usd": _position_usd(row["size_notional"], realized_pct),
        "mae_pct": _round_pct(row.get("mae_pct")),
        "mfe_pct": _round_pct(row.get("mfe_pct")),
        "close_reason": row["close_reason"],
    }


def _round_pct(value: object) -> float | None:
    return round(float(value), 2) if isinstance(value, int | float) else None


def _performance_summary(
    open_items: list[dict[str, object]], closed_items: list[dict[str, object]]
) -> dict[str, object]:
    """Equal-weight return across every marked idea, plus the paper portfolio."""
    pnl_values: list[float] = []
    for item in open_items:
        value = item["unrealized_pct"]
        if isinstance(value, int | float):
            pnl_values.append(float(value))
    for item in closed_items:
        value = item["realized_pct"]
        if isinstance(value, int | float):
            pnl_values.append(float(value))
    overall = round(sum(pnl_values) / len(pnl_values), 2) if pnl_values else None
    return {
        "overall_pnl_pct": 0.0 if overall == 0 else overall,
        "marked_count": len(pnl_values),
        "idea_count": len(open_items) + len(closed_items),
        "open_count": len(open_items),
        "closed_count": len(closed_items),
        "portfolio": _portfolio_summary(open_items, closed_items),
    }


def _portfolio_summary(
    open_items: list[dict[str, object]], closed_items: list[dict[str, object]]
) -> dict[str, object]:
    """The $-denominated paper book: equity, exposure, realized/unrealized."""
    realized = sum(
        float(str(item["realized_usd"]))
        for item in closed_items
        if item["realized_usd"] is not None
    )
    unrealized = sum(
        float(str(item["unrealized_usd"]))
        for item in open_items
        if item["unrealized_usd"] is not None
    )
    invested = sum(
        float(str(item["size_notional"]))
        for item in open_items
        if item["size_notional"] is not None
    )
    equity = STARTING_CAPITAL + realized + unrealized
    return {
        "starting_capital": STARTING_CAPITAL,
        "equity": round(equity, 2),
        "return_pct": round((equity / STARTING_CAPITAL - 1.0) * 100.0, 2),
        "realized_usd": round(realized, 2),
        "unrealized_usd": round(unrealized, 2),
        "invested_notional": round(invested, 2),
        "exposure_pct": round(invested / equity * 100.0, 1) if equity > 0 else None,
    }


def _realized_entries(closed_rows: list[dict[str, object]]) -> list[tuple[str, int, float]]:
    """(closed_date, id, realized_usd) for every sized closed db row."""
    entries: list[tuple[str, int, float]] = []
    for row in closed_rows:
        usd = _realized_usd(row)
        if usd is not None:
            entries.append((str(row.get("closed_date") or ""), int(str(row["id"])), usd))
    return entries


def _risk_mode(entries: list[tuple[str, int, float]]) -> dict[str, object]:
    """Track-record gates: calibration cap and loss-streak circuit breakers.

    Entries are (closed_date, id, realized_usd); ordering inside is derived,
    so callers pass them in any order. A zero-dollar close breaks a streak.
    Only the loss streak halts new opens; negative expectancy demotes sizing
    to the calibration cap so the book can keep earning its way out.
    """
    ordered = sorted(entries, key=lambda item: (item[0], item[1]), reverse=True)
    total = len(ordered)
    wins = sum(1 for _, _, usd in ordered if usd > 0)
    expectancy = sum(usd for _, _, usd in ordered) / total if total else 0.0
    streak = 0
    for _, _, usd in ordered:
        if usd >= 0:
            break
        streak += 1
    win_rate = wins / total if total else None
    return {
        "closed_count": total,
        "win_rate_pct": round(win_rate * 100.0, 1) if win_rate is not None else None,
        "expectancy_usd": round(expectancy, 2) if total else None,
        "loss_streak": streak,
        "calibration_cap": bool(
            total >= CALIBRATION_MIN_CLOSED
            and win_rate is not None
            and win_rate < CALIBRATION_WIN_RATE
        )
        or bool(total >= EXPECTANCY_CAP_MIN_CLOSED and expectancy < 0),
        "half_size": streak >= BREAKER_HALF_STREAK,
        "no_new_opens": streak >= BREAKER_HALT_STREAK,
    }


def _stop_distance_pct(row: dict[str, object]) -> float | None:
    """Valid entry->stop distance in percent; None for broken geometry."""
    entry = row["entry_price"]
    stop = _directional_level(
        str(row["direction"]), entry, _target_price(row["stop"]), favorable=False
    )
    if not isinstance(entry, int | float) or entry <= 0 or stop is None:
        return None
    return abs(float(entry) - stop) / float(entry) * 100.0


def _position_notional(row: dict[str, object], bankroll: float, mode: dict[str, object]) -> float:
    """Notional for one new position under the current risk mode.

    - Breaker halt (5-loss streak): no new risk at all (the idea is tracked
      at $0).
    - Calibration cap: fixed risk budget per trade (0.75% of bankroll at the
      declared stop), because the realized win rate or expectancy does not
      yet justify trusting the agent's confidence.
    - Normal: half-Kelly, with a linear haircut for stops wider than 5%
      (gaps jump wide stops).
    - A loss streak at the half-size threshold halves either path.
    """
    if mode["no_new_opens"]:
        return 0.0
    stop_pct = _stop_distance_pct(row)
    if mode["calibration_cap"]:
        if stop_pct is not None and stop_pct > 0 and bankroll > 0:
            fraction = min(CALIBRATION_RISK_FRACTION / (stop_pct / 100.0), MAX_POSITION_FRACTION)
        else:
            fraction = MIN_POSITION_FRACTION
    else:
        fraction = _position_fraction(row)
        if stop_pct is not None and stop_pct > GAP_RISK_STOP_PCT:
            fraction *= GAP_RISK_STOP_PCT / stop_pct
    if mode["half_size"]:
        fraction *= 0.5
    return fraction * bankroll


def _position_fraction(row: dict[str, object]) -> float:
    """Bankroll fraction for a new position: clamped half-Kelly, or the
    conservative default when the agent declared no usable edge inputs."""
    kelly = _kelly_fraction(
        str(row["direction"]),
        row["entry_price"],
        _target_price(row["stop"]),
        _target_price(row["target"]),
        row["confidence"],
    )
    if kelly is None:
        return DEFAULT_POSITION_FRACTION
    scaled = kelly * KELLY_MULTIPLIER
    return min(max(scaled, MIN_POSITION_FRACTION), MAX_POSITION_FRACTION)


def _kelly_fraction(
    direction: str,
    entry: object,
    stop: float | None,
    target: float | None,
    confidence: object,
) -> float | None:
    """Kelly f* = p - q/b with b = reward/risk from entry vs target/stop.

    None when the declared geometry is unusable (missing numbers, stop on
    the wrong side, target behind the entry) — the caller falls back to the
    default fraction instead of trusting broken inputs.
    """
    if (
        not isinstance(entry, int | float)
        or not isinstance(confidence, int | float)
        or stop is None
        or target is None
        or entry <= 0
    ):
        return None
    sign = -1.0 if direction == "short" else 1.0
    reward = sign * (target - entry)
    risk = sign * (entry - stop)
    if reward <= 0 or risk <= 0:
        return None
    b = reward / risk
    p = float(confidence) / 100.0
    return p - (1.0 - p) / b


def _realized_usd(row: dict[str, object]) -> float | None:
    """Dollar result of a sized closed idea; None for the pre-capital era."""
    return _position_usd(
        row["size_notional"],
        _pnl_pct(str(row["direction"]), row["entry_price"], row["exit_price"]),
    )


def _position_usd(notional: object, pct: object) -> float | None:
    if not isinstance(notional, int | float) or not isinstance(pct, int | float):
        return None
    return round(float(notional) * float(pct) / 100.0, 2)


def _round_usd(value: object) -> float | None:
    return round(float(value), 2) if isinstance(value, int | float) else None


def _pnl_pct(direction: str, entry: object, exit_: object) -> float | None:
    """Signed percent move: long profits up, short profits down; null-safe."""
    if not isinstance(entry, int | float) or not isinstance(exit_, int | float) or entry == 0:
        return None
    pct = (exit_ - entry) / entry * 100.0
    if direction == "short":
        pct = -pct
    return round(pct, 2)


def _target_price(target: object) -> float | None:
    """Price parsed from the target's free text; None when it names no number."""
    if not isinstance(target, str):
        return None
    match = _TARGET_PRICE.search(target)
    if match is None:
        return None
    try:
        value = float(match.group(1).replace(",", ""))
    except ValueError:  # pragma: no cover - the pattern only admits floats
        return None
    return value * 1000.0 if match.group(2) else value


def _directional_level(
    direction: str,
    entry: object,
    value: float | None,
    *,
    favorable: bool,
) -> float | None:
    """Reject parsed prose numbers that sit on the wrong side of entry."""
    if not isinstance(entry, int | float) or entry <= 0 or value is None or value <= 0:
        return None
    sign = -1.0 if direction == "short" else 1.0
    delta = sign * (value - float(entry))
    return value if (delta > 0 if favorable else delta < 0) else None


def _round_price(value: object) -> float | None:
    return round(value, 4) if isinstance(value, int | float) else None


def _equity_curve(
    stored: list[dict[str, object]],
    open_items: list[dict[str, object]],
    closed_items: list[dict[str, object]],
    today: str,
    equity_now: float | None,
) -> list[dict[str, object]]:
    """Daily equity series for the tab's chart.

    Pre-snapshot history is a realized-step reconstruction: starting capital
    at the book's first open, stepped by cumulative realized dollars at each
    close date. Stored end-of-day mark-to-market snapshots override those
    steps; today advances only when every sized open position has a mark.
    """
    points: dict[str, float] = {}
    opened_dates = [
        str(item["opened"])
        for item in [*open_items, *closed_items]
        if item.get("opened") is not None
    ]
    if opened_dates:
        points[min(opened_dates)] = STARTING_CAPITAL
    realized_by_date: dict[str, float] = {}
    for item in closed_items:
        usd = item["realized_usd"]
        closed_date = item.get("closed")
        if closed_date is None or not isinstance(usd, int | float):
            continue
        key = str(closed_date)
        realized_by_date[key] = realized_by_date.get(key, 0.0) + float(usd)
    cumulative = 0.0
    for date_text in sorted(realized_by_date):
        cumulative += realized_by_date[date_text]
        points.setdefault(date_text, STARTING_CAPITAL + cumulative)
        points[date_text] = STARTING_CAPITAL + cumulative
    for row in stored:
        points[str(row["date"])] = float(str(row["equity"]))
    if equity_now is not None:
        points[today] = equity_now
    return [
        {"date": date_text, "equity": round(points[date_text], 2)} for date_text in sorted(points)
    ]


def _trade_stats(
    closed_items: list[dict[str, object]], curve: list[dict[str, object]]
) -> dict[str, object]:
    """Track-record numbers for the Fringe tab; dollars from sized closes."""
    sized = [item for item in closed_items if isinstance(item["realized_usd"], int | float)]
    dollars = {int(str(item["id"])): float(str(item["realized_usd"])) for item in sized}
    wins = [item for item in sized if dollars[int(str(item["id"]))] > 0]
    losses = [item for item in sized if dollars[int(str(item["id"]))] < 0]
    gross_win = sum(dollars[int(str(item["id"]))] for item in wins)
    gross_loss = -sum(dollars[int(str(item["id"]))] for item in losses)
    hold_days = [
        (date.fromisoformat(str(item["closed"])) - date.fromisoformat(str(item["opened"]))).days
        for item in sized
        if item.get("closed") is not None and item.get("opened") is not None
    ]
    best = max(sized, key=lambda item: dollars[int(str(item["id"]))], default=None)
    worst = min(sized, key=lambda item: dollars[int(str(item["id"]))], default=None)
    entries = [
        (str(item.get("closed") or ""), int(str(item["id"])), dollars[int(str(item["id"]))])
        for item in sized
    ]
    excursioned = [
        item
        for item in sized
        if isinstance(item.get("mae_pct"), int | float)
        and isinstance(item.get("mfe_pct"), int | float)
    ]
    peak = 0.0
    max_drawdown = 0.0
    for point in curve:
        equity = float(str(point["equity"]))
        peak = max(peak, equity)
        if peak > 0:
            max_drawdown = max(max_drawdown, (peak - equity) / peak)
    return {
        "trade_count": len(sized),
        "win_rate_pct": round(len(wins) / len(sized) * 100.0, 1) if sized else None,
        "profit_factor": round(gross_win / gross_loss, 2) if gross_loss > 0 else None,
        "avg_win_usd": round(gross_win / len(wins), 2) if wins else None,
        "avg_loss_usd": round(-gross_loss / len(losses), 2) if losses else None,
        "best": _stat_trade(best),
        "worst": _stat_trade(worst),
        "avg_hold_days": round(sum(hold_days) / len(hold_days), 1) if hold_days else None,
        "max_drawdown_pct": round(max_drawdown * 100.0, 2),
        "sharpe_ratio": _sharpe_ratio(curve),
        "risk_mode": _risk_mode(entries),
        "avg_mae_pct": round(
            sum(float(str(item["mae_pct"])) for item in excursioned) / len(excursioned), 2
        )
        if excursioned
        else None,
        "avg_mfe_pct": round(
            sum(float(str(item["mfe_pct"])) for item in excursioned) / len(excursioned), 2
        )
        if excursioned
        else None,
        # Giveback: how much of the best mark evaporated by the close.
        "avg_giveback_pct": round(
            sum(
                float(str(item["mfe_pct"])) - float(str(item["realized_pct"]))
                for item in excursioned
            )
            / len(excursioned),
            2,
        )
        if excursioned
        else None,
    }


def _sharpe_ratio(curve: list[dict[str, object]]) -> float | None:
    """Annualized Sharpe (rf = 0) from mark-to-mark returns of the equity
    curve. None until there are at least two returns with any variance —
    early readings are small-sample noise and converge as marks accrue."""
    equities = [float(str(point["equity"])) for point in curve]
    returns = [
        equities[i] / equities[i - 1] - 1.0 for i in range(1, len(equities)) if equities[i - 1] > 0
    ]
    if len(returns) < 2:
        return None
    mean = sum(returns) / len(returns)
    variance = sum((value - mean) ** 2 for value in returns) / (len(returns) - 1)
    std = sqrt(variance)
    if std == 0:
        return None
    return round(mean / std * sqrt(252.0), 2)


def _stat_trade(item: dict[str, object] | None) -> dict[str, object] | None:
    if item is None:
        return None
    return {
        "ticker": item["ticker"],
        "realized_usd": item["realized_usd"],
        "realized_pct": item["realized_pct"],
    }
