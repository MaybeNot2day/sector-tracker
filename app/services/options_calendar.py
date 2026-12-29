"""Deterministic US options expiry calendar (Equity OpEx, VIX, CME BTC)."""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from app.calendar_windows import _last_weekday, _nth_weekday, _us_market_holidays

_NY = ZoneInfo("America/New_York")
_LONDON = ZoneInfo("Europe/London")


def _shift_if_holiday(day: date) -> tuple[date, str | None]:
    original = day
    while day.weekday() >= 5 or day in _us_market_holidays(day.year):
        day -= timedelta(days=1)
    if day != original:
        return day, "A day early: a market holiday"
    return day, None


def _next_month(year: int, month: int) -> tuple[int, int]:
    return (year + 1, 1) if month == 12 else (year, month + 1)


def _third_friday(year: int, month: int) -> date:
    return _nth_weekday(year, month, 4, 3)


def _last_friday(year: int, month: int) -> date:
    return _last_weekday(year, month, 4)


def options_calendar_payload(
    *,
    months: int = 12,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Build chronological US Equity OpEx, VIX, and CME BTC expiry schedule."""
    clamped_months = max(1, min(24, months))
    ref_now = (now or datetime.now(UTC)).astimezone(UTC)
    start_year = ref_now.year
    start_month = ref_now.month

    events: list[tuple[datetime, dict[str, Any]]] = []
    # Include the prior month to catch boundary events still ahead of ref_now.
    for offset in range(-1, clamped_months + 1):
        total = (start_year * 12 + (start_month - 1)) + offset
        year, month_idx = divmod(total, 12)
        month = month_idx + 1

        # 1. US Equity Monthly / Quarterly OpEx (3rd Friday, 16:00 ET).
        opex_day, opex_note = _shift_if_holiday(_third_friday(year, month))
        opex_dt = datetime.combine(opex_day, time(16, 0), tzinfo=_NY).astimezone(UTC)
        is_quarterly = month in (3, 6, 9, 12)
        if opex_dt >= ref_now:
            events.append(
                (
                    opex_dt,
                    {
                        "id": f"opex-{opex_day.isoformat()}",
                        "kind": "opex",
                        "date": opex_day.isoformat(),
                        "ends_utc": opex_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                        "title": (
                            "Triple or quadruple witching"
                            if is_quarterly
                            else "Double witching (monthly expiry)"
                        ),
                        "is_major": is_quarterly,
                        "note": opex_note,
                    },
                )
            )

        # 2. VIX options and futures: Wednesday 30 days before next month's 3rd Friday.
        ny_year, ny_month = _next_month(year, month)
        vix_raw = _third_friday(ny_year, ny_month) - timedelta(days=30)
        vix_day, vix_note = _shift_if_holiday(vix_raw)
        vix_dt = datetime.combine(vix_day, time(9, 30), tzinfo=_NY).astimezone(UTC)
        if vix_dt >= ref_now:
            events.append(
                (
                    vix_dt,
                    {
                        "id": f"vix-{vix_day.isoformat()}",
                        "kind": "vix",
                        "date": vix_day.isoformat(),
                        "ends_utc": vix_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                        "title": "VIX options and futures",
                        "is_major": False,
                        "note": vix_note,
                    },
                )
            )

        # 3. CME Bitcoin futures and options: last Friday, 16:00 London time.
        cme_day, cme_note = _shift_if_holiday(_last_friday(year, month))
        cme_dt = datetime.combine(cme_day, time(16, 0), tzinfo=_LONDON).astimezone(UTC)
        if cme_dt >= ref_now:
            events.append(
                (
                    cme_dt,
                    {
                        "id": f"cme-btc-{cme_day.isoformat()}",
                        "kind": "cme_btc",
                        "date": cme_day.isoformat(),
                        "ends_utc": cme_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                        "title": "CME Bitcoin futures and options",
                        "is_major": False,
                        "note": cme_note,
                    },
                )
            )

    events.sort(key=lambda pair: pair[0])
    horizon_end = ref_now + timedelta(days=int(round(clamped_months * 30.5)) + 5)
    filtered = [item for dt, item in events if dt <= horizon_end]

    return {
        "generated_at": ref_now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "months": clamped_months,
        "rules": {
            "vix": "The Wednesday the VIX options and futures settle, at the New York open.",
            "cme_btc": (
                "The last Friday of the month, when CME's Bitcoin futures and the "
                "options on them settle at 16:00 London time."
            ),
            "opex": "Monthly US equity & index options expire on the third Friday at 16:00 ET.",
        },
        "events": filtered,
    }
