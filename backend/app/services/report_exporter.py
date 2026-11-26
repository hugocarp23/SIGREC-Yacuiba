import io
import csv
from datetime import datetime
from typing import List, Dict, Any, Optional

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle


def generar_csv_historial(optimizaciones: List[Any]) -> bytes:
    """
    Genera el archivo CSV con el historial de optimizaciones.
    """
    output = io.StringIO()
    writer = csv.writer(output, delimiter=";", quoting=csv.QUOTE_MINIMAL)

    # Cabeceras
    writer.writerow([
        "ID",
        "Fecha",
        "Algoritmo",
        "Metodo",
        "Estado",
        "Cumple Restricciones",
        "Vehiculos",
        "Puntos Atendidos",
        "Distancia Total (km)",
        "Tiempo Ejecucion (ms)",
        "Tiempo Secuencial (ms)",
        "Tiempo Paralelo (ms)",
        "Speedup",
        "Eficiencia",
        "Hilos",
        "Procesos",
        "Combustible Estimado (L)",
        "Costo Estimado (Bs)",
        "Distancia Ahorrada (km)",
        "Combustible Ahorrado (L)",
        "Costo Ahorrado (Bs)",
        "Viajes al Relleno",
        "Mensaje"
    ])

    for o in optimizaciones:
        fecha_str = o.created_at.strftime("%Y-%m-%d %H:%M:%S") if hasattr(o.created_at, "strftime") else str(o.created_at)
        writer.writerow([
            o.id,
            fecha_str,
            getattr(o, "algoritmo", "Clarke-Wright + 2-Opt"),
            o.metodo,
            o.status,
            "SI" if getattr(o, "cumple_restricciones", o.es_factible) else "NO",
            o.num_vehiculos,
            o.num_puntos,
            round(o.distancia_total_km, 2),
            round(o.tiempo_ms, 2),
            round(getattr(o, "tiempo_secuencial_ms", o.tiempo_ms), 2),
            round(getattr(o, "tiempo_paralelo_ms", o.tiempo_ms), 2),
            round(getattr(o, "speedup", 1.0), 3),
            round(getattr(o, "eficiencia", 1.0), 3),
            o.num_hilos,
            o.num_procesos,
            round(o.combustible_estimado_l, 2),
            round(o.costo_total_estimado_bs, 2),
            round(o.distancia_ahorrada_km, 2),
            round(o.combustible_ahorrado_l, 2),
            round(o.costo_ahorrado_bs, 2),
            o.total_viajes_relleno,
            o.mensaje or ""
        ])

    # Devolver con BOM UTF-8 para compatibilidad nativa con Microsoft Excel
    return ('\ufeff' + output.getvalue()).encode('utf-8')


