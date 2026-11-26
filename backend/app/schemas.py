from typing import List, Optional, Any, Dict
from datetime import datetime
from pydantic import BaseModel, Field

# Auth
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_name: str
    user_role: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    class Config:
        from_attributes = True

# Puntos
class PuntoBase(BaseModel):
    nombre: str = Field(..., min_length=2, max_length=150)
    descripcion: Optional[str] = None
    latitud: float = Field(..., ge=-90.0, le=90.0)
    longitud: float = Field(..., ge=-180.0, le=180.0)
    demanda_kg: float = Field(..., ge=0.0)
    sector: str = Field(default="Centro", max_length=100)
    tipo_residuo: str = Field(default="Organicos", max_length=50) # Organicos, Plasticos, Papel y Carton, Vidrio, Metales, Otros
    prioridad: str = Field(default="Media", max_length=20) # Baja, Media, Alta, Critica
    tiempo_servicio_min: float = Field(default=5.0, ge=0.0)
    ventana_inicio: str = Field(default="06:00", max_length=10)
    ventana_fin: str = Field(default="14:00", max_length=10)
    estado: str = Field(default="pendiente", max_length=30) # pendiente, asignado, recolectado, parcialmente_recolectado
    activo: bool = True
    es_simulado: bool = True

class PuntoCreate(PuntoBase):
    pass

class PuntoUpdate(BaseModel):
    nombre: Optional[str] = Field(None, min_length=2, max_length=150)
    descripcion: Optional[str] = None
    latitud: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitud: Optional[float] = Field(None, ge=-180.0, le=180.0)
    demanda_kg: Optional[float] = Field(None, ge=0.0)
    sector: Optional[str] = Field(None, max_length=100)
    tipo_residuo: Optional[str] = None
    prioridad: Optional[str] = None
    tiempo_servicio_min: Optional[float] = None
    ventana_inicio: Optional[str] = None
    ventana_fin: Optional[str] = None
    estado: Optional[str] = None
    activo: Optional[bool] = None

