import csv
import io
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import PuntoRecoleccion
from ..schemas import PuntoCreate, PuntoUpdate, PuntoOut
from ..services.synthetic_data import generar_puntos_yacuiba

router = APIRouter(prefix="/puntos", tags=["Puntos de Recolección"])

@router.get("", response_model=List[PuntoOut])
def listar_puntos(
    sector: Optional[str] = None,
    solo_activos: bool = False,
    busqueda: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(PuntoRecoleccion)
    if solo_activos:
        query = query.filter(PuntoRecoleccion.activo == True)
    if sector and sector.lower() != "todos":
        query = query.filter(PuntoRecoleccion.sector == sector)
    if busqueda:
        term = f"%{busqueda}%"
        query = query.filter(
            (PuntoRecoleccion.nombre.ilike(term)) |
            (PuntoRecoleccion.descripcion.ilike(term)) |
            (PuntoRecoleccion.sector.ilike(term))
        )
    return query.order_by(PuntoRecoleccion.id.asc()).all()

@router.get("/{id}", response_model=PuntoOut)
def obtener_punto(id: int, db: Session = Depends(get_db)):
    punto = db.query(PuntoRecoleccion).filter(PuntoRecoleccion.id == id).first()
    if not punto:
        raise HTTPException(status_code=404, detail="Punto de recolección no encontrado")
    return punto

@router.post("", response_model=PuntoOut, status_code=status.HTTP_201_CREATED)
def crear_punto(punto_in: PuntoCreate, db: Session = Depends(get_db)):
    nuevo = PuntoRecoleccion(**punto_in.model_dump())
    db.add(nuevo)
    db.commit()
    db.refresh(nuevo)
    return nuevo

@router.put("/{id}", response_model=PuntoOut)
def actualizar_punto(id: int, datos: PuntoUpdate, db: Session = Depends(get_db)):
    punto = db.query(PuntoRecoleccion).filter(PuntoRecoleccion.id == id).first()
    if not punto:
        raise HTTPException(status_code=404, detail="Punto no encontrado")
    for field, val in datos.model_dump(exclude_unset=True).items():
        setattr(punto, field, val)
    db.commit()
    db.refresh(punto)
    return punto

@router.delete("/{id}")
def eliminar_punto(id: int, db: Session = Depends(get_db)):
    punto = db.query(PuntoRecoleccion).filter(PuntoRecoleccion.id == id).first()
    if not punto:
        raise HTTPException(status_code=404, detail="Punto no encontrado")
    db.delete(punto)
    db.commit()
    return {"mensaje": f"Punto ID {id} eliminado correctamente"}

@router.post("/generar-sinteticos", response_model=List[PuntoOut])
def generar_sinteticos(
    cantidad: int = Query(default=15, ge=5, le=100),
    semilla: int = Query(default=42),
    reemplazar: bool = False,
    db: Session = Depends(get_db)
):
    if reemplazar:
        db.query(PuntoRecoleccion).delete()

    nuevos_puntos_data = generar_puntos_yacuiba(cantidad, semilla)
    instancias = [PuntoRecoleccion(**p.model_dump()) for p in nuevos_puntos_data]
    db.add_all(instancias)
    db.commit()
    for inst in instancias:
        db.refresh(inst)
    return instancias

@router.post("/importar-csv")
async def importar_csv(archivo: UploadFile = File(...), db: Session = Depends(get_db)):
    if not archivo.filename.endswith((".csv", ".txt")):
        raise HTTPException(status_code=400, detail="El archivo debe tener extensión .csv")

    content = await archivo.read()
    try:
        decoded = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        decoded = content.decode("latin-1")

    reader = csv.DictReader(io.StringIO(decoded))
    importados = 0
    errores = []

    for idx, row in enumerate(reader, start=2):
        try:
            nombre = row.get("nombre") or row.get("name")
            lat = float(row.get("latitud") or row.get("lat"))
            lon = float(row.get("longitud") or row.get("lon"))
            demanda = float(row.get("demanda_kg") or row.get("demanda") or 100.0)
            sector = row.get("sector", "Centro")
            activo = str(row.get("activo", "true")).lower() in ("true", "1", "si", "yes")

            if not nombre:
                errores.append(f"Fila {idx}: Falta el nombre del punto.")
                continue

            punto = PuntoRecoleccion(
                nombre=nombre.strip(),
                latitud=lat,
                longitud=lon,
                demanda_kg=demanda,
                sector=sector.strip(),
                activo=activo,
                es_simulado=False
            )
            db.add(punto)
            importados += 1
        except Exception as e:
            errores.append(f"Fila {idx}: Error de parseo ({str(e)})")

    if importados > 0:
        db.commit()

    return {
        "importados": importados,
        "total_errores": len(errores),
        "errores": errores[:10]
    }