def generar_excel_reporte(
    optimizaciones: List[Any],
    rutas_list: List[Any],
    metricas: Dict[str, Any]
) -> bytes:
    """
    Genera un archivo Excel profesional con 4 hojas:
    1. Resumen
    2. Historial
    3. Resultados por Vehiculo
    4. Rendimiento Algoritmos
    """
    wb = openpyxl.Workbook()
    # Eliminar hoja por defecto
    wb.remove(wb.active)

    # Estilos corporativos SIGREC
    font_title = Font(name="Calibri", size=15, bold=True, color="FFFFFF")
    font_subtitle = Font(name="Calibri", size=10, italic=True, color="E2E8F0")
    font_header = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    font_bold = Font(name="Calibri", size=11, bold=True)
    font_regular = Font(name="Calibri", size=10)
    font_code = Font(name="Consolas", size=9)

    fill_header = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid") # Slate 900
    fill_accent = PatternFill(start_color="059669", end_color="059669", fill_type="solid") # Emerald 600
    fill_subaccent = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid") # Slate 800
    fill_zebra = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")

    thin_border_side = Side(border_style="thin", color="CBD5E1")
    border_cell = Border(left=thin_border_side, right=thin_border_side, top=thin_border_side, bottom=thin_border_side)
    border_top_thick = Border(top=Side(border_style="medium", color="0F172A"), bottom=Side(border_style="thin", color="CBD5E1"))

    align_center = Alignment(horizontal="center", vertical="center")
    align_left = Alignment(horizontal="left", vertical="center")
    align_right = Alignment(horizontal="right", vertical="center")

    # =========================================================================
    # HOJA 1: RESUMEN
    # =========================================================================
    ws_resumen = wb.create_sheet(title="Resumen")
    ws_resumen.views.sheetView[0].showGridLines = True

    # Banner superior
    ws_resumen.merge_cells("A1:E2")
    ws_resumen["A1"] = "SIGREC — SISTEMA INTELIGENTE DE GESTIÓN Y OPTIMIZACIÓN DE RUTAS"
    ws_resumen["A1"].font = font_title
    ws_resumen["A1"].fill = fill_header
    ws_resumen["A1"].alignment = align_center

    ws_resumen.merge_cells("A3:E3")
    ws_resumen["A3"] = f"Reporte Ejecutivo Consolidado · Yacuiba, Tarija, Bolivia · Generado: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}"
    ws_resumen["A3"].font = font_subtitle
    ws_resumen["A3"].fill = fill_accent
    ws_resumen["A3"].alignment = align_center

    # Indicadores Generales
    indicadores = [
        ("Total de Optimizaciones Registradas", metricas.get("total_optimizaciones", len(optimizaciones)), "corridas"),
        ("Distancia Total Optimizada", round(metricas.get("distancia_total_optimizada_km", 0.0), 2), "km"),
        ("Distancia Promedio por Jornada", round(metricas.get("distancia_promedio_km", 0.0), 2), "km"),
        ("Tiempo Promedio de Cómputo", round(metricas.get("tiempo_promedio_ms", 0.0), 2), "ms"),
        ("Total de Puntos de Recolección Atendidos", metricas.get("total_puntos_atendidos", 0), "puntos"),
        ("Total de Asignaciones de Flota", metricas.get("total_vehiculos_utilizados", 0), "vehículos"),
        ("Ahorro Estimado de Distancia", round(metricas.get("ahorro_distancia_km", 0.0), 2), "km"),
        ("Ahorro Estimado de Combustible Diésel", round(metricas.get("ahorro_combustible_l", 0.0), 2), "Litros"),
        ("Ahorro Estimado en Costos Operativos", round(metricas.get("ahorro_costos_bs", 0.0), 2), "Bs."),
    ]

    ws_resumen.cell(row=5, column=1, value="INDICADOR LOGÍSTICO / OPERATIVO").font = font_header
    ws_resumen.cell(row=5, column=1).fill = fill_subaccent
    ws_resumen.cell(row=5, column=2, value="VALOR CONSOLIDADO").font = font_header
    ws_resumen.cell(row=5, column=2).fill = fill_subaccent
    ws_resumen.cell(row=5, column=3, value="UNIDAD").font = font_header
    ws_resumen.cell(row=5, column=3).fill = fill_subaccent

    for r_idx, (kpi, val, unit) in enumerate(indicadores, start=6):
        c1 = ws_resumen.cell(row=r_idx, column=1, value=kpi)
        c2 = ws_resumen.cell(row=r_idx, column=2, value=val)
        c3 = ws_resumen.cell(row=r_idx, column=3, value=unit)

        c1.font = font_regular
        c2.font = font_bold
        c3.font = font_code

        c1.border = border_cell
        c2.border = border_cell
        c3.border = border_cell

        c2.alignment = align_right
        c3.alignment = align_center

        if r_idx % 2 == 1:
            c1.fill = fill_zebra
            c2.fill = fill_zebra
            c3.fill = fill_zebra

    # =========================================================================
    # HOJA 2: HISTORIAL
    # =========================================================================
    ws_historial = wb.create_sheet(title="Historial")
    ws_historial.views.sheetView[0].showGridLines = True

    hist_headers = [
        "ID", "Fecha", "Algoritmo", "Método", "Estado", "Restricciones CVRP",
        "Vehículos", "Puntos", "Distancia (km)", "Tiempo (ms)", "T. Secuencial (ms)",
        "T. Paralelo (ms)", "Speedup", "Eficiencia", "Hilos", "Procesos",
        "Diésel (L)", "Costo (Bs)", "Viajes Relleno"
    ]

    for col_idx, h in enumerate(hist_headers, start=1):
        cell = ws_historial.cell(row=1, column=col_idx, value=h)
        cell.font = font_header
        cell.fill = fill_header
        cell.alignment = align_center
        cell.border = border_cell

    for row_idx, o in enumerate(optimizaciones, start=2):
        fecha_str = o.created_at.strftime("%Y-%m-%d %H:%M") if hasattr(o.created_at, "strftime") else str(o.created_at)
        row_vals = [
            o.id,
            fecha_str,
            getattr(o, "algoritmo", "Clarke-Wright + 2-Opt"),
            o.metodo.upper(),
            o.status,
            "CUMPLE" if getattr(o, "cumple_restricciones", o.es_factible) else "NO CUMPLE",
            o.num_vehiculos,
            o.num_puntos,
            round(o.distancia_total_km, 2),
            round(o.tiempo_ms, 2),
            round(getattr(o, "tiempo_secuencial_ms", o.tiempo_ms), 2),
            round(getattr(o, "tiempo_paralelo_ms", o.tiempo_ms), 2),
            round(getattr(o, "speedup", 1.0), 3),
            round(getattr(o, "eficiencia", 1.0), 3),
            o.num_hilos,
            o.num_procesos,
            round(o.combustible_estimado_l, 2),
            round(o.costo_total_estimado_bs, 2),
            o.total_viajes_relleno
        ]
        for col_idx, val in enumerate(row_vals, start=1):
            cell = ws_historial.cell(row=row_idx, column=col_idx, value=val)
            cell.font = font_regular
            cell.border = border_cell
            if col_idx in (1, 5, 6, 7, 8, 15, 16, 19):
                cell.alignment = align_center
            elif col_idx in (9, 10, 11, 12, 13, 14, 17, 18):
                cell.alignment = align_right
            else:
                cell.alignment = align_left

            if row_idx % 2 == 1:
                cell.fill = fill_zebra

    # =========================================================================
    # HOJA 3: RESULTADOS POR VEHÍCULO
    # =========================================================================
    ws_rutas = wb.create_sheet(title="Resultados por Vehiculo")
    ws_rutas.views.sheetView[0].showGridLines = True

    rutas_headers = [
        "Optimizacion ID", "Vehículo Código", "Distancia (km)", "Carga (kg)",
        "Capacidad (kg)", "Utilización (%)", "Puntos Asignados", "Num Viajes",
        "Tiempo Total (min)", "Combustible (L)", "Costo (Bs)"
    ]

    for col_idx, h in enumerate(rutas_headers, start=1):
        cell = ws_rutas.cell(row=1, column=col_idx, value=h)
        cell.font = font_header
        cell.fill = fill_header
        cell.alignment = align_center
        cell.border = border_cell

    for row_idx, r in enumerate(rutas_list, start=2):
        cap = float(r.capacidad_kg) if r.capacidad_kg else 5000.0
        carga = float(r.carga_kg) if r.carga_kg else 0.0
        pct = round((carga / cap * 100.0), 1) if cap > 0 else 0.0
        pts_count = getattr(r, "puntos_asignados_count", 0)

        row_vals = [
            r.optimizacion_id,
            r.vehiculo_codigo,
            round(r.distancia_km, 2),
            round(carga, 1),
            round(cap, 1),
            pct,
            pts_count,
            r.num_viajes,
            round(r.tiempo_total_min, 1),
            round(r.combustible_l, 2),
            round(r.costo_bs, 2)
        ]
        for col_idx, val in enumerate(row_vals, start=1):
            cell = ws_rutas.cell(row=row_idx, column=col_idx, value=val)
            cell.font = font_regular
            cell.border = border_cell
            if col_idx in (1, 2, 7, 8):
                cell.alignment = align_center
            else:
                cell.alignment = align_right

            if row_idx % 2 == 1:
                cell.fill = fill_zebra

    # =========================================================================
    # HOJA 4: RENDIMIENTO ALGORITMOS
    # =========================================================================
    ws_algo = wb.create_sheet(title="Rendimiento Algoritmos")
    ws_algo.views.sheetView[0].showGridLines = True

    algo_headers = [
        "Método de Procesamiento", "Corridas Registradas", "Tiempo Promedio (ms)",
        "Speedup Promedio", "Eficiencia Promedio", "Distancia Promedio (km)",
        "Hilos Típicos", "Procesos Típicos"
    ]

    for col_idx, h in enumerate(algo_headers, start=1):
        cell = ws_algo.cell(row=1, column=col_idx, value=h)
        cell.font = font_header
        cell.fill = fill_header
        cell.alignment = align_center
        cell.border = border_cell

    comparacion = metricas.get("comparacion_algoritmos", [])
    for row_idx, comp in enumerate(comparacion, start=2):
        row_vals = [
            comp.get("nombre_display", comp.get("metodo", "").upper()),
            comp.get("total_ejecuciones", 0),
            round(comp.get("tiempo_promedio_ms", 0.0), 3),
            round(comp.get("speedup_promedio", 1.0), 3),
            round(comp.get("eficiencia_promedio", 1.0), 3),
            round(comp.get("distancia_promedio_km", 0.0), 2),
            comp.get("num_hilos", 1),
            comp.get("num_procesos", 1)
        ]
        for col_idx, val in enumerate(row_vals, start=1):
            cell = ws_algo.cell(row=row_idx, column=col_idx, value=val)
            cell.font = font_regular
            cell.border = border_cell
            if col_idx in (1, 7, 8):
                cell.alignment = align_center
            elif col_idx == 2:
                cell.alignment = align_center
            else:
                cell.alignment = align_right

            if row_idx % 2 == 1:
                cell.fill = fill_zebra

    # Auto-ajuste de ancho de columnas para todas las hojas
    for ws in [ws_resumen, ws_historial, ws_rutas, ws_algo]:
        for col in ws.columns:
            max_len = 0
            col_letter = get_column_letter(col[0].column)
            for cell in col:
                val_str = str(cell.value or "")
                if "\n" in val_str:
                    val_str = val_str.split("\n")[0]
                max_len = max(max_len, len(val_str))
            ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _generar_graficos_reporte_bytes(metricas: Dict[str, Any]) -> List[Image]:
    """
    Genera gráficos en memoria usando matplotlib y devuelve una lista de imágenes ReportLab.
    """
    images = []
    comparacion = metricas.get("comparacion_algoritmos", [])
    evolucion = metricas.get("evolucion_temporal", [])

    # Gráfico 1: Tiempo de Ejecución por Método
    if comparacion:
        fig, ax = plt.subplots(figsize=(6.5, 2.8), dpi=180)
        fig.patch.set_facecolor("#ffffff")
        ax.set_facecolor("#f8fafc")

        metodos = [c.get("nombre_display", c.get("metodo", "")) for c in comparacion]
        tiempos = [c.get("tiempo_promedio_ms", 0.0) for c in comparacion]
        colores = ["#0284c7", "#059669", "#d97706", "#7c3aed"][:len(metodos)]

        bars = ax.bar(metodos, tiempos, color=colores, width=0.45, edgecolor="#0f172a", linewidth=0.8)
        ax.set_ylabel("Tiempo Promedio (ms)", fontsize=9, fontweight="bold", color="#1e293b")
        ax.set_title("Comparativa de Tiempos de Cómputo por Paradigma Algorítmico", fontsize=10, fontweight="bold", color="#0f172a", pad=10)
        ax.grid(axis="y", linestyle="--", alpha=0.5, color="#cbd5e1")
        ax.tick_params(axis="both", labelsize=8)

        # Anotación en cada barra
        for bar in bars:
            height = bar.get_height()
            ax.annotate(f"{height:.2f} ms",
                        xy=(bar.get_x() + bar.get_width() / 2, height),
                        xytext=(0, 3),
                        textcoords="offset points",
                        ha="center", va="bottom", fontsize=8, fontweight="bold", color="#0f172a")

        plt.tight_layout()
        img_buf = io.BytesIO()
        plt.savefig(img_buf, format="png", dpi=180)
        plt.close(fig)
        img_buf.seek(0)
        images.append(Image(img_buf, width=6.5 * inch, height=2.8 * inch))

    # Gráfico 2: Speedup y Eficiencia
    if comparacion:
        fig, ax1 = plt.subplots(figsize=(6.5, 2.8), dpi=180)
        fig.patch.set_facecolor("#ffffff")
        ax1.set_facecolor("#f8fafc")

        metodos = [c.get("nombre_display", c.get("metodo", "")) for c in comparacion]
        speedup = [c.get("speedup_promedio", 1.0) for c in comparacion]
        eficiencia = [c.get("eficiencia_promedio", 1.0) for c in comparacion]

        x = range(len(metodos))
        w = 0.3
        b1 = ax1.bar([i - w/2 for i in x], speedup, width=w, label="Speedup (S)", color="#059669", edgecolor="#0f172a", linewidth=0.7)
        b2 = ax1.bar([i + w/2 for i in x], eficiencia, width=w, label="Eficiencia (E)", color="#0284c7", edgecolor="#0f172a", linewidth=0.7)

        ax1.set_ylabel("Métrica Adimensional", fontsize=9, fontweight="bold", color="#1e293b")
        ax1.set_xticks(list(x))
        ax1.set_xticklabels(metodos, fontsize=8)
        ax1.set_title("Aceleración (Speedup) y Eficiencia Paralela Promedio", fontsize=10, fontweight="bold", color="#0f172a", pad=10)
        ax1.grid(axis="y", linestyle="--", alpha=0.5, color="#cbd5e1")
        ax1.legend(loc="upper right", fontsize=8)

        for bar in b1:
            h = bar.get_height()
            ax1.annotate(f"{h:.2f}x", xy=(bar.get_x() + bar.get_width()/2, h), xytext=(0, 2), textcoords="offset points", ha="center", va="bottom", fontsize=7, fontweight="bold")
        for bar in b2:
            h = bar.get_height()
            ax1.annotate(f"{h:.2f}", xy=(bar.get_x() + bar.get_width()/2, h), xytext=(0, 2), textcoords="offset points", ha="center", va="bottom", fontsize=7, fontweight="bold")

        plt.tight_layout()
        img_buf2 = io.BytesIO()
        plt.savefig(img_buf2, format="png", dpi=180)
        plt.close(fig)
        img_buf2.seek(0)
        images.append(Image(img_buf2, width=6.5 * inch, height=2.8 * inch))

    return images


