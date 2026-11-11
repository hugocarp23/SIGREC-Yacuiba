from typing import List, Optional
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
    activo: bool = True
    es_simulado: bool = True

class PuntoCreate(PuntoBase):
    pass

class PuntoUpdate(BaseModel):
    nombre: Optional[str] = None
    descripcion: Optional[str] = None
    latitud: Optional[float] = None
    longitud: Optional[float] = None
    demanda_kg: Optional[float] = None
    sector: Optional[str] = None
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
    estado_operativo: str = "operativo"
    disponible: bool = True

class VehiculoCreate(VehiculoBase):
    pass

class VehiculoUpdate(BaseModel):
    nombre: Optional[str] = None
    capacidad_kg: Optional[float] = None
    estado_operativo: Optional[str] = None
    disponible: Optional[bool] = None

class VehiculoOut(VehiculoBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

# Depósito
class DepositoBase(BaseModel):
    nombre: str
    direccion: str
    latitud: float
    longitud: float
    estado: str = "activo"

class DepositoUpdate(BaseModel):
    nombre: Optional[str] = None
    direccion: Optional[str] = None
    latitud: Optional[float] = None
    longitud: Optional[float] = None
    estado: Optional[str] = None

class DepositoOut(DepositoBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

# Optimización
class OptimizarRequest(BaseModel):
    punto_ids: Optional[List[int]] = None # None means all active
    vehiculo_ids: Optional[List[int]] = None # None means all available
    metodo: str = Field(default="openmp", pattern="^(sequential|openmp|mpi|hybrid)$")
    semilla: int = 42
    iteraciones: int = Field(default=2000, ge=10, le=1000000)
    busqueda_local: bool = True
    num_hilos: int = Field(default=4, ge=1, le=64)
    num_procesos: int = Field(default=3, ge=1, le=16)

class RutaOut(BaseModel):
    vehiculo_id: int
    vehiculo_codigo: str
    distancia_km: float
    carga_kg: float
    capacidad_kg: float
    secuencia: List[int]

class OptimizarResponse(BaseModel):
    id: Optional[int] = None
    es_factible: bool
    status: str
    metodo: str
    distancia_total_km: float
    tiempo_ms: float
    evaluaciones: int
    num_hilos: int
    num_procesos: int
    rutas: List[RutaOut]
    puntos_no_asignados: List[int]
    mensaje: Optional[str] = None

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
