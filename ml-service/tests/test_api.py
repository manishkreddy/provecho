import unittest
from datetime import date, timedelta

try:
    from fastapi.testclient import TestClient
except ImportError:  # pragma: no cover
    TestClient = None

if TestClient is not None:
    from api.main import app


@unittest.skipIf(TestClient is None, "fastapi/httpx not installed (pip install -r requirements-dev.txt)")
class ApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_health(self):
        body = self.client.get("/health").json()
        self.assertEqual(body["status"], "ok")
        self.assertFalse(body["models_trained"])

    # ----- forecast -----

    def history(self, days, value=3):
        start = date(2026, 10, 5)
        return [{"date": (start + timedelta(d)).isoformat(), "count": value} for d in range(days)]

    def test_forecast_ok(self):
        r = self.client.post("/forecast/demand", json={"history": self.history(35), "horizon_days": 3})
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["method"], "weekday_mean")
        self.assertEqual(len(body["forecast"]), 3)
        self.assertEqual(body["forecast"][0]["date"], "2026-11-09")
        self.assertEqual(body["forecast"][0]["predicted"], 3)

    def test_forecast_insufficient_data(self):
        body = self.client.post("/forecast/demand", json={"history": self.history(10)}).json()
        self.assertEqual(body["status"], "insufficient_data")
        self.assertEqual(body["required_days"], 28)
        self.assertEqual(body["available_days"], 10)

    def test_forecast_empty_history(self):
        body = self.client.post("/forecast/demand", json={"history": []}).json()
        self.assertEqual(body["status"], "insufficient_data")
        self.assertEqual(body["available_days"], 0)

    def test_forecast_rejects_bad_input(self):
        dup = self.history(28) + [self.history(1)[0]]
        neg = self.history(28)
        neg[0]["count"] = -1
        for payload in (
            {"history": dup},
            {"history": neg},
            {"history": self.history(28), "horizon_days": 0},
            {"history": self.history(28), "horizon_days": 29},
        ):
            self.assertEqual(self.client.post("/forecast/demand", json=payload).status_code, 422, payload)

    # ----- routes -----

    def test_route_orders_stops_from_start(self):
        stops = [
            {"id": "far", "lat": 12.0, "lng": 77.3},
            {"id": "near", "lat": 12.0, "lng": 77.1},
            {"id": "mid", "lat": 12.0, "lng": 77.2},
        ]
        r = self.client.post("/routes/optimize", json={"start": {"lat": 12.0, "lng": 77.0}, "stops": stops})
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertEqual(body["ordered_stop_ids"], ["near", "mid", "far"])
        self.assertLess(body["total_distance_km"], body["input_order_distance_km"])
        self.assertAlmostEqual(body["total_distance_km"], 32.6, delta=0.2)

    def test_route_without_start_keeps_first_stop_first(self):
        stops = [
            {"id": "pickup", "lat": 12.0, "lng": 77.2},
            {"id": "a", "lat": 12.0, "lng": 77.3},
            {"id": "b", "lat": 12.0, "lng": 77.0},
        ]
        body = self.client.post("/routes/optimize", json={"stops": stops}).json()
        self.assertEqual(body["ordered_stop_ids"][0], "pickup")
        self.assertEqual(sorted(body["ordered_stop_ids"]), ["a", "b", "pickup"])

    def test_route_empty(self):
        body = self.client.post("/routes/optimize", json={"stops": []}).json()
        self.assertEqual(body["ordered_stop_ids"], [])
        self.assertEqual(body["total_distance_km"], 0)

    def test_route_rejects_bad_input(self):
        ok = {"id": "x", "lat": 12, "lng": 77}
        for payload in (
            {"stops": [ok, dict(ok)]},
            {"stops": [{"id": "x", "lat": 91, "lng": 77}]},
            {"stops": [{"id": "", "lat": 12, "lng": 77}]},
            {"stops": [{"id": str(i), "lat": 12, "lng": 77} for i in range(51)]},
        ):
            self.assertEqual(self.client.post("/routes/optimize", json=payload).status_code, 422, payload)


if __name__ == "__main__":
    unittest.main()
