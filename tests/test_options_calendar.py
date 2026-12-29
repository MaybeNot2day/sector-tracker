from __future__ import annotations

from datetime import UTC, datetime

from app.services.options_calendar import options_calendar_payload


def test_options_calendar_includes_all_kinds_and_good_friday_shift() -> None:
    now = datetime(2026, 12, 29, 12, 0, tzinfo=UTC)
    payload = options_calendar_payload(months=6, now=now)
    events = payload["events"]
    assert events
    kinds = {e["kind"] for e in events}
    assert kinds == {"opex", "vix", "cme_btc"}

    # Check chronological order.
    timestamps = [e["ends_utc"] for e in events]
    assert timestamps == sorted(timestamps)

    # March 2027 3rd Friday is 2027-03-19 (quarterly triple/quad witching).
    march_opex = next(e for e in events if e["kind"] == "opex" and e["date"] == "2027-03-19")
    assert march_opex["is_major"] is True
    assert march_opex["title"] == "Triple or quadruple witching"

    # Good Friday 2027 is March 26 (also the last Friday of March 2027).
    # CME BTC settles a day early on Thu 2027-03-25 with a market holiday note.
    march_cme = next(
        e for e in events if e["kind"] == "cme_btc" and e["date"].startswith("2027-03")
    )
    assert march_cme["date"] == "2027-03-25"
    assert march_cme["note"] == "A day early: a market holiday"

    # Jan 2027 VIX expiry is 30 days before Feb 19, 2027 -> Wed Jan 20, 2027.
    jan_vix = next(e for e in events if e["kind"] == "vix" and e["date"].startswith("2027-01"))
    assert jan_vix["date"] == "2027-01-20"