class PuntoOut(PuntoBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

# Vehículos
class VehiculoBase(BaseModel):
    codigo: str = Field(..., min_length=2, max_length=50)
    nombre: str = Field(..., min_length=2, max_length=150)
    capacidad_kg: float = Field(..., gt=0.0)
    estado_operativo: str = "operativo" # operativo, en_mantenimiento, averiado
    disponible: bool = True
    consumo_l_km: float = Field(default=0.35, gt=0.0)
    costo_km_bs: float = Field(default=2.50, ge=0.0)
    velocidad_promedio_kmh: float = Field(default=25.0, gt=0.0)

class VehiculoCreate(VehiculoBase):
    pass

class VehiculoUpdate(BaseModel):
    nombre: Optional[str] = None
    capacidad_kg: Optional[float] = None
    estado_operativo: Optional[str] = None
    disponible: Optional[bool] = None
    consumo_l_km: Optional[float] = None
    costo_km_bs: Optional[float] = None
    velocidad_promedio_kmh: Optional[float] = None

class VehiculoOut(VehiculoBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

# Depósito / Ubicación Operativa (Garaje vs Relleno Sanitario)
class DepositoBase(BaseModel):
    nombre: str
    direccion: str
    latitud: float
    longitud: float
    estado: str = "activo"
    tipo: str = "garaje" # "garaje" o "relleno_sanitario"
    tiempo_servicio_min: float = 15.0

class DepositoCreate(DepositoBase):
    pass

class DepositoUpdate(BaseModel):
    nombre: Optional[str] = None
    direccion: Optional[str] = None
    latitud: Optional[float] = None
    longitud: Optional[float] = None
    estado: Optional[str] = None
    tipo: Optional[str] = None
    tiempo_servicio_min: Optional[float] = None

class DepositoOut(DepositoBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

# Optimización
class OptimizarRequest(BaseModel):
    punto_ids: Optional[List[int]] = None # None significa todos los activos
    vehiculo_ids: Optional[List[int]] = None # None significa todos los disponibles
    garaje_id: Optional[int] = None # ID de la maestranza / garaje de salida y llegada
    relleno_id: Optional[int] = None # ID del relleno sanitario / vertedero de descarga
    metodo: str = Field(default="hybrid", pattern="^(sequential|openmp|mpi|hybrid)$")
    semilla: int = 42
    iteraciones: int = Field(default=2000, ge=10, le=1000000)
    busqueda_local: bool = True
    num_hilos: int = Field(default=4, ge=1, le=64)
    num_procesos: int = Field(default=3, ge=1, le=16)
    hora_inicio: str = "06:00"
    precio_diesel_bs: float = 3.74

class ViajeDetalle(BaseModel):
    numero_viaje: int
    origen: str # "Garaje" o "Relleno"
    puntos_visitados: List[int]
    carga_recolectada_kg: float
    destino_descarga: str # "Relleno Sanitario Municipal" o "Garaje"
    distancia_tramo_km: float
    tiempo_estimado_min: float
    hora_descarga_estimada: Optional[str] = None

class RutaOut(BaseModel):
    vehiculo_id: int
    vehiculo_codigo: str
    distancia_km: float
    carga_kg: float
    capacidad_kg: float
    porcentaje_capacidad: float = 0.0
    puntos_asignados_count: int = 0
    num_viajes: int = 1
    tiempo_total_min: float = 0.0
    combustible_l: float = 0.0
    costo_bs: float = 0.0
    secuencia: List[int]
    viajes: List[ViajeDetalle] = []
    puntos_detalle: Optional[List[Dict[str, Any]]] = None

class OptimizarResponse(BaseModel):
    id: Optional[int] = None
    es_factible: bool
    status: str
    algoritmo: str = "Clarke-Wright + 2-Opt"
    metodo: str
    distancia_total_km: float
    tiempo_ms: float
    tiempo_secuencial_ms: float = 0.0
    tiempo_paralelo_ms: float = 0.0
    speedup: float = 1.0
    eficiencia: float = 1.0
    cumple_restricciones: bool = True
    num_puntos: int = 0
    num_vehiculos: int = 0
    tiempo_total_recorrido_min: float = 0.0
    combustible_estimado_l: float = 0.0
    costo_total_estimado_bs: float = 0.0
    distancia_ahorrada_km: float = 0.0
    combustible_ahorrado_l: float = 0.0
    costo_ahorrado_bs: float = 0.0
    total_viajes_relleno: int = 0
    garaje: Optional[DepositoOut] = None
    relleno: Optional[DepositoOut] = None
    evaluaciones: int
    num_hilos: int
    num_procesos: int
    rutas: List[RutaOut]
    puntos_no_asignados: List[int]
    mensaje: Optional[str] = None
    created_at: Optional[str] = None
    fecha: Optional[str] = None

class HistorialItem(BaseModel):
    id: int
    fecha: str
    created_at: str
    algoritmo: str
    metodo: str
    num_vehiculos: int
    num_puntos: int
    distancia_total_km: float
    tiempo_ms: float
    tiempo_secuencial_ms: float
    tiempo_paralelo_ms: float
    speedup: float
    eficiencia: float
    num_hilos: int
    num_procesos: int
    combustible_estimado_l: float
    costo_total_estimado_bs: float
    total_viajes_relleno: int
    status: str
    es_factible: bool
    cumple_restricciones: bool
    mensaje: Optional[str] = None

class HistorialResponse(BaseModel):
    items: List[HistorialItem]
    total: int
    page: int
    limit: int
    total_pages: int

class HistorialDetalle(OptimizarResponse):
    pass

class MetodoComparacion(BaseModel):
    metodo: str
    nombre_display: str
    total_ejecuciones: int
    tiempo_promedio_ms: float
    speedup_promedio: float
    eficiencia_promedio: float
    distancia_promedio_km: float
    num_hilos: int
    num_procesos: int

class ReportesIndicadores(BaseModel):
    total_optimizaciones: int
    distancia_total_optimizada_km: float
    distancia_promedio_km: float
    tiempo_promedio_ms: float
    total_vehiculos_utilizados: int
    total_puntos_atendidos: int
    ahorro_distancia_km: float
    ahorro_combustible_l: float
    ahorro_costos_bs: float
    tiene_referencia_ahorro: bool
    comparacion_algoritmos: List[MetodoComparacion]
    evolucion_temporal: List[Dict[str, Any]]
    utilizacion_vehiculos: List[Dict[str, Any]]

# Incidencias
class IncidenciaBase(BaseModel):
    tipo: str = Field(..., max_length=50) # averia_camion, calle_cerrada, punto_inaccesible, relleno_cerrado
    titulo: str = Field(..., max_length=150)
    descripcion: Optional[str] = None
    vehiculo_id: Optional[int] = None
    punto_id: Optional[int] = None
    activa: bool = True
    impacto_estimado: Optional[str] = None
    resolucion: Optional[str] = None

class IncidenciaCreate(IncidenciaBase):
    pass

class IncidenciaUpdate(BaseModel):
    titulo: Optional[str] = None
    descripcion: Optional[str] = None
    activa: Optional[bool] = None
    resolucion: Optional[str] = None
    impacto_estimado: Optional[str] = None

class IncidenciaOut(IncidenciaBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

# Descargas en Relleno
class DescargaRellenoOut(BaseModel):
    id: int
    optimizacion_id: Optional[int] = None
    vehiculo_id: int
    vehiculo_codigo: str
    numero_viaje: int
    peso_descargado_kg: float
    hora_llegada: str
    tiempo_descarga_min: float
    created_at: datetime
    class Config:
        from_attributes = True

# Benchmark
class BenchmarkRequest(BaseModel):
    tamano: str = Field(default="pequeno", pattern="^(pequeno|mediano|grande)$") # 15, 30, 60
    iteraciones: int = 1500
    repeticiones: int = Field(default=3, ge=1, le=10)
    semilla: int = 42
    hilos_openmp: List[int] = [1, 2, 4]
    procesos_mpi: List[int] = [1, 2, 3]

class BenchmarkFila(BaseModel):
    configuracion: str
    metodo: str
    unidades_p: int
    hilos: int
    procesos: int
    tiempo_ms: float
    distancia_km: float
    speedup: float
    eficiencia: float
    evaluaciones: int

class BenchmarkResponse(BaseModel):
    tamano: str
    puntos_totales: int
    vehiculos_totales: int
    referencia_t1_ms: float
    filas: List[BenchmarkFila]

# Dashboard
class DashboardMetrics(BaseModel):
    total_vehiculos: int
    vehiculos_disponibles: int
    total_puntos: int
    puntos_activos: int
    demanda_total_kg: float
    capacidad_total_kg: float
    total_optimizaciones: int
    distancia_acumulada_km: float
    combustible_total_l: float = 0.0
    costo_total_bs: float = 0.0
    barrios_atendidos: int = 0
    puntos_criticos_count: int = 0
    optimizaciones_recientes: List[dict]
    cluster_online: bool
    nodos_conectados: int

# Clúster
class NodoClúster(BaseModel):
    nombre: str
    ip: str
    rol: str
    conectado: bool
    latencia_ms: Optional[float] = None
    detalles: Optional[str] = None

class ClusterStatus(BaseModel):
    activo: bool
    total_nodos: int
    nodos_activos: int
    nodos: List[NodoClúster]
