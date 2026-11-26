from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Response, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Optimizacion, Ruta
from ..schemas import ReportesIndicadores
from .optimizar import obtener_metricas_reportes
from ..services.report_exporter import (
    generar_csv_historial,
    generar_excel_reporte,
    generar_pdf_reporte_general
)

router = APIRouter(prefix="/reportes", tags=["Reportes y Estadísticas"])

@router.get("/metricas", response_model=ReportesIndicadores)
def metricas_reportes_alias(db: Session = Depends(get_db)):
    """Obtiene los indicadores consolidados y comparativas para el módulo de reportes."""
    return obtener_metricas_reportes(db)

@router.get("/exportar/csv")
def exportar_csv_alias(
    metodo: Optional[str] = None,
    fecha_desde: Optional[str] = None,
    fecha_hasta: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Descarga de informe en formato CSV."""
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

    filename = f"sigrec_reporte_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/exportar/excel")
def exportar_excel_alias(db: Session = Depends(get_db)):
    """Descarga de informe en formato Excel (.xlsx) con 4 pestañas."""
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

@router.get("/exportar/pdf")
def exportar_pdf_alias(db: Session = Depends(get_db)):
    """Descarga de informe técnico general en PDF."""
    opts = db.query(Optimizacion).order_by(Optimizacion.id.desc()).limit(50).all()
    metricas = obtener_metricas_reportes(db).model_dump()

    pdf_bytes = generar_pdf_reporte_general(metricas, opts)
    filename = f"sigrec_informe_tecnico_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
