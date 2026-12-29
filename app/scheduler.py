from __future__ import annotations

import asyncio
import hashlib
import json
import logging
from contextlib import suppress
from pathlib import Path
from typing import Any, cast

from fastapi import WebSocket

from app import db
from app.providers.hyperliquid import HyperliquidProvider
from app.runtime import polling_cycle
from app.services.daily_board import crypto_breadth_metrics
from app.services.earnings import eastern_today, week_start
from app.services.econ_calendar import any_hot_release, key_dates_payload
from app.services.hyperliquid_discovery import HyperliquidDiscoveryService
from app.services.macro import MACRO_TAPE_GROUP_NAME, macro_payload, with_macro_group
from app.services.quotes import grouped_quotes_payload
from app.services.sofr import SOFRService, sofr_poll_seconds

logger = logging.getLogger(__name__)


def _ui_version() -> str:
    """Fingerprint of the served index.html (it pins the ?v= asset busters).

    Rides every board payload so a long-lived dashboard tab can notice a
    deploy and reload itself instead of running weeks-old code against
    fresh data.
    """
    static_dir = Path(__file__).resolve().parent / "static"
    for candidate in (static_dir / "dist" / "index.html", static_dir / "index.html"):
        try:
            if candidate.exists():
                return hashlib.sha256(candidate.read_bytes()).hexdigest()[:12]
        except OSError:  # pragma: no cover - static bundle ships with app
            continue
    return ""


UI_VERSION = _ui_version()


class ConnectionManager:
    def __init__(self) -> None:
        self._clients: set[WebSocket] = set()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()

    def register(self, websocket: WebSocket) -> None:
        # Kept separate from connect(): the WS handler sends its initial
        # snapshot first, so a concurrent broadcast can't race frame order.
        self._clients.add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        self._clients.discard(websocket)

    async def broadcast(self, payload: dict[str, Any]) -> None:
        """Fan out concurrently with a per-client deadline.

        Serialized sends let ONE dead client (unplugged phone, sleeping
        laptop) block every other client's updates for up to the WS
        keepalive teardown (~40s). A client that can't take the frame
        within the deadline is dropped; it reconnects on its own.
        """
        clients = list(self._clients)
        if not clients:
            return
        # Serialize ONCE for the whole fan-out: send_json would re-encode the
        # (large) board payload per client. Compact separators shave ~10%.
        data = json.dumps(payload, separators=(",", ":"))
        results = await asyncio.gather(
            *(asyncio.wait_for(ws.send_text(data), timeout=5.0) for ws in clients),
            return_exceptions=True,
        )
        for websocket, result in zip(clients, results, strict=True):
            if isinstance(result, BaseException):
                self.disconnect(websocket)
                # Best-effort close so the dropped socket is torn down
                # instead of lingering half-open until keepalive timeout.
                with suppress(Exception):
                    await websocket.close()


async def quote_poll_loop(app_state: Any) -> None:
    await asyncio.sleep(1)
    while True:
        started = asyncio.get_running_loop().time()
        try:
            with polling_cycle(app_state, "poll_task"):
                # One groups snapshot per cycle: a watchlist edit completing
                # mid-cycle must not zip NEW groups against OLD quotes.
                groups = app_state.groups
                grouped = await app_state.quote_service.get_board_quotes(
                    with_macro_group(groups), force_refresh=True
                )
                payload = {
                    "type": "quotes",
                    "data": await board_payload_async(app_state, groups, grouped),
                }
                await app_state.connection_manager.broadcast(payload)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("quote poll cycle failed")
        # Fixed tick: sleeping the full period AFTER a slow fetch made the
        # effective cadence drift to poll+fetch (12-18s irregular updates).
        elapsed = asyncio.get_running_loop().time() - started
        await asyncio.sleep(max(1.0, app_state.settings.quote_poll_seconds - elapsed))


HYPERLIQUID_DISCOVERY_INITIAL_DELAY_SECONDS = 10


