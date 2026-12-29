from __future__ import annotations

import asyncio
import logging
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from time import monotonic
from typing import TypeAlias

from app import db
from app.calendar_windows import last_completed_us_session, us_session_close_at
from app.models import AssetConfig, GroupConfig, ProviderName, Quote, group_category
from app.providers.base import QuoteProvider
from app.providers.hyperliquid import HyperliquidProvider

logger = logging.getLogger(__name__)

GroupsCacheKey: TypeAlias = tuple[tuple[str, tuple[tuple[str, str, str], ...]], ...]

# With a live poll loop the last snapshot is served instantly while a refresh
# runs in the background; beyond this age the data is too old to serve blind.
STALE_WHILE_REVALIDATE_SECONDS = 120.0

# Personal-list lookups bypass the board cache; keep a short per-symbol TTL so
# rapid list switching or re-renders reuse the same provider round-trip.
LOOKUP_CACHE_SECONDS = 30.0
# Free-typed list symbols are unbounded input: cap the per-symbol cache.
LOOKUP_CACHE_MAX_ENTRIES = 512


class QuoteService:
    def __init__(
        self,
        database_path: Path,
        providers: dict[ProviderName, QuoteProvider],
        *,
        min_refresh_seconds: int = 0,
    ) -> None:
        self.database_path = database_path
        self.providers = providers
        self.min_refresh_seconds = min_refresh_seconds
        self._cache_key: GroupsCacheKey | None = None
        self._cache_time = 0.0
        self._cached_grouped: dict[str, list[Quote]] | None = None
        self._lookup_cache: dict[str, tuple[float, Quote]] = {}
        self._lookup_lock = asyncio.Lock()
        self._refresh_lock = asyncio.Lock()

    async def get_board_quotes(
        self,
        groups: list[GroupConfig],
        *,
        allow_stale: bool = False,
        force_refresh: bool = False,
    ) -> dict[str, list[Quote]]:
        """Board quotes, cached for `min_refresh_seconds`.

        `force_refresh` is the poll loop's path: it runs once per poll period,
        so honoring a cache of the same length would skip every other tick.
        It still coalesces with a refresh that completes while it waits.
        """
        cache_key = _groups_cache_key(groups)
        if force_refresh:
            requested_at = monotonic()
            async with self._refresh_lock:
                if (
                    self._cached_grouped is not None
                    and self._cache_key == cache_key
                    and self._cache_time >= requested_at
                ):
                    return self._cached_grouped
                return await self._refresh(groups, cache_key)
        cached = self._cached_quotes(cache_key)
        if cached is not None:
            return cached
        if (
            allow_stale
            and self._cached_grouped is not None
            and self._cache_key == cache_key
            and monotonic() - self._cache_time < STALE_WHILE_REVALIDATE_SECONDS
        ):
            # Serve the last snapshot instantly and refresh in the background.
            # Gated on allow_stale: serverless deployments have no poll loop,
            # so the synchronous fetch below is their only refresh path.
            self._schedule_refresh(groups, cache_key)
            return self._cached_grouped
        if allow_stale and self._cached_grouped is None:
            # Cold process (fresh deploy): the last poll's quotes are already
            # persisted in SQLite. Serve them instantly as stale and let the
            # (possibly already in-flight) refresh replace them, instead of
            # blocking the first paint behind a full provider sweep.
            seeded = await self._seed_from_persisted(groups, cache_key)
            if seeded is not None:
                self._schedule_refresh(groups, cache_key)
                return seeded
        async with self._refresh_lock:
            cached = self._cached_quotes(cache_key)
            if cached is not None:
                return cached
            return await self._refresh(groups, cache_key)

    async def _seed_from_persisted(
        self, groups: list[GroupConfig], cache_key: GroupsCacheKey
    ) -> dict[str, list[Quote]] | None:
        symbols = sorted({asset.symbol for group in groups for asset in group.assets})
        try:
            cached_by_symbol = await asyncio.to_thread(
                db.load_latest_quotes, self.database_path, symbols
            )
        except Exception:
            logger.warning("persisted quote seed failed", exc_info=True)
            return None
        if self._cached_grouped is not None:
            # A concurrent refresh landed while we were reading SQLite: the
            # live snapshot must win — never clobber it with stale rows.
            return self._cached_grouped if self._cache_key == cache_key else None
        hits = 0
        result: dict[str, list[Quote]] = {}
        for group in groups:
            quotes: list[Quote] = []
            for asset in group.assets:
                cached = cached_by_symbol.get(asset.symbol.upper())
                if cached is not None and _cached_quote_matches(asset, cached):
                    hits += 1
                quotes.append(self._stale_or_error(asset, cached_by_symbol))
            result[group.name] = quotes
        if not hits:
            return None  # empty database: nothing better than waiting for live
        # Install as the current snapshot but dated one refresh window in the
        # past: subsequent requests ride stale-while-revalidate immediately,
        # and the scheduled refresh still runs because the cache reads expired.
        self._cache_key = cache_key
        self._cached_grouped = result
        self._cache_time = monotonic() - max(self.min_refresh_seconds, 1.0)
        return result

    async def get_lookup_quotes(self, assets: list[AssetConfig]) -> dict[str, Quote]:
        """Fresh quotes for arbitrary (possibly off-board) assets.

        Powers the personal named watch lists: their symbols are free-typed,
        so they may not exist in any board group. A short per-symbol cache
        keeps list re-renders from hammering the providers.
        """
        now = monotonic()
        result: dict[str, Quote] = {}
        missing: list[AssetConfig] = []
        for asset in assets:
            cached = self._lookup_cache.get(asset.symbol.upper())
            if cached is not None and now - cached[0] < LOOKUP_CACHE_SECONDS:
                result[asset.symbol.upper()] = cached[1]
            else:
                missing.append(asset)
        if not missing:
            return result
        async with self._lookup_lock:
            now = monotonic()
            still_missing: list[AssetConfig] = []
            for asset in missing:
                cached = self._lookup_cache.get(asset.symbol.upper())
                if cached is not None and now - cached[0] < LOOKUP_CACHE_SECONDS:
                    result[asset.symbol.upper()] = cached[1]
                else:
                    still_missing.append(asset)
            if still_missing:
                by_provider: dict[ProviderName, list[AssetConfig]] = {}
                for asset in still_missing:
                    by_provider.setdefault(asset.source, []).append(asset)
                tasks = [
                    self._safe_provider_quotes(source, items)
                    for source, items in by_provider.items()
                    if source in self.providers
                ]
                fetched = monotonic()
                for quotes in await asyncio.gather(*tasks):
                    for quote in quotes:
                        if quote.error or quote.last <= 0:
                            continue
                        key = quote.symbol.upper()
                        result[key] = quote
                        self._lookup_cache.pop(key, None)
                        self._lookup_cache[key] = (fetched, quote)
                self._prune_lookup_cache(fetched)
        return result

    def _prune_lookup_cache(self, now: float) -> None:
        """Drop expired entries, then the oldest ones beyond the size cap."""
        expired = [
            key
            for key, (stamp, _quote) in self._lookup_cache.items()
            if now - stamp >= LOOKUP_CACHE_SECONDS
        ]
        for key in expired:
            del self._lookup_cache[key]
        while len(self._lookup_cache) > LOOKUP_CACHE_MAX_ENTRIES:
            # Insertion order == fetch order (entries are re-inserted on refresh).
            del self._lookup_cache[next(iter(self._lookup_cache))]

    def _schedule_refresh(self, groups: list[GroupConfig], cache_key: GroupsCacheKey) -> None:
        if self._refresh_lock.locked():
            return  # a refresh is already in flight
        task = asyncio.create_task(self._refresh_locked(groups, cache_key))
        task.add_done_callback(self._log_refresh_failure)

    async def _refresh_locked(self, groups: list[GroupConfig], cache_key: GroupsCacheKey) -> None:
        async with self._refresh_lock:
            if self._cached_quotes(cache_key) is not None:
                return  # the waiter's refresh already covered us
            await self._refresh(groups, cache_key)

    @staticmethod
    def _log_refresh_failure(task: asyncio.Task[None]) -> None:
        if not task.cancelled() and (exc := task.exception()) is not None:
            logger.error("background quote refresh failed", exc_info=exc)

    async def _refresh(
        self, groups: list[GroupConfig], cache_key: GroupsCacheKey
    ) -> dict[str, list[Quote]]:
        requested_symbols = sorted({asset.symbol for group in groups for asset in group.assets})
        cached_by_symbol = await asyncio.to_thread(
            db.load_latest_quotes, self.database_path, requested_symbols
        )
        matching_cached_symbols = {
            asset.symbol
            for group in groups
            for asset in group.assets
            if (cached_quote := cached_by_symbol.get(asset.symbol.upper())) is not None
            and _cached_quote_matches(asset, cached_quote)
        }
        fresh_by_symbol = await self._fetch_fresh_quotes(groups, matching_cached_symbols)
        await asyncio.to_thread(db.save_quotes, self.database_path, list(fresh_by_symbol.values()))

        result: dict[str, list[Quote]] = {}
        for group in groups:
            quotes: list[Quote] = []
            for asset in group.assets:
                quote = fresh_by_symbol.get(asset.symbol)
                if quote is None:
                    quote = self._stale_or_error(asset, cached_by_symbol)
                quotes.append(quote)
            result[group.name] = quotes

        self._cache_key = cache_key
        self._cache_time = monotonic()
        self._cached_grouped = result
        return result

    def _cached_quotes(self, cache_key: GroupsCacheKey) -> dict[str, list[Quote]] | None:
        if self.min_refresh_seconds <= 0 or self._cached_grouped is None:
            return None
        if self._cache_key != cache_key:
            return None
        if monotonic() - self._cache_time >= self.min_refresh_seconds:
            return None
        return self._cached_grouped

    async def _fetch_fresh_quotes(
        self,
        groups: list[GroupConfig],
        cached_symbols: set[str] | None = None,
    ) -> dict[str, Quote]:
        cached_symbols = cached_symbols or set()
        by_provider: dict[ProviderName, list[AssetConfig]] = {}
        for group in groups:
            for asset in group.assets:
                by_provider.setdefault(asset.source, []).append(asset)
        fresh_by_symbol = await self._hl_first_quotes(groups)
        by_provider = {
            source: self._prioritize_uncached_assets(assets, cached_symbols)
            for source, assets in by_provider.items()
        }
        by_provider = {
            source: [asset for asset in assets if asset.symbol not in fresh_by_symbol]
            for source, assets in by_provider.items()
        }

        tasks = [
            self._safe_provider_quotes(source, assets)
            for source, assets in by_provider.items()
            if source in self.providers
        ]
        for quotes in await asyncio.gather(*tasks):
            for quote in quotes:
                fresh_by_symbol[quote.symbol] = quote
        await self._overlay_hyperliquid_prices(groups, fresh_by_symbol)
        return fresh_by_symbol

    async def _hl_first_quotes(self, groups: list[GroupConfig]) -> dict[str, Quote]:
        """Quotes sourced entirely from Hyperliquid for equities/ETFs it lists.

        The venue round-trip is skipped for covered symbols: last price is the
        24/7 xyz mark, and the 1D baseline is the last COMPLETED official
        session close from the cached daily bars (same semantics as the
        overlay's `_official_close`). Symbols without a live mark or a usable
        baseline fall through to the normal venue fetch.
        """
        hyperliquid = self.providers.get("hyperliquid")
        if not isinstance(hyperliquid, HyperliquidProvider):
            return {}
        assets = {
            asset.symbol.upper(): asset
            for group in groups
            for asset in group.assets
            if asset.type in {"equity", "etf"} and asset.source != "hyperliquid"
        }
        if not assets:
            return {}
        try:
            live_prices = await hyperliquid.live_prices(set(assets))
        except Exception:
            logger.warning("Hyperliquid-first quote probe failed", exc_info=True)
            return {}
        if not live_prices:
            return {}
        try:
            symbols = list(live_prices)
            tails = await asyncio.to_thread(
                db.load_daily_close_tails, self.database_path, symbols
            )
            refreshes = await asyncio.to_thread(db.load_bar_refreshes, self.database_path, "1d")
        except Exception:
            logger.warning("baseline close load failed", exc_info=True)
            return {}
        fetched_by_series = {
            (symbol.upper(), newest): fetched_at
            for (symbol, _provider), (fetched_at, newest) in refreshes.items()
        }
        now = _utc_now()
        quotes: dict[str, Quote] = {}
        for symbol, live in live_prices.items():
            asset = assets.get(symbol.upper())
            tail = tails.get(symbol.upper(), [])
            fetched_at = (
                fetched_by_series.get((symbol.upper(), _as_utc(tail[-1][0]))) if tail else None
            )
            baseline = _baseline_close(tail, now, fetched_at)
            if asset is None or baseline is None:
                continue  # no trustworthy official close: let the venue answer
            quotes[asset.symbol] = Quote.from_last_and_prev_close(
                symbol=asset.symbol,
                asset_type=asset.type,
                provider="hyperliquid",
                last=live,
                previous_close=baseline,
                timestamp=now,
                currency="USD",
                official_close=baseline,
            )
        return quotes

    async def _overlay_hyperliquid_prices(
        self,
        groups: list[GroupConfig],
        fresh_by_symbol: dict[str, Quote],
    ) -> None:
        """Live 24/7 prices for equities/ETFs that Hyperliquid also lists as perps.

        Hyperliquid's synthetic equity markets trade around the clock, so they
        drive price discovery while official-session data (previous close,
        share volume, daily bars) stays with the listing venue. The 1D
        baseline is the close of the last COMPLETED official session — the
        provider's explicit value when carried, else a freshness heuristic.
        """
        hyperliquid = self.providers.get("hyperliquid")
        if not isinstance(hyperliquid, HyperliquidProvider):
            return
        candidates = {
            asset.symbol
            for group in groups
            for asset in group.assets
            if asset.type in {"equity", "etf"} and asset.source != "hyperliquid"
        }
        if not candidates:
            return
        try:
            live_prices = await hyperliquid.live_prices(candidates)
        except Exception:
            logger.warning(
                "Hyperliquid equity overlay failed for %d symbols",
                len(candidates),
                exc_info=True,
            )
            return
        now = datetime.now(UTC)
        for symbol, live in live_prices.items():
            quote = fresh_by_symbol.get(symbol)
            if quote is None or quote.error or quote.last <= 0:
                continue
            if quote.currency != "USD":
                # Unknown or non-USD listing currency is not safe to combine
                # with a USD-denominated synthetic mark.
                continue
            baseline = _official_close(quote, now)
            if baseline is None or baseline <= 0:
                continue
            fresh_by_symbol[symbol] = replace(
                quote,
                provider="hyperliquid",
                last=live,
                previous_close=baseline,
                change_abs=round(live - baseline, 6),
                change_pct=round((live - baseline) / baseline * 100, 6),
                timestamp=now,
            )

    def _prioritize_uncached_assets(
        self, assets: list[AssetConfig], cached_symbols: set[str]
    ) -> list[AssetConfig]:
        return sorted(
            assets,
            key=lambda asset: (
                asset.symbol.upper() in cached_symbols,
                asset.symbol,
            ),
        )

    async def _safe_provider_quotes(
        self, source: ProviderName, assets: list[AssetConfig]
    ) -> list[Quote]:
        provider = self.providers[source]
        try:
            return await provider.get_quotes(assets)
        except Exception:
            logger.warning(
                "quote fetch via %s failed for %d assets",
                source,
                len(assets),
                exc_info=True,
            )
            return []

    def _stale_or_error(self, asset: AssetConfig, cached_by_symbol: dict[str, Quote]) -> Quote:
        cached = cached_by_symbol.get(asset.symbol.upper())
        if cached is not None and _cached_quote_matches(asset, cached):
            return db.mark_stale(cached)
        return Quote(
            symbol=asset.symbol,
            asset_type=asset.type,
            provider=asset.source,
            last=0.0,
            previous_close=None,
            change_abs=None,
            change_pct=None,
            timestamp=datetime.now(UTC),
            is_stale=True,
            error="no_quote_available",
        )


