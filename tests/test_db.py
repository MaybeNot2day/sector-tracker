import sqlite3
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import cast

import pytest

from app import db, db_schema
from app.models import Bar, ProviderName, Quote


def test_save_and_load_latest_quote(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    quote = Quote.from_last_and_prev_close(
        symbol="SPY",
        asset_type="etf",
        provider="yahoo",
        last=510.0,
        previous_close=500.0,
        timestamp=datetime.now(UTC),
        currency="USD",
        display_last=510.0,
        display_previous_close=500.0,
        display_change_abs=10.0,
        display_change_pct=2.0,
        display_currency="USD",
    )

    db.save_quotes(database, [quote])
    loaded = db.load_latest_quote(database, "spy")

    assert loaded is not None
    assert loaded.symbol == "SPY"
    assert loaded.change_pct == 2.0
    assert loaded.currency == "USD"
    assert loaded.display_last == 510.0
    assert loaded.display_currency == "USD"


def test_quote_round_trip_persists_volume_and_derivative_fields(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    timestamp = datetime(2026, 7, 3, 12, 0, tzinfo=UTC)
    quote = Quote.from_last_and_prev_close(
        symbol="BTC",
        asset_type="crypto_perp",
        provider="hyperliquid",
        last=65_000.0,
        previous_close=64_000.0,
        timestamp=timestamp,
        volume=123_456.5,
        funding_rate=1.25e-05,
        open_interest_usd=2_500_000_000.0,
    )

    db.save_quotes(database, [quote])
    loaded = db.load_latest_quote(database, "BTC")

    assert loaded is not None
    assert loaded.volume == 123_456.5
    assert loaded.funding_rate == 1.25e-05
    assert loaded.open_interest_usd == 2_500_000_000.0

    # The upsert must overwrite the new columns when a refresh lacks them.
    refreshed = Quote.from_last_and_prev_close(
        symbol="BTC",
        asset_type="crypto_perp",
        provider="hyperliquid",
        last=65_500.0,
        previous_close=64_000.0,
        timestamp=timestamp,
    )
    db.save_quotes(database, [refreshed])
    reloaded = db.load_latest_quote(database, "BTC")

    assert reloaded is not None
    assert reloaded.volume is None
    assert reloaded.funding_rate is None
    assert reloaded.open_interest_usd is None


def test_save_and_load_bars(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    timestamp = datetime(2026, 1, 1, tzinfo=UTC)
    bar = Bar(
        symbol="NVDA",
        provider="yahoo",
        interval="1d",
        timestamp=timestamp,
        open=100.0,
        high=110.0,
        low=95.0,
        close=108.0,
        volume=1_000_000.0,
    )

    db.save_bars(database, [bar])
    loaded = db.load_bars(database, "NVDA", "1d", "yahoo")

    assert loaded == [bar]


def test_save_bars_quarantines_all_invalid_batch(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    invalid_bar = Bar(
        symbol="NVDA",
        provider="yahoo",
        interval="1d",
        timestamp=datetime(2026, 1, 2, tzinfo=UTC),
        open=100.0,
        high=105.0,
        low=95.0,
        close=108.0,
        volume=1_000_000.0,
    )

    db.save_bars(database, [invalid_bar])

    assert db.load_bars(database, "NVDA", "1d", "yahoo") == []
    with db._connect(database) as conn:
        quarantined = conn.execute(
            """
            SELECT symbol, provider, interval, timestamp, open, high, low, close, volume, reason
            FROM invalid_bars
            """
        ).fetchone()
    assert quarantined is not None
    assert tuple(quarantined) == (
        "NVDA",
        "yahoo",
        "1d",
        "2026-01-02T00:00:00+00:00",
        100.0,
        105.0,
        95.0,
        108.0,
        1_000_000.0,
        "invalid_ohlc",
    )


def test_init_db_is_concurrent_and_recreates_replaced_database(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    with ThreadPoolExecutor(max_workers=8) as executor:
        list(executor.map(db.init_db, [database] * 16))
    quote = Quote.from_last_and_prev_close(
        symbol="SPY",
        asset_type="etf",
        provider="yahoo",
        last=105.0,
        previous_close=100.0,
        timestamp=datetime.now(UTC),
        display_currency="USD",
    )
    db.save_quotes(database, [quote])
    assert db.load_latest_quote(database, "SPY") == quote
    with sqlite3.connect(database) as conn:
        assert conn.execute("PRAGMA user_version").fetchone()[0] == db_schema.SCHEMA_VERSION
        columns = {row[1] for row in conn.execute("PRAGMA table_info(latest_quotes)")}
        assert {"display_currency", "funding_rate", "open_interest_usd"} <= columns

    # Replacing a file without an intervening init must not reuse path-only
    # initialization state from the previous database.
    replacement = tmp_path / "replacement.sqlite3"
    replacement.touch()
    replacement.replace(database)
    with ThreadPoolExecutor(max_workers=8) as executor:
        list(executor.map(db.init_db, [database] * 16))
    assert db.load_latest_quote(database, "SPY") is None
    db.save_quotes(database, [quote])
    assert db.load_latest_quote(database, "SPY") == quote
    database.unlink()
    db.init_db(database)
    assert db.load_latest_quote(database, "SPY") is None


def test_unversioned_database_migrates_without_losing_quotes_or_reports(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    with sqlite3.connect(database) as conn:
        conn.executescript(
            """
            CREATE TABLE latest_quotes (
                symbol TEXT PRIMARY KEY, asset_type TEXT NOT NULL,
                provider TEXT NOT NULL, last REAL NOT NULL, previous_close REAL,
                change_abs REAL, change_pct REAL, timestamp TEXT NOT NULL,
                is_stale INTEGER NOT NULL DEFAULT 0, error TEXT
            );
            INSERT INTO latest_quotes VALUES (
                'SPY', 'etf', 'yahoo', 105, 100, 5, 5,
                '2026-01-01T00:00:00+00:00', 0, NULL
            );
            CREATE TABLE reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL,
                report_date TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
                created_at TEXT NOT NULL, UNIQUE (slug, report_date)
            );
            INSERT INTO reports (slug, report_date, title, body, created_at)
            VALUES ('legacy', '2026-01-01', 'Legacy', 'Retain me', '2026-01-01');
            """
        )

    db.init_db(database)
    quote = db.load_latest_quote(database, "SPY")
    assert quote is not None and quote.last == 105.0
    report = db.load_report(database, 1)
    assert report is not None
    assert report["body"] == "Retain me"
    assert report["updated_at"] == "2026-01-01"
    db.init_db(database)
    assert db.load_latest_quote(database, "SPY") == quote
    with sqlite3.connect(database) as conn:
        assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert conn.execute("PRAGMA user_version").fetchone()[0] == db_schema.SCHEMA_VERSION


def test_load_latest_quotes_batches_normalizes_and_deduplicates(
    tmp_path: Path,
) -> None:
    database = tmp_path / "board.sqlite3"
    timestamp = datetime(2026, 1, 1, tzinfo=UTC)
    quotes = [
        Quote.from_last_and_prev_close(
            symbol=symbol,
            asset_type="equity",
            provider="yahoo",
            last=last,
            previous_close=last - 1,
            timestamp=timestamp,
        )
        for symbol, last in (("AAPL", 200.0), ("XME", 70.0))
    ]
    db.save_quotes(database, quotes)

    loaded = db.load_latest_quotes(database, ["xme", "AAPL", "aapl", "missing"])

    assert list(loaded) == ["AAPL", "XME"]
    assert loaded["AAPL"] == quotes[0]
    assert loaded["XME"] == quotes[1]
    assert db.load_latest_quotes(database, []) == {}


def test_load_bars_by_symbol_limits_each_partition_in_sql(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    start = datetime(2026, 1, 1, tzinfo=UTC)
    bars = [
        Bar(
            symbol=symbol,
            provider=cast(ProviderName, provider),
            interval="1d",
            timestamp=start + timedelta(days=day),
            open=float(day),
            high=float(day + 2),
            low=float(day),
            close=float(day + 1),
            volume=None,
        )
        for symbol, provider, count in (
            ("AAPL", "yahoo", 7),
            ("AAPL", "hyperliquid", 5),
            ("BTC", "hyperliquid", 6),
        )
        for day in range(count)
    ]
    db.save_bars(database, bars)
    with db._connect(database) as conn:
        index_columns = [
            str(row["name"])
            for row in conn.execute(
                "PRAGMA index_info(idx_bars_interval_symbol_provider_timestamp)"
            )
        ]
    assert index_columns == ["interval", "symbol", "provider", "timestamp"]

    loaded = db.load_bars_by_symbol(database, "1d", limit_per_series=3)

    assert set(loaded) == {
        ("AAPL", "yahoo"),
        ("AAPL", "hyperliquid"),
        ("BTC", "hyperliquid"),
    }
    assert {key: [bar.timestamp for bar in series] for key, series in loaded.items()} == {
        ("AAPL", "yahoo"): [start + timedelta(days=day) for day in (4, 5, 6)],
        ("AAPL", "hyperliquid"): [start + timedelta(days=day) for day in (2, 3, 4)],
        ("BTC", "hyperliquid"): [start + timedelta(days=day) for day in (3, 4, 5)],
    }
    assert all(len(series) == 3 for series in loaded.values())

    with pytest.raises(ValueError, match="must be positive"):
        db.load_bars_by_symbol(database, "1d", limit_per_series=0)


def test_load_daily_close_tails_keeps_one_provider_series(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    start = datetime(2026, 1, 5, tzinfo=UTC)
    bars = [
        # Yahoo: three sessions, closes 10/11/12.
        *[
            Bar(
                symbol="AAPL",
                provider="yahoo",
                interval="1d",
                timestamp=start + timedelta(days=day),
                open=9.0,
                high=13.0,
                low=9.0,
                close=float(10 + day),
            )
            for day in range(3)
        ],
        # Hyperliquid stores the SAME newest session with a slightly different
        # close; it must neither mix into Yahoo's tail nor duplicate the date.
        Bar(
            symbol="AAPL",
            provider="hyperliquid",
            interval="1d",
            timestamp=start + timedelta(days=2),
            open=9.0,
            high=13.0,
            low=9.0,
            close=12.5,
        ),
    ]
    db.save_bars(database, bars)

    tails = db.load_daily_close_tails(database, ["aapl", "MISSING"])

    assert set(tails) == {"AAPL"}
    assert [(ts.date().isoformat(), close) for ts, close in tails["AAPL"]] == [
        ("2026-01-06", 11.0),
        ("2026-01-07", 12.0),
    ]
    assert db.load_daily_close_tails(database, []) == {}


def test_bar_revision_tracks_upserts_deletes_and_rollback(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    stamp = datetime(2026, 1, 1, tzinfo=UTC)
    bar = Bar("SPY", "yahoo", "1d", stamp, 100.0, 110.0, 90.0, 100.0)
    db.save_bars(database, [bar])
    inserted = db.bars_revision(database)
    corrected = Bar("SPY", "yahoo", "1d", stamp, 100.0, 110.0, 90.0, 105.0)
    db.save_bars(database, [corrected])
    updated = db.bars_revision(database)
    assert updated > inserted
    assert db.load_bars(database, "SPY", "1d") == [corrected]

    with sqlite3.connect(database) as conn:
        conn.execute("DELETE FROM bars")
        assert conn.execute("SELECT revision FROM bars_state").fetchone()[0] > updated
        conn.rollback()
    assert db.bars_revision(database) == updated
    assert db.load_bars(database, "SPY", "1d") == [corrected]
    with sqlite3.connect(database) as conn:
        conn.execute("DELETE FROM bars")
    assert db.bars_revision(database) > updated
    assert db.load_bars(database, "SPY", "1d") == []


def test_startup_quarantine_invalidates_bar_revision(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    bar = Bar(
        "SPY", "yahoo", "1d", datetime(2026, 1, 1, tzinfo=UTC),
        100.0, 110.0, 90.0, 100.0,
    )
    db.save_bars(database, [bar])
    with sqlite3.connect(database) as conn:
        conn.execute("UPDATE bars SET close = 1000")
    corrupted = db.bars_revision(database)
    with db._connect(database) as conn:
        db_schema.initialize_schema(conn)
    assert db.bars_revision(database) > corrupted
    assert db.load_bars(database, "SPY", "1d") == []
    with sqlite3.connect(database) as conn:
        assert conn.execute("SELECT close, reason FROM invalid_bars").fetchone() == (
            1000.0, "invalid_ohlc"
        )


def test_interval_bar_revision_ignores_noop_upserts_and_other_intervals(tmp_path: Path) -> None:
    database = tmp_path / "board.sqlite3"
    stamp = datetime(2026, 1, 1, tzinfo=UTC)
    daily = Bar("SPY", "yahoo", "1d", stamp, 100.0, 110.0, 90.0, 100.0)
    intraday = Bar("SPY", "yahoo", "15m", stamp, 100.0, 101.0, 99.0, 100.5)
    db.save_bars(database, [daily])
    rev_1d = db.bars_revision(database, "1d")

    # Identical re-upsert must not bump either global or 1d revision.
    db.save_bars(database, [daily])
    assert db.bars_revision(database, "1d") == rev_1d

    # Updating 15m bars must not invalidate the 1d cache revision.
    db.save_bars(database, [intraday])
    assert db.bars_revision(database, "1d") == rev_1d
    assert db.bars_revision(database, "15m") > 0
