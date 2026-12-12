"""Heuristic multi-stop route ordering.

Nearest-neighbour construction followed by 2-opt improvement, using
great-circle (haversine) distances. Deterministic and dependency-free; good
for the handful of stops a single volunteer run has. Road distances, time
windows and vehicle capacity are not modelled.
"""

from __future__ import annotations

import math

EARTH_RADIUS_KM = 6371.0088

Point = tuple[float, float]  # (lat, lng)


def haversine_km(a: Point, b: Point) -> float:
    lat1, lng1 = map(math.radians, a)
    lat2, lng2 = map(math.radians, b)
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(h)))


def path_length_km(points: list[Point], order: list[int], closed: bool) -> float:
    total = sum(haversine_km(points[order[i]], points[order[i + 1]]) for i in range(len(order) - 1))
    if closed and len(order) > 1:
        total += haversine_km(points[order[-1]], points[order[0]])
    return total


def nearest_neighbor(points: list[Point]) -> list[int]:
    """Greedy tour from index 0. Ties go to the lower index, so output is stable."""
    n = len(points)
    order = [0]
    remaining = set(range(1, n))
    while remaining:
        here = points[order[-1]]
        nxt = min(remaining, key=lambda j: (haversine_km(here, points[j]), j))
        order.append(nxt)
        remaining.remove(nxt)
    return order


def two_opt(points: list[Point], order: list[int], closed: bool) -> list[int]:
    """Improve the order by reversing segments; position 0 stays fixed."""
    order = list(order)
    n = len(order)
    d = lambda i, j: haversine_km(points[i], points[j])  # noqa: E731
    improved = True
    while improved:
        improved = False
        for i in range(1, n - 1):
            for j in range(i + 1, n):
                a, b = order[i - 1], order[i]
                c = order[j]
                if j + 1 < n:
                    nxt = order[j + 1]
                elif closed:
                    nxt = order[0]
                else:
                    nxt = None
                before = d(a, b) + (d(c, nxt) if nxt is not None else 0.0)
                after = d(a, c) + (d(b, nxt) if nxt is not None else 0.0)
                if after < before - 1e-9:
                    order[i : j + 1] = reversed(order[i : j + 1])
                    improved = True
    return order


def optimize_order(points: list[Point], closed: bool = False) -> list[int]:
    """Return an order over `points` that starts at index 0."""
    if len(points) <= 2:
        return list(range(len(points)))
    return two_opt(points, nearest_neighbor(points), closed)