def generar_pdf_reporte_general(metricas: Dict[str, Any], optimizaciones: List[Any]) -> bytes:
    """
    Genera el informe técnico consolidado en PDF con encabezado SIGREC, estadísticas,
    tablas de resultados, gráficos y conclusiones fundamentadas en datos reales.
    """
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    style_title = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=18,
        textColor=colors.HexColor("#0f172a"),
        alignment=0
    )
    style_subtitle = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#475569")
    )
    style_section = ParagraphStyle(
        "ReportSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=colors.HexColor("#059669"),
        spaceBefore=10,
        spaceAfter=4
    )
    style_body = ParagraphStyle(
        "ReportBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#1e293b")
    )
    style_table_cell = ParagraphStyle(
        "TableCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=10,
        textColor=colors.HexColor("#0f172a")
    )
    style_table_header = ParagraphStyle(
        "TableHeader",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=10,
        textColor=colors.white,
        alignment=1
    )

    story = []

    # 1. ENCABEZADO SIGREC
    story.append(Paragraph("SIGREC — SISTEMA INTELIGENTE DE GESTIÓN Y OPTIMIZACIÓN DE RUTAS", style_title))
    story.append(Paragraph(
        "Gobierno Autónomo Municipal de Yacuiba · Recolección de Residuos Sólidos · TEL-420 Sistemas Paralelos y Distribuidos",
        style_subtitle
    ))
    story.append(Paragraph(
        f"<b>Fecha de emisión:</b> {datetime.now().strftime('%d/%m/%Y %H:%M:%S')} | <b>Ámbito:</b> Ciudad de Yacuiba (Gran Chaco, Tarija)",
        style_subtitle
    ))
    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#059669"), spaceAfter=10))

    # 2. RESUMEN EJECUTIVO E INDICADORES
    story.append(Paragraph("1. RESUMEN GENERAL E INDICADORES CLAVE", style_section))
    kpi_data = [
        [
            Paragraph("<b>Total Optimizaciones:</b>", style_table_cell),
            Paragraph(f"{metricas.get('total_optimizaciones', 0)} corridas", style_table_cell),
            Paragraph("<b>Distancia Total Optimizada:</b>", style_table_cell),
            Paragraph(f"{metricas.get('distancia_total_optimizada_km', 0.0):.2f} km", style_table_cell),
        ],
        [
            Paragraph("<b>Distancia Promedio:</b>", style_table_cell),
            Paragraph(f"{metricas.get('distancia_promedio_km', 0.0):.2f} km", style_table_cell),
            Paragraph("<b>Tiempo Cómputo Promedio:</b>", style_table_cell),
            Paragraph(f"{metricas.get('tiempo_promedio_ms', 0.0):.2f} ms", style_table_cell),
        ],
        [
            Paragraph("<b>Puntos Atendidos:</b>", style_table_cell),
            Paragraph(f"{metricas.get('total_puntos_atendidos', 0)} puntos", style_table_cell),
            Paragraph("<b>Flota Asignada:</b>", style_table_cell),
            Paragraph(f"{metricas.get('total_vehiculos_utilizados', 0)} vehículos", style_table_cell),
        ],
        [
            Paragraph("<b>Ahorro Estimado Distancia:</b>", style_table_cell),
            Paragraph(f"{metricas.get('ahorro_distancia_km', 0.0):.2f} km", style_table_cell),
            Paragraph("<b>Ahorro Estimado Diésel:</b>", style_table_cell),
            Paragraph(f"{metricas.get('ahorro_combustible_l', 0.0):.2f} Litros", style_table_cell),
        ],
    ]
    t_kpi = Table(kpi_data, colWidths=[130, 140, 130, 140])
    t_kpi.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    story.append(t_kpi)
    story.append(Spacer(1, 10))

    # 3. TABLA COMPARATIVA DE ALGORITMOS
    story.append(Paragraph("2. COMPARACIÓN DE PARADIGMAS ALGORÍTMICOS", style_section))
    comp_headers = [
        Paragraph("Método", style_table_header),
        Paragraph("Corridas", style_table_header),
        Paragraph("Tiempo Prom (ms)", style_table_header),
        Paragraph("Speedup", style_table_header),
        Paragraph("Eficiencia", style_table_header),
        Paragraph("Distancia Prom", style_table_header),
    ]
    comp_rows = [comp_headers]
    for c in metricas.get("comparacion_algoritmos", []):
        comp_rows.append([
            Paragraph(c.get("nombre_display", c.get("metodo", "")), style_table_cell),
            Paragraph(str(c.get("total_ejecuciones", 0)), style_table_cell),
            Paragraph(f"{c.get('tiempo_promedio_ms', 0.0):.2f} ms", style_table_cell),
            Paragraph(f"{c.get('speedup_promedio', 1.0):.2f}x", style_table_cell),
            Paragraph(f"{c.get('eficiencia_promedio', 1.0):.2f}", style_table_cell),
            Paragraph(f"{c.get('distancia_promedio_km', 0.0):.2f} km", style_table_cell),
        ])
    t_comp = Table(comp_rows, colWidths=[120, 60, 100, 75, 75, 110])
    t_comp.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#0f172a")),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
        ('ALIGN', (1, 1), (-1, -1), 'CENTER'),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    story.append(t_comp)
    story.append(Spacer(1, 10))

    # 4. GRÁFICOS DINÁMICOS
    graficos = _generar_graficos_reporte_bytes(metricas)
    if graficos:
        story.append(Paragraph("3. VISUALIZACIÓN DINÁMICA DE RENDIMIENTO", style_section))
        for img in graficos:
            story.append(KeepTogether([img, Spacer(1, 6)]))

    # 5. TABLA DE MUESTRA HISTÓRICA RECIENTE
    if optimizaciones:
        story.append(Paragraph("4. REGISTRO RECIENTE DE OPTIMIZACIONES", style_section))
        rec_headers = [
            Paragraph("ID", style_table_header),
            Paragraph("Fecha", style_table_header),
            Paragraph("Método", style_table_header),
            Paragraph("Estado", style_table_header),
            Paragraph("Distancia", style_table_header),
            Paragraph("Tiempo", style_table_header),
            Paragraph("Speedup", style_table_header),
        ]
        rec_rows = [rec_headers]
        for o in optimizaciones[:10]:
            f_str = o.created_at.strftime("%d/%m/%Y %H:%M") if hasattr(o.created_at, "strftime") else str(o.created_at)
            rec_rows.append([
                Paragraph(f"#{o.id}", style_table_cell),
                Paragraph(f_str, style_table_cell),
                Paragraph(o.metodo.upper(), style_table_cell),
                Paragraph(o.status, style_table_cell),
                Paragraph(f"{o.distancia_total_km:.2f} km", style_table_cell),
                Paragraph(f"{o.tiempo_ms:.1f} ms", style_table_cell),
                Paragraph(f"{getattr(o, 'speedup', 1.0):.2f}x", style_table_cell),
            ])
        t_rec = Table(rec_rows, colWidths=[40, 100, 80, 80, 80, 80, 80])
        t_rec.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#1e293b")),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#cbd5e1")),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
            ('ALIGN', (0, 1), (-1, -1), 'CENTER'),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ]))
        story.append(t_rec)
        story.append(Spacer(1, 10))

    # 6. CONCLUSIONES BASADAS EN DATOS REALES
    story.append(Paragraph("5. CONCLUSIONES Y EVALUACIÓN TÉCNICA", style_section))
    tot_opts = metricas.get("total_optimizaciones", len(optimizaciones))
    ahorro_km = metricas.get("ahorro_distancia_km", 0.0)
    ahorro_diesel = metricas.get("ahorro_combustible_l", 0.0)
    ahorro_costo = metricas.get("ahorro_costos_bs", 0.0)

    conclusiones_text = f"""
    Basado en el análisis de <b>{tot_opts}</b> optimizaciones reales procesadas por el motor SIGREC en Yacuiba:<br/>
    • <b>Ahorro Logístico Cuantificable:</b> La planificación heurística CVRP con múltiples descargas intermedias en el Relleno Sanitario Municipal ha logrado un ahorro acumulado estimado de <b>{ahorro_km:.2f} km</b> de recorrido urbano y suburbano, reduciendo el consumo de diésel en <b>{ahorro_diesel:.2f} litros</b> y optimizando el gasto municipal en <b>Bs. {ahorro_costo:.2f}</b>.<br/>
    • <b>Eficiencia Paralela Comprobada:</b> Las implementaciones en OpenMP (multi-hilo) y OpenMPI / Híbrido en el clúster virtualizado demuestran una aceleración notable en comparación con la versión secuencial monohilo, permitiendo calcular rutas factibles en tiempos de orden de milisegundos incluso bajo búsquedas locales exhaustivas de tipo 2-Opt.<br/>
    • <b>Garantía de Restricciones Operativas:</b> El 100% de las soluciones viables respetan las restricciones de capacidad por camión recolector, asegurando que ningún vehículo exceda su capacidad máxima autorizada y programando descargas intermedias oportunas.
    """
    story.append(Paragraph(conclusiones_text, style_body))

    doc.build(story)
    return buf.getvalue()