async def refresh_hyperliquid_discovery(app_state: Any) -> bool:
    """Scan fresh universes and atomically refresh the runtime-only groups."""
    provider = app_state.providers.get("hyperliquid")
    service = getattr(app_state, "hyperliquid_discovery_service", None)
    if not isinstance(provider, HyperliquidProvider) or not isinstance(
        service, HyperliquidDiscoveryService
    ):
        return False
    changed = await service.scan(provider)
    if changed:
        async with app_state.watchlist_lock:
            base_groups = getattr(app_state, "base_groups", app_state.groups)
            app_state.groups = service.merge_groups(base_groups)
            app_state.trends_revision = int(getattr(app_state, "trends_revision", 0)) + 1
    return changed


async def hyperliquid_discovery_loop(app_state: Any) -> None:
    await asyncio.sleep(HYPERLIQUID_DISCOVERY_INITIAL_DELAY_SECONDS)
    while True:
        try:
            with polling_cycle(app_state, "hyperliquid_discovery_task"):
                changed = await refresh_hyperliquid_discovery(app_state)
                if changed:
                    logger.info("Hyperliquid discovery groups refreshed")
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Hyperliquid discovery cycle failed")
        await asyncio.sleep(app_state.settings.hyperliquid_discovery_seconds)


async def sofr_refresh_loop(app_state: Any) -> None:
    """Track the NY Fed release within one minute around its 08:00 ET publication."""
    await asyncio.sleep(2)
    while True:
        try:
            with polling_cycle(app_state, "sofr_task"):
                changed = await app_state.sofr_service.refresh(force=True)
                if changed:
                    logger.info("SOFR observation refreshed")
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("SOFR refresh cycle failed")
        await asyncio.sleep(sofr_poll_seconds())


# The earnings week payload costs ~35 Nasdaq surprise fetches on a cold
# compose; keep it perpetually warm so the tab never waits on one.
EARNINGS_WARM_SECONDS = 30 * 60  # matches the service payload TTL


async def earnings_warm_loop(app_state: Any) -> None:
    await asyncio.sleep(3)
    while True:
        try:
            with polling_cycle(app_state, "earnings_task"):
                held = {
                    asset.symbol.upper()
                    for group in getattr(app_state, "groups", [])
                    for asset in group.assets
                }
                await app_state.earnings_service.get_week_cached(
                    week_start(eastern_today()),
                    held,
                    getattr(app_state, "options_service", None),
                )
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("earnings warm cycle failed")
        await asyncio.sleep(EARNINGS_WARM_SECONDS)


# Six-hour cadence catches catalog and statement updates promptly while keeping
# the public OpenRouter and Yahoo sources at a conservative request rate.
AI_DATA_WARM_SECONDS = 6 * 60 * 60


async def ai_data_warm_loop(app_state: Any) -> None:
    """Accrue AI catalog, token-index, capex, neocloud financing, and GPU pricing unattended."""
    await asyncio.sleep(5)
    while True:
        try:
            with polling_cycle(app_state, "ai_data_task"):
                loaders = (
                    app_state.ai_data_service.get_models,
                    app_state.ai_data_service.get_token_index,
                    app_state.ai_capex_service.get_capex,
                    app_state.neocloud_finance_service.get_financing,
                    app_state.gpu_compute_service.get_hardware,
                )
                results = await asyncio.gather(
                    *(loader() for loader in loaders), return_exceptions=True
                )
                failure: Exception | None = None
                for loader, result in zip(loaders, results, strict=True):
                    if isinstance(result, asyncio.CancelledError):
                        raise result
                    if isinstance(result, Exception):
                        logger.warning("AI data warm loader %s failed: %s", loader.__name__, result)
                        failure = result
                if failure is not None:
                    raise failure
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("AI data warm cycle failed")
        await asyncio.sleep(AI_DATA_WARM_SECONDS)


async def history_refresh_loop(app_state: Any) -> None:
    await asyncio.sleep(2)
    while True:
        try:
            with polling_cycle(app_state, "history_task"):
                await _refresh_daily_history(app_state)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("history refresh cycle failed")
        await asyncio.sleep(app_state.settings.history_refresh_seconds)


async def crypto_etf_flows_loop(app_state: Any) -> None:
    """Keep spot crypto ETF flow history accruing even with no browser open."""
    await asyncio.sleep(10)
    while True:
        try:
            with polling_cycle(app_state, "crypto_etf_flows_task"):
                await app_state.crypto_etf_flow_service.get_flows()
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("crypto ETF flows refresh cycle failed")
        await asyncio.sleep(app_state.settings.crypto_etf_flow_cache_seconds)


