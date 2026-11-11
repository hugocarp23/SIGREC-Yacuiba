import pytest
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["system"] == "SIGREC"

def test_auth_login_admin():
    response = client.post("/api/auth/login", json={
        "email": "admin@sigrec.uajms.bo",
        "password": "admin123"
    })
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user_role"] == "admin"

def test_puntos_crud():
    # List
    response = client.get("/api/puntos")
    assert response.status_code == 200
    puntos = response.json()
    assert len(puntos) >= 15 # Initial seed

    # Create
    nuevo_punto = {
        "nombre": "Punto Test Yacuiba",
        "descripcion": "Punto de prueba automatizada",
        "latitud": -21.9600,
        "longitud": -63.6700,
        "demanda_kg": 350.0,
        "sector": "Centro",
        "activo": True,
        "es_simulado": True
    }
    res_crear = client.post("/api/puntos", json=nuevo_punto)
    assert res_crear.status_code == 201
    pt = res_crear.json()
    pt_id = pt["id"]

    # Read
    res_get = client.get(f"/api/puntos/{pt_id}")
    assert res_get.status_code == 200
    assert res_get.json()["nombre"] == "Punto Test Yacuiba"

    # Delete
    res_del = client.delete(f"/api/puntos/{pt_id}")
    assert res_del.status_code == 200

def test_vehiculos_crud():
    response = client.get("/api/vehiculos")
    assert response.status_code == 200
    vehiculos = response.json()
    assert len(vehiculos) >= 3

def test_deposito():
    response = client.get("/api/deposito")
    assert response.status_code == 200
    dep = response.json()
    assert "Yacuiba" in dep["nombre"]
    assert dep["latitud"] < 0.0

def test_optimizacion_endpoint():
    req = {
        "metodo": "sequential",
        "semilla": 42,
        "iteraciones": 100,
        "busqueda_local": True,
        "num_hilos": 1,
        "num_procesos": 1
    }
    response = client.post("/api/optimizar", json=req)
    assert response.status_code == 200
    data = response.json()
    assert data["es_factible"] is True
    assert data["distancia_total_km"] > 0.0
    assert len(data["rutas"]) > 0

def test_dashboard_endpoint():
    response = client.get("/api/dashboard")
    assert response.status_code == 200
    data = response.json()
    assert data["total_puntos"] >= 15
    assert data["total_vehiculos"] >= 3
    assert data["demanda_total_kg"] > 0.0

def test_cluster_status_endpoint():
    response = client.get("/api/cluster/status")
    assert response.status_code == 200
    data = response.json()
    assert "nodos" in data
    assert len(data["nodos"]) == 3
