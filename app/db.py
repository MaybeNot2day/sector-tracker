from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterator, Mapping, Sequence
from contextlib import contextmanager
from dataclasses import replace
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from threading import Lock
from typing import Any, SupportsFloat, SupportsIndex, cast

from app.db_schema import initialize_schema
from app.models import AssetType, Bar, ProviderName, Quote, is_valid_bar
from app.services.key_dates import event_key, event_sort_key, event_time_slot

_initialized_paths: dict[Path, tuple[int, int]] = {}
_init_lock = Lock()


def init_db(path: Path) -> None:
    resolved = path.expanduser().resolve()
    identity: tuple[int, int] | None
    try:
        stat = resolved.stat()
        identity = (stat.st_dev, stat.st_ino)
    except FileNotFoundError:
        identity = None
    if identity is not None and _initialized_paths.get(resolved) == identity:
        return

    with _init_lock:
        try:
            stat = resolved.stat()
            identity = (stat.st_dev, stat.st_ino)
        except FileNotFoundError:
            identity = None
        if identity is not None and _initialized_paths.get(resolved) == identity:
            return
        _initialized_paths.pop(resolved, None)
        resolved.parent.mkdir(parents=True, exist_ok=True)
        with _connect(resolved) as conn:
            initialize_schema(conn)
        stat = resolved.stat()
        _initialized_paths[resolved] = (stat.st_dev, stat.st_ino)