def _cached_quote_matches(asset: AssetConfig, cached: Quote) -> bool:
    """Reject changed asset identities and unconverted legacy KRX quotes."""
    if cached.asset_type != asset.type:
        return False
    if asset.exchange == "KRX" or asset.symbol.upper().endswith((".KS", ".KQ")):
        return cached.currency == "USD" or (
            cached.display_currency == "USD"
            and cached.display_last is not None
            and cached.display_last > 0
        )
    return True


# A listing-venue quote older than this means the session (incl. pre/post
# prints) is over; its last price then IS the most recent official close.
OFFICIAL_QUOTE_FRESH_SECONDS = 3600.0


def _utc_now() -> datetime:
    return datetime.now(UTC)


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def _baseline_close(
    tail: list[tuple[datetime, float]],
    now: datetime,
    newest_fetched_at: datetime | None,
) -> float | None:
    """Close of the latest completed US session from a daily-bar close tail.

    The session is resolved in America/New_York (DST-safe). Its bar must be
    present — an older bar would silently widen 1D into a multi-day change —
    and final: either a newer session's bar exists, or the series was fetched
    after that session's close (an earlier fetch stored an intraday close).
    """
    session = last_completed_us_session(now)
    for index in range(len(tail) - 1, -1, -1):
        timestamp, close = tail[index]
        bar_date = _as_utc(timestamp).date()
        if bar_date > session:
            continue  # the current session's bar, still forming
        if bar_date < session:
            return None
        if index == len(tail) - 1 and (
            newest_fetched_at is None
            or _as_utc(newest_fetched_at) < us_session_close_at(session)
        ):
            return None
        return close if close > 0 else None
    return None