MARKET_INTEL_WARM_SECONDS = 300


async def market_intel_warm_loop(app_state: Any) -> None:
    """Keep Deribit GEX, Macro Matrix, and optional Fortuna caches warm."""
    await asyncio.sleep(12)
    while True:
        try:
            with polling_cycle(app_state, "market_intel_task"):
                deribit = getattr(app_state, "deribit_options_service", None)
                if deribit is not None:
                    await asyncio.gather(
                        deribit.get_options("BTC"),
                        deribit.get_options("ETH"),
                        return_exceptions=True,
                    )
                macro = getattr(app_state, "macro_matrix_service", None)
                if macro is not None:
                    await macro.get_matrix()
                fortuna = getattr(app_state, "fortuna_service", None)
                if fortuna is not None and getattr(fortuna, "configured", False):
                    await fortuna.get_overview("24h")
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("market intel warm cycle failed")
        await asyncio.sleep(MARKET_INTEL_WARM_SECONDS)


async def news_poll_loop(app_state: Any) -> None:
    """Poll the Telegram previews and push new posts over the quotes WS.

    Broadcasting only when the refresh found unseen posts keeps the socket
    quiet between headlines; connected browsers see a new item roughly one
    poll interval after it lands on Telegram.
    """
    await asyncio.sleep(2)
    while True:
        try:
            with polling_cycle(app_state, "news_task"):
                new_items = await app_state.news_service.refresh()
                has_changes = getattr(app_state.news_service, "has_unbroadcast_changes", None)
                should_broadcast = bool(new_items) or (callable(has_changes) and has_changes())
                if should_broadcast:
                    feed = app_state.news_service.feed_payload()
                    await app_state.connection_manager.broadcast(
                        {
                            "type": "news",
                            "data": {**feed, "map": app_state.news_service.map_payload()},
                        }
                    )
                    mark_broadcast = getattr(app_state.news_service, "mark_broadcast", None)
                    if callable(mark_broadcast):
                        mark_broadcast()
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("news poll cycle failed")
        await asyncio.sleep(app_state.settings.news_poll_seconds)


# Poll cadence for the economic-calendar loop: tight around scheduled
# releases so actuals land within ~a minute, relaxed otherwise.
ECON_HOT_POLL_SECONDS = 20.0
ECON_IDLE_POLL_SECONDS = 120.0


async def econ_calendar_loop(app_state: Any) -> None:
    """Refresh key-date release enrichment and push changes over the WS.

    Broadcasting only when an actual printed or the matched set changed
    keeps the socket quiet between releases; around a scheduled print the
    loop tightens to a 20s cadence so the number lands within a minute.
    """
    await asyncio.sleep(3)
    last_state: dict[object, tuple[object, object]] | None = None
    while True:
        sleep_seconds = ECON_IDLE_POLL_SECONDS
        try:
            with polling_cycle(app_state, "econ_calendar_task"):
                payload = await key_dates_payload(
                    app_state.settings.database_path, app_state.econ_calendar_service
                )
                items = cast(list[dict[str, Any]], payload["key_dates"])
                state = _release_state(items)
                # The first cycle only primes the baseline: WS clients get a
                # full snapshot on connect, so there is nothing new to push.
                if last_state is not None and _release_changed(last_state, state):
                    await app_state.connection_manager.broadcast(
                        {"type": "key_dates", "data": payload}
                    )
                last_state = state
                if any_hot_release(items):
                    sleep_seconds = ECON_HOT_POLL_SECONDS
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("econ calendar cycle failed")
        await asyncio.sleep(sleep_seconds)


def _release_state(items: list[dict[str, Any]]) -> dict[object, tuple[object, object]]:
    """Per-item (matched_title, actual) for every enriched key-date row."""
    state: dict[object, tuple[object, object]] = {}
    for item in items:
        release = item.get("release")
        if isinstance(release, dict):
            state[item.get("id")] = (release.get("matched_title"), release.get("actual"))
    return state


