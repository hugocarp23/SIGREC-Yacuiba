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

    for i in range(1, cantidad + 1):
        sector = rng.choice(SECTORES_YACUIBA)
        lat = rng.uniform(LAT_MIN, LAT_MAX)
        lon = rng.uniform(LON_MIN, LON_MAX)
        demanda = round(rng.uniform(180.0, 780.0), 1)

        punto = PuntoCreate(
            nombre=f"Punto Recojo #{i:02d} ({sector}) [SIMULADO]",
            descripcion=f"Punto de recolección sintético para pruebas en sector {sector}",
            latitud=round(lat, 5),
            longitud=round(lon, 5),
            demanda_kg=demanda,
            sector=sector,
            activo=True,
            es_simulado=True
        )
        puntos.append(punto)

    return puntos
