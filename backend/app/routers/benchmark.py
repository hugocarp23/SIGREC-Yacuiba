import csv
import io
import json
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Deposito, PuntoRecoleccion, Vehiculo, BenchmarkResultado
from ..schemas import BenchmarkRequest, BenchmarkResponse, BenchmarkFila
from ..services.vrp_runner import run_vrp_solver

router = APIRouter(prefix="/benchmark", tags=["Benchmarking y Rendimiento"])


@router.post("", response_model=BenchmarkResponse)
def ejecutar_benchmark(req: BenchmarkRequest, db: Session = Depends(get_db)):
    """
    Ejecuta un benchmark exclusivamente con los binarios C++ nativos.
    No utiliza tiempos estimados ni persiste resultados parciales.
    """
    try:
        if req.iteraciones < 1:
            raise HTTPException(status_code=400, detail="Las iteraciones deben ser mayores que cero.")

        if req.repeticiones < 1:
            raise HTTPException(status_code=400, detail="Se requiere al menos una repetición.")

        if not req.hilos_openmp or any(h < 1 or h > 4 for h in req.hilos_openmp):
            raise HTTPException(
                status_code=400,
                detail="Las configuraciones OpenMP deben estar entre 1 y 4 hilos."
            )

        if not req.procesos_mpi or any(p < 1 or p > 3 for p in req.procesos_mpi):
            raise HTTPException(
                status_code=400,
                detail="Las configuraciones MPI deben estar entre 1 y 3 procesos."
            )

        deposito = db.query(Deposito).first()
        if not deposito:
            raise HTTPException(status_code=400, detail="Depósito municipal no configurado.")

        tam_map = {"pequeno": 15, "mediano": 30, "grande": 60}
        num_puntos_deseados = tam_map[req.tamano]

        puntos = (
            db.query(PuntoRecoleccion)
            .filter(PuntoRecoleccion.activo == True)
            .limit(num_puntos_deseados)
            .all()
        )

        if len(puntos) < 5:
            raise HTTPException(
                status_code=400,
                detail=f"Se requieren al menos 5 puntos activos. Disponibles: {len(puntos)}."
            )

        vehiculos = (
            db.query(Vehiculo)
            .filter(
                Vehiculo.disponible == True,
                Vehiculo.estado_operativo == "operativo"
            )
            .all()
        )

        if not vehiculos:
            raise HTTPException(status_code=400, detail="No hay vehículos operativos disponibles.")

        base_payload = {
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
                    "is_active": True
                }
                for p in puntos
            ],
            "vehicles": [
                {
                    "id": v.id,
                    "code": v.codigo,
                    "capacity_kg": v.capacidad_kg,
                    "is_available": True
                }
                for v in vehiculos
            ]
        }

        filas_resultado = []
        registros_db = []

        def medir(metodo, hilos, procesos):
            tiempos = []
            distancias = []
            evaluaciones = []

            for rep in range(req.repeticiones):
                payload = json.loads(json.dumps(base_payload))
                payload["params"] = {
                    "seed": req.semilla + rep * 17,
                    "iterations": req.iteraciones,
                    "local_search": True,
                    "num_threads": hilos,
                    "num_processes": procesos
                }

                try:
                    resultado = run_vrp_solver(payload, metodo, strict=True)
                except Exception as exc:
                    raise HTTPException(
                        status_code=502,
                        detail=f"Falló la ejecución nativa {metodo}, repetición {rep + 1}: {str(exc)}"
                    ) from exc

                if not resultado.get("feasible", False):
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            f"{metodo} no encontró una solución factible "
                            f"en la repetición {rep + 1}. "
                            "No se guardaron resultados."
                        )
                    )

                tiempo = float(resultado.get("execution_time_ms", 0))
                distancia = float(resultado.get("total_distance_km", 0))
                evaluaciones_rep = int(resultado.get("evaluations", 0))

                if tiempo <= 0 or distancia < 0 or evaluaciones_rep <= 0:
                    raise HTTPException(
                        status_code=502,
                        detail=f"{metodo} devolvió métricas inválidas en la repetición {rep + 1}."
                    )

                tiempos.append(tiempo)
                distancias.append(distancia)
                evaluaciones.append(evaluaciones_rep)

            return {
                "tiempo": sum(tiempos) / len(tiempos),
                "distancia": sum(distancias) / len(distancias),
                "evaluaciones": round(sum(evaluaciones) / len(evaluaciones))
            }

        def agregar_fila(
            metodo,
            configuracion,
            hilos,
            procesos,
            unidades,
            medicion,
            referencia
        ):
            tiempo = medicion["tiempo"]
            distancia = medicion["distancia"]

            speedup = referencia / tiempo
            eficiencia = speedup / unidades

            fila = BenchmarkFila(
                configuracion=configuracion,
                metodo=metodo,
                unidades_p=unidades,
                hilos=hilos,
                procesos=procesos,
                tiempo_ms=round(tiempo, 4),
                distancia_km=round(distancia, 3),
                speedup=round(speedup, 3),
                eficiencia=round(eficiencia, 3),
                evaluaciones=medicion["evaluaciones"]
            )
            filas_resultado.append(fila)

            registros_db.append(
                BenchmarkResultado(
                    metodo=metodo,
                    tamano_problema=f"{req.tamano} ({len(puntos)})",
                    num_puntos=len(puntos),
                    num_vehiculos=len(vehiculos),
                    iteraciones=req.iteraciones,
                    semilla=req.semilla,
                    num_hilos=hilos,
                    num_procesos=procesos,
                    tiempo_ms=round(tiempo, 4),
                    distancia_km=round(distancia, 3),
                    evaluaciones=medicion["evaluaciones"],
                    speedup=round(speedup, 3),
                    eficiencia=round(eficiencia, 3)
                )
            )

        # 1. Referencia secuencial.
        secuencial = medir("sequential", 1, 1)
        t1 = secuencial["tiempo"]

        agregar_fila(
            "sequential",
            "Secuencial (T1)",
            1, 1, 1,
            secuencial,
            t1
        )

        # 2. OpenMP.
        for threads in req.hilos_openmp:
            medicion = medir("openmp", threads, 1)

            agregar_fila(
                "openmp",
                f"OpenMP ({threads} hilos)",
                threads, 1, threads,
                medicion,
                t1
            )

        # 3. MPI.
        for procesos in req.procesos_mpi:
            medicion = medir("mpi", 1, procesos)

            agregar_fila(
                "mpi",
                f"MPI ({procesos} procesos)",
                1, procesos, procesos,
                medicion,
                t1
            )

        # 4. Híbrido: tres procesos MPI y cuatro hilos OpenMP por proceso.
        hilos_hibrido = 4
        procesos_hibrido = 3
        unidades_hibrido = hilos_hibrido * procesos_hibrido

        hibrido = medir(
            "hybrid",
            hilos_hibrido,
            procesos_hibrido
        )

        agregar_fila(
            "hybrid",
            "Híbrido (3 procesos x 4 hilos = 12 unidades)",
            hilos_hibrido,
            procesos_hibrido,
            unidades_hibrido,
            hibrido,
            t1
        )

        # Persistir solamente cuando TODAS las mediciones fueron exitosas.
        db.add_all(registros_db)
        db.commit()

        return BenchmarkResponse(
            tamano=req.tamano,
            puntos_totales=len(puntos),
            vehiculos_totales=len(vehiculos),
            referencia_t1_ms=round(t1, 4),
            filas=filas_resultado
        )

    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error durante el benchmark. No se conservaron resultados parciales: {str(exc)}"
        ) from exc