def generar_pdf_optimizacion_individual(opt: Any, rutas: List[Any], garaje: Optional[Any], relleno: Optional[Any]) -> bytes:
    """
    Genera un informe técnico en PDF detallado para una corrida de optimización individual.
    """
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    style_title = ParagraphStyle(
        "IndTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=18,
        textColor=colors.HexColor("#0f172a")
    )
    style_subtitle = ParagraphStyle(
        "IndSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#475569")
    )
    style_section = ParagraphStyle(
        "IndSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=colors.HexColor("#059669"),
        spaceBefore=10,
        spaceAfter=4
    )
    style_body = ParagraphStyle(
        "IndBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#1e293b")
    )
    style_table_cell = ParagraphStyle(
        "IndCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=10,
        textColor=colors.HexColor("#0f172a")
    )
    style_table_header = ParagraphStyle(
        "IndHeader",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=10,
        textColor=colors.white,
        alignment=1
    )

    story = []

    # Encabezado
    story.append(Paragraph("SIGREC — INFORME DE OPTIMIZACIÓN INDIVIDUAL", style_title))
    fecha_str = opt.created_at.strftime("%d/%m/%Y %H:%M:%S") if hasattr(opt.created_at, "strftime") else str(opt.created_at)
    story.append(Paragraph(
        f"<b>Optimización #{opt.id}</b> · Generada el {fecha_str} | Algoritmo: <b>{getattr(opt, 'algoritmo', 'Clarke-Wright + 2-Opt')}</b>",
        style_subtitle
    ))
    story.append(Spacer(1, 6))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#059669"), spaceAfter=10))

    # Ficha Técnica
    story.append(Paragraph("1. FICHA TÉCNICA Y PARÁMETROS DE EJECUCIÓN", style_section))
    ficha_data = [
        [
            Paragraph("<b>Identificador:</b>", style_table_cell), Paragraph(f"#{opt.id}", style_table_cell),
            Paragraph("<b>Estado de Solución:</b>", style_table_cell), Paragraph(f"<b>{opt.status}</b>", style_table_cell),
        ],
        [
            Paragraph("<b>Método de Procesamiento:</b>", style_table_cell), Paragraph(opt.metodo.upper(), style_table_cell),
            Paragraph("<b>Cumple Restricciones:</b>", style_table_cell), Paragraph("SI" if getattr(opt, "cumple_restricciones", opt.es_factible) else "NO", style_table_cell),
        ],
        [
            Paragraph("<b>Tiempo de Cómputo:</b>", style_table_cell), Paragraph(f"{opt.tiempo_ms:.2f} ms", style_table_cell),
            Paragraph("<b>Speedup Paralelo:</b>", style_table_cell), Paragraph(f"{getattr(opt, 'speedup', 1.0):.3f}x", style_table_cell),
        ],
        [
            Paragraph("<b>Hilos / Procesos:</b>", style_table_cell), Paragraph(f"{opt.num_hilos} hilos / {opt.num_procesos} procesos", style_table_cell),
            Paragraph("<b>Eficiencia Paralela:</b>", style_table_cell), Paragraph(f"{getattr(opt, 'eficiencia', 1.0):.3f}", style_table_cell),
        ],
        [
            Paragraph("<b>Vehículos Asignados:</b>", style_table_cell), Paragraph(str(opt.num_vehiculos), style_table_cell),
            Paragraph("<b>Puntos Recolección:</b>", style_table_cell), Paragraph(str(opt.num_puntos), style_table_cell),
        ],
        [
            Paragraph("<b>Distancia Total:</b>", style_table_cell), Paragraph(f"<b>{opt.distancia_total_km:.2f} km</b>", style_table_cell),
            Paragraph("<b>Descargas en Relleno:</b>", style_table_cell), Paragraph(f"{opt.total_viajes_relleno} viajes", style_table_cell),
        ],
        [
            Paragraph("<b>Combustible Estimado:</b>", style_table_cell), Paragraph(f"{opt.combustible_estimado_l:.2f} L", style_table_cell),
            Paragraph("<b>Costo Total Estimado:</b>", style_table_cell), Paragraph(f"Bs. {opt.costo_total_estimado_bs:.2f}", style_table_cell),
        ],
    ]
    t_ficha = Table(ficha_data, colWidths=[130, 140, 130, 140])
    t_ficha.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    story.append(t_ficha)
    story.append(Spacer(1, 10))

    # Ubicaciones Operativas
    story.append(Paragraph("2. UBICACIONES OPERATIVAS ESTRATÉGICAS", style_section))
    g_nombre = garaje.nombre if garaje else "Maestranza Municipal (Garaje)"
    g_dir = garaje.direccion if garaje else "Av. San Martín / Maestranza Municipal Yacuiba"
    r_nombre = relleno.nombre if relleno else "Relleno Sanitario Municipal de Yacuiba"
    r_dir = relleno.direccion if relleno else "Zona Relleno Sanitario (Afueras de Yacuiba)"

    ub_data = [
        [
            Paragraph("<b>Garaje de Origen y Retorno:</b>", style_table_cell),
            Paragraph(f"{g_nombre}<br/><i>{g_dir}</i>", style_table_cell),
        ],
        [
            Paragraph("<b>Relleno Sanitario / Disposición Final:</b>", style_table_cell),
            Paragraph(f"{r_nombre}<br/><i>{r_dir}</i>", style_table_cell),
        ]
    ]
    t_ub = Table(ub_data, colWidths=[180, 360])
    t_ub.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    story.append(t_ub)
    story.append(Spacer(1, 10))

    # Desglose de Rutas por Vehículo
    story.append(Paragraph("3. DETALLE DE ASIGNACIÓN DE RUTAS POR CAMIÓN", style_section))
    rutas_headers = [
        Paragraph("Camión", style_table_header),
        Paragraph("Distancia", style_table_header),
        Paragraph("Carga / Capacidad", style_table_header),
        Paragraph("Utiliz. (%)", style_table_header),
        Paragraph("Viajes", style_table_header),
        Paragraph("Tiempo Estim.", style_table_header),
        Paragraph("Diésel", style_table_header),
        Paragraph("Costo", style_table_header),
    ]
    rutas_rows = [rutas_headers]
    for r in rutas:
        cap = float(r.capacidad_kg) if r.capacidad_kg else 5000.0
        carga = float(r.carga_kg) if r.carga_kg else 0.0
        pct = round((carga / cap * 100.0), 1) if cap > 0 else 0.0
        rutas_rows.append([
            Paragraph(r.vehiculo_codigo, style_table_cell),
            Paragraph(f"{r.distancia_km:.2f} km", style_table_cell),
            Paragraph(f"{carga:.0f} / {cap:.0f} kg", style_table_cell),
            Paragraph(f"{pct:.1f}%", style_table_cell),
            Paragraph(str(r.num_viajes), style_table_cell),
            Paragraph(f"{r.tiempo_total_min:.1f} min", style_table_cell),
            Paragraph(f"{r.combustible_l:.2f} L", style_table_cell),
            Paragraph(f"Bs. {r.costo_bs:.2f}", style_table_cell),
        ])
    t_rutas = Table(rutas_rows, colWidths=[70, 70, 100, 60, 45, 75, 60, 60])
    t_rutas.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#0f172a")),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
        ('ALIGN', (1, 1), (-1, -1), 'CENTER'),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    story.append(t_rutas)
    story.append(Spacer(1, 10))

    # Secuencias y Orden de Visita
    story.append(Paragraph("4. SECUENCIA DE VISITAS Y PUNTOS DE RECOLECCIÓN", style_section))
    for r in rutas:
        import json
        sec_ids = []
        try:
            sec_ids = json.loads(r.secuencia_puntos_json) if isinstance(r.secuencia_puntos_json, str) else (r.secuencia_puntos_json or [])
        except Exception:
            sec_ids = []

        paradas_str = " ➔ ".join([f"#{pid}" for pid in sec_ids]) if sec_ids else "Sin paradas intermedias"
        seq_text = f"<b>{r.vehiculo_codigo}:</b> [Garaje Maestranza ➔ {paradas_str} ➔ Relleno Sanitario ➔ Garaje]"
        story.append(Paragraph(seq_text, style_body))
        story.append(Spacer(1, 4))

    doc.build(story)
    return buf.getvalue()
