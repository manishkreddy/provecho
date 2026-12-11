"""
Provecho Optional ML Service (FastAPI)

Important:
- No trained models yet. The endpoints below are transparent rule-based
  baselines that work on data the caller sends; nothing is fabricated.
- Never independently approves food safety.
"""

from __future__ import annotations

from datetime import date
from typing import Optional

from fastapi import FastAPI
from pydantic import BaseModel, Field, field_validator

from api.forecast import (
    DEFAULT_LOOKBACK_WEEKS,
    MIN_HISTORY_DAYS,
    InsufficientHistory,
    weekday_mean_forecast,
)
from api.routing import optimize_order, path_length_km

MAX_ROUTE_STOPS = 50
MAX_HORIZON_DAYS = 28

app = FastAPI(title="Provecho ML Service", version="0.2.0")


# ---------- Schemas ----------


class Coordinates(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class RouteStop(Coordinates):
    id: str = Field(min_length=1)


class RouteRequest(BaseModel):
    stops: list[RouteStop] = Field(max_length=MAX_ROUTE_STOPS)
    start: Optional[Coordinates] = Field(
        default=None,
        description="Where the volunteer sets off. If omitted, the first stop is the fixed starting point.",
    )
    return_to_start: bool = False

    @field_validator("stops")
    @classmethod
    def unique_ids(cls, stops: list[RouteStop]) -> list[RouteStop]:
        ids = [s.id for s in stops]
        if len(ids) != len(set(ids)):
            raise ValueError("stop ids must be unique")
        return stops


class DemandPoint(BaseModel):
    date: date
    count: float = Field(ge=0, allow_inf_nan=False)


class ForecastRequest(BaseModel):
    history: list[DemandPoint] = Field(description="Daily demand, e.g. completed claims per day. Missing days count as 0.")
    horizon_days: int = Field(default=7, ge=1, le=MAX_HORIZON_DAYS)
    lookback_weeks: int = Field(default=DEFAULT_LOOKBACK_WEEKS, ge=1, le=52)

    @field_validator("history")
    @classmethod
    def unique_dates(cls, history: list[DemandPoint]) -> list[DemandPoint]:
        dates = [p.date for p in history]
        if len(dates) != len(set(dates)):
            raise ValueError("history dates must be unique")
        return history


# ---------- Endpoints ----------


@app.get("/health")
def health():
    return {
        "status": "ok",
        "models_trained": False,
        "message": "No trained models. Forecast and route endpoints use rule-based baselines; matching stays in the NestJS backend.",
    }


@app.post("/forecast/demand")
def forecast_demand(req: ForecastRequest):
    history = {p.date: p.count for p in req.history}
    try:
        forecast = weekday_mean_forecast(history, req.horizon_days, req.lookback_weeks)
    except InsufficientHistory as e:
        return {
            "status": "insufficient_data",
            "trained": False,
            "required_days": MIN_HISTORY_DAYS,
            "available_days": e.available_days,
            "message": f"Send at least {MIN_HISTORY_DAYS} days of daily history to get a forecast.",
        }
    return {
        "status": "ok",
        "trained": False,
        "method": "weekday_mean",
        "forecast": forecast,
    }


@app.post("/routes/optimize")
def optimize_routes(req: RouteRequest):
    stops = req.stops
    points = [(s.lat, s.lng) for s in stops]
    offset = 0
    if req.start is not None:
        points.insert(0, (req.start.lat, req.start.lng))
        offset = 1

    order = optimize_order(points, closed=req.return_to_start)
    input_order = list(range(len(points)))
    ordered_ids = [stops[i - offset].id for i in order if i >= offset]

    return {
        "status": "ok",
        "method": "nearest_neighbor_2opt",
        "distance_metric": "haversine_km",
        "ordered_stop_ids": ordered_ids,
        "total_distance_km": round(path_length_km(points, order, req.return_to_start), 3),
        "input_order_distance_km": round(path_length_km(points, input_order, req.return_to_start), 3),
    }
