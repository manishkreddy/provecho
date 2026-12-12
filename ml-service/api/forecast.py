"""Rule-based daily demand forecast.

This is a transparent statistical baseline, not a trained model. For each day
to forecast it averages the same weekday over the most recent weeks of
history. Days missing from the history are treated as zero demand.
"""

from __future__ import annotations

from datetime import date, timedelta
from statistics import mean, pstdev

MIN_HISTORY_DAYS = 28
DEFAULT_LOOKBACK_WEEKS = 8
# z-score for a two-sided 80% interval under a normal approximation.
Z_80 = 1.2816


class InsufficientHistory(Exception):
    def __init__(self, available_days: int):
        super().__init__(f"need at least {MIN_HISTORY_DAYS} days of history, got {available_days}")
        self.available_days = available_days


def fill_daily_series(history: dict[date, float]) -> list[tuple[date, float]]:
    """Return a contiguous day-by-day series from first to last date, gaps as 0."""
    if not history:
        return []
    start, end = min(history), max(history)
    days = (end - start).days + 1
    return [(start + timedelta(d), float(history.get(start + timedelta(d), 0.0))) for d in range(days)]


def weekday_mean_forecast(
    history: dict[date, float],
    horizon_days: int,
    lookback_weeks: int = DEFAULT_LOOKBACK_WEEKS,
) -> list[dict]:
    series = fill_daily_series(history)
    if len(series) < MIN_HISTORY_DAYS:
        raise InsufficientHistory(len(series))

    recent = series[-lookback_weeks * 7 :]
    by_weekday: dict[int, list[float]] = {w: [] for w in range(7)}
    for day, value in recent:
        by_weekday[day.weekday()].append(value)

    last_day = series[-1][0]
    out = []
    for step in range(1, horizon_days + 1):
        day = last_day + timedelta(step)
        values = by_weekday[day.weekday()]
        center = mean(values)
        spread = Z_80 * pstdev(values) if len(values) > 1 else 0.0
        out.append(
            {
                "date": day.isoformat(),
                "predicted": round(center, 2),
                "lower_80": round(max(0.0, center - spread), 2),
                "upper_80": round(center + spread, 2),
                "samples": len(values),
            }
        )
    return out