def _official_close(quote: Quote, now: datetime) -> float | None:
    """Close of the last completed official session for a listing-venue quote.

    Providers that see the venue payload carry it explicitly (Yahoo) — that
    value is exact in every state, including the Friday close→post window
    and weekends where `last` is a pre/post print. Without it, fall back to
    freshness: while the venue prints trades (fresh timestamp) the last
    completed close is `previous_close`; once prints stop (overnight,
    weekends) the venue's final `last` becomes the close to measure against.
    """
    if quote.official_close is not None and quote.official_close > 0:
        return quote.official_close
    timestamp = quote.timestamp
    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(tzinfo=UTC)
    age = (now - timestamp).total_seconds()
    if age <= OFFICIAL_QUOTE_FRESH_SECONDS:
        return quote.previous_close
    return quote.last


def grouped_quotes_payload(
    groups: list[GroupConfig],
    grouped_quotes: dict[str, list[Quote]],
    summaries: dict[str, dict[str, object]] | None = None,
) -> dict[str, object]:
    summaries = summaries or {}
    payload_groups: list[dict[str, object]] = []
    for group in groups:
        quotes = grouped_quotes.get(group.name, [])
        by_identity = {
            (quote.symbol.upper(), quote.asset_type): quote for quote in quotes
        }
        by_symbol = {quote.symbol.upper(): quote for quote in quotes}
        assets_payload: list[dict[str, object]] = []
        for asset in group.assets:
            symbol_key = asset.symbol.upper()
            quote = by_identity.get((symbol_key, asset.type))
            if quote is None:
                candidate = by_symbol.get(symbol_key)
                if candidate is not None and candidate.symbol.upper() == symbol_key:
                    quote = candidate
            if quote is None:
                continue
            assets_payload.append(
                {
                    "symbol": asset.symbol,
                    "name": asset.name,
                    "type": asset.type,
                    "exchange": asset.exchange,
                    "quote": quote_payload(quote),
                    "summary": summaries.get(asset.symbol, {}),
                }
            )
        payload_groups.append(
            {
                "name": group.name,
                "category": group_category(group),
                "assets": assets_payload,
            }
        )
    return {"groups": payload_groups}


