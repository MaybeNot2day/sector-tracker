from __future__ import annotations

from calendar import monthrange
from datetime import date, datetime, time, timedelta
from functools import cache
from zoneinfo import ZoneInfo

US_EQUITY_ZONE = ZoneInfo("America/New_York")
US_SESSION_OPEN = time(9, 30)
US_SESSION_CLOSE = time(16, 0)
US_EARLY_CLOSE = time(13, 0)


def _easter_sunday(year: int) -> date:
    """Gregorian Easter Sunday (Meeus/Jones/Butcher)."""
    a = year % 19
    b, c = divmod(year, 100)
    d, e = divmod(b, 4)
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    ell = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * ell) // 451
    month = (h + ell - 7 * m + 114) // 31
    day = ((h + ell - 7 * m + 114) % 31) + 1
    return date(year, month, day)


def _nth_weekday(year: int, month: int, weekday: int, n: int) -> date:
    first = date(year, month, 1)
    offset = (weekday - first.weekday()) % 7
    return first + timedelta(days=offset + 7 * (n - 1))


def _last_weekday(year: int, month: int, weekday: int) -> date:
    last = date(year, month, monthrange(year, month)[1])
    offset = (last.weekday() - weekday) % 7
    return last - timedelta(days=offset)


def _observed(day: date, *, shift_saturday: bool = True) -> date | None:
    if day.weekday() == 5:
        return day - timedelta(days=1) if shift_saturday else None
    if day.weekday() == 6:
        return day + timedelta(days=1)
    return day


@cache
def _us_market_holidays(year: int) -> frozenset[date]:
    """Scheduled full-day NYSE closures for `year`."""
    holidays: set[date] = set()
    # Under NYSE rules, when Jan 1 falls on Saturday the prior Dec 31 stays open.
    for fixed, shift_sat in (
        (date(year, 1, 1), False),
        (date(year, 6, 19), True),
        (date(year, 7, 4), True),
        (date(year, 12, 25), True),
    ):
        observed = _observed(fixed, shift_saturday=shift_sat)
        if observed is not None:
            holidays.add(observed)
    holidays.add(_nth_weekday(year, 1, 0, 3))  # MLK Day
    holidays.add(_nth_weekday(year, 2, 0, 3))  # Presidents' Day
    holidays.add(_easter_sunday(year) - timedelta(days=2))  # Good Friday
    holidays.add(_last_weekday(year, 5, 0))  # Memorial Day
    holidays.add(_nth_weekday(year, 9, 0, 1))  # Labor Day
    holidays.add(_nth_weekday(year, 11, 3, 4))  # Thanksgiving
    return frozenset(holidays)


@cache
def _us_early_close_days(year: int) -> frozenset[date]:
    """Scheduled 13:00 ET NYSE early-close sessions for `year`."""
    holidays = _us_market_holidays(year)
    candidates = (
        date(year, 7, 3),
        _nth_weekday(year, 11, 3, 4) + timedelta(days=1),  # Black Friday
        date(year, 12, 24),
    )
    return frozenset(day for day in candidates if day.weekday() < 5 and day not in holidays)


def months_before(value: datetime, months: int) -> datetime:
    """Subtract calendar months, clamping month-end and leap-day anchors."""
    month_index = value.year * 12 + value.month - 1 - months
    year, month = divmod(month_index, 12)
    month += 1
    return value.replace(year=year, month=month, day=min(value.day, monthrange(year, month)[1]))


def range_start(end: datetime, range_: str) -> datetime | None:
    """Calendar chart windows; candle counts are not elapsed weeks or years."""
    if range_ == "ytd":
        return end.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0)
    months = {"1mo": 1, "3mo": 3, "6mo": 6, "1y": 12, "5y": 60, "10y": 120}.get(range_)
    if months is not None:
        return months_before(end, months)
    delta = {
        "10m": timedelta(minutes=10),
        "30m": timedelta(minutes=30),
        "1h": timedelta(hours=1),
        "4h": timedelta(hours=4),
        "1d": timedelta(days=1),
        "1w": timedelta(days=7),
    }.get(range_)
    return end - delta if delta is not None else None


def is_us_trading_day(day: date) -> bool:
    """US equity calendar: weekends and NYSE holidays closed."""
    return day.weekday() < 5 and day not in _us_market_holidays(day.year)


def us_session_date(value: datetime) -> date:
    """Exchange-local (America/New_York) calendar date of an aware instant."""
    return value.astimezone(US_EQUITY_ZONE).date()


def us_session_open_at(day: date) -> datetime:
    return datetime.combine(day, US_SESSION_OPEN, tzinfo=US_EQUITY_ZONE)


def us_session_close_at(day: date) -> datetime:
    close_time = US_EARLY_CLOSE if day in _us_early_close_days(day.year) else US_SESSION_CLOSE
    return datetime.combine(day, close_time, tzinfo=US_EQUITY_ZONE)


def last_completed_us_session(now: datetime) -> date:
    """Trading date of the most recent US regular session closed by `now`."""
    day = us_session_date(now)
    while not is_us_trading_day(day) or us_session_close_at(day) > now:
        day -= timedelta(days=1)
    return day
