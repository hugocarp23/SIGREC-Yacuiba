from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Incidencia, Vehiculo, PuntoRecoleccion, Deposito, Optimizacion
from ..schemas import IncidenciaCreate, IncidenciaUpdate, IncidenciaOut, OptimizarResponse
from ..services.vrp_runner import run_vrp_solver

router = APIRouter(prefix="/incidencias", tags=["Módulo de Incidencias y Reoptimización"])

@router.get("", response_model=List[IncidenciaOut])
def listar_incidencias(
    solo_activas: bool = False,
    tipo: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Incidencia)
    if solo_activas:
        query = query.filter(Incidencia.activa == True)
    if tipo:
        query = query.filter(Incidencia.tipo == tipo)
    return query.order_by(Incidencia.id.desc()).all()

@router.post("", response_model=IncidenciaOut, status_code=status.HTTP_201_CREATED)
def registrar_incidencia(datos: IncidenciaCreate, db: Session = Depends(get_db)):
    """
    Registra una incidencia operativa:
    - averia_camion: inhabilita el vehículo automáticamente.
    - punto_inaccesible: marca el punto como inactivo temporalmente.
    - calle_cerrada / relleno_cerrado: documenta el bloqueo operativo.
    """
    nueva = Incidencia(**datos.model_dump())

    # Efectos automáticos inmediatos
    if nueva.tipo == "averia_camion" and nueva.vehiculo_id:
        vehiculo = db.query(Vehiculo).filter(Vehiculo.id == nueva.vehiculo_id).first()
        if vehiculo:
            vehiculo.disponible = False
            vehiculo.estado_operativo = "averiado"
            nueva.impacto_estimado = f"Camión {vehiculo.codigo} fuera de servicio. Capacidad {vehiculo.capacidad_kg} kg debe reasignarse a la flota operativa."

    elif nueva.tipo == "punto_inaccesible" and nueva.punto_id:
        punto = db.query(PuntoRecoleccion).filter(PuntoRecoleccion.id == nueva.punto_id).first()
        if punto:
            punto.activo = False
            nueva.impacto_estimado = f"Punto {punto.nombre} no transitable. Demanda {punto.demanda_kg} kg temporalmente suspendida."

    elif nueva.tipo == "relleno_cerrado":
        nueva.impacto_estimado = "Relleno Sanitario no recibe residuos temporalmente. Los camiones deben retener carga o redirigir a zona autorizada."

    db.add(nueva)
    db.commit()
    db.refresh(nueva)
    return nueva

@router.put("/{id}", response_model=IncidenciaOut)
def actualizar_incidencia(id: int, datos: IncidenciaUpdate, db: Session = Depends(get_db)):
    incidencia = db.query(Incidencia).filter(Incidencia.id == id).first()
    if not incidencia:
        raise HTTPException(status_code=404, detail="Incidencia no encontrada")

    for field, val in datos.model_dump(exclude_unset=True).items():
        setattr(incidencia, field, val)

    # Si se resuelve una avería, rehabilitar vehículo
    if datos.activa is False:
        if incidencia.tipo == "averia_camion" and incidencia.vehiculo_id:
            vehiculo = db.query(Vehiculo).filter(Vehiculo.id == incidencia.vehiculo_id).first()
            if vehiculo:
                vehiculo.disponible = True
                vehiculo.estado_operativo = "operativo"
        elif incidencia.tipo == "punto_inaccesible" and incidencia.punto_id:
            punto = db.query(PuntoRecoleccion).filter(PuntoRecoleccion.id == incidencia.punto_id).first()
            if punto:
                punto.activo = True

    db.commit()
    db.refresh(incidencia)
    return incidencia

@router.delete("/{id}")
def eliminar_incidencia(id: int, db: Session = Depends(get_db)):
    incidencia = db.query(Incidencia).filter(Incidencia.id == id).first()
    if not incidencia:
        raise HTTPException(status_code=404, detail="Incidencia no encontrada")
    db.delete(incidencia)
    db.commit()
    return {"mensaje": f"Incidencia #{id} eliminada"}
