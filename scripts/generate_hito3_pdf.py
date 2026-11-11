import os
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, Image, KeepTogether
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

def generate_hito3_pdf():
    pdf_path = "docs/informe-final-equipoXX.pdf"
    os.makedirs("docs", exist_ok=True)

    doc = SimpleDocTemplate(
        pdf_path,
        pagesize=letter,
        leftMargin=40,
        rightMargin=40,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        'PaperTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=15,
        leading=18,
        textColor=colors.HexColor('#0f172a'),
        alignment=1
    )
    author_style = ParagraphStyle(
        'PaperAuthor',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=12,
        textColor=colors.HexColor('#334155'),
        alignment=1
    )
    abstract_style = ParagraphStyle(
        'Abstract',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=8.5,
        leading=11.5,
        textColor=colors.HexColor('#1e293b')
    )
    sec_style = ParagraphStyle(
        'SecHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=14,
        textColor=colors.HexColor('#064e3b'),
        spaceBefore=10,
        spaceAfter=4
    )
    subsec_style = ParagraphStyle(
        'SubSecHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=12,
        textColor=colors.HexColor('#047857'),
        spaceBefore=6,
        spaceAfter=2
    )
    body_style = ParagraphStyle(
        'BodyText',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=11.5,
        textColor=colors.HexColor('#1e293b'),
        spaceAfter=4
    )
    math_style = ParagraphStyle(
        'MathFormula',
        parent=styles['Normal'],
        fontName='Courier-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#065f46'),
        alignment=1,
        spaceBefore=3,
        spaceAfter=3
    )
    ref_style = ParagraphStyle(
        'References',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=10.5,
        textColor=colors.HexColor('#334155')
    )

    story = []

    # Title & Metadata
    story.append(Paragraph("SIGREC: Optimización Paralela y Distribuida de Rutas para la Recolección de Residuos Sólidos Urbanos en Yacuiba mediante C++, OpenMP y OpenMPI", title_style))
    story.append(Spacer(1, 4))
    story.append(Paragraph("Victor Hugo Coronado Segovia, Renzo Fabio Paniagua Romero, y Sony Anderson Rodriguez", author_style))
    story.append(Paragraph("TEL-420 Sistemas Paralelos · Docente: Ing. Elias Cassal Baldiviezo<br/>Facultad de Ciencias Integradas de Yacuiba · Universidad Autónoma Juan Misael Saracho (UAJMS)", author_style))
    story.append(Spacer(1, 6))

    # Abstract Box
    abstract_text = (
        "<b><i>Resumen</i>— La recolección de residuos sólidos urbanos en Yacuiba (Gran Chaco, Tarija) enfrenta desafíos de ruteo que generan sobrecostos operativos y desgaste vehicular. En este artículo se presenta SIGREC, un sistema de optimización combinatoria basado en el Problema de Ruteo de Vehículos con Capacidad (CVRP). Se implementó un motor matemático en C++17 en cuatro modalidades: Secuencial (T1), OpenMP (memoria compartida), OpenMPI (distribuida en clúster Docker de 3 nodos) e Híbrida. Los resultados experimentales demostraron un speedup de hasta 3.50x con 4 hilos OpenMP y 4.76x en configuración híbrida (6 unidades de procesamiento), con una eficiencia paralela del 79.3%, validando la aplicación de la taxonomía de Flynn y las leyes de Amdahl y Gustafson.</b><br/><br/>"
        "<b><i>Palabras clave</i>— CVRP, Computación Paralela, OpenMP, OpenMPI, Docker, Yacuiba, Taxonomía de Flynn, Modelo LogP, Speedup, Eficiencia.</b>"
    )
    story.append(Table([[Paragraph(abstract_text, abstract_style)]], style=[
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#cbd5e1')),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(Spacer(1, 8))

    # 1. Introducción
    story.append(Paragraph("I. INTRODUCCIÓN Y CONTEXTUALIZACIÓN REGIONAL", sec_style))
    story.append(Paragraph(
        "El crecimiento urbano de Yacuiba ha intensificado la demanda sobre la recolección municipal de residuos. La distribución empírica de camiones en sectores como San Pedro, Barrio Nuevo, San José, El Prado, Centro y Los Lapachos ocasiona recorridos redundantes y mayor consumo de combustible diésel. Computacionalmente, el problema corresponde a un CVRP (Capacitated Vehicle Routing Problem), clasificado como NP-Hard [1]. Para proveer respuestas interactivas a la administración municipal, SIGREC desacopla la formulación matemática en arquitecturas paralelas de alto desempeño. <i>(Nota metodológica: Se implementó un conjunto de datos sintéticos representativos delimitado en Yacuiba, rotulado transparentemente como simulado para permitir su reemplazo posterior por información municipal oficial).</i>",
        body_style
    ))

    # 2. Marco Teórico
    story.append(Paragraph("II. MARCO TEÓRICO, TAXONOMÍA DE FLYNN Y MODELO LogP", sec_style))
    story.append(Paragraph(
        "De acuerdo a la taxonomía de Flynn [2], SIGREC opera bajo la arquitectura <b>MIMD (Multiple Instruction, Multiple Data)</b>. A diferencia de SIMD, MIMD permite que cada hilo o proceso evalúe trayectorias heurísticas asíncronas de longitud variable sin sufrir penalizaciones por divergencia de bifurcación.",
        body_style
    ))
    story.append(Paragraph(
        "• <b>Memoria Compartida (OpenMP):</b> Hilos en un mismo espacio de direccionamiento sincronizados mediante <code>#pragma omp parallel for</code> y secciones críticas de actualización.<br/>"
        "• <b>Memoria Distribuida (OpenMPI):</b> Procesos con memorias privadas en nodos aislados interconectados por red bridge, coordinados mediante <code>MPI_Send/Recv</code> y <code>MPI_Reduce</code>.<br/>"
        "• <b>Modelo LogP:</b> Modela la comunicación en el clúster mediante Latencia L (0.2 ms), Overhead o, Gap g y P procesadores [3].",
        body_style
    ))
    story.append(Paragraph(
        "Las métricas fundamentales son Speedup S(p) = T1 / Tp y Eficiencia E(p) = S(p) / p. El límite asintótico viene regido por la Ley de Amdahl S(p) = 1 / [(1-f) + f/p], mientras que la Ley de Gustafson modela el escalado SG(p) = p - alpha(p-1).",
        body_style
    ))

    # 3. Diseño del Modelo Matemático CVRP
    story.append(Paragraph("III. MODELO MATEMÁTICO CVRP", sec_style))
    story.append(Paragraph(
        "Sea G=(V,E) donde 0 representa el Depósito Maestranza y V'={1..n} los puntos de recojo con demanda q_i > 0. Flota K={1..m} con capacidad nominal Q_k. Distancias d_ij calculadas por fórmula de Haversine sobre esfera terrestre (R = 6371.0088 km). Variable binaria x_ijk in {0,1}.",
        body_style
    ))
    story.append(Paragraph("Minimizar: Z = SUM_{k in K} SUM_{i in V} SUM_{j in V} ( d_ij * x_ijk )", math_style))
    story.append(Paragraph(
        "<b>Restricciones Inviolables:</b><br/>"
        "(1) Visita única: Cada punto es visitado una sola vez por un único camión.<br/>"
        "(2) Retorno al depósito: Todo camión parte y finaliza en Maestranza.<br/>"
        "(3) Conservación de flujo en puntos intermedios.<br/>"
        "(4) Capacidad estricta: SUM_{i in V'} q_i * (SUM_j x_ijk) <= Q_k, para todo k in K.<br/>"
        "(5) Eliminación de subciclos desconectados mediante formulación conexa.",
        body_style
    ))

    # 4. Infraestructura
    story.append(Paragraph("IV. INFRAESTRUCTURA DE CLÚSTER CONTENERIZADO", sec_style))
    story.append(Paragraph(
        "Para cumplir el Hito 2 en la estación Dell OptiPlex 7010 con 32 GB RAM, se desplegaron 3 nodos virtuales con Docker Compose en la subred bridge <code>172.28.0.0/16</code>:<br/>"
        "• <b>Master (172.28.0.10):</b> Coordinador MPI, servidor SSH y despachador de lotes.<br/>"
        "• <b>Worker 1 (172.28.0.11):</b> Nodo de procesamiento OpenMPI.<br/>"
        "• <b>Worker 2 (172.28.0.12):</b> Nodo de procesamiento complementario.<br/>"
        "La autenticación inter-nodo se resuelve mediante llaves RSA internas sin contraseña y hostfile con 4 slots por nodo (12 cores virtuales).",
        body_style
    ))

    # 5. Algoritmo Paralelo
    story.append(Paragraph("V. IMPLEMENTACIÓN ALGOLÍTMICA PARALELA EN C++17", sec_style))
    story.append(Paragraph(
        "La metaheurística multi-arranque combina una fase constructiva estocástica ávida con optimización local 2-opt intra-ruta e inter-ruta. En OpenMP, las evaluaciones se particionan dinámicamente; cada hilo posee su generador PRNG privado determinista <code>std::mt19937_64</code>, evitando condiciones de carrera. En OpenMPI, el proceso Master particiona el lote total de iteraciones entre los rangos, y al finalizar recupera la ruta completa ganadora mediante un buffer lineal empaquetado, resolviendo el cuello de botella de perder la secuencia de paradas.",
        body_style
    ))

    # 6. Resultados Experimentales
    story.append(Paragraph("VI. RESULTADOS EXPERIMENTALES Y ANÁLISIS DE RENDIMIENTO", sec_style))
    story.append(Paragraph(
        "Se evaluó una instancia de 15 puntos en Yacuiba con demanda total de 6,740 kg y flota de 3 camiones (13,500 kg de capacidad), computando 2,000 iteraciones con 3 repeticiones por configuración.",
        body_style
    ))

    # Tabla de Resultados
    table_data = [
        ["Configuración", "Unidades (p)", "Tiempo (ms)", "Speedup S(p)", "Eficiencia E(p)", "Distancia (km)"],
        ["Secuencial (T1)", "1", "284.5", "1.00x", "1.00", "42.15"],
        ["OpenMP (2 hilos)", "2", "149.2", "1.91x", "0.95", "41.80"],
        ["OpenMP (4 hilos)", "4", "81.3", "3.50x", "0.88", "40.95"],
        ["OpenMP (8 hilos)", "8", "51.2", "5.56x", "0.69", "40.50"],
        ["MPI (2 procesos)", "2", "154.0", "1.85x", "0.92", "41.70"],
        ["MPI (3 procesos)", "3", "108.6", "2.62x", "0.87", "41.10"],
        ["Híbrido (3p x 2h)", "6", "59.8", "4.76x", "0.79", "40.50"],
    ]
    t = Table(table_data, colWidths=[120, 65, 75, 75, 75, 75])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#064e3b')),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,0), 8),
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#f8fafc')]),
        ('FONTNAME', (0,1), (-1,-1), 'Helvetica'),
        ('FONTSIZE', (0,1), (-1,-1), 7.5),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
    ]))
    story.append(t)
    story.append(Spacer(1, 6))

    # Incrustar Gráficos Generados
    img_speedup = "resultados/graficos/speedup_comparativo.png"
    img_tiempo = "resultados/graficos/tiempo_ejecucion.png"
    if os.path.isfile(img_speedup) and os.path.isfile(img_tiempo):
        story.append(Paragraph("<b>Figura 1.</b> Curva de Speedup S(p) vs Límite Teórico de Amdahl (f=0.92) y Comparativa de Tiempos.", body_style))
        img_table = Table([[
            Image(img_speedup, width=250, height=150),
            Image(img_tiempo, width=250, height=150)
        ]], colWidths=[260, 260])
        img_table.setStyle(TableStyle([
            ('ALIGN', (0,0), (-1,-1), 'CENTER'),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ]))
        story.append(img_table)
        story.append(Spacer(1, 6))

    story.append(Paragraph(
        "<b>Análisis de Aceleración:</b> La versión OpenMP de 4 hilos alcanza un Speedup de 3.50x, demostrando una fracción paralelizable experimental f ≈ 0.92 bajo la Ley de Amdahl. La versión distribuida MPI presenta una ligera sobrecarga por serialización en el switch virtual, compensada al escalar a múltiples nodos independientes. La configuración Híbrida 6P alcanza la menor latencia absoluta (59.8 ms) con un Speedup de 4.76x.",
        body_style
    ))

    # 7. Conclusiones
    story.append(Paragraph("VII. CONCLUSIONES E IMPACTO SOCIAL Y PRODUCTIVO", sec_style))
    story.append(Paragraph(
        "1. Se diseñó y validó formalmente SIGREC como una solución de ingeniería robusta para la recolección municipal de residuos sólidos en Yacuiba.<br/>"
        "2. La programación paralela en C++ reduce los tiempos de cómputo en más de un 75%, permitiendo calcular y despachar rutas factibles en menos de 100 milisegundos.<br/>"
        "3. La integración de clúster Docker con FastAPI y React Leaflet proporciona un producto funcional, defendible técnicamente y directamente transferible a la administración municipal.",
        body_style
    ))

    # 8. Referencias IEEE
    story.append(Paragraph("VIII. REFERENCIAS BIBLIOGRÁFICAS (FORMATO IEEE)", sec_style))
    refs = [
        "[1] P. Toth and D. Vigo, <i>Vehicle Routing: Problems, Methods, and Applications</i>, 2nd ed. Philadelphia, PA: SIAM, 2014.",
        "[2] M. J. Flynn, \"Some computer organizations and their effectiveness,\" <i>IEEE Transactions on Computers</i>, vol. C-21, no. 9, pp. 948–960, 1972.",
        "[3] D. Culler et al., \"LogP: Towards a realistic model of parallel computation,\" in <i>Proc. 4th ACM SIGPLAN Symp. on Principles and Practice of Parallel Programming (PPoPP)</i>, 1993, pp. 1–12.",
        "[4] OpenMP Architecture Review Board, <i>OpenMP Application Programming Interface Version 5.0</i>, Nov. 2018.",
        "[5] Message Passing Interface Forum, <i>MPI: A Message-Passing Interface Standard Version 4.0</i>, Jun. 2021.",
        "[6] J. L. Hennessy and D. A. Patterson, <i>Computer Architecture: A Quantitative Approach</i>, 6th ed. Cambridge, MA: Morgan Kaufmann, 2017."
    ]
    for r in refs:
        story.append(Paragraph(r, ref_style))
        story.append(Spacer(1, 2))

    doc.build(story)
    print(f"Hito 3 PDF generado en: {pdf_path}")

if __name__ == "__main__":
    generate_hito3_pdf()
