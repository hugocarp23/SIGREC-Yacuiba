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
            "vehiculos": o.num_vehiculos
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
        optimizaciones_recientes=recientes,
        cluster_online=c_status.activo,
        nodos_conectados=c_status.nodos_activos
    )
