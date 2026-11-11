import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Deposito, PuntoRecoleccion, Vehiculo, Optimizacion, Ruta
from ..schemas import OptimizarRequest, OptimizarResponse, RutaOut
from ..services.vrp_runner import run_vrp_solver

router = APIRouter(prefix="/optimizar", tags=["Optimización de Rutas VRP"])

@router.post("", response_model=OptimizarResponse)
def ejecutar_optimizacion(req: OptimizarRequest, db: Session = Depends(get_db)):
    # 1. Obtener Depósito
    deposito = db.query(Deposito).first()
    if not deposito:
        raise HTTPException(status_code=400, detail="No se ha configurado el depósito municipal.")

    # 2. Obtener Puntos
    puntos_query = db.query(PuntoRecoleccion).filter(PuntoRecoleccion.activo == True)
    if req.punto_ids:
        puntos_query = puntos_query.filter(PuntoRecoleccion.id.in_(req.punto_ids))
    puntos = puntos_query.all()

    if not puntos:
        raise HTTPException(status_code=400, detail="No hay puntos de recolección seleccionados o activos.")

    # 3. Obtener Vehículos
    vehiculos_query = db.query(Vehiculo).filter(Vehiculo.disponible == True, Vehiculo.estado_operativo == "operativo")
    if req.vehiculo_ids:
        vehiculos_query = vehiculos_query.filter(Vehiculo.id.in_(req.vehiculo_ids))
    vehiculos = vehiculos_query.all()

    if not vehiculos:
        raise HTTPException(status_code=400, detail="No hay camiones recolectores disponibles en la flota.")

    # 4. Construir payload JSON de la instancia
    instance_payload = {
        "depot": {
            "id": deposito.id,
            "name": deposito.nombre,
            "lat": deposito.latitud,
            "lon": deposito.longitud
        },
        "points": [
            {
                "id": p.id,
                "name": p.nombre,
                "lat": p.latitud,
                "lon": p.longitud,
                "demand_kg": p.demanda_kg,
                "sector": p.sector,
                "is_active": p.activo
            }
            for p in puntos
        ],
        "vehicles": [
            {
                "id": v.id,
                "code": v.codigo,
                "capacity_kg": v.capacidad_kg,
                "is_available": v.disponible
            }
            for v in vehiculos
        ],
        "params": {
            "seed": req.semilla,
            "iterations": req.iteraciones,
            "local_search": req.busqueda_local,
            "num_threads": req.num_hilos,
            "num_processes": req.num_procesos
        }
    }

    # 5. Ejecutar resolvedor correspondiente
    resultado = run_vrp_solver(instance_payload, req.metodo)

    # 6. Persistir registro en Base de Datos
    es_factible = resultado.get("feasible", False)
    status_str = resultado.get("status", "UNKNOWN")
    tiempo_ms = float(resultado.get("execution_time_ms", 0.0))
    distancia_total = float(resultado.get("total_distance_km", 0.0))
    evals = int(resultado.get("evaluations", req.iteraciones))

    opt_record = Optimizacion(
        metodo=req.metodo,
        status=status_str,
        es_factible=es_factible,
        tiempo_ms=tiempo_ms,
        distancia_total_km=distancia_total,
        semilla=req.semilla,
        iteraciones=req.iteraciones,
        num_puntos=len(puntos),
        num_vehiculos=len(vehiculos),
        num_hilos=resultado.get("threads_used", req.num_hilos),
        num_procesos=resultado.get("processes_used", req.num_procesos),
        evaluaciones=evals,
        mensaje=resultado.get("message", "")
    )
    db.add(opt_record)
    db.flush() # Obtener id

    rutas_out = []
    for r in resultado.get("routes", []):
        r_rec = Ruta(
            optimizacion_id=opt_record.id,
            vehiculo_id=r["vehicle_id"],
            vehiculo_codigo=r["vehicle_code"],
            distancia_km=float(r.get("distance_km", 0.0)),
            carga_kg=float(r.get("load_kg", 0.0)),
            capacidad_kg=float(r.get("capacity_kg", 0.0)),
            secuencia_puntos_json=json.dumps(r.get("sequence", []))
        )
        db.add(r_rec)
        rutas_out.append(RutaOut(
            vehiculo_id=r["vehicle_id"],
            vehiculo_codigo=r["vehicle_code"],
            distancia_km=r["distance_km"],
            carga_kg=r["load_kg"],
            capacidad_kg=r["capacity_kg"],
            secuencia=r.get("sequence", [])
        ))

    db.commit()
    db.refresh(opt_record)

    return OptimizarResponse(
        id=opt_record.id,
        es_factible=es_factible,
        status=status_str,
        metodo=req.metodo,
        distancia_total_km=distancia_total,
        tiempo_ms=tiempo_ms,
        evaluaciones=evals,
        num_hilos=opt_record.num_hilos,
        num_procesos=opt_record.num_procesos,
        rutas=rutas_out,
        puntos_no_asignados=resultado.get("unassigned_points", []),
        mensaje=resultado.get("message")
    )

@router.get("/historial")
def listar_historial(limite: int = 20, db: Session = Depends(get_db)):
    optimizaciones = db.query(Optimizacion).order_by(Optimizacion.created_at.desc()).limit(limite).all()
    resultado = []
    for opt in optimizaciones:
        resultado.append({
            "id": opt.id,
            "fecha": opt.created_at.isoformat(),
            "metodo": opt.metodo,
            "status": opt.status,
            "es_factible": opt.es_factible,
            "tiempo_ms": opt.tiempo_ms,
            "distancia_total_km": opt.distancia_total_km,
            "num_puntos": opt.num_puntos,
            "num_vehiculos": opt.num_vehiculos,
            "num_hilos": opt.num_hilos,
            "num_procesos": opt.num_procesos,
            "total_rutas": len(opt.rutas),
            "mensaje": opt.mensaje
        })
    return resultado

@router.get("/historial/{id}")
def detalle_optimizacion(id: int, db: Session = Depends(get_db)):
    opt = db.query(Optimizacion).filter(Optimizacion.id == id).first()
    if not opt:
        raise HTTPException(status_code=404, detail="Optimización no encontrada")

    rutas = []
    for r in opt.rutas:
        rutas.append({
            "vehiculo_id": r.vehiculo_id,
            "vehiculo_codigo": r.vehiculo_codigo,
            "distancia_km": r.distancia_km,
            "carga_kg": r.carga_kg,
            "capacidad_kg": r.capacidad_kg,
            "secuencia": json.loads(r.secuencia_puntos_json)
        })

    return {
        "id": opt.id,
        "fecha": opt.created_at.isoformat(),
        "metodo": opt.metodo,
        "status": opt.status,
        "es_factible": opt.es_factible,
        "tiempo_ms": opt.tiempo_ms,
        "distancia_total_km": opt.distancia_total_km,
        "semilla": opt.semilla,
        "iteraciones": opt.iteraciones,
        "num_puntos": opt.num_puntos,
        "num_vehiculos": opt.num_vehiculos,
        "num_hilos": opt.num_hilos,
        "num_procesos": opt.num_procesos,
        "evaluaciones": opt.evaluaciones,
        "mensaje": opt.mensaje,
        "rutas": rutas
    }
