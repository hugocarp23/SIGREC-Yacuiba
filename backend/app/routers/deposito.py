from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Deposito
from ..schemas import DepositoUpdate, DepositoCreate, DepositoOut

router = APIRouter(prefix="/deposito", tags=["Ubicaciones Operativas y Depósitos"])

@router.get("", response_model=DepositoOut)
def obtener_deposito_default(db: Session = Depends(get_db)):
    """Obtiene el garaje principal o el primer depósito registrado (compatibilidad)."""
    dep = db.query(Deposito).filter(Deposito.tipo == "garaje").first()
    if not dep:
        dep = db.query(Deposito).first()
    if not dep:
        dep = Deposito(
            nombre="Maestranza Municipal (Garaje de Camiones)",
            direccion="Av. San Martín / Maestranza Municipal Yacuiba",
            latitud=-21.9615,
            longitud=-63.6784,
            tipo="garaje",
            tiempo_servicio_min=10.0,
            estado="activo"
        )
        db.add(dep)
        db.commit()
        db.refresh(dep)
    return dep

@router.put("", response_model=DepositoOut)
def actualizar_deposito_default(datos: DepositoUpdate, db: Session = Depends(get_db)):
    """Actualiza el garaje principal o primer depósito."""
    dep = db.query(Deposito).filter(Deposito.tipo == "garaje").first()
    if not dep:
        dep = db.query(Deposito).first()
    if not dep:
        dep = Deposito()
        db.add(dep)

    for field, val in datos.model_dump(exclude_unset=True).items():
        setattr(dep, field, val)

    db.commit()
    db.refresh(dep)
    return dep

@router.get("/todos", response_model=List[DepositoOut])
def listar_todos_depositos(db: Session = Depends(get_db)):
    """Lista todas las ubicaciones operativas (Garaje y Relleno Sanitario)."""
    return db.query(Deposito).order_by(Deposito.id.asc()).all()

@router.get("/garaje", response_model=DepositoOut)
def obtener_garaje(db: Session = Depends(get_db)):
    """Obtiene la ubicación del Garaje / Maestranza Municipal."""
    garaje = db.query(Deposito).filter(Deposito.tipo == "garaje").first()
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
    return garaje

@router.get("/relleno", response_model=DepositoOut)
def obtener_relleno(db: Session = Depends(get_db)):
    """Obtiene la ubicación del Relleno Sanitario Municipal de Yacuiba."""
    relleno = db.query(Deposito).filter(Deposito.tipo == "relleno_sanitario").first()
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
    return relleno

@router.post("/ubicacion", response_model=DepositoOut, status_code=status.HTTP_201_CREATED)
def crear_ubicacion(datos: DepositoCreate, db: Session = Depends(get_db)):
    nueva = Deposito(**datos.model_dump())
    db.add(nueva)
    db.commit()
    db.refresh(nueva)
    return nueva

@router.put("/{id}", response_model=DepositoOut)
def actualizar_ubicacion_por_id(id: int, datos: DepositoUpdate, db: Session = Depends(get_db)):
    dep = db.query(Deposito).filter(Deposito.id == id).first()
    if not dep:
        raise HTTPException(status_code=404, detail="Ubicación operativa no encontrada")
    for field, val in datos.model_dump(exclude_unset=True).items():
        setattr(dep, field, val)
    db.commit()
    db.refresh(dep)
    return dep
