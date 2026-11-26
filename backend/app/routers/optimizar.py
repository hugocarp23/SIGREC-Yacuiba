import json
from datetime import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, asc, or_

from ..database import get_db
from ..models import Deposito, PuntoRecoleccion, Vehiculo, Optimizacion, Ruta, DescargaRelleno
from ..schemas import (
    OptimizarRequest,
    OptimizarResponse,
    RutaOut,
    DepositoOut,
    ViajeDetalle,
    HistorialResponse,
    HistorialItem,
    HistorialDetalle,
    ReportesIndicadores,
    MetodoComparacion
)
from ..services.vrp_runner import run_vrp_solver, enriquecer_rutas_con_relleno_y_costos
from ..services.report_exporter import (
    generar_csv_historial,
    generar_excel_reporte,
    generar_pdf_reporte_general,
    generar_pdf_optimizacion_individual
)

router = APIRouter(prefix="/optimizar", tags=["Optimización de Rutas VRP"])


@router.post("", response_model=OptimizarResponse)
def ejecutar_optimizacion(req: OptimizarRequest, db: Session = Depends(get_db)):
    """
    Ejecuta el algoritmo de optimización seleccionado (secuencial, openmp, mpi o hybrid),
    valida las restricciones operativas CVRP, registra de manera permanente el snapshot
    en PostgreSQL y actualiza el historial y reportes.
    """
    # 1. Obtener Garaje y Relleno Sanitario
    garaje = None
    if req.garaje_id:
        garaje = db.query(Deposito).filter(Deposito.id == req.garaje_id).first()
    if not garaje:
        garaje = db.query(Deposito).filter(Deposito.tipo == "garaje").first()

    relleno = None
    if req.relleno_id:
        relleno = db.query(Deposito).filter(Deposito.id == req.relleno_id).first()
    if not relleno:
        relleno = db.query(Deposito).filter(Deposito.tipo == "relleno_sanitario").first()

    # Fallbacks defensivos si no se encuentran
    if not garaje:
        garaje = db.query(Deposito).first()
        if not garaje:
            garaje = Deposito(
                nombre="Maestranza Municipal (Garaje de Camiones)",
                direccion="Av. San Martín / Maestranza Municipal Yacuiba",
                latitud=-21.9615,
                longitud=-63.6784,
                tipo="garaje",
                tiempo_servicio_min=10.0,
                estado="activo"
            )
            db.add(garaje)
            db.commit()
            db.refresh(garaje)

    if not relleno:
        relleno = db.query(Deposito).filter(Deposito.id != garaje.id).first()
        if not relleno:
            relleno = Deposito(
                nombre="Relleno Sanitario Municipal de Yacuiba",
                direccion="Zona Relleno Sanitario y Disposición Final (Afueras de Yacuiba)",
                latitud=-21.9777,
                longitud=-63.6386,
                tipo="relleno_sanitario",
                tiempo_servicio_min=15.0,
                estado="activo"
            )
            db.add(relleno)
            db.commit()
            db.refresh(relleno)

    # 2. Obtener Puntos de Recolección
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

    # 4. Construir payload JSON de la instancia para el solver
    instance_payload = {
        "depot": {
            "id": garaje.id,
            "name": garaje.nombre,
            "lat": garaje.latitud,
            "lon": garaje.longitud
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

    # 5. Ejecutar resolvedor matemático capturando errores reales
    try:
        resultado = run_vrp_solver(instance_payload, req.metodo)
    except Exception as exc:
        # Registrar optimización fallida en la base de datos
        err_record = Optimizacion(
            metodo=req.metodo,
            algoritmo="Clarke-Wright + 2-Opt",
            status="ERROR",
            es_factible=False,
            cumple_restricciones=False,
            tiempo_ms=0.0,
            distancia_total_km=0.0,
            semilla=req.semilla,
            iteraciones=req.iteraciones,
            num_puntos=len(puntos),
            num_vehiculos=len(vehiculos),
            num_hilos=req.num_hilos,
            num_procesos=req.num_procesos,
            evaluaciones=0,
            mensaje=f"Error durante el cómputo de la optimización: {str(exc)}"
        )
        db.add(err_record)
        db.commit()
        raise HTTPException(status_code=500, detail=f"Fallo en motor de optimización: {str(exc)}")

    # 6. Mapeos auxiliares para enriquecimiento logístico
    puntos_map = {
        p.id: {
            "id": p.id,
            "nombre": p.nombre,
            "latitud": p.latitud,
            "longitud": p.longitud,
            "demanda_kg": p.demanda_kg,
            "sector": p.sector,
            "prioridad": p.prioridad,
            "tiempo_servicio_min": p.tiempo_servicio_min
        }
        for p in puntos
    }

    vehiculos_map = {
        v.id: {
            "id": v.id,
            "codigo": v.codigo,
            "nombre": v.nombre,
            "capacidad_kg": v.capacidad_kg,
            "consumo_l_km": v.consumo_l_km,
            "costo_km_bs": v.costo_km_bs,
            "velocidad_promedio_kmh": v.velocidad_promedio_kmh
        }
        for v in vehiculos
    }

    garaje_dict = {
        "id": garaje.id,
        "nombre": garaje.nombre,
        "direccion": garaje.direccion,
        "latitud": garaje.latitud,
        "longitud": garaje.longitud,
        "tiempo_servicio_min": garaje.tiempo_servicio_min
    }

    relleno_dict = {
        "id": relleno.id,
        "nombre": relleno.nombre,
        "direccion": relleno.direccion,
        "latitud": relleno.latitud,
        "longitud": relleno.longitud,
        "tiempo_servicio_min": relleno.tiempo_servicio_min
    }

    # 7. Enriquecer con logística de múltiples viajes, descargas en relleno, combustible y costos
    resultado = enriquecer_rutas_con_relleno_y_costos(
        solucion=resultado,
        garaje=garaje_dict,
        relleno=relleno_dict,
        puntos_dict=puntos_map,
        vehiculos_dict=vehiculos_map,
        precio_diesel_bs=req.precio_diesel_bs,
        hora_inicio_str=req.hora_inicio
    )

    # 8. Validación exhaustiva de restricciones CVRP
    es_factible = bool(resultado.get("feasible", False))
    status_str = str(resultado.get("status", "FEASIBLE" if es_factible else "INFEASIBLE"))
    tiempo_ms = float(resultado.get("execution_time_ms", 0.0))
    distancia_total = float(resultado.get("total_distance_km", 0.0))
    combustible_total = float(resultado.get("combustible_estimado_l", 0.0))
    costo_total = float(resultado.get("costo_total_estimado_bs", 0.0))
    dist_ahorrada = float(resultado.get("distancia_ahorrada_km", 0.0))
    comb_ahorrado = float(resultado.get("combustible_ahorrado_l", 0.0))
    costo_ahorrado = float(resultado.get("costo_ahorrado_bs", 0.0))
    total_viajes = int(resultado.get("total_viajes_relleno", 0))
    evals = int(resultado.get("evaluations", req.iteraciones))
    threads_used = int(resultado.get("threads_used", req.num_hilos))
    processes_used = int(resultado.get("processes_used", req.num_procesos))

    # Validar que ningún viaje individual exceda la capacidad del vehículo
    restriccion_capacidad_valida = True
    puntos_visitados_set = set()
    visitas_duplicadas = False

    for r in resultado.get("routes", []):
        cap_camion = float(r.get("capacidad_kg", 5000.0))
        for v in r.get("viajes", []):
            if float(v.get("carga_recolectada_kg", 0.0)) > cap_camion * 1.02: # Tolerancia flotante
                restriccion_capacidad_valida = False
            for pid in v.get("puntos_visitados", []):
                if pid in puntos_visitados_set:
                    visitas_duplicadas = True
                puntos_visitados_set.add(pid)

    cumple_restricciones = es_factible and restriccion_capacidad_valida and not visitas_duplicadas

    # 9. Cálculo exacto y real de Speedup y Eficiencia paralela
    if req.metodo == "sequential":
        t_seq = tiempo_ms
        t_par = tiempo_ms
        speedup = 1.0
        eficiencia = 1.0
    else:
        t_par = tiempo_ms
        # Ejecutar referencia secuencial exacta sobre la misma instancia
        try:
            seq_instance = json.loads(json.dumps(instance_payload))
            seq_instance["params"]["num_threads"] = 1
            seq_instance["params"]["num_processes"] = 1
            seq_res = run_vrp_solver(seq_instance, "sequential")
            t_seq = float(seq_res.get("execution_time_ms", 0.0))
        except Exception:
            # Fallback a última corrida secuencial o tiempo paralelo
            last_seq = db.query(Optimizacion).filter(
                Optimizacion.metodo == "sequential",
                Optimizacion.es_factible == True
            ).order_by(Optimizacion.id.desc()).first()
            t_seq = float(last_seq.tiempo_ms) if last_seq else t_par

        if t_seq <= 0:
            t_seq = t_par

        speedup = round(t_seq / t_par, 3) if t_par > 0 else 1.0

        # Unidades de computación paralela (P)
        if req.metodo == "openmp":
            P = threads_used
        elif req.metodo == "mpi":
            P = processes_used
        else: # hybrid
            P = threads_used * processes_used
        P = max(1, P)
        eficiencia = round(speedup / P, 3)

    # 10. Persistir registro en Base de Datos como fotografía histórica permanente
    tiempo_total_recorrido = sum(float(r.get("tiempo_total_min", 0.0)) for r in resultado.get("routes", []))
    snapshot_resumen = {
        "garaje": garaje_dict,
        "relleno": relleno_dict,
        "unassigned_points": resultado.get("unassigned_points", []),
        "cvrp_validation": {
            "capacidad_valida": restriccion_capacidad_valida,
            "sin_duplicados": not visitas_duplicadas,
            "total_puntos_atendidos": len(puntos_visitados_set)
        }
    }

    opt_record = Optimizacion(
        metodo=req.metodo,
        algoritmo="Clarke-Wright + 2-Opt",
        status=status_str,
        es_factible=es_factible,
        cumple_restricciones=cumple_restricciones,
        tiempo_ms=tiempo_ms,
        tiempo_secuencial_ms=t_seq,
        tiempo_paralelo_ms=t_par,
        speedup=speedup,
        eficiencia=eficiencia,
        distancia_total_km=distancia_total,
        tiempo_total_recorrido_min=round(tiempo_total_recorrido, 1),
        combustible_estimado_l=combustible_total,
        costo_total_estimado_bs=costo_total,
        distancia_ahorrada_km=dist_ahorrada,
        combustible_ahorrado_l=comb_ahorrado,
        costo_ahorrado_bs=costo_ahorrado,
        total_viajes_relleno=total_viajes,
        garaje_id=garaje.id,
        relleno_id=relleno.id,
        semilla=req.semilla,
        iteraciones=req.iteraciones,
        num_puntos=len(puntos),
        num_vehiculos=len(vehiculos),
        num_hilos=threads_used,
        num_procesos=processes_used,
        evaluaciones=evals,
        snapshot_resumen_json=json.dumps(snapshot_resumen),
        mensaje=resultado.get("message", "Optimización calculada exitosamente.")
    )
    db.add(opt_record)
    db.flush()

    rutas_out = []
    for r in resultado.get("routes", []):
        v_id = r.get("vehiculo_id") or r.get("vehicle_id", 0)
        v_code = r.get("vehiculo_codigo") or r.get("vehicle_code", f"CAM-{v_id}")
        secuencia = r.get("secuencia") or r.get("sequence", [])
        carga_kg = float(r.get("carga_kg", 0.0))
        capacidad_kg = float(r.get("capacidad_kg", 5000.0))
        pct_capacidad = round((carga_kg / capacidad_kg * 100.0), 1) if capacidad_kg > 0 else 0.0

        # Snapshot inmutable de los puntos visitados en esta ruta
        puntos_en_ruta = [puntos_map[pid] for pid in secuencia if pid in puntos_map]

        r_rec = Ruta(
            optimizacion_id=opt_record.id,
            vehiculo_id=v_id,
            vehiculo_codigo=v_code,
            distancia_km=float(r.get("distancia_km", 0.0)),
            carga_kg=carga_kg,
            capacidad_kg=capacidad_kg,
            porcentaje_capacidad=pct_capacidad,
            puntos_asignados_count=len(secuencia),
            num_viajes=int(r.get("num_viajes", 1)),
            tiempo_total_min=float(r.get("tiempo_total_min", 0.0)),
            combustible_l=float(r.get("combustible_l", 0.0)),
            costo_bs=float(r.get("costo_bs", 0.0)),
            secuencia_puntos_json=json.dumps(secuencia),
            viajes_detalle_json=json.dumps(r.get("viajes", [])),
            snapshot_puntos_json=json.dumps(puntos_en_ruta)
        )
        db.add(r_rec)

        viajes_out = [
            ViajeDetalle(
                numero_viaje=v["numero_viaje"],
                origen=v["origen"],
                puntos_visitados=v["puntos_visitados"],
                carga_recolectada_kg=v["carga_recolectada_kg"],
                destino_descarga=v["destino_descarga"],
                distancia_tramo_km=v["distancia_tramo_km"],
                tiempo_estimado_min=v["tiempo_estimado_min"],
                hora_descarga_estimada=v.get("hora_descarga_estimada")
            )
            for v in r.get("viajes", [])
        ]

        # Registrar eventos de descarga en el relleno sanitario
        for v in r.get("viajes", []):
            descarga = DescargaRelleno(
                optimizacion_id=opt_record.id,
                vehiculo_id=v_id,
                vehiculo_codigo=v_code,
                numero_viaje=v["numero_viaje"],
                peso_descargado_kg=v["carga_recolectada_kg"],
                hora_llegada=v.get("hora_descarga_estimada", "10:00"),
                tiempo_descarga_min=15.0
            )
            db.add(descarga)

        rutas_out.append(RutaOut(
            vehiculo_id=v_id,
            vehiculo_codigo=v_code,
            distancia_km=r["distancia_km"],
            carga_kg=carga_kg,
            capacidad_kg=capacidad_kg,
            porcentaje_capacidad=pct_capacidad,
            puntos_asignados_count=len(secuencia),
            num_viajes=r["num_viajes"],
            tiempo_total_min=r["tiempo_total_min"],
            combustible_l=r["combustible_l"],
            costo_bs=r["costo_bs"],
            secuencia=secuencia,
            viajes=viajes_out,
            puntos_detalle=puntos_en_ruta
        ))

    # Marcar puntos atendidos como asignados
    for p in puntos:
        p.estado = "asignado"

    db.commit()
    db.refresh(opt_record)

    return OptimizarResponse(
        id=opt_record.id,
        es_factible=es_factible,
        status=status_str,
        algoritmo=opt_record.algoritmo,
        metodo=req.metodo,
        distancia_total_km=distancia_total,
        tiempo_ms=tiempo_ms,
        tiempo_secuencial_ms=t_seq,
        tiempo_paralelo_ms=t_par,
        speedup=speedup,
        eficiencia=eficiencia,
        cumple_restricciones=cumple_restricciones,
        num_puntos=len(puntos),
        num_vehiculos=len(vehiculos),
        tiempo_total_recorrido_min=round(tiempo_total_recorrido, 1),
        combustible_estimado_l=combustible_total,
        costo_total_estimado_bs=costo_total,
        distancia_ahorrada_km=dist_ahorrada,
        combustible_ahorrado_l=comb_ahorrado,
        costo_ahorrado_bs=costo_ahorrado,
        total_viajes_relleno=total_viajes,
        garaje=DepositoOut.model_validate(garaje),
        relleno=DepositoOut.model_validate(relleno),
        evaluaciones=evals,
        num_hilos=threads_used,
        num_procesos=processes_used,
        rutas=rutas_out,
        puntos_no_asignados=resultado.get("unassigned_points", []),
        mensaje=opt_record.mensaje,
        created_at=opt_record.created_at.isoformat(),
        fecha=opt_record.created_at.strftime("%Y-%m-%d %H:%M:%S")
    )


@router.get("/historial")
def listar_historial(
    page: Optional[int] = Query(None, ge=1),
    limit: Optional[int] = Query(None, ge=1, le=500),
    metodo: Optional[str] = None,
    algoritmo: Optional[str] = None,
    fecha_desde: Optional[str] = None,
    fecha_hasta: Optional[str] = None,
    estado: Optional[str] = None,
    busqueda: Optional[str] = None,
    order_by: str = Query("created_at"),
    order_dir: str = Query("desc"),
    db: Session = Depends(get_db)
):
    """
    Consulta el historial completo de optimizaciones registradas en PostgreSQL.
    Permite filtrado por algoritmo, método de procesamiento, fechas, búsqueda, ordenamiento y paginación.
    NO vuelve a ejecutar el algoritmo bajo ninguna circunstancia.
    """
    query = db.query(Optimizacion)

    # Filtros
    if metodo and metodo.lower() != "todos":
        query = query.filter(Optimizacion.metodo == metodo.lower())

    if algoritmo and algoritmo.lower() != "todos":
        query = query.filter(Optimizacion.algoritmo.ilike(f"%{algoritmo}%"))

    if estado and estado.lower() != "todos":
        if estado.upper() == "FACTIBLE":
            query = query.filter(Optimizacion.es_factible == True)
        elif estado.upper() == "NO_FACTIBLE":
            query = query.filter(Optimizacion.es_factible == False)
        else:
            query = query.filter(Optimizacion.status.ilike(f"%{estado}%"))

    if fecha_desde:
        try:
            f_desde = datetime.strptime(fecha_desde, "%Y-%m-%d")
            query = query.filter(Optimizacion.created_at >= f_desde)
        except Exception:
            pass

    if fecha_hasta:
        try:
            f_hasta = datetime.strptime(fecha_hasta + " 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.filter(Optimizacion.created_at <= f_hasta)
        except Exception:
            pass

    if busqueda:
        term = f"%{busqueda.strip()}%"
        is_num = busqueda.strip().replace("#", "").isdigit()
        if is_num:
            id_val = int(busqueda.strip().replace("#", ""))
            query = query.filter(or_(
                Optimizacion.id == id_val,
                Optimizacion.metodo.ilike(term),
                Optimizacion.algoritmo.ilike(term),
                Optimizacion.status.ilike(term)
            ))
        else:
            query = query.filter(or_(
                Optimizacion.metodo.ilike(term),
                Optimizacion.algoritmo.ilike(term),
                Optimizacion.status.ilike(term),
                Optimizacion.mensaje.ilike(term)
            ))

    total = query.count()

    # Ordenamiento
    order_col = getattr(Optimizacion, order_by, Optimizacion.created_at)
    if order_dir.lower() == "asc":
        query = query.order_by(asc(order_col))
    else:
        query = query.order_by(desc(order_col))

    # Paginación condicional (si page y limit se envían)
    if page is not None and limit is not None:
        items_db = query.offset((page - 1) * limit).limit(limit).all()
        total_pages = (total + limit - 1) // limit if limit > 0 else 1
    else:
        items_db = query.all()
        page = 1
        limit = total if total > 0 else 1
        total_pages = 1

    items_out = [
        HistorialItem(
            id=o.id,
            fecha=o.created_at.strftime("%Y-%m-%d %H:%M:%S"),
            created_at=o.created_at.isoformat(),
            algoritmo=getattr(o, "algoritmo", "Clarke-Wright + 2-Opt"),
            metodo=o.metodo,
            num_vehiculos=o.num_vehiculos,
            num_puntos=o.num_puntos,
            distancia_total_km=round(o.distancia_total_km, 2),
            tiempo_ms=round(o.tiempo_ms, 2),
            tiempo_secuencial_ms=round(getattr(o, "tiempo_secuencial_ms", o.tiempo_ms), 2),
            tiempo_paralelo_ms=round(getattr(o, "tiempo_paralelo_ms", o.tiempo_ms), 2),
            speedup=round(getattr(o, "speedup", 1.0), 3),
            eficiencia=round(getattr(o, "eficiencia", 1.0), 3),
            num_hilos=o.num_hilos,
            num_procesos=o.num_procesos,
            combustible_estimado_l=round(o.combustible_estimado_l, 2),
            costo_total_estimado_bs=round(o.costo_total_estimado_bs, 2),
            total_viajes_relleno=o.total_viajes_relleno,
            status=o.status,
            es_factible=o.es_factible,
            cumple_restricciones=getattr(o, "cumple_restricciones", o.es_factible),
            mensaje=o.mensaje
        )
        for o in items_db
    ]

    return {
        "items": items_out,
        "total": total,
        "page": page,
        "limit": limit,
        "total_pages": total_pages
    }


@router.get("/historial/{id}", response_model=HistorialDetalle)
def obtener_detalle_optimizacion(id: int, db: Session = Depends(get_db)):
    """
    Recupera la fotografía histórica completa de una optimización guardada en PostgreSQL.
    No reejecuta ningún cálculo.
    """
    opt = db.query(Optimizacion).filter(Optimizacion.id == id).first()
    if not opt:
        raise HTTPException(status_code=404, detail=f"Optimización #{id} no encontrada en el historial.")

    # Recuperar garaje y relleno asociados o guardados en snapshot
    garaje = None
    relleno = None
    snapshot_resumen = {}
    if opt.snapshot_resumen_json:
        try:
            snapshot_resumen = json.loads(opt.snapshot_resumen_json)
        except Exception:
            snapshot_resumen = {}

    if "garaje" in snapshot_resumen and snapshot_resumen["garaje"]:
        g_data = snapshot_resumen["garaje"]
        garaje = DepositoOut(
            id=g_data.get("id", 1),
            nombre=g_data.get("nombre", "Maestranza Municipal"),
            direccion=g_data.get("direccion", "Yacuiba"),
            latitud=g_data.get("latitud", -21.9615),
            longitud=g_data.get("longitud", -63.6784),
            tipo="garaje",
            tiempo_servicio_min=g_data.get("tiempo_servicio_min", 10.0),
            estado="activo",
            created_at=opt.created_at
        )
    elif opt.garaje_id:
        g_obj = db.query(Deposito).filter(Deposito.id == opt.garaje_id).first()
        if g_obj:
            garaje = DepositoOut.model_validate(g_obj)

    if "relleno" in snapshot_resumen and snapshot_resumen["relleno"]:
        r_data = snapshot_resumen["relleno"]
        relleno = DepositoOut(
            id=r_data.get("id", 2),
            nombre=r_data.get("nombre", "Relleno Sanitario"),
            direccion=r_data.get("direccion", "Afueras de Yacuiba"),
            latitud=r_data.get("latitud", -21.9777),
            longitud=r_data.get("longitud", -63.6386),
            tipo="relleno_sanitario",
            tiempo_servicio_min=r_data.get("tiempo_servicio_min", 15.0),
            estado="activo",
            created_at=opt.created_at
        )
    elif opt.relleno_id:
        r_obj = db.query(Deposito).filter(Deposito.id == opt.relleno_id).first()
        if r_obj:
            relleno = DepositoOut.model_validate(r_obj)

    # Rutas registradas
    rutas_db = db.query(Ruta).filter(Ruta.optimizacion_id == opt.id).all()
    rutas_out = []
    for r in rutas_db:
        try:
            secuencia = json.loads(r.secuencia_puntos_json)
        except Exception:
            secuencia = []
        try:
            viajes_raw = json.loads(r.viajes_detalle_json)
        except Exception:
            viajes_raw = []
        try:
            pts_detalle = json.loads(r.snapshot_puntos_json) if r.snapshot_puntos_json else []
        except Exception:
            pts_detalle = []

        viajes_out = [
            ViajeDetalle(
                numero_viaje=v.get("numero_viaje", 1),
                origen=v.get("origen", "Garaje"),
                puntos_visitados=v.get("puntos_visitados", []),
                carga_recolectada_kg=float(v.get("carga_recolectada_kg", 0.0)),
                destino_descarga=v.get("destino_descarga", "Relleno"),
                distancia_tramo_km=float(v.get("distancia_tramo_km", 0.0)),
                tiempo_estimado_min=float(v.get("tiempo_estimado_min", 0.0)),
                hora_descarga_estimada=v.get("hora_descarga_estimada")
            )
            for v in viajes_raw
        ]

        cap = float(r.capacidad_kg) if r.capacidad_kg else 5000.0
        carga = float(r.carga_kg) if r.carga_kg else 0.0
        pct = round((carga / cap * 100.0), 1) if cap > 0 else 0.0

        rutas_out.append(RutaOut(
            vehiculo_id=r.vehiculo_id,
            vehiculo_codigo=r.vehiculo_codigo,
            distancia_km=round(r.distancia_km, 2),
            carga_kg=round(carga, 1),
            capacidad_kg=round(cap, 1),
            porcentaje_capacidad=pct,
            puntos_asignados_count=getattr(r, "puntos_asignados_count", len(secuencia)),
            num_viajes=r.num_viajes,
            tiempo_total_min=round(r.tiempo_total_min, 1),
            combustible_l=round(r.combustible_l, 2),
            costo_bs=round(r.costo_bs, 2),
            secuencia=secuencia,
            viajes=viajes_out,
            puntos_detalle=pts_detalle
        ))

    return HistorialDetalle(
        id=opt.id,
        es_factible=opt.es_factible,
        status=opt.status,
        algoritmo=getattr(opt, "algoritmo", "Clarke-Wright + 2-Opt"),
        metodo=opt.metodo,
        distancia_total_km=round(opt.distancia_total_km, 2),
        tiempo_ms=round(opt.tiempo_ms, 2),
        tiempo_secuencial_ms=round(getattr(opt, "tiempo_secuencial_ms", opt.tiempo_ms), 2),
        tiempo_paralelo_ms=round(getattr(opt, "tiempo_paralelo_ms", opt.tiempo_ms), 2),
        speedup=round(getattr(opt, "speedup", 1.0), 3),
        eficiencia=round(getattr(opt, "eficiencia", 1.0), 3),
        cumple_restricciones=getattr(opt, "cumple_restricciones", opt.es_factible),
        num_puntos=opt.num_puntos,
        num_vehiculos=opt.num_vehiculos,
        tiempo_total_recorrido_min=round(getattr(opt, "tiempo_total_recorrido_min", 0.0), 1),
        combustible_estimado_l=round(opt.combustible_estimado_l, 2),
        costo_total_estimado_bs=round(opt.costo_total_estimado_bs, 2),
        distancia_ahorrada_km=round(opt.distancia_ahorrada_km, 2),
        combustible_ahorrado_l=round(opt.combustible_ahorrado_l, 2),
        costo_ahorrado_bs=round(opt.costo_ahorrado_bs, 2),
        total_viajes_relleno=opt.total_viajes_relleno,
        garaje=garaje,
        relleno=relleno,
        evaluaciones=opt.evaluaciones,
        num_hilos=opt.num_hilos,
        num_procesos=opt.num_procesos,
        rutas=rutas_out,
        puntos_no_asignados=snapshot_resumen.get("unassigned_points", []),
        mensaje=opt.mensaje,
        created_at=opt.created_at.isoformat(),
        fecha=opt.created_at.strftime("%Y-%m-%d %H:%M:%S")
    )


@router.get("/reportes/metricas", response_model=ReportesIndicadores)
def obtener_metricas_reportes(db: Session = Depends(get_db)):
    """
    Calcula indicadores consolidados, comparación rigurosa entre algoritmos (Secuencial, OpenMP, MPI, Híbrido),
    evolución temporal y utilización de flota basados estrictamente en datos reales almacenados en PostgreSQL.
    """
    total_opts = db.query(Optimizacion).count()
    factibles_query = db.query(Optimizacion).filter(Optimizacion.es_factible == True)
    factibles = factibles_query.all()

    if not factibles:
        return ReportesIndicadores(
            total_optimizaciones=total_opts,
            distancia_total_optimizada_km=0.0,
            distancia_promedio_km=0.0,
            tiempo_promedio_ms=0.0,
            total_vehiculos_utilizados=0,
            total_puntos_atendidos=0,
            ahorro_distancia_km=0.0,
            ahorro_combustible_l=0.0,
            ahorro_costos_bs=0.0,
            tiene_referencia_ahorro=False,
            comparacion_algoritmos=[],
            evolucion_temporal=[],
            utilizacion_vehiculos=[]
        )

    # 1. Indicadores generales
    distancia_total = sum(o.distancia_total_km for o in factibles)
    distancia_prom = distancia_total / len(factibles)
    tiempo_prom = sum(o.tiempo_ms for o in factibles) / len(factibles)
    total_vehiculos = sum(o.num_vehiculos for o in factibles)
    total_puntos = sum(o.num_puntos for o in factibles)

    ahorro_distancia = sum(o.distancia_ahorrada_km for o in factibles if o.distancia_ahorrada_km > 0)
    ahorro_combustible = sum(o.combustible_ahorrado_l for o in factibles if o.combustible_ahorrado_l > 0)
    ahorro_costos = sum(o.costo_ahorrado_bs for o in factibles if o.costo_ahorrado_bs > 0)
    tiene_referencia = ahorro_distancia > 0

    # 2. Comparación entre algoritmos
    metodos_map = {
        "sequential": "Secuencial",
        "openmp": "OpenMP (Multi-hilo)",
        "mpi": "OpenMPI (Clúster)",
        "hybrid": "Híbrido (MPI + OMP)"
    }

    comparacion_list = []
    for m_key, m_name in metodos_map.items():
        m_opts = [o for o in factibles if o.metodo == m_key]
        if m_opts:
            t_prom = sum(o.tiempo_ms for o in m_opts) / len(m_opts)
            sp_prom = sum(getattr(o, "speedup", 1.0) for o in m_opts) / len(m_opts)
            ef_prom = sum(getattr(o, "eficiencia", 1.0) for o in m_opts) / len(m_opts)
            d_prom = sum(o.distancia_total_km for o in m_opts) / len(m_opts)
            h_tip = m_opts[-1].num_hilos
            p_tip = m_opts[-1].num_procesos

            comparacion_list.append(MetodoComparacion(
                metodo=m_key,
                nombre_display=m_name,
                total_ejecuciones=len(m_opts),
                tiempo_promedio_ms=round(t_prom, 3),
                speedup_promedio=round(sp_prom, 3),
                eficiencia_promedio=round(ef_prom, 3),
                distancia_promedio_km=round(d_prom, 2),
                num_hilos=h_tip,
                num_procesos=p_tip
            ))

    # 3. Evolución temporal de optimizaciones (orden cronológico ascendente)
    evolucion_query = db.query(Optimizacion).filter(Optimizacion.es_factible == True).order_by(Optimizacion.created_at.asc()).limit(30).all()
    evolucion_temporal = [
        {
            "id": o.id,
            "fecha": o.created_at.strftime("%d/%m %H:%M"),
            "metodo": o.metodo,
            "distancia_km": round(o.distancia_total_km, 2),
            "tiempo_ms": round(o.tiempo_ms, 2),
            "speedup": round(getattr(o, "speedup", 1.0), 2),
            "eficiencia": round(getattr(o, "eficiencia", 1.0), 2),
            "combustible_l": round(o.combustible_estimado_l, 2),
            "costo_bs": round(o.costo_total_estimado_bs, 2)
        }
        for o in evolucion_query
    ]

    # 4. Utilización de vehículos
    rutas_recientes = db.query(Ruta).join(Optimizacion).filter(Optimizacion.es_factible == True).order_by(Ruta.id.desc()).limit(100).all()
    utilizacion_vehiculos = []
    vehiculo_agrupado: Dict[str, List[float]] = {}
    for r in rutas_recientes:
        v_code = r.vehiculo_codigo
        cap = float(r.capacidad_kg) if r.capacidad_kg else 5000.0
        carga = float(r.carga_kg) if r.carga_kg else 0.0
        pct = (carga / cap * 100.0) if cap > 0 else 0.0
        vehiculo_agrupado.setdefault(v_code, []).append(pct)

    for v_code, pcts in vehiculo_agrupado.items():
        utilizacion_vehiculos.append({
            "vehiculo": v_code,
            "utilizacion_promedio_pct": round(sum(pcts) / len(pcts), 1),
            "rutas_analizadas": len(pcts)
        })

    return ReportesIndicadores(
        total_optimizaciones=total_opts,
        distancia_total_optimizada_km=round(distancia_total, 2),
        distancia_promedio_km=round(distancia_prom, 2),
        tiempo_promedio_ms=round(tiempo_prom, 2),
        total_vehiculos_utilizados=total_vehiculos,
        total_puntos_atendidos=total_puntos,
        ahorro_distancia_km=round(ahorro_distancia, 2),
        ahorro_combustible_l=round(ahorro_combustible, 2),
        ahorro_costos_bs=round(ahorro_costos, 2),
        tiene_referencia_ahorro=tiene_referencia,
        comparacion_algoritmos=comparacion_list,
        evolucion_temporal=evolucion_temporal,
        utilizacion_vehiculos=utilizacion_vehiculos
    )


@router.get("/exportar-csv")
def exportar_historial_csv(
    metodo: Optional[str] = None,
    fecha_desde: Optional[str] = None,
    fecha_hasta: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Genera y descarga el archivo CSV con los registros históricos de optimización."""
    query = db.query(Optimizacion)
    if metodo and metodo != "todos":
        query = query.filter(Optimizacion.metodo == metodo)
    if fecha_desde:
        try:
            query = query.filter(Optimizacion.created_at >= datetime.strptime(fecha_desde, "%Y-%m-%d"))
        except Exception:
            pass
    if fecha_hasta:
        try:
            query = query.filter(Optimizacion.created_at <= datetime.strptime(fecha_hasta + " 23:59:59", "%Y-%m-%d %H:%M:%S"))
        except Exception:
            pass

    opts = query.order_by(Optimizacion.id.desc()).all()
    csv_bytes = generar_csv_historial(opts)

    filename = f"sigrec_historial_optimizaciones_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/exportar-excel")
def exportar_reporte_excel(db: Session = Depends(get_db)):
    """Genera y descarga el informe consolidado en Excel con 4 hojas separadas."""
    opts = db.query(Optimizacion).order_by(Optimizacion.id.desc()).all()
    rutas = db.query(Ruta).join(Optimizacion).order_by(Ruta.id.desc()).limit(500).all()
    metricas = obtener_metricas_reportes(db).model_dump()

    excel_bytes = generar_excel_reporte(opts, rutas, metricas)
    filename = f"sigrec_reporte_consolidado_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"

    return Response(
        content=excel_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/exportar-pdf")
def exportar_reporte_pdf(db: Session = Depends(get_db)):
    """Genera y descarga el informe ejecutivo general en PDF con tablas, gráficos y conclusiones."""
    opts = db.query(Optimizacion).order_by(Optimizacion.id.desc()).limit(50).all()
    metricas = obtener_metricas_reportes(db).model_dump()

    pdf_bytes = generar_pdf_reporte_general(metricas, opts)
    filename = f"sigrec_informe_tecnico_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/historial/{id}/pdf")
def exportar_detalle_optimizacion_pdf(id: int, db: Session = Depends(get_db)):
    """Genera y descarga el informe PDF detallado de una corrida de optimización individual."""
    opt = db.query(Optimizacion).filter(Optimizacion.id == id).first()
    if not opt:
        raise HTTPException(status_code=404, detail="Optimización no encontrada.")

    rutas = db.query(Ruta).filter(Ruta.optimizacion_id == id).all()
    garaje = db.query(Deposito).filter(Deposito.id == opt.garaje_id).first() if opt.garaje_id else None
    relleno = db.query(Deposito).filter(Deposito.id == opt.relleno_id).first() if opt.relleno_id else None

    pdf_bytes = generar_pdf_optimizacion_individual(opt, rutas, garaje, relleno)
    filename = f"sigrec_optimizacion_{id}_{datetime.now().strftime('%Y%m%d')}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/historial-descargas", response_model=List[Dict[str, Any]])
def obtener_historial_descargas(db: Session = Depends(get_db)):
    """Obtiene el historial de descargas registradas en el Relleno Sanitario."""
    descargas = db.query(DescargaRelleno).order_by(DescargaRelleno.id.desc()).limit(50).all()
    return [
        {
            "id": d.id,
            "optimizacion_id": d.optimizacion_id,
            "vehiculo_codigo": d.vehiculo_codigo,
            "numero_viaje": d.numero_viaje,
            "peso_descargado_kg": d.peso_descargado_kg,
            "hora_llegada": d.hora_llegada,
            "tiempo_descarga_min": d.tiempo_descarga_min,
            "created_at": d.created_at.isoformat()
        }
        for d in descargas
    ]
