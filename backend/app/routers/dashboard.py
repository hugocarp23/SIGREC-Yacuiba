from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from ..database import get_db
from ..models import PuntoRecoleccion, Vehiculo, Optimizacion
from ..schemas import DashboardMetrics
from ..services.cluster_monitor import get_cluster_status

router = APIRouter(prefix="/dashboard", tags=["Dashboard Principal"])

@router.get("", response_model=DashboardMetrics)
def obtener_metricas_dashboard(db: Session = Depends(get_db)):
    total_vehiculos = db.query(Vehiculo).count()
    vehiculos_disp = db.query(Vehiculo).filter(Vehiculo.disponible == True, Vehiculo.estado_operativo == "operativo").count()

    total_puntos = db.query(PuntoRecoleccion).count()
    puntos_activos = db.query(PuntoRecoleccion).filter(PuntoRecoleccion.activo == True).count()

    demanda_total = db.query(func.sum(PuntoRecoleccion.demanda_kg)).filter(PuntoRecoleccion.activo == True).scalar() or 0.0
    capacidad_total = db.query(func.sum(Vehiculo.capacidad_kg)).filter(Vehiculo.disponible == True, Vehiculo.estado_operativo == "operativo").scalar() or 0.0

    total_opts = db.query(Optimizacion).count()
    distancia_acumulada = db.query(func.sum(Optimizacion.distancia_total_km)).filter(Optimizacion.es_factible == True).scalar() or 0.0
    combustible_acumulado = db.query(func.sum(Optimizacion.combustible_estimado_l)).filter(Optimizacion.es_factible == True).scalar() or 0.0
    costo_acumulado = db.query(func.sum(Optimizacion.costo_total_estimado_bs)).filter(Optimizacion.es_factible == True).scalar() or 0.0

    barrios_count = db.query(func.count(func.distinct(PuntoRecoleccion.sector))).filter(PuntoRecoleccion.activo == True).scalar() or 0
    puntos_criticos_count = db.query(PuntoRecoleccion).filter(
        PuntoRecoleccion.activo == True,
        (PuntoRecoleccion.prioridad.in_(["Alta", "Critica"])) | (PuntoRecoleccion.demanda_kg >= 500.0)
    ).count()

    recientes_objs = db.query(Optimizacion).order_by(Optimizacion.created_at.desc()).limit(5).all()
    recientes = [
        {
            "id": o.id,
            "fecha": o.created_at.strftime("%Y-%m-%d %H:%M"),
            "metodo": o.metodo,
            "status": o.status,
            "distancia_km": o.distancia_total_km,
            "tiempo_ms": o.tiempo_ms,
            "puntos": o.num_puntos,
            "vehiculos": o.num_vehiculos,
            "combustible_l": o.combustible_estimado_l,
            "costo_bs": o.costo_total_estimado_bs,
            "viajes_relleno": o.total_viajes_relleno
        }
        for o in recientes_objs
    ]

    c_status = get_cluster_status()

    return DashboardMetrics(
        total_vehiculos=total_vehiculos,
        vehiculos_disponibles=vehiculos_disp,
        total_puntos=total_puntos,
        puntos_activos=puntos_activos,
        demanda_total_kg=round(float(demanda_total), 1),
        capacidad_total_kg=round(float(capacidad_total), 1),
        total_optimizaciones=total_opts,
        distancia_acumulada_km=round(float(distancia_acumulada), 2),
        combustible_total_l=round(float(combustible_acumulado), 2),
        costo_total_bs=round(float(costo_acumulado), 2),
        barrios_atendidos=int(barrios_count),
        puntos_criticos_count=int(puntos_criticos_count),
        optimizaciones_recientes=recientes,
        cluster_online=c_status.activo,
        nodos_conectados=c_status.nodos_activos
    )
