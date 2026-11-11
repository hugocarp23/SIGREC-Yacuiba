import os
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

def generate_hito1_pdf():
    pdf_path = "docs/hito1-perfil-tecnico.pdf"
    os.makedirs("docs", exist_ok=True)

    doc = SimpleDocTemplate(
        pdf_path,
        pagesize=letter,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=13,
        leading=16,
        textColor=colors.HexColor('#064e3b'),
        alignment=1 # Center
    )
    subtitle_style = ParagraphStyle(
        'DocSubTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=colors.HexColor('#047857'),
        alignment=1
    )
    meta_style = ParagraphStyle(
        'DocMeta',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor('#334155'),
        alignment=1
    )
    h2_style = ParagraphStyle(
        'H2',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#0f172a'),
        spaceBefore=4,
        spaceAfter=2
    )
    body_style = ParagraphStyle(
        'Body',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=7.5,
        leading=9.5,
        textColor=colors.HexColor('#1e293b')
    )
    math_style = ParagraphStyle(
        'Math',
        parent=styles['Normal'],
        fontName='Courier-Bold',
        fontSize=7.5,
        leading=9.5,
        textColor=colors.HexColor('#065f46'),
        alignment=1
    )

    story = []

    # Header
    story.append(Paragraph("UNIVERSIDAD AUTÓNOMA JUAN MISAEL SARACHO", title_style))
    story.append(Paragraph("FACULTAD DE CIENCIAS INTEGRADAS DE YACUIBA · INGENIERÍA INFORMÁTICA", subtitle_style))
    story.append(Paragraph("TEL-420 SISTEMAS PARALELOS · DOCENTE: ING. ELIAS CASSAL BALDIVIEZO", meta_style))
    story.append(Paragraph("INTEGRANTES: Victor Hugo Coronado Segovia, Renzo Fabio Paniagua Romero, Sony Anderson Rodriguez", meta_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#10b981'), spaceAfter=5, spaceBefore=3))

    story.append(Paragraph("<b>PERFIL TÉCNICO DE PROYECTO INTEGRADOR (HITO 1)</b>", title_style))
    story.append(Paragraph("<b>SIGREC:</b> Sistema Inteligente de Gestión y Optimización Paralela y Distribuida de Rutas para la Recolección de Residuos Sólidos en Yacuiba, Tarija, Bolivia", subtitle_style))
    story.append(Spacer(1, 4))

    # 1. Problema
    story.append(Paragraph("<b>1. DESCRIPCIÓN DEL PROBLEMA REGIONAL EN YACUIBA</b>", h2_style))
    story.append(Paragraph(
        "La gestión logística de residuos sólidos en Yacuiba requiere coordinar vehículos, distritos (Centro, San Pedro, Barrio Nuevo, San José, El Prado, Los Lapachos), puntos de recojo y volúmenes de demanda dispersos. La planificación empírica genera recorridos redundantes, elevado consumo de combustible diésel y desgaste vehicular. SIGREC modela el problema formalmente mediante el Problema de Ruteo de Vehículos con Capacidad (CVRP). <i>(Nota metodológica: Los datos geoespaciales y de demanda empleados corresponden a un conjunto sintético representativo delimitado en Yacuiba, estructurado para su sustitución directa por información municipal oficial).</i>",
        body_style
    ))

    # 2. Objetivos
    story.append(Paragraph("<b>2. OBJETIVOS DEL PROYECTO</b>", h2_style))
    story.append(Paragraph(
        "<b>Objetivo General:</b> Desarrollar un sistema computacional de alto rendimiento que registre puntos de demanda, administre la flota vehicular, calcule rutas de menor distancia respetando capacidades estrictas y evalúe experimentalmente el rendimiento de implementaciones paralelas y distribuidas.<br/>"
        "<b>Objetivos Específicos:</b> 1) Modelar puntos y demandas en grafo G=(V,E). 2) Implementar motor C++17 en 4 variantes: Secuencial (T1), OpenMP (memoria compartida), OpenMPI (distribuida) e Híbrida. 3) Desplegar clúster Docker de 3 nodos (Master, Worker1, Worker2) con SSH sin contraseña. 4) Evaluar Speedup S(p), Eficiencia E(p) y leyes de Amdahl / Gustafson. 5) Proveer plataforma web administrativa interactiva (React + FastAPI + Leaflet).",
        body_style
    ))

    # 3. Modelo Matemático CVRP
    story.append(Paragraph("<b>3. MODELO MATEMÁTICO: VEHICLE ROUTING PROBLEM (CVRP)</b>", h2_style))
    story.append(Paragraph(
        "Grafo G=(V,E) con vértice 0 como Depósito Maestranza y V'={1..n} puntos con demanda q_i. Flota K={1..m} con capacidad Q_k. Distancias d_ij calculadas mediante fórmula ortodrómica de Haversine. Variable de decisión binaria x_ijk in {0,1} indicando si el vehículo k transita de i a j.",
        body_style
    ))
    story.append(Paragraph("Minimizar: Z = SUM_k SUM_i SUM_j ( d_ij * x_ijk )", math_style))
    story.append(Paragraph(
        "<b>Restricciones Formales:</b><br/>"
        "• <i>Visita Única:</i> SUM_k SUM_j x_ijk = 1, para todo i in V'.<br/>"
        "• <i>Salida y Retorno al Depósito:</i> SUM_j x_0jk = SUM_j x_j0k <= 1, para todo k in K.<br/>"
        "• <i>Conservación de Flujo:</i> SUM_i x_ipk - SUM_j x_pjk = 0, para todo p in V', k in K.<br/>"
        "• <i>Capacidad de Carga Estricta:</i> SUM_i q_i ( SUM_j x_ijk ) <= Q_k, para todo k in K.<br/>"
        "• <i>Eliminación de Subciclos:</i> Conectividad cerrada garantizada hacia el depósito.",
        body_style
    ))

    # 4. Clúster e Infraestructura
    story.append(Paragraph("<b>4. ARQUITECTURA DE CLÚSTER E INFRAESTRUCTURA</b>", h2_style))
    story.append(Paragraph(
        "<b>Clúster Docker (3 Nodos Virtuales):</b> Subred bridge 172.28.0.0/16. Nodo <b>Master</b> (172.28.0.10, coordinador), <b>Worker 1</b> (172.28.0.11, cómputo) y <b>Worker 2</b> (172.28.0.12, cómputo). Comunicación SSH passwordless mediante llaves RSA internas y OpenMPI 4.1. Configurado para la estación Dell OptiPlex 7010 con 32 GB RAM.<br/>"
        "<b>Motor C++17:</b> Búsqueda metaheurística multi-arranque estocástica con optimización local 2-opt intra-ruta e inter-ruta.<br/>"
        "<b>Stack Web:</b> React 18, TypeScript, Tailwind CSS, Leaflet OpenStreetMap, FastAPI 0.110, SQLAlchemy, PostgreSQL.",
        body_style
    ))

    # 5. Resultados Esperados
    story.append(Paragraph("<b>5. RESULTADOS ESPERADOS Y VERIFICABILIDAD</b>", h2_style))
    story.append(Paragraph(
        "Demostrar formalmente una aceleración de cómputo significativa (Speedup > 3.5x con 4 hilos OpenMP y > 4.5x en clúster híbrido), trazabilidad del 100% de rutas factibles sobre el mapa de Yacuiba y reproducibilidad científica mediante semillas estocásticas controladas.",
        body_style
    ))

    doc.build(story)
    print(f"Hito 1 PDF generado en: {pdf_path}")

if __name__ == "__main__":
    generate_hito1_pdf()
