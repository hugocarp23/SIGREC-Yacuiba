from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Vehiculo
from ..schemas import VehiculoCreate, VehiculoUpdate, VehiculoOut

router = APIRouter(prefix="/vehiculos", tags=["Vehículos y Flota"])

@router.get("", response_model=List[VehiculoOut])
def listar_vehiculos(solo_disponibles: bool = False, db: Session = Depends(get_db)):
    query = db.query(Vehiculo)
    if solo_disponibles:
        query = query.filter(Vehiculo.disponible == True, Vehiculo.estado_operativo == "operativo")
    return query.order_by(Vehiculo.id.asc()).all()

@router.get("/{id}", response_model=VehiculoOut)
def obtener_vehiculo(id: int, db: Session = Depends(get_db)):
    vehiculo = db.query(Vehiculo).filter(Vehiculo.id == id).first()
    if not vehiculo:
        raise HTTPException(status_code=404, detail="Vehículo no encontrado")
    return vehiculo

@router.post("", response_model=VehiculoOut, status_code=status.HTTP_201_CREATED)
def crear_vehiculo(datos: VehiculoCreate, db: Session = Depends(get_db)):
    existente = db.query(Vehiculo).filter(Vehiculo.codigo == datos.codigo).first()
    if existente:
        raise HTTPException(status_code=400, detail=f"Ya existe un vehículo con código '{datos.codigo}'")
    vehiculo = Vehiculo(**datos.model_dump())
    db.add(vehiculo)
    db.commit()
    db.refresh(vehiculo)
    return vehiculo

@router.put("/{id}", response_model=VehiculoOut)
def actualizar_vehiculo(id: int, datos: VehiculoUpdate, db: Session = Depends(get_db)):
    vehiculo = db.query(Vehiculo).filter(Vehiculo.id == id).first()
    if not vehiculo:
        raise HTTPException(status_code=404, detail="Vehículo no encontrado")
    for field, val in datos.model_dump(exclude_unset=True).items():
        setattr(vehiculo, field, val)
    db.commit()
    db.refresh(vehiculo)
    return vehiculo

@router.delete("/{id}")
def eliminar_vehiculo(id: int, db: Session = Depends(get_db)):
    vehiculo = db.query(Vehiculo).filter(Vehiculo.id == id).first()
    if not vehiculo:
        raise HTTPException(status_code=404, detail="Vehículo no encontrado")
    db.delete(vehiculo)
    db.commit()
    return {"mensaje": f"Vehículo ID {id} eliminado correctamente"}