def sync_hyperliquid_listings(
    path: Path,
    market_kind: str,
    listings: Mapping[str, str],
    observed_at: str,
) -> dict[str, int | bool]:
    """Persist one complete live universe and identify post-baseline listings."""
    if market_kind not in {"crypto", "xyz"}:
        raise ValueError(f"unsupported Hyperliquid market kind: {market_kind}")
    normalized = {
        str(symbol).strip().upper(): str(coin).strip()
        for symbol, coin in listings.items()
        if str(symbol).strip() and str(coin).strip()
    }
    if not normalized:
        return {"baseline": False, "added": 0, "deactivated": 0, "reactivated": 0}

    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            SELECT symbol, auto_added, is_active
            FROM hyperliquid_listings
            WHERE market_kind = ?
            """,
            (market_kind,),
        ).fetchall()
        existing = {
            str(row["symbol"]): (bool(row["auto_added"]), bool(row["is_active"])) for row in rows
        }
        baseline = not existing
        added = 0
        reactivated = 0
        for symbol, coin in sorted(normalized.items()):
            previous = existing.get(symbol)
            if previous is None:
                auto_added = int(not baseline)
                conn.execute(
                    """
                    INSERT INTO hyperliquid_listings (
                        market_kind, symbol, coin, first_seen_at, last_seen_at,
                        is_active, auto_added
                    ) VALUES (?, ?, ?, ?, ?, 1, ?)
                    """,
                    (market_kind, symbol, coin, observed_at, observed_at, auto_added),
                )
                added += auto_added
                continue
            was_auto_added, was_active = previous
            conn.execute(
                """
                UPDATE hyperliquid_listings
                SET coin = ?, last_seen_at = ?, is_active = 1
                WHERE market_kind = ? AND symbol = ?
                """,
                (coin, observed_at, market_kind, symbol),
            )
            if was_auto_added and not was_active:
                reactivated += 1

        missing = {
            symbol
            for symbol, (_, is_active) in existing.items()
            if is_active and symbol not in normalized
        }
        deactivated = sum(1 for symbol in missing if existing[symbol][0])
        conn.executemany(
            """
            UPDATE hyperliquid_listings
            SET is_active = 0
            WHERE market_kind = ? AND symbol = ?
            """,
            [(market_kind, symbol) for symbol in sorted(missing)],
        )
    return {
        "baseline": baseline,
        "added": added,
        "deactivated": deactivated,
        "reactivated": reactivated,
    }


def load_auto_hyperliquid_listings(path: Path) -> list[dict[str, object]]:
    """Active listings discovered after each dex's persisted first baseline."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            SELECT market_kind, symbol, coin, first_seen_at, last_seen_at
            FROM hyperliquid_listings
            WHERE auto_added = 1 AND is_active = 1
            ORDER BY first_seen_at DESC, market_kind, symbol
            """
        ).fetchall()
    return [
        {
            "market_kind": str(row["market_kind"]),
            "symbol": str(row["symbol"]),
            "coin": str(row["coin"]),
            "first_seen_at": str(row["first_seen_at"]),
            "last_seen_at": str(row["last_seen_at"]),
        }
        for row in rows
    ]


def save_sofr_observations(
    path: Path,
    rows: Sequence[Mapping[str, object]],
    fetched_at: str,
) -> None:
    if not rows:
        return
    init_db(path)
    with _connect(path) as conn:
        conn.executemany(
            """
            INSERT INTO sofr_history (
                effective_date, rate, percentile_1, percentile_25,
                percentile_75, percentile_99, volume_billions,
                revision_indicator, fetched_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(effective_date) DO UPDATE SET
                rate = excluded.rate,
                percentile_1 = excluded.percentile_1,
                percentile_25 = excluded.percentile_25,
                percentile_75 = excluded.percentile_75,
                percentile_99 = excluded.percentile_99,
                volume_billions = excluded.volume_billions,
                revision_indicator = excluded.revision_indicator,
                fetched_at = excluded.fetched_at
            """,
            [
                (
                    row["effective_date"],
                    row["rate"],
                    row.get("percentile_1"),
                    row.get("percentile_25"),
                    row.get("percentile_75"),
                    row.get("percentile_99"),
                    row.get("volume_billions"),
                    row.get("revision_indicator") or "",
                    fetched_at,
                )
                for row in rows
            ],
        )


def load_sofr_history(path: Path, *, limit: int = 90) -> list[dict[str, object]]:
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            SELECT effective_date, rate, percentile_1, percentile_25,
                   percentile_75, percentile_99, volume_billions,
                   revision_indicator, fetched_at
            FROM sofr_history
            ORDER BY effective_date DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [
        {
            "effective_date": str(row["effective_date"]),
            "rate": float(row["rate"]),
            "percentile_1": _optional_float(row["percentile_1"]),
            "percentile_25": _optional_float(row["percentile_25"]),
            "percentile_75": _optional_float(row["percentile_75"]),
            "percentile_99": _optional_float(row["percentile_99"]),
            "volume_billions": _optional_float(row["volume_billions"]),
            "revision_indicator": str(row["revision_indicator"]),
            "fetched_at": str(row["fetched_at"]),
        }
        for row in rows
    ]


def save_quotes(path: Path, quotes: Sequence[Quote]) -> None:
    if not quotes:
        return
    init_db(path)
    with _connect(path) as conn:
        conn.executemany(
            """
            INSERT INTO latest_quotes (
                symbol, asset_type, provider, last, previous_close, change_abs, change_pct,
                timestamp, is_stale, error, currency, display_last, display_previous_close,
                display_change_abs, display_change_pct, display_currency, volume, funding_rate,
                open_interest_usd
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(symbol) DO UPDATE SET
                asset_type = excluded.asset_type,
                provider = excluded.provider,
                last = excluded.last,
                previous_close = excluded.previous_close,
                change_abs = excluded.change_abs,
                change_pct = excluded.change_pct,
                timestamp = excluded.timestamp,
                is_stale = excluded.is_stale,
                error = excluded.error,
                currency = excluded.currency,
                display_last = excluded.display_last,
                display_previous_close = excluded.display_previous_close,
                display_change_abs = excluded.display_change_abs,
                display_change_pct = excluded.display_change_pct,
                display_currency = excluded.display_currency,
                volume = excluded.volume,
                funding_rate = excluded.funding_rate,
                open_interest_usd = excluded.open_interest_usd
            """,
            [
                (
                    quote.symbol,
                    quote.asset_type,
                    quote.provider,
                    quote.last,
                    quote.previous_close,
                    quote.change_abs,
                    quote.change_pct,
                    _to_iso(quote.timestamp),
                    int(quote.is_stale),
                    quote.error,
                    quote.currency,
                    quote.display_last,
                    quote.display_previous_close,
                    quote.display_change_abs,
                    quote.display_change_pct,
                    quote.display_currency,
                    quote.volume,
                    quote.funding_rate,
                    quote.open_interest_usd,
                )
                for quote in quotes
            ],
        )


def load_latest_quote(path: Path, symbol: str) -> Quote | None:
    init_db(path)
    with _connect(path) as conn:
        row = conn.execute(
            """
            SELECT symbol, asset_type, provider, last, previous_close, change_abs, change_pct,
                   timestamp, is_stale, error, currency, display_last, display_previous_close,
                   display_change_abs, display_change_pct, display_currency, volume,
                   funding_rate, open_interest_usd
            FROM latest_quotes
            WHERE symbol = ?
            """,
            (symbol.upper(),),
        ).fetchone()
    if row is None:
        return None
    return _quote_from_row(row)


def load_latest_quotes(path: Path, symbols: Sequence[str]) -> dict[str, Quote]:
    """Load cached quotes for normalized symbols in bounded batch queries."""
    normalized = sorted({symbol.upper() for symbol in symbols})
    if not normalized:
        return {}

    init_db(path)
    quotes: dict[str, Quote] = {}
    with _connect(path) as conn:
        for offset in range(0, len(normalized), 500):
            chunk = normalized[offset : offset + 500]
            placeholders = ", ".join("?" for _ in chunk)
            rows = conn.execute(
                f"""
                SELECT symbol, asset_type, provider, last, previous_close, change_abs,
                       change_pct, timestamp, is_stale, error, currency, display_last,
                       display_previous_close, display_change_abs, display_change_pct,
                       display_currency, volume, funding_rate, open_interest_usd
                FROM latest_quotes
                WHERE symbol IN ({placeholders})
                """,
                chunk,
            ).fetchall()
            for row in rows:
                quote = _quote_from_row(row)
                quotes[quote.symbol.upper()] = quote
    return quotes


def save_bars(
    path: Path,
    bars: Sequence[Bar],
    *,
    fetched_at: datetime | None = None,
    covered_start: datetime | None = None,
) -> int | None:
    if not bars:
        return None
    valid_bars = [bar for bar in bars if is_valid_bar(bar)]
    invalid_bars = [bar for bar in bars if not is_valid_bar(bar)]
    init_db(path)
    with _connect(path) as conn:
        if invalid_bars:
            conn.executemany(
                """
                INSERT INTO invalid_bars (
                    symbol, provider, interval, timestamp, open, high, low, close,
                    volume, quarantined_at, reason
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(symbol, provider, interval, timestamp) DO UPDATE SET
                    open = excluded.open,
                    high = excluded.high,
                    low = excluded.low,
                    close = excluded.close,
                    volume = excluded.volume,
                    quarantined_at = excluded.quarantined_at,
                    reason = excluded.reason
                """,
                [
                    (
                        bar.symbol,
                        bar.provider,
                        bar.interval,
                        _to_iso(bar.timestamp),
                        str(bar.open),
                        str(bar.high),
                        str(bar.low),
                        str(bar.close),
                        bar.volume,
                        _to_iso(datetime.now(UTC)),
                        "invalid_ohlc",
                    )
                    for bar in invalid_bars
                ],
            )
        if valid_bars:
            conn.executemany(
                """
                INSERT INTO bars (
                    symbol, provider, interval, timestamp, open, high, low, close, volume
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(symbol, provider, interval, timestamp) DO UPDATE SET
                    open = excluded.open,
                    high = excluded.high,
                    low = excluded.low,
                    close = excluded.close,
                    volume = excluded.volume
                WHERE bars.open IS NOT excluded.open
                   OR bars.high IS NOT excluded.high
                   OR bars.low IS NOT excluded.low
                   OR bars.close IS NOT excluded.close
                   OR bars.volume IS NOT excluded.volume
                """,
                [
                    (
                        bar.symbol,
                        bar.provider,
                        bar.interval,
                        _to_iso(bar.timestamp),
                        bar.open,
                        bar.high,
                        bar.low,
                        bar.close,
                        bar.volume,
                    )
                    for bar in valid_bars
                ],
            )
            conn.executemany(
                """
                DELETE FROM invalid_bars
                WHERE symbol = ? AND provider = ? AND interval = ? AND timestamp = ?
                """,
                [
                    (bar.symbol, bar.provider, bar.interval, _to_iso(bar.timestamp))
                    for bar in valid_bars
                ],
            )
            if fetched_at is not None:
                newest: dict[tuple[str, ProviderName, str], datetime] = {}
                for bar in valid_bars:
                    key = (bar.symbol, bar.provider, bar.interval)
                    stamp = _from_iso(_to_iso(bar.timestamp))
                    newest[key] = max(newest.get(key, stamp), stamp)
                covered_iso = _to_iso(covered_start) if covered_start is not None else None
                conn.executemany(
                    """
                    INSERT INTO bar_refreshes (
                        symbol, provider, interval, fetched_at, newest_timestamp, covered_start
                    ) VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(symbol, provider, interval) DO UPDATE SET
                        fetched_at = excluded.fetched_at,
                        newest_timestamp = excluded.newest_timestamp,
                        covered_start = CASE
                            WHEN bar_refreshes.covered_start IS NULL THEN excluded.covered_start
                            WHEN excluded.covered_start IS NULL THEN bar_refreshes.covered_start
                            WHEN excluded.covered_start < bar_refreshes.covered_start
                                THEN excluded.covered_start
                            ELSE bar_refreshes.covered_start
                        END
                    """,
                    [
                        (*key, _to_iso(fetched_at), _to_iso(stamp), covered_iso)
                        for key, stamp in newest.items()
                    ],
                )
        return int(conn.execute("SELECT revision FROM bars_state WHERE id = 1").fetchone()[0])


def load_bar_refreshes(
    path: Path, interval: str
) -> dict[tuple[str, ProviderName], tuple[datetime, datetime]]:
    """Successful fetch time and newest fetched candle start, separately."""
    coverage = load_bar_refresh_coverage(path, interval)
    return {key: (fetched_at, newest) for key, (fetched_at, newest, _start) in coverage.items()}


def load_bar_refresh_coverage(
    path: Path, interval: str
) -> dict[tuple[str, ProviderName], tuple[datetime, datetime, datetime | None]]:
    """Successful fetch time, newest candle start, and earliest covered range start."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            "SELECT symbol, provider, fetched_at, newest_timestamp, covered_start"
            " FROM bar_refreshes WHERE interval = ?",
            (interval,),
        ).fetchall()
    return {
        (str(row["symbol"]), cast(ProviderName, row["provider"])): (
            _from_iso(str(row["fetched_at"])),
            _from_iso(str(row["newest_timestamp"])),
            _from_iso(str(row["covered_start"])) if row["covered_start"] is not None else None,
        )
        for row in rows
    }


def load_bars(
    path: Path,
    symbol: str,
    interval: str,
    provider: ProviderName | None = None,
    *,
    limit: int | None = None,
) -> list[Bar]:
    init_db(path)
    params: list[object] = [symbol.upper(), interval]
    provider_clause = ""
    if provider:
        provider_clause = "AND provider = ?"
        params.append(provider)
    limit_clause = ""
    if limit is not None:
        limit_clause = "LIMIT ?"
        params.append(limit)
    with _connect(path) as conn:
        rows = conn.execute(
            f"""
            SELECT symbol, provider, interval, timestamp, open, high, low, close, volume
            FROM bars
            WHERE symbol = ? AND interval = ?
            {provider_clause}
            ORDER BY timestamp DESC
            {limit_clause}
            """,
            params,
        ).fetchall()
    return [_bar_from_row(row) for row in reversed(rows)]


def load_bars_by_symbol(
    path: Path,
    interval: str,
    *,
    limit_per_series: int = 400,
) -> dict[tuple[str, ProviderName], list[Bar]]:
    """Load the newest bars per symbol/provider, with each series ascending."""
    if limit_per_series <= 0:
        raise ValueError("limit_per_series must be positive")

    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            WITH ranked AS (
                SELECT symbol, provider, interval, timestamp, open, high, low, close, volume,
                       ROW_NUMBER() OVER (
                           PARTITION BY symbol, provider
                           ORDER BY timestamp DESC
                       ) AS series_row
                FROM bars
                WHERE interval = ?
            )
            SELECT symbol, provider, interval, timestamp, open, high, low, close, volume
            FROM ranked
            WHERE series_row <= ?
            ORDER BY symbol, provider, timestamp
            """,
            (interval, limit_per_series),
        ).fetchall()

    grouped: dict[tuple[str, ProviderName], list[Bar]] = {}
    for row in rows:
        bar = _bar_from_row(row)
        grouped.setdefault((bar.symbol, bar.provider), []).append(bar)
    return grouped


def bars_revision(path: Path, interval: str | None = None) -> int:
    """Read the transactional marker advanced by bar changes (optionally per interval)."""
    init_db(path)
    with _connect(path) as conn:
        if interval is None:
            row = conn.execute("SELECT revision FROM bars_state WHERE id = 1").fetchone()
            return int(row[0])
        epoch_row = conn.execute(
            "SELECT revision FROM bars_interval_revisions WHERE interval = '__epoch__'"
        ).fetchone()
        epoch = (
            int(epoch_row[0])
            if epoch_row is not None
            else int(conn.execute("SELECT revision FROM bars_state WHERE id = 1").fetchone()[0])
        )
        row = conn.execute(
            "SELECT revision FROM bars_interval_revisions WHERE interval = ?",
            (interval,),
        ).fetchone()
        return epoch + (int(row[0]) if row is not None else 0)


def newest_bar_timestamps(path: Path, interval: str) -> dict[str, datetime]:
    """Newest bar timestamp per symbol for one interval (any provider)."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            "SELECT symbol, MAX(timestamp) AS newest FROM bars WHERE interval = ? GROUP BY symbol",
            (interval,),
        ).fetchall()
    return {str(row["symbol"]): _from_iso(str(row["newest"])) for row in rows if row["newest"]}


def load_daily_close_tails(
    path: Path, symbols: Sequence[str], *, tail: int = 2
) -> dict[str, list[tuple[datetime, float]]]:
    """Newest `tail` (timestamp, close) pairs per symbol from 1d bars.

    Drives the Hyperliquid-first equity baseline ("last completed official
    session close") without materializing full bar series. When several
    providers store the same session, the venue feed wins; a provider's
    series is never mixed with another's inside one symbol's tail.
    """
    normalized = sorted({symbol.upper() for symbol in symbols})
    if not normalized:
        return {}

    init_db(path)
    tails: dict[str, list[tuple[datetime, str, float]]] = {}
    with _connect(path) as conn:
        for offset in range(0, len(normalized), 500):
            chunk = normalized[offset : offset + 500]
            placeholders = ", ".join("?" for _ in chunk)
            rows = conn.execute(
                f"""
                WITH ranked AS (
                    SELECT symbol, provider, timestamp, close,
                           ROW_NUMBER() OVER (
                               PARTITION BY symbol
                               ORDER BY timestamp DESC,
                                        CASE provider
                                            WHEN 'yahoo' THEN 0
                                            ELSE 1
                                        END
                           ) AS series_row
                    FROM bars
                    WHERE interval = '1d' AND symbol IN ({placeholders})
                )
                SELECT symbol, provider, timestamp, close
                FROM ranked
                WHERE series_row <= ?
                ORDER BY symbol, timestamp DESC
                """,
                (*chunk, tail + 1),
            ).fetchall()
            for row in rows:
                symbol = str(row["symbol"]).upper()
                existing = tails.setdefault(symbol, [])
                provider = str(row["provider"])
                if existing and existing[0][1] != provider:
                    # Only the freshest provider's series may contribute.
                    continue
                timestamp = _from_iso(str(row["timestamp"]))
                if any(entry[0].date() == timestamp.date() for entry in existing):
                    continue  # same session from a duplicate row
                existing.append((timestamp, provider, float(str(row["close"]))))
                if len(existing) > tail:
                    existing.pop()
    return {
        symbol: [(timestamp, close) for timestamp, _, close in reversed(entries)]
        for symbol, entries in tails.items()
    }


def save_board_snapshot(path: Path, snapshot_date: str, payload: dict[str, object]) -> None:
    """Upsert one condensed daily-board snapshot keyed by UTC date."""
    init_db(path)
    with _connect(path) as conn:
        conn.execute(
            """
            INSERT INTO board_snapshots (snapshot_date, created_at, payload)
            VALUES (?, ?, ?)
            ON CONFLICT(snapshot_date) DO UPDATE SET
                created_at = excluded.created_at,
                payload = excluded.payload
            """,
            (snapshot_date, _to_iso(datetime.now(UTC)), json.dumps(payload)),
        )


def load_board_snapshots(path: Path, limit: int) -> list[dict[str, object]]:
    """Snapshots for the most recent `limit` dates, oldest first."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            "SELECT snapshot_date, payload FROM board_snapshots"
            " ORDER BY snapshot_date DESC LIMIT ?",
            (limit,),
        ).fetchall()
    snapshots: list[dict[str, object]] = []
    for row in reversed(rows):
        try:
            payload = json.loads(str(row["payload"]))
        except ValueError:
            continue
        if isinstance(payload, dict):
            payload["date"] = str(row["snapshot_date"])
            snapshots.append(payload)
    return snapshots


def save_report(path: Path, *, slug: str, report_date: str, title: str, body: str) -> int:
    """Upsert one agent report into the archive (projections not applied)."""
    init_db(path)
    with _connect(path) as conn:
        report_id, _, _ = _save_report(
            conn,
            slug=slug,
            report_date=report_date,
            title=title,
            body=body,
        )
    return report_id


def _save_report(
    conn: sqlite3.Connection,
    *,
    slug: str,
    report_date: str,
    title: str,
    body: str,
) -> tuple[int, bool, bool]:
    """Upsert by (slug, date); returns (id, is_current, content_changed).

    Older-dated uploads (vault backfills, stale re-syncs) still land in the
    archive but must never drive projections — the fringe book and key dates
    follow only the newest brief per slug. Unchanged re-uploads must not
    replay projections either (otherwise an auto-stopped position reopens).
    """
    if not conn.in_transaction:
        conn.execute("BEGIN IMMEDIATE")
    existing = conn.execute(
        "SELECT id, title, body FROM reports WHERE slug = ? AND report_date = ?",
        (slug, report_date),
    ).fetchone()
    changed = (
        existing is None
        or str(existing["title"]) != title
        or str(existing["body"]) != body
    )
    if existing is None:
        updated_at = _to_iso(datetime.now(UTC))
        row = conn.execute(
            """
            INSERT INTO reports (slug, report_date, title, body, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            RETURNING id
            """,
            (slug, report_date, title, body, updated_at, updated_at),
        ).fetchone()
        report_id = int(row["id"])
    elif changed:
        updated_at = _to_iso(datetime.now(UTC))
        conn.execute(
            """
            UPDATE reports
            SET title = ?, body = ?, updated_at = ?
            WHERE id = ?
            """,
            (title, body, updated_at, int(existing["id"])),
        )
        report_id = int(existing["id"])
    else:
        report_id = int(existing["id"])
    # Determine projection ownership only after the write transaction starts.
    # Concurrent ingests now serialize on BEGIN IMMEDIATE, so an older brief
    # can never race a newer one and overwrite its Fringe/key-date projections.
    latest = conn.execute(
        "SELECT MAX(report_date) AS report_date FROM reports WHERE slug = ?",
        (slug,),
    ).fetchone()
    current = report_date == str(latest["report_date"])
    # Prior days are retained: the report library pages back through history
    # and deep-links briefs by id, so a slug's archive must stay readable.
    return report_id, current, changed


def ingest_report(
    path: Path,
    *,
    slug: str,
    report_date: str,
    title: str,
    body: str,
    events: Sequence[tuple[str, str | None, str, str]],
    fringe_actions: Sequence[
        tuple[str, str, str, str, str | None, str | None, float | None, str | None]
    ]
    | None,
) -> int:
    """Persist a report and every derived projection in one transaction."""
    init_db(path)
    with _connect(path) as conn:
        report_id, current, changed = _save_report(
            conn,
            slug=slug,
            report_date=report_date,
            title=title,
            body=body,
        )
        if not current or not changed:
            # Archived backfill or idempotent repeat: projections stay intact.
            return report_id
        _replace_key_dates(conn, slug=slug, events=events)
        if fringe_actions is not None:
            _apply_fringe_actions(
                conn,
                slug=slug,
                report_date=report_date,
                actions=fringe_actions,
            )
        return report_id


def load_reports(
    path: Path,
    limit: int,
    *,
    offset: int = 0,
    slug: str | None = None,
    before: tuple[str, str, int] | None = None,
) -> dict[str, object]:
    """One library page: metadata + preview newest first, plus filter facets.

    Cursor pages are stable while new reports land; offset remains available
    for API compatibility but the dashboard uses ``before``.
    """
    init_db(path)
    conditions: list[str] = []
    args: list[object] = []
    if slug:
        conditions.append("slug = ?")
        args.append(slug)
    if before is not None:
        before_date, before_created_at, before_id = before
        conditions.append(
            "(report_date < ?"
            " OR (report_date = ? AND created_at < ?)"
            " OR (report_date = ? AND created_at = ? AND id < ?))"
        )
        args.extend(
            (
                before_date,
                before_date,
                before_created_at,
                before_date,
                before_created_at,
                before_id,
            )
        )
    where = f" WHERE {' AND '.join(conditions)}" if conditions else ""
    with _connect(path) as conn:
        rows = conn.execute(
            "SELECT id, slug, report_date, title, substr(body, 1, 16384) AS body,"
            f" created_at, updated_at FROM reports{where}"
            " ORDER BY report_date DESC, created_at DESC, id DESC LIMIT ? OFFSET ?",
            (*args, limit + 1, offset),
        ).fetchall()
        facets = conn.execute(
            """
            SELECT slug, title FROM reports GROUP BY slug
            HAVING report_date = MAX(report_date) ORDER BY slug
            """
        ).fetchall()
        revision = conn.execute(
            "SELECT MAX(updated_at) AS updated_at FROM reports"
            + (" WHERE slug = ?" if slug else ""),
            (slug,) if slug else (),
        ).fetchone()
    page_rows = rows[:limit]
    cursor_row = page_rows[-1] if len(rows) > limit and page_rows else None
    return {
        "reports": [
            {
                "id": int(row["id"]),
                "slug": str(row["slug"]),
                "date": str(row["report_date"]),
                "title": str(row["title"]),
                "created_at": str(row["created_at"]),
                "updated_at": str(row["updated_at"]),
                "preview": _report_preview(str(row["body"])),
            }
            for row in page_rows
        ],
        "has_more": len(rows) > limit,
        "latest_update": (
            str(revision["updated_at"])
            if revision is not None and revision["updated_at"] is not None
            else None
        ),
        "next_cursor": (
            {
                "date": str(cursor_row["report_date"]),
                "created_at": str(cursor_row["created_at"]),
                "id": int(cursor_row["id"]),
            }
            if cursor_row is not None
            else None
        ),
        "filters": [{"slug": str(row["slug"]), "title": str(row["title"])} for row in facets],
    }


def load_report(path: Path, report_id: int) -> dict[str, object] | None:
    init_db(path)
    with _connect(path) as conn:
        row = conn.execute(
            "SELECT id, slug, report_date, title, body, created_at, updated_at"
            " FROM reports WHERE id = ?",
            (report_id,),
        ).fetchone()
    if row is None:
        return None
    return {
        "id": int(row["id"]),
        "slug": str(row["slug"]),
        "date": str(row["report_date"]),
        "title": str(row["title"]),
        "created_at": str(row["created_at"]),
        "updated_at": str(row["updated_at"]),
        "body": str(row["body"]),
    }


def delete_report(path: Path, report_id: int) -> bool:
    """Remove one report; only the current slug owner may clear projections."""
    init_db(path)
    with _connect(path) as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT slug, report_date FROM reports WHERE id = ?", (report_id,)
        ).fetchone()
        if row is None:
            return False
        slug = str(row["slug"])
        latest = conn.execute(
            "SELECT MAX(report_date) AS report_date FROM reports WHERE slug = ?",
            (slug,),
        ).fetchone()
        if latest is not None and str(row["report_date"]) == str(latest["report_date"]):
            conn.execute("DELETE FROM key_date_sources WHERE source_slug = ?", (slug,))
            _rebuild_key_dates(conn)
        conn.execute("DELETE FROM reports WHERE id = ?", (report_id,))
        return True


def replace_key_dates(
    path: Path, *, slug: str, events: Sequence[tuple[str, str | None, str, str]]
) -> int:
    """Mirror one report's calendar attribution without losing shared events."""
    init_db(path)
    with _connect(path) as conn:
        _replace_key_dates(conn, slug=slug, events=events)
    return len(events)


def _replace_key_dates(
    conn: sqlite3.Connection,
    *,
    slug: str,
    events: Sequence[tuple[str, str | None, str, str]],
) -> None:
    now = _to_iso(datetime.now(UTC))
    conn.execute("DELETE FROM key_date_sources WHERE source_slug = ?", (slug,))
    conn.executemany(
        """
        INSERT INTO key_date_sources (
            source_slug, event_date, event_time, title, category, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(source_slug, event_date, title) DO UPDATE SET
            event_time = excluded.event_time,
            category = excluded.category,
            created_at = excluded.created_at
        """,
        [(slug, date, time, title, category, now) for date, time, title, category in events],
    )
    _rebuild_key_dates(conn)


def _rebuild_key_dates(conn: sqlite3.Connection) -> None:
    """Project all source attributions into one calendar row per event.

    Two briefs often name one print differently ("US Chicago PMI (Oct)" vs
    "Chicago PMI"); rows sharing a date, clock slot and normalized event key
    collapse, and the latest report (newest created_at, then slug) wins.
    """
    sources = conn.execute(
        """
        SELECT source_slug, event_date, event_time, title, category, created_at
        FROM key_date_sources
        ORDER BY created_at DESC, source_slug DESC
        """
    ).fetchall()
    winners: dict[tuple[str, str], sqlite3.Row] = {}
    claimed: set[tuple[str, str | None, str]] = set()
    for row in sources:
        event_date, title = str(row["event_date"]), str(row["title"])
        time_text = row["event_time"]
        slot = (event_date, event_time_slot(event_date, time_text), event_key(title))
        if (event_date, title) in winners or slot in claimed:
            continue
        winners[(event_date, title)] = row
        claimed.add(slot)
    existing = conn.execute("SELECT event_date, title FROM key_dates").fetchall()
    conn.executemany(
        "DELETE FROM key_dates WHERE event_date = ? AND title = ?",
        [
            (row["event_date"], row["title"])
            for row in existing
            if (str(row["event_date"]), str(row["title"])) not in winners
        ],
    )
    conn.executemany(
        """
        INSERT INTO key_dates (
            event_date, event_time, title, category, source_slug, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(event_date, title) DO UPDATE SET
            event_time = excluded.event_time,
            category = excluded.category,
            source_slug = excluded.source_slug,
            created_at = excluded.created_at
        """,
        [
            (
                row["event_date"],
                row["event_time"],
                row["title"],
                row["category"],
                row["source_slug"],
                row["created_at"],
            )
            for row in winners.values()
        ],
    )


def load_key_dates(path: Path, *, start: str, end: str, limit: int) -> list[dict[str, object]]:
    """Events with start <= date <= end, soonest first by parsed clock time;
    untimed rows trail within a day (all-day items like unlocks)."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            SELECT id, event_date, event_time, title, category, source_slug
            FROM key_dates
            WHERE event_date >= ? AND event_date <= ?
            """,
            (start, end),
        ).fetchall()
    # Text order would put "10:00 ET" before "8:30 ET"; sort on parsed time.
    rows = sorted(
        rows,
        key=lambda row: (
            event_sort_key(str(row["event_date"]), row["event_time"]),
            str(row["title"]),
        ),
    )[:limit]
    return [
        {
            "id": int(row["id"]),
            "date": str(row["event_date"]),
            "time": str(row["event_time"]) if row["event_time"] is not None else None,
            "title": str(row["title"]),
            "category": str(row["category"]),
            "source_slug": str(row["source_slug"]),
        }
        for row in rows
    ]


# --- Fringe Corner ideas ledger -------------------------------------------


def apply_fringe_actions(
    path: Path,
    *,
    slug: str,
    report_date: str,
    actions: Sequence[tuple[str, str, str, str, str | None, str | None, float | None, str | None]],
) -> dict[str, int]:
    """Replay one report's fringe actions against the accruing ideas ledger."""
    init_db(path)
    with _connect(path) as conn:
        return _apply_fringe_actions(
            conn,
            slug=slug,
            report_date=report_date,
            actions=actions,
        )


def _apply_fringe_actions(
    conn: sqlite3.Connection,
    *,
    slug: str,
    report_date: str,
    actions: Sequence[tuple[str, str, str, str, str | None, str | None, float | None, str | None]],
) -> dict[str, int]:
    now = _to_iso(datetime.now(UTC))
    counts = {"opened": 0, "updated": 0, "closed": 0, "removed": 0}
    mentioned: set[tuple[str, str]] = set()
    for action, ticker, direction, text, horizon, target, confidence, stop in actions:
        mentioned.add((ticker, direction))
        row = conn.execute(
            "SELECT id FROM fringe_ideas WHERE ticker = ? AND direction = ? AND status = 'open'",
            (ticker, direction),
        ).fetchone()
        if action == "close":
            if row is None:
                continue
            conn.execute(
                """
                UPDATE fringe_ideas
                SET status = 'closed', closed_date = ?, close_reason = ?,
                    last_mentioned = ?, updated_at = ?
                WHERE id = ?
                """,
                (report_date, text, report_date, now, int(row["id"])),
            )
            counts["closed"] += 1
        elif row is not None:
            # OPEN replaces optional terms; HOLD preserves omitted ones.
            restate = "?" if action == "open" else "COALESCE(?, {})"
            horizon_sql = restate.format("horizon")
            target_sql = restate.format("target")
            confidence_sql = restate.format("confidence")
            stop_sql = restate.format("stop")
            conn.execute(
                f"""
                UPDATE fringe_ideas
                SET thesis = ?, horizon = {horizon_sql}, target = {target_sql},
                    confidence = {confidence_sql}, stop = {stop_sql},
                    last_mentioned = ?, updated_at = ?
                WHERE id = ?
                """,
                (text, horizon, target, confidence, stop, report_date, now, int(row["id"])),
            )
            counts["updated"] += 1
        elif action == "open":
            already_closed = conn.execute(
                "SELECT 1 FROM fringe_ideas"
                " WHERE source_slug = ? AND opened_date = ?"
                " AND ticker = ? AND direction = ? AND status = 'closed' LIMIT 1",
                (slug, report_date, ticker, direction),
            ).fetchone()
            if already_closed is not None:
                continue
            conn.execute(
                """
                INSERT INTO fringe_ideas (
                    ticker, direction, thesis, horizon, target, confidence,
                    stop, status, opened_date, last_mentioned, source_slug,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?)
                """,
                (
                    ticker,
                    direction,
                    text,
                    horizon,
                    target,
                    confidence,
                    stop,
                    report_date,
                    report_date,
                    slug,
                    now,
                    now,
                ),
            )
            counts["opened"] += 1

    # Same-day re-runs authoritatively retract ideas they opened that day.
    rows = conn.execute(
        "SELECT id, ticker, direction FROM fringe_ideas"
        " WHERE source_slug = ? AND opened_date = ? AND status = 'open'",
        (slug, report_date),
    ).fetchall()
    orphaned = [
        (int(row["id"]),)
        for row in rows
        if (str(row["ticker"]), str(row["direction"])) not in mentioned
    ]
    conn.executemany("DELETE FROM fringe_ideas WHERE id = ?", orphaned)
    counts["removed"] = len(orphaned)
    return counts


def fringe_ticker_exists(path: Path, ticker: str) -> bool:
    """Whether a symbol belongs to the accrued Fringe ledger."""
    init_db(path)
    with _connect(path) as conn:
        row = conn.execute(
            "SELECT 1 FROM fringe_ideas WHERE ticker = ? LIMIT 1",
            (ticker.upper(),),
        ).fetchone()
    return row is not None


def load_fringe_asset_identity(path: Path, ticker: str) -> tuple[ProviderName, AssetType] | None:
    """Most recently pinned (provider, asset_type) for a ticker in Fringe."""
    init_db(path)
    with _connect(path) as conn:
        row = conn.execute(
            """
            SELECT provider, asset_type
            FROM fringe_ideas
            WHERE ticker = ? AND provider IS NOT NULL AND asset_type IS NOT NULL
            ORDER BY id DESC
            LIMIT 1
            """,
            (ticker.upper(),),
        ).fetchone()
    if row is None:
        return None
    return cast(ProviderName, str(row["provider"])), cast(AssetType, str(row["asset_type"]))


def load_fringe_ideas(
    path: Path, *, status: str, limit: int | None = None
) -> list[dict[str, object]]:
    """Ledger rows for one status: open ideas oldest first (stable panel
    order), closed ideas newest close first (recent history)."""
    init_db(path)
    order = "closed_date DESC, id DESC" if status == "closed" else "opened_date, id"
    params: list[object] = [status]
    limit_clause = ""
    if limit is not None:
        limit_clause = "LIMIT ?"
        params.append(limit)
    with _connect(path) as conn:
        rows = conn.execute(
            f"""
            SELECT id, ticker, direction, thesis, horizon, target, confidence,
                   stop, size_notional, status, opened_date, closed_date,
                   close_reason, entry_price, exit_price, mae_pct, mfe_pct,
                   provider, asset_type, last_mentioned, source_slug
            FROM fringe_ideas
            WHERE status = ?
            ORDER BY {order}
            {limit_clause}
            """,
            params,
        ).fetchall()
    return [
        {
            "id": int(row["id"]),
            "ticker": str(row["ticker"]),
            "direction": str(row["direction"]),
            "thesis": str(row["thesis"]),
            "horizon": str(row["horizon"]) if row["horizon"] is not None else None,
            "target": str(row["target"]) if row["target"] is not None else None,
            "confidence": _optional_float(row["confidence"]),
            "stop": str(row["stop"]) if row["stop"] is not None else None,
            "size_notional": _optional_float(row["size_notional"]),
            "status": str(row["status"]),
            "opened_date": str(row["opened_date"]),
            "closed_date": str(row["closed_date"]) if row["closed_date"] is not None else None,
            "close_reason": str(row["close_reason"]) if row["close_reason"] is not None else None,
            "entry_price": _optional_float(row["entry_price"]),
            "exit_price": _optional_float(row["exit_price"]),
            "mae_pct": _optional_float(row["mae_pct"]),
            "mfe_pct": _optional_float(row["mfe_pct"]),
            "provider": str(row["provider"]) if row["provider"] is not None else None,
            "asset_type": str(row["asset_type"]) if row["asset_type"] is not None else None,
            "last_mentioned": str(row["last_mentioned"]),
            "source_slug": str(row["source_slug"]),
        }
        for row in rows
    ]


def upsert_fringe_equity(
    path: Path,
    *,
    date_text: str,
    equity: float,
    realized_usd: float,
    unrealized_usd: float,
    invested_notional: float,
    open_count: int,
) -> None:
    """One mark-to-market equity point per day; same-day builds converge to
    the latest mark, so the stored row ends the day as the EOD snapshot."""
    init_db(path)
    with _connect(path) as conn:
        conn.execute(
            """
            INSERT INTO fringe_equity_history (
                date, equity, realized_usd, unrealized_usd,
                invested_notional, open_count, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(date) DO UPDATE SET
                equity = excluded.equity,
                realized_usd = excluded.realized_usd,
                unrealized_usd = excluded.unrealized_usd,
                invested_notional = excluded.invested_notional,
                open_count = excluded.open_count,
                updated_at = excluded.updated_at
            """,
            (
                date_text,
                equity,
                realized_usd,
                unrealized_usd,
                invested_notional,
                open_count,
                _to_iso(datetime.now(UTC)),
            ),
        )


def load_fringe_equity(path: Path) -> list[dict[str, object]]:
    """Stored daily equity marks, oldest first."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            "SELECT date, equity, realized_usd, unrealized_usd,"
            " invested_notional, open_count"
            " FROM fringe_equity_history ORDER BY date"
        ).fetchall()
    return [
        {
            "date": str(row["date"]),
            "equity": float(row["equity"]),
            "realized_usd": float(row["realized_usd"]),
            "unrealized_usd": float(row["unrealized_usd"]),
            "invested_notional": float(row["invested_notional"]),
            "open_count": int(row["open_count"]),
        }
        for row in rows
    ]


def set_fringe_sizes(path: Path, *, sizes: Sequence[tuple[int, float]]) -> None:
    """Persist notionals computed at entry stamp; a size is written once."""
    if not sizes:
        return
    init_db(path)
    now = _to_iso(datetime.now(UTC))
    with _connect(path) as conn:
        conn.executemany(
            "UPDATE fringe_ideas SET size_notional = ?, updated_at = ?"
            " WHERE id = ? AND size_notional IS NULL",
            [(notional, now, idea_id) for idea_id, notional in sizes],
        )


def close_fringe_idea(
    path: Path, *, idea_id: int, exit_price: float, closed_date: str, reason: str
) -> bool:
    """Close one open idea at a known mark — the intraday auto-stop path.

    Mirrors a report CLOSE (status, dates, reason) but stamps the exit price
    immediately: the caller just marked the ticker, no lazy re-stamp needed.
    """
    init_db(path)
    now = _to_iso(datetime.now(UTC))
    with _connect(path) as conn:
        cursor = conn.execute(
            """
            UPDATE fringe_ideas
            SET status = 'closed', closed_date = ?, close_reason = ?,
                exit_price = ?, last_mentioned = ?, updated_at = ?
            WHERE id = ? AND status = 'open'
            """,
            (closed_date, reason, exit_price, closed_date, now, idea_id),
        )
    return cursor.rowcount > 0


def snapshot_database(path: Path, destination: Path) -> None:
    """Consistent point-in-time copy for off-box backups (VACUUM INTO).

    VACUUM INTO writes a compact, transactionally consistent database file
    even while other connections keep reading and writing the source.
    """
    init_db(path)
    conn = sqlite3.connect(path.expanduser(), timeout=30)
    try:
        conn.execute("VACUUM INTO ?", (str(destination),))
    finally:
        conn.close()


def latest_fringe_mention(path: Path) -> str | None:
    """Newest report date that fed the book; open ideas older than this
    were not refreshed by the latest report (the UI's `stale` flag)."""
    init_db(path)
    with _connect(path) as conn:
        row = conn.execute("SELECT MAX(last_mentioned) AS latest FROM fringe_ideas").fetchone()
    return str(row["latest"]) if row and row["latest"] is not None else None


def stamp_fringe_prices(
    path: Path,
    *,
    entries: Sequence[tuple[int, float]] = (),
    exits: Sequence[tuple[int, float]] = (),
    identities: Sequence[tuple[int, str, str]] = (),
) -> None:
    """Fill missing entry/exit prices and pin market identity by idea id.

    The IS NULL / COALESCE guards make lazy re-stamping safe to call repeatedly
    without overwriting an earlier fill or switching a position's market.
    """
    if not entries and not exits and not identities:
        return
    init_db(path)
    now = _to_iso(datetime.now(UTC))
    with _connect(path) as conn:
        conn.executemany(
            "UPDATE fringe_ideas SET entry_price = ?, updated_at = ?"
            " WHERE id = ? AND entry_price IS NULL",
            [(price, now, idea_id) for idea_id, price in entries],
        )
        conn.executemany(
            "UPDATE fringe_ideas SET exit_price = ?, updated_at = ?"
            " WHERE id = ? AND exit_price IS NULL",
            [(price, now, idea_id) for idea_id, price in exits],
        )
        conn.executemany(
            "UPDATE fringe_ideas SET provider = COALESCE(provider, ?),"
            " asset_type = COALESCE(asset_type, ?), updated_at = ?"
            " WHERE id = ?",
            [(provider, asset_type, now, idea_id) for idea_id, provider, asset_type in identities],
        )


def fringe_excursions(
    path: Path,
    *,
    symbol: str,
    direction: str,
    entry_price: float,
    opened_date: str,
    closed_date: str,
) -> tuple[float | None, float | None]:
    """Max adverse/favorable excursion (%) over the holding window.

    Computed from cached daily bars: MAE is the worst mark against the
    position, MFE the best mark in its favor, both signed in the trade's
    direction. (None, None) when the symbol has no cached daily bars —
    excursions are analytical, never a gate.
    """
    init_db(path)
    try:
        end = date.fromisoformat(closed_date) + timedelta(days=1)
    except ValueError:
        return None, None
    with _connect(path) as conn:
        row = conn.execute(
            """
            WITH windowed AS (
                SELECT provider, timestamp, low, high
                FROM bars
                WHERE symbol = ? AND interval = '1d'
                  AND timestamp >= ? AND timestamp < ?
            )
            SELECT MIN(low), MAX(high)
            FROM windowed
            WHERE provider = (
                SELECT provider
                FROM windowed
                GROUP BY provider
                ORDER BY COUNT(*) DESC, MAX(timestamp) DESC, provider
                LIMIT 1
            )
            """,
            (symbol, opened_date, end.isoformat()),
        ).fetchone()
    if row is None or row[0] is None or row[1] is None or entry_price <= 0:
        return None, None
    low, high = float(row[0]), float(row[1])
    if direction == "short":
        mae = -(high / entry_price - 1.0) * 100.0
        mfe = -(low / entry_price - 1.0) * 100.0
    else:
        mae = (low / entry_price - 1.0) * 100.0
        mfe = (high / entry_price - 1.0) * 100.0
    return round(mae, 2), round(mfe, 2)


def set_fringe_excursions(
    path: Path, rows: Sequence[tuple[int, float | None, float | None]]
) -> None:
    """Persist computed MAE/MFE per closed idea; written once per row."""
    if not rows:
        return
    init_db(path)
    with _connect(path) as conn:
        conn.executemany(
            "UPDATE fringe_ideas SET mae_pct = ?, mfe_pct = ? WHERE id = ? AND mae_pct IS NULL",
            [(mae, mfe, idea_id) for idea_id, mae, mfe in rows],
        )


# --- crypto ETF flow history ----------------------------------------------


def upsert_etf_flow_history(path: Path, rows: Sequence[tuple[str, str, float]]) -> None:
    """Accrue (asset, date, flow_usd) rows; a re-fetch updates in place.

    Farside serves only a ~20-day window, so this table is what gives the
    market-context digest flow history beyond the scrape horizon.
    """
    if not rows:
        return
    init_db(path)
    with _connect(path) as conn:
        conn.executemany(
            """
            INSERT INTO etf_flow_history (asset, flow_date, flow)
            VALUES (?, ?, ?)
            ON CONFLICT(asset, flow_date) DO UPDATE SET flow = excluded.flow
            """,
            rows,
        )


def load_etf_flow_history(path: Path, *, start: str) -> dict[str, list[dict[str, object]]]:
    """Per-asset daily flows from `start` onward, ascending by date."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            "SELECT asset, flow_date, flow FROM etf_flow_history"
            " WHERE flow_date >= ? ORDER BY asset, flow_date",
            (start,),
        ).fetchall()
    grouped: dict[str, list[dict[str, object]]] = {}
    for row in rows:
        grouped.setdefault(str(row["asset"]), []).append(
            {"date": str(row["flow_date"]), "flow": float(row["flow"])}
        )
    return grouped


# --- AI model pricing and usage-weighted index ---------------------------


def save_ai_model_snapshots(
    path: Path,
    snapshot_date: str,
    models: Sequence[dict[str, object]],
) -> None:
    """Persist one point-in-time price row per normalized model."""
    if not models:
        return
    init_db(path)
    fetched_at = datetime.now(UTC).isoformat()
    rows = [
        (
            snapshot_date,
            str(model["id"]),
            str(model["provider"]),
            str(model["name"]),
            float(cast(float, model["input_price_per_million"])),
            float(cast(float, model["output_price_per_million"])),
            model.get("cache_read_price_per_million"),
            float(cast(float, model["blended_price_per_million"])),
            model.get("context_length"),
            int(bool(model["is_open_weight"])),
            fetched_at,
        )
        for model in models
    ]
    with _connect(path) as conn:
        conn.executemany(
            """
            INSERT INTO ai_model_snapshots (
                snapshot_date, model_id, provider, name,
                input_price_per_million, output_price_per_million,
                cache_read_price_per_million, blended_price_per_million,
                context_length, is_open_weight, fetched_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(snapshot_date, model_id) DO UPDATE SET
                provider = excluded.provider,
                name = excluded.name,
                input_price_per_million = excluded.input_price_per_million,
                output_price_per_million = excluded.output_price_per_million,
                cache_read_price_per_million = excluded.cache_read_price_per_million,
                blended_price_per_million = excluded.blended_price_per_million,
                context_length = excluded.context_length,
                is_open_weight = excluded.is_open_weight,
                fetched_at = excluded.fetched_at
            """,
            rows,
        )


def save_ai_token_index_points(
    path: Path,
    points: Sequence[dict[str, object]],
) -> None:
    """Upsert daily OpenRouter usage-weighted price-index observations.

    A stored day is only replaced by an observation covering at least as many
    models and tokens: a later, thinner rebuild of the same day must never
    overwrite the complete point.
    """
    if not points:
        return
    init_db(path)
    fetched_at = datetime.now(UTC).isoformat()
    rows = [
        (
            str(point["date"]),
            float(cast(float, point["index_price"])),
            point.get("open_price"),
            point.get("proprietary_price"),
            point.get("frontier_price"),
            point.get("china_price"),
            int(cast(int, point["total_tokens"])),
            int(cast(int, point["priced_tokens"])),
            float(cast(float, point["coverage_pct"])),
            float(cast(float, point["open_share_pct"])),
            int(cast(int, point["model_count"])),
            fetched_at,
        )
        for point in points
    ]
    with _connect(path) as conn:
        conn.executemany(
            """
            INSERT INTO ai_token_index (
                index_date, index_price, open_price, proprietary_price,
                frontier_price, china_price, total_tokens, priced_tokens,
                coverage_pct, open_share_pct, model_count, fetched_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(index_date) DO UPDATE SET
                index_price = excluded.index_price,
                open_price = excluded.open_price,
                proprietary_price = excluded.proprietary_price,
                frontier_price = excluded.frontier_price,
                china_price = excluded.china_price,
                total_tokens = excluded.total_tokens,
                priced_tokens = excluded.priced_tokens,
                coverage_pct = excluded.coverage_pct,
                open_share_pct = excluded.open_share_pct,
                model_count = excluded.model_count,
                fetched_at = excluded.fetched_at
            WHERE excluded.model_count >= ai_token_index.model_count
                AND excluded.total_tokens >= ai_token_index.total_tokens
            """,
            rows,
        )


def load_ai_token_index_points(path: Path, limit: int) -> list[dict[str, object]]:
    """Load the newest daily index observations in ascending date order."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            SELECT index_date, index_price, open_price, proprietary_price,
                   frontier_price, china_price, total_tokens, priced_tokens,
                   coverage_pct, open_share_pct, model_count
            FROM ai_token_index
            ORDER BY index_date DESC
            LIMIT ?
            """,
            (max(1, limit),),
        ).fetchall()
    return [
        {
            "date": str(row["index_date"]),
            "index_price": float(row["index_price"]),
            "open_price": _optional_float(row["open_price"]),
            "proprietary_price": _optional_float(row["proprietary_price"]),
            "frontier_price": _optional_float(row["frontier_price"]),
            "china_price": _optional_float(row["china_price"]),
            "total_tokens": int(row["total_tokens"]),
            "priced_tokens": int(row["priced_tokens"]),
            "coverage_pct": float(row["coverage_pct"]),
            "open_share_pct": float(row["open_share_pct"]),
            "model_count": int(row["model_count"]),
        }
        for row in reversed(rows)
    ]


def save_ai_capex_history(
    path: Path,
    rows: Sequence[dict[str, object]],
) -> None:
    """Accrue reported quarterly capex and revenue observations."""
    if not rows:
        return
    init_db(path)
    fetched_at = datetime.now(UTC).isoformat()
    values = [
        (
            str(row["symbol"]),
            str(row["period_end"]),
            float(cast(float, row["capex"])),
            row.get("revenue"),
            fetched_at,
        )
        for row in rows
    ]
    with _connect(path) as conn:
        conn.executemany(
            """
            INSERT INTO ai_capex_history (
                symbol, period_end, capex, revenue, fetched_at
            ) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(symbol, period_end) DO UPDATE SET
                capex = excluded.capex,
                revenue = excluded.revenue,
                fetched_at = excluded.fetched_at
            """,
            values,
        )


def load_ai_capex_history(path: Path) -> dict[str, list[dict[str, object]]]:
    """Load persisted quarterly capex series, oldest first per company."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            SELECT symbol, period_end, capex, revenue
            FROM ai_capex_history
            ORDER BY symbol, period_end
            """
        ).fetchall()
    grouped: dict[str, list[dict[str, object]]] = {}
    for row in rows:
        grouped.setdefault(str(row["symbol"]), []).append(
            {
                "period_end": str(row["period_end"]),
                "capex": float(row["capex"]),
                "revenue": _optional_float(row["revenue"]),
            }
        )
    return grouped


def save_neocloud_financials(path: Path, rows: Sequence[dict[str, object]]) -> None:
    """Upsert derived SEC XBRL metrics; restatements replace earlier values."""
    if not rows:
        return
    init_db(path)
    fetched_at = datetime.now(UTC).isoformat()
    values = [
        (
            str(row["company"]),
            str(row["period_end"]),
            str(row["metric"]),
            float(cast(float, row["value"])),
            fetched_at,
        )
        for row in rows
    ]
    with _connect(path) as conn:
        conn.executemany(
            """
            INSERT INTO neocloud_financials (company, period_end, metric, value, fetched_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(company, period_end, metric) DO UPDATE SET
                value = excluded.value,
                fetched_at = excluded.fetched_at
            """,
            values,
        )


def load_neocloud_financials(path: Path) -> dict[str, list[dict[str, object]]]:
    """Load persisted neocloud metrics grouped by company, oldest period first."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            SELECT company, period_end, metric, value
            FROM neocloud_financials
            ORDER BY company, period_end, metric
            """
        ).fetchall()
    grouped: dict[str, list[dict[str, object]]] = {}
    for row in rows:
        grouped.setdefault(str(row["company"]), []).append(
            {
                "period_end": str(row["period_end"]),
                "metric": str(row["metric"]),
                "value": float(row["value"]),
            }
        )
    return grouped


def save_neocloud_filings(
    path: Path,
    rows: Sequence[dict[str, object]],
    *,
    parser_version: int,
) -> None:
    """Record reviewed SEC filings; kind NULL marks a filing that is not a deal."""
    if not rows:
        return
    init_db(path)
    fetched_at = datetime.now(UTC).isoformat()
    values = []
    for row in rows:
        secured = row.get("secured")
        collateral = cast(Sequence[str], row.get("collateral") or ())
        tranches = row.get("tranches")
        values.append(
            (
                str(row["accession"]),
                str(row["company"]),
                str(row["form"]),
                str(row["filed_date"]),
                row.get("kind"),
                _optional_float(row.get("amount")),
                row.get("currency"),
                _optional_float(row.get("offering_amount")),
                row.get("first_sale_date"),
                str(row.get("summary") or ""),
                str(row["url"]),
                row.get("maturity"),
                None if secured is None else int(bool(secured)),
                ",".join(collateral) or None,
                int(bool(row.get("amendment"))),
                row.get("rate"),
                row.get("amortization_start"),
                row.get("amortization_frequency"),
                json.dumps(tranches, separators=(",", ":")) if tranches else None,
                parser_version,
                fetched_at,
            )
        )
    with _connect(path) as conn:
        conn.executemany(
            """
            INSERT OR REPLACE INTO neocloud_filings (
                accession, company, form, filed_date, kind, amount, currency,
                offering_amount, first_sale_date, summary, url, maturity, secured,
                collateral, amendment, rate, amortization_start, amortization_frequency,
                tranches, parser_version, fetched_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            values,
        )


def load_neocloud_filing_accessions(path: Path, *, parser_version: int) -> set[str]:
    """Accessions reviewed by the current parser, so their documents are not refetched."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            "SELECT accession FROM neocloud_filings WHERE parser_version >= ?",
            (parser_version,),
        ).fetchall()
    return {str(row["accession"]) for row in rows}


def load_neocloud_events(path: Path) -> list[dict[str, object]]:
    """Load filings classified as financing or contract events, oldest first."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            SELECT accession, company, form, filed_date, kind, amount, currency,
                   offering_amount, first_sale_date, summary, url, maturity, secured,
                   collateral, amendment, rate, amortization_start, amortization_frequency,
                   tranches
            FROM neocloud_filings
            WHERE kind IS NOT NULL
            ORDER BY filed_date, accession
            """
        ).fetchall()
    return [
        {
            "accession": str(row["accession"]),
            "company": str(row["company"]),
            "form": str(row["form"]),
            "filed_date": str(row["filed_date"]),
            "kind": str(row["kind"]),
            "amount": _optional_float(row["amount"]),
            "currency": row["currency"],
            "offering_amount": _optional_float(row["offering_amount"]),
            "first_sale_date": row["first_sale_date"],
            "summary": str(row["summary"]),
            "url": str(row["url"]),
            "maturity": row["maturity"],
            "secured": None if row["secured"] is None else bool(row["secured"]),
            "collateral": str(row["collateral"]).split(",") if row["collateral"] else [],
            "amendment": bool(row["amendment"]),
            "rate": row["rate"],
            "amortization_start": row["amortization_start"],
            "amortization_frequency": row["amortization_frequency"],
            "tranches": json.loads(str(row["tranches"])) if row["tranches"] else [],
        }
        for row in rows
    ]


def save_neocloud_debt_schedule(
    path: Path, schedule: dict[str, object], *, parser_version: int
) -> None:
    """Replace an issuer's reported maturity schedule with its latest filing's."""
    init_db(path)
    with _connect(path) as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO neocloud_debt_schedules (
                company, accession, form, url, as_of, fiscal_year_end, buckets,
                parser_version, fetched_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(schedule["company"]),
                str(schedule["accession"]),
                str(schedule["form"]),
                str(schedule["url"]),
                schedule.get("as_of"),
                schedule.get("fiscal_year_end"),
                json.dumps(schedule.get("buckets") or [], separators=(",", ":")),
                parser_version,
                datetime.now(UTC).isoformat(),
            ),
        )


def load_neocloud_debt_schedules(path: Path) -> dict[str, dict[str, object]]:
    """Latest reported maturity schedule per issuer, keyed by company, with the
    parser version that read it so parser fixes trigger a re-read."""
    init_db(path)
    with _connect(path) as conn:
        rows = conn.execute(
            """
            SELECT company, accession, form, url, as_of, fiscal_year_end, buckets,
                   parser_version
            FROM neocloud_debt_schedules
            """
        ).fetchall()
    return {
        str(row["company"]): {
            "company": str(row["company"]),
            "accession": str(row["accession"]),
            "form": str(row["form"]),
            "url": str(row["url"]),
            "as_of": row["as_of"],
            "fiscal_year_end": row["fiscal_year_end"],
            "buckets": json.loads(str(row["buckets"])),
            "parser_version": int(row["parser_version"]),
        }
        for row in rows
    }


def save_ai_gpu_compute_snapshot(path: Path, payload: dict[str, object]) -> None:
    """Store one normalized GPU compute payload per UTC day."""
    init_db(path)
    snapshot_date = str(payload.get("as_of") or datetime.now(UTC).date().isoformat())[:10]
    fetched_at = datetime.now(UTC).isoformat()
    with _connect(path) as conn:
        conn.execute(
            """
            INSERT INTO ai_gpu_compute_snapshots (snapshot_date, fetched_at, payload)
            VALUES (?, ?, ?)
            ON CONFLICT(snapshot_date) DO UPDATE SET
                fetched_at = excluded.fetched_at,
                payload = excluded.payload
            """,
            (snapshot_date, fetched_at, json.dumps(payload, separators=(",", ":"))),
        )


def load_latest_ai_gpu_compute_snapshot(path: Path) -> dict[str, object] | None:
    """Load the newest persisted GPU compute payload for stale-cache fallback."""
    init_db(path)
    with _connect(path) as conn:
        row = conn.execute(
            """
            SELECT payload
            FROM ai_gpu_compute_snapshots
            ORDER BY snapshot_date DESC
            LIMIT 1
            """
        ).fetchone()
    if row is None:
        return None
    payload = json.loads(str(row["payload"]))
    return cast(dict[str, object], payload) if isinstance(payload, dict) else None


def save_service_snapshot(
    path: Path,
    key: str,
    payload: dict[str, Any],
    updated_at: str,
) -> None:
    """Persist a JSON snapshot for cold-start fallback across restarts."""
    init_db(path)
    encoded = json.dumps(payload, separators=(",", ":"))
    with _connect(path) as conn:
        conn.execute("BEGIN IMMEDIATE")
        conn.execute(
            """
            INSERT INTO service_snapshots (key, updated_at, payload)
            VALUES (?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
                updated_at = excluded.updated_at,
                payload = excluded.payload
            """,
            (key, updated_at, encoded),
        )


def load_service_snapshot(path: Path, key: str) -> tuple[str, dict[str, Any]] | None:
    """Load a persisted JSON snapshot; returns None when absent or corrupt."""
    init_db(path)
    with _connect(path) as conn:
        row = conn.execute(
            "SELECT updated_at, payload FROM service_snapshots WHERE key = ?",
            (key,),
        ).fetchone()
    if row is None:
        return None
    try:
        parsed = json.loads(str(row["payload"]))
    except (ValueError, TypeError):
        return None
    if not isinstance(parsed, dict):
        return None
    return str(row["updated_at"]), cast(dict[str, Any], parsed)


_MD_NOISE = str.maketrans({"#": None, "*": None, "`": None, ">": None, "|": None, "_": None})


def _strip_frontmatter(body: str) -> str:
    """Drop a leading Obsidian/Jekyll YAML block (--- ... ---)."""
    lines = body.splitlines()
    if not lines or lines[0].strip() != "---":
        return body
    for index in range(1, min(len(lines), 40)):
        if lines[index].strip() == "---":
            return "\n".join(lines[index + 1 :])
    return body


def _report_preview(body: str, limit: int = 220) -> str:
    stripped = _strip_frontmatter(body)
    lines = [line.strip().translate(_MD_NOISE).strip() for line in stripped.splitlines()]
    text = " ".join(line for line in lines if line)
    return text[:limit].rstrip() + ("\u2026" if len(text) > limit else "")


def mark_stale(quote: Quote, *, error: str | None = None) -> Quote:
    return replace(quote, is_stale=True, error=error or quote.error)


@contextmanager
def _connect(path: Path) -> Iterator[sqlite3.Connection]:
    # timeout=30: quote persistence, the bar heal, and report POSTs write
    # from separate to_thread workers; the 5s default surfaced contention
    # as "database is locked" and the write was lost.
    conn = sqlite3.connect(path, timeout=30)
    conn.row_factory = sqlite3.Row
    try:
        # WAL lets readers proceed alongside the single writer. The mode
        # persists in the file, so re-running the pragma here is a cheap
        # no-op. Inside the try: a pragma failure must still close conn.
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA synchronous=NORMAL")
        # sqlite3's own context manager commits/rolls back but never
        # closes; every call-site's `with` was leaking a connection.
        with conn:
            yield conn
    finally:
        conn.close()


def _to_iso(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(UTC).isoformat()


def _from_iso(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def _quote_from_row(row: sqlite3.Row) -> Quote:
    return Quote(
        symbol=str(row["symbol"]),
        asset_type=cast(AssetType, row["asset_type"]),
        provider=cast(ProviderName, row["provider"]),
        last=float(row["last"]),
        previous_close=_optional_float(row["previous_close"]),
        change_abs=_optional_float(row["change_abs"]),
        change_pct=_optional_float(row["change_pct"]),
        timestamp=_from_iso(str(row["timestamp"])),
        is_stale=bool(row["is_stale"]),
        error=cast(str | None, row["error"]),
        currency=cast(str | None, row["currency"]),
        display_last=_optional_float(row["display_last"]),
        display_previous_close=_optional_float(row["display_previous_close"]),
        display_change_abs=_optional_float(row["display_change_abs"]),
        display_change_pct=_optional_float(row["display_change_pct"]),
        display_currency=cast(str | None, row["display_currency"]),
        volume=_optional_float(row["volume"]),
        funding_rate=_optional_float(row["funding_rate"]),
        open_interest_usd=_optional_float(row["open_interest_usd"]),
    )


def _bar_from_row(row: sqlite3.Row) -> Bar:
    return Bar(
        symbol=str(row["symbol"]),
        provider=cast(ProviderName, row["provider"]),
        interval=str(row["interval"]),
        timestamp=_from_iso(str(row["timestamp"])),
        open=float(row["open"]),
        high=float(row["high"]),
        low=float(row["low"]),
        close=float(row["close"]),
        volume=_optional_float(row["volume"]),
    )


def _optional_float(value: object) -> float | None:
    if value is None:
        return None
    return float(cast(str | bytes | SupportsFloat | SupportsIndex, value))