def quote_payload(quote: Quote) -> dict[str, object]:
    payload: dict[str, object] = {
        "symbol": quote.symbol,
        "asset_type": quote.asset_type,
        "provider": quote.provider,
        "last": quote.last,
        "previous_close": quote.previous_close,
        "change_abs": quote.change_abs,
        "change_pct": quote.change_pct,
        "timestamp": quote.timestamp.isoformat(),
        "is_stale": quote.is_stale,
        "error": quote.error,
        "currency": quote.currency,
        "volume": quote.volume,
        "funding_rate": quote.funding_rate,
        "open_interest_usd": quote.open_interest_usd,
    }
    # display_* mirror the base fields for most (USD) quotes. The frontend
    # falls back to the base field when a display key is absent, so only ship
    # them when FX normalization actually made them differ — this trims five
    # duplicated fields per asset from every board frame.
    if quote.display_last is not None and quote.display_last != quote.last:
        payload["display_last"] = quote.display_last
    if (
        quote.display_previous_close is not None
        and quote.display_previous_close != quote.previous_close
    ):
        payload["display_previous_close"] = quote.display_previous_close
    if quote.display_change_abs is not None and quote.display_change_abs != quote.change_abs:
        payload["display_change_abs"] = quote.display_change_abs
    if quote.display_change_pct is not None and quote.display_change_pct != quote.change_pct:
        payload["display_change_pct"] = quote.display_change_pct
    if quote.display_currency and quote.display_currency != quote.currency:
        payload["display_currency"] = quote.display_currency
    return payload


def clone_quote_with_provider(quote: Quote, provider: ProviderName) -> Quote:
    return replace(quote, provider=provider)


def _groups_cache_key(groups: list[GroupConfig]) -> GroupsCacheKey:
    return tuple(
        (
            group.name,
            tuple((asset.symbol, asset.type, asset.source) for asset in group.assets),
        )
        for group in groups
    )
