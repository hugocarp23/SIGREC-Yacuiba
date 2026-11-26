import random
from typing import List
from ..schemas import PuntoCreate

SECTORES_YACUIBA = [
    "Centro",
    "San Pedro",
    "Barrio Nuevo",
    "San José",
    "El Prado",
    "Los Lapachos",
    "Palmarcito",
    "Bella Vista",
    "San Gerónimo",
    "Las Delicias"
]

TIPOS_RESIDUOS = [
    ("Organicos", 0.50), # 50% de probabilidad típica en Yacuiba
    ("Plasticos", 0.20),
    ("Papel y Carton", 0.12),
    ("Vidrio", 0.08),
    ("Metales", 0.05),
    ("Otros", 0.05)
]

PRIORIDADES = ["Normal", "Media", "Alta", "Critica"]

# Límites geográficos reales del área urbana de Yacuiba, Gran Chaco, Bolivia
LAT_MIN, LAT_MAX = -21.9850, -21.9480
LON_MIN, LON_MAX = -63.6900, -63.6550

def generar_puntos_yacuiba(cantidad: int = 15, seed: int = 42) -> List[PuntoCreate]:
    """
    Genera un conjunto de datos sintéticos representativos del municipio de Yacuiba.
    Claramente marcados como simulados para demostración y evaluación algorítmica.
    """
    rng = random.Random(seed)
    puntos = []

    residuos_nombres = [r[0] for r in TIPOS_RESIDUOS]
    residuos_pesos = [r[1] for r in TIPOS_RESIDUOS]

    for i in range(1, cantidad + 1):
        sector = rng.choice(SECTORES_YACUIBA)
        lat = rng.uniform(LAT_MIN, LAT_MAX)
        lon = rng.uniform(LON_MIN, LON_MAX)
        demanda = round(rng.uniform(180.0, 780.0), 1)

        tipo_residuo = rng.choices(residuos_nombres, weights=residuos_pesos, k=1)[0]
        # Puntos con mayor demanda tienden a tener mayor prioridad
        if demanda > 600:
            prioridad = rng.choice(["Alta", "Critica"])
        elif demanda > 400:
            prioridad = rng.choice(["Media", "Alta"])
        else:
            prioridad = rng.choice(["Normal", "Media"])

        tiempo_servicio = round(rng.uniform(4.0, 10.0), 1)
        ventana_inicio = "06:00"
        ventana_fin = rng.choice(["12:00", "14:00", "16:00", "18:00"])

        punto = PuntoCreate(
            nombre=f"Punto Recojo #{i:02d} ({sector}) [SIMULADO]",
            descripcion=f"Punto de recolección sintético ({tipo_residuo}) en sector {sector}",
            latitud=round(lat, 5),
            longitud=round(lon, 5),
            demanda_kg=demanda,
            sector=sector,
            tipo_residuo=tipo_residuo,
            prioridad=prioridad,
            tiempo_servicio_min=tiempo_servicio,
            ventana_inicio=ventana_inicio,
            ventana_fin=ventana_fin,
            estado="pendiente",
            activo=True,
            es_simulado=True
        )
        puntos.append(punto)

    return puntos
