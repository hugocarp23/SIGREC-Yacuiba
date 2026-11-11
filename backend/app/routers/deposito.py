from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Deposito
from ..schemas import DepositoUpdate, DepositoOut

router = APIRouter(prefix="/deposito", tags=["Depósito Municipal"])

@router.get("", response_model=DepositoOut)
def obtener_deposito(db: Session = Depends(get_db)):
    deposito = db.query(Deposito).first()
    if not deposito:
        deposito = Deposito(
            nombre="Depósito Municipal Maestranza Yacuiba [SIMULADO]",
            direccion="Zona Maestranza / Relleno Sanitario Municipal de Yacuiba",
            latitud=-21.9615,
            longitud=-63.6784,
            estado="activo"
        )
        db.add(deposito)
        db.commit()
        db.refresh(deposito)
    return deposito

@router.put("", response_model=DepositoOut)
def actualizar_deposito(datos: DepositoUpdate, db: Session = Depends(get_db)):
    deposito = db.query(Deposito).first()
    if not deposito:
        deposito = Deposito()
        db.add(deposito)

    for field, val in datos.model_dump(exclude_unset=True).items():
        setattr(deposito, field, val)

    db.commit()
    db.refresh(deposito)
    return deposito
