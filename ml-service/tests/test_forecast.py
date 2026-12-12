import unittest
from datetime import date, timedelta

from api.forecast import (
    MIN_HISTORY_DAYS,
    InsufficientHistory,
    fill_daily_series,
    weekday_mean_forecast,
)

MONDAY = date(2026, 11, 2)


def weekly_pattern(weeks: int, pattern=(10, 20, 30, 40, 50, 60, 70)):
    return {MONDAY + timedelta(d): pattern[d % 7] for d in range(weeks * 7)}


class FillSeriesTest(unittest.TestCase):
    def test_gaps_become_zero(self):
        s = fill_daily_series({date(2026, 1, 1): 5, date(2026, 1, 4): 2})
        self.assertEqual([v for _, v in s], [5, 0, 0, 2])

    def test_empty(self):
        self.assertEqual(fill_daily_series({}), [])


class WeekdayMeanTest(unittest.TestCase):
    def test_too_little_history_raises(self):
        with self.assertRaises(InsufficientHistory) as ctx:
            weekday_mean_forecast(weekly_pattern(3), 7)
        self.assertEqual(ctx.exception.available_days, 21)

    def test_exact_minimum_is_enough(self):
        self.assertEqual(MIN_HISTORY_DAYS, 28)
        self.assertEqual(len(weekday_mean_forecast(weekly_pattern(4), 7)), 7)

    def test_repeats_stable_weekly_pattern_with_zero_width_interval(self):
        out = weekday_mean_forecast(weekly_pattern(4), 7)
        self.assertEqual(out[0]["date"], (MONDAY + timedelta(28)).isoformat())
        self.assertEqual([p["predicted"] for p in out], [10, 20, 30, 40, 50, 60, 70])
        for p in out:
            self.assertEqual(p["lower_80"], p["predicted"])
            self.assertEqual(p["upper_80"], p["predicted"])
            self.assertEqual(p["samples"], 4)

    def test_only_lookback_weeks_are_used(self):
        history = weekly_pattern(4, pattern=(100,) * 7)
        history.update({MONDAY + timedelta(28 + d): 1 for d in range(14)})
        out = weekday_mean_forecast(history, 1, lookback_weeks=2)
        self.assertEqual(out[0]["predicted"], 1)

    def test_interval_reflects_variation_and_is_clipped_at_zero(self):
        history = {MONDAY + timedelta(d): (0 if (d // 7) % 2 else 10) for d in range(28)}
        p = weekday_mean_forecast(history, 1)[0]
        self.assertEqual(p["predicted"], 5)
        self.assertEqual(p["lower_80"], 0)
        self.assertAlmostEqual(p["upper_80"], 5 + 1.2816 * 5, places=2)

    def test_missing_days_count_as_zero(self):
        history = {MONDAY: 7, MONDAY + timedelta(27): 0}
        out = weekday_mean_forecast(history, 7)
        self.assertEqual(out[0]["predicted"], 1.75)  # one Monday of 7 over 4 Mondays
        self.assertEqual(sum(p["predicted"] for p in out[1:]), 0)


if __name__ == "__main__":
    unittest.main()
