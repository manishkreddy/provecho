"""
Provecho Optional ML Service (FastAPI)

Important:
- Starts inactive/untrained until sufficient real, labelled platform data is collected.
- Never fabricates predictions or independently approves food safety.
"""

from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="Provecho ML Service", version="0.1.0")


class RouteStop(BaseModel):
    id: str
    lat: float
    lng: float


class RouteRequest(BaseModel):
    stops: list[RouteStop]


@app.get("/health")
def health():
    return {
        "status": "ok",
        "models_trained": False,
        "message": "ML models are not yet trained. Using rule-based matching in NestJS backend.",
    }


@app.post("/forecast/demand")
def forecast_demand():
    return {
        "status": "insufficient_data",
        "trained": False,
        "message": "Demand forecasting requires historical completed donation records before training XGBoost/LightGBM.",
    }


@app.post("/routes/optimize")
def optimize_routes(req: RouteRequest):
    """Placeholder for Google OR-Tools VRP route optimization once multi-stop routes are enabled."""
    return {
        "status": "rule_based_fallback",
        "ordered_stop_ids": [s.id for s in req.stops],
    }