@router.get("/resultados")
def listar_resultados(limite: int = 50, db: Session = Depends(get_db)):
    res = db.query(BenchmarkResultado).order_by(BenchmarkResultado.fecha.desc()).limit(limite).all()
    return res

@router.get("/exportar/csv")
def exportar_csv(db: Session = Depends(get_db)):
    resultados = db.query(BenchmarkResultado).order_by(BenchmarkResultado.fecha.desc()).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "ID", "Fecha", "Metodo", "TamanoProblema", "NumPuntos", "NumVehiculos",
        "Iteraciones", "Semilla", "Hilos", "Procesos", "Tiempo_ms", "Distancia_km",
        "Evaluaciones", "Speedup", "Eficiencia"
    ])
    for r in resultados:
        writer.writerow([
            r.id, r.fecha.isoformat(), r.metodo, r.tamano_problema, r.num_puntos, r.num_vehiculos,
            r.iteraciones, r.semilla, r.num_hilos, r.num_procesos, r.tiempo_ms, r.distancia_km,
            r.evaluaciones, r.speedup, r.eficiencia
        ])
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=sigrec_benchmark_resultados.csv"}
    )

@router.get("/exportar/json")
def exportar_json(db: Session = Depends(get_db)):
    resultados = db.query(BenchmarkResultado).order_by(BenchmarkResultado.fecha.desc()).all()
    data = [
        {
            "id": r.id,
            "fecha": r.fecha.isoformat(),
            "metodo": r.metodo,
            "tamano_problema": r.tamano_problema,
            "num_puntos": r.num_puntos,
            "num_vehiculos": r.num_vehiculos,
            "iteraciones": r.iteraciones,
            "semilla": r.semilla,
            "num_hilos": r.num_hilos,
            "num_procesos": r.num_procesos,
            "tiempo_ms": r.tiempo_ms,
            "distancia_km": r.distancia_km,
            "evaluaciones": r.evaluaciones,
            "speedup": r.speedup,
            "eficiencia": r.eficiencia
        }
        for r in resultados
    ]
    return Response(
        content=json.dumps(data, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=sigrec_benchmark_resultados.json"}
    )
