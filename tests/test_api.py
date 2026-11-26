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
        "tipo_residuo": "Plasticos",
        "prioridad": "Alta",
        "tiempo_servicio_min": 6.0,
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

    # Update Coordinates
    update_data = {
        "latitud": -21.964512,
        "longitud": -63.673489
    }
    res_update = client.put(f"/api/puntos/{pt_id}", json=update_data)
    assert res_update.status_code == 200
    pt_updated = res_update.json()
    assert abs(pt_updated["latitud"] - (-21.964512)) < 1e-5
    assert abs(pt_updated["longitud"] - (-63.673489)) < 1e-5
    assert pt_updated["nombre"] == "Punto Test Yacuiba"

    # Verify Persistence
    res_get_updated = client.get(f"/api/puntos/{pt_id}")
    assert res_get_updated.status_code == 200
    assert abs(res_get_updated.json()["latitud"] - (-21.964512)) < 1e-5

    # Invalid Coordinates Validation
    res_invalid_lat = client.put(f"/api/puntos/{pt_id}", json={"latitud": 95.0})
    assert res_invalid_lat.status_code in [400, 422]

    res_invalid_lon = client.put(f"/api/puntos/{pt_id}", json={"longitud": -195.0})
    assert res_invalid_lon.status_code in [400, 422]

    # Delete
    res_del = client.delete(f"/api/puntos/{pt_id}")
    assert res_del.status_code == 200

def test_vehiculos_crud():
    response = client.get("/api/vehiculos")
    assert response.status_code == 200
    vehiculos = response.json()
    assert len(vehiculos) >= 3

def test_depositos_garaje_y_relleno():
    # Depósito default
    response = client.get("/api/deposito")
    assert response.status_code == 200
    dep = response.json()
    assert "Maestranza" in dep["nombre"] or "Yacuiba" in dep["nombre"]

    # Lista de todas las ubicaciones (debe incluir Garaje y Relleno)
    res_todos = client.get("/api/deposito/todos")
    assert res_todos.status_code == 200
    todos = res_todos.json()
    assert len(todos) >= 2
    tipos = [d["tipo"] for d in todos]
    assert "garaje" in tipos
    assert "relleno_sanitario" in tipos

    # Endpoints directos
    res_garaje = client.get("/api/deposito/garaje")
    assert res_garaje.status_code == 200
    assert res_garaje.json()["tipo"] == "garaje"

    res_relleno = client.get("/api/deposito/relleno")
    assert res_relleno.status_code == 200
    assert res_relleno.json()["tipo"] == "relleno_sanitario"

def test_analisis_residuos_endpoint():
    response = client.get("/api/puntos/analisis-residuos")
    assert response.status_code == 200
    data = response.json()
    assert "peso_total_residuos_kg" in data
    assert "total_recuperable_kg" in data
    assert "total_disposicion_final_kg" in data
    assert len(data["categorias"]) >= 5
    assert len(data["ranking_barrios"]) > 0

def test_incidencias_crud():
    # Registrar incidencia de avería
    payload = {
        "tipo": "averia_camion",
        "titulo": "Falla de embrague en CAM-01",
        "descripcion": "Camión no enciende por falla en bomba",
        "vehiculo_id": 1
    }
    res_crear = client.post("/api/incidencias", json=payload)
    assert res_crear.status_code == 201
    inc = res_crear.json()
    inc_id = inc["id"]
    assert inc["activa"] is True

    # Listar incidencias
    res_list = client.get("/api/incidencias")
    assert res_list.status_code == 200
    assert any(x["id"] == inc_id for x in res_list.json())

    # Resolver incidencia
    res_res = client.put(f"/api/incidencias/{inc_id}", json={"activa": False, "resolucion": "Reparado"})
    assert res_res.status_code == 200
    assert res_res.json()["activa"] is False

    # Eliminar
    res_del = client.delete(f"/api/incidencias/{inc_id}")
    assert res_del.status_code == 200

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
    # Verificación de nuevos campos operativos
    assert "combustible_estimado_l" in data
    assert "costo_total_estimado_bs" in data
    assert "total_viajes_relleno" in data
    assert data["garaje"] is not None
    assert data["relleno"] is not None

def test_historial_descargas_endpoint():
    response = client.get("/api/optimizar/historial-descargas")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)

def test_dashboard_endpoint():
    response = client.get("/api/dashboard")
    assert response.status_code == 200
    data = response.json()
    assert data["total_puntos"] >= 15
    assert data["total_vehiculos"] >= 3
    assert data["demanda_total_kg"] > 0.0
    assert "combustible_total_l" in data
    assert "costo_total_bs" in data
    assert "barrios_atendidos" in data

def test_cluster_status_endpoint():
    response = client.get("/api/cluster/status")
    assert response.status_code == 200
    data = response.json()
    assert "nodos" in data
    assert len(data["nodos"]) == 3
