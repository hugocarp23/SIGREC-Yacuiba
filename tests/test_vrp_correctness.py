import pytest
from backend.app.services.vrp_runner import haversine, solve_vrp_python_engine

def test_haversine_accuracy():
    # Distance from Yacuiba (-21.9615, -63.6784) to Pocitos frontera (-22.0230, -63.6810) is approx 6.8 km
    d = haversine(-21.9615, -63.6784, -22.0230, -63.6810)
    assert 6.0 <= d <= 7.5
    # Distance to same point is 0
    assert haversine(-21.9615, -63.6784, -21.9615, -63.6784) == 0.0

def test_vrp_infeasible_when_demand_exceeds_capacity():
    instance = {
        "depot": {"id": 0, "name": "Depot", "lat": -21.96, "lon": -63.68},
        "points": [
            {"id": 1, "name": "P1", "lat": -21.95, "lon": -63.68, "demand_kg": 6000.0, "is_active": True}
        ],
        "vehicles": [
            {"id": 1, "code": "CAM-01", "capacity_kg": 5000.0, "is_available": True}
        ],
        "params": {"seed": 42, "iterations": 100}
    }
    res = solve_vrp_python_engine(instance, "sequential")
    assert res["feasible"] is False
    assert "INFEASIBLE" in res["status"]

def test_vrp_feasible_and_constraints_satisfied():
    instance = {
        "depot": {"id": 0, "name": "Depot", "lat": -21.9615, "lon": -63.6784},
        "points": [
            {"id": 1, "name": "P1", "lat": -21.9628, "lon": -63.6780, "demand_kg": 500.0, "is_active": True},
            {"id": 2, "name": "P2", "lat": -21.9645, "lon": -63.6735, "demand_kg": 600.0, "is_active": True},
            {"id": 3, "name": "P3", "lat": -21.9540, "lon": -63.6820, "demand_kg": 400.0, "is_active": True},
            {"id": 4, "name": "P4", "lat": -21.9605, "lon": -63.6765, "demand_kg": 300.0, "is_active": True},
            {"id": 5, "name": "P5", "lat": -21.9750, "lon": -63.6650, "demand_kg": 500.0, "is_active": True}
        ],
        "vehicles": [
            {"id": 1, "code": "CAM-01", "capacity_kg": 3000.0, "is_available": True},
            {"id": 2, "code": "CAM-02", "capacity_kg": 3000.0, "is_available": True}
        ],
        "params": {"seed": 42, "iterations": 500, "local_search": True}
    }
    res = solve_vrp_python_engine(instance, "sequential")
    assert res["feasible"] is True
    assert res["status"] == "FEASIBLE"
    assert res["total_distance_km"] > 0.0

    # Invariants verification
    visited_points = []
    for route in res["routes"]:
        assert route["load_kg"] <= route["capacity_kg"] + 1e-4
        visited_points.extend(route["sequence"])

    # Unique visits: exactly 5 points
    assert len(visited_points) == 5
    assert set(visited_points) == {1, 2, 3, 4, 5}

def test_vrp_reproducibility():
    instance = {
        "depot": {"id": 0, "name": "Depot", "lat": -21.9615, "lon": -63.6784},
        "points": [
            {"id": 1, "name": "P1", "lat": -21.9628, "lon": -63.6780, "demand_kg": 500.0, "is_active": True},
            {"id": 2, "name": "P2", "lat": -21.9645, "lon": -63.6735, "demand_kg": 600.0, "is_active": True},
            {"id": 3, "name": "P3", "lat": -21.9540, "lon": -63.6820, "demand_kg": 400.0, "is_active": True}
        ],
        "vehicles": [
            {"id": 1, "code": "CAM-01", "capacity_kg": 3000.0, "is_available": True}
        ],
        "params": {"seed": 12345, "iterations": 200, "local_search": True}
    }
    res1 = solve_vrp_python_engine(instance, "sequential")
    res2 = solve_vrp_python_engine(instance, "sequential")

    assert res1["total_distance_km"] == res2["total_distance_km"]
    assert res1["routes"][0]["sequence"] == res2["routes"][0]["sequence"]