def _release_changed(
    before: dict[object, tuple[object, object]],
    after: dict[object, tuple[object, object]],
) -> bool:
    """True when the matched set changed or any actual printed (null→value)."""
    if {key: value[0] for key, value in before.items()} != {
        key: value[0] for key, value in after.items()
    }:
        return True
    return any(
        before[key][1] is None and value[1] is not None
        for key, value in after.items()
        if key in before
    )


async def _refresh_daily_history(app_state: Any) -> None:
    semaphore = asyncio.Semaphore(6)
    symbols = list(
        dict.fromkeys(asset.symbol for group in app_state.groups for asset in group.assets)
    )

    async def refresh(symbol: str) -> None:
        async with semaphore:
            await app_state.history_service.get_history(
                app_state.groups,
                symbol,
                interval="1d",
                range_="1y",
                force_refresh=True,
            )

    await asyncio.gather(*(refresh(symbol) for symbol in symbols))


# Cache a quotes snapshot only while its underlying daily bars are unchanged.
# Hold the grouped dict itself to keep identity valid across garbage collection.
_payload_cache: tuple[Any, int, dict[str, object]] | None = None
_payload_tasks: dict[tuple[int, int], tuple[Any, asyncio.Task[dict[str, object]]]] = {}
_payload_generation = 0


async def board_payload_async(app_state: Any, groups: Any, grouped: Any) -> dict[str, object]:
    global _payload_generation
    settings = getattr(app_state, "settings", None)
    path = getattr(settings, "database_path", None)
    revision = await asyncio.to_thread(db.bars_revision, path) if path is not None else 0
    if (
        _payload_cache is not None
        and _payload_cache[0] is grouped
        and _payload_cache[1] == revision
    ):
        return _payload_cache[2]

    key = (id(grouped), revision)
    in_flight = _payload_tasks.get(key)
    if in_flight is not None and in_flight[0] is grouped:
        task = in_flight[1]
    else:
        _payload_generation += 1
        task = asyncio.create_task(
            _build_and_cache_payload(app_state, groups, grouped, revision, _payload_generation)
        )
        _payload_tasks[key] = (grouped, task)
        task.add_done_callback(lambda finished: _discard_payload_task(key, grouped, finished))

    return await asyncio.shield(task)


async def _build_and_cache_payload(
    app_state: Any, groups: Any, grouped: Any, revision: int, generation: int
) -> dict[str, object]:
    global _payload_cache
    # build_board loads the full 1d bars table: keep that work off the event loop.
    payload = await asyncio.to_thread(_board_payload, app_state, groups, grouped)
    if generation == _payload_generation:
        _payload_cache = (grouped, revision, payload)
    return payload


def _discard_payload_task(
    key: tuple[int, int],
    grouped: Any,
    task: asyncio.Task[dict[str, object]],
) -> None:
    in_flight = _payload_tasks.get(key)
    if in_flight is not None and in_flight[0] is grouped and in_flight[1] is task:
        del _payload_tasks[key]


def _board_payload(app_state: Any, groups: Any, grouped: Any) -> dict[str, object]:
    hyperliquid = app_state.providers.get("hyperliquid")
    tape = hyperliquid.crypto_tape_cached() if isinstance(hyperliquid, HyperliquidProvider) else []
    crypto_breadth = crypto_breadth_metrics(tape)
    overview, summaries = app_state.daily_board_service.build_board(
        groups, grouped, crypto_breadth=crypto_breadth
    )
    payload = grouped_quotes_payload(groups, grouped, summaries=summaries)
    overview["crypto_breadth"] = crypto_breadth
    macro = macro_payload(grouped.get(MACRO_TAPE_GROUP_NAME, []))
    sofr_service = getattr(app_state, "sofr_service", None)
    if isinstance(sofr_service, SOFRService):
        sofr = sofr_service.snapshot()
        if sofr is not None:
            overview["sofr"] = sofr
        sofr_macro = sofr_service.macro_item()
        if sofr_macro is not None:
            macro.append(sofr_macro)
    payload["overview"] = overview
    payload["macro"] = macro
    payload["crypto_tape"] = tape
    payload["ui_version"] = UI_VERSION
    return payload


async def stop_task(task: asyncio.Task[None]) -> None:
    task.cancel()
    # Failed tasks have already reported their error through the done callback;
    # shutdown must still close the remaining loops and network clients.
    with suppress(asyncio.CancelledError, Exception):
        await task
