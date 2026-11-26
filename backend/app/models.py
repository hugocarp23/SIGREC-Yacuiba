from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship, declarative_base

Base = declarative_base()

class User(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(120), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=False)
    role = Column(String(50), default="operador", nullable=False) # "admin", "operador"
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class Deposito(Base):
    """
    Representa una ubicación operativa estratégica en Yacuiba.
    Permite diferenciar entre Garaje / Depósito de Camiones (inicio y fin de jornada)
    y Relleno Sanitario / Disposición Final (vaciado y descarga intermedia).
    """
    __tablename__ = "depositos"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(150), nullable=False, default="Depósito Municipal Maestranza Yacuiba")
    direccion = Column(String(255), default="Zona Maestranza Municipal Yacuiba")
    latitud = Column(Float, nullable=False, default=-21.9615)
    longitud = Column(Float, nullable=False, default=-63.6784)
    estado = Column(String(50), default="activo", nullable=False)
    tipo = Column(String(50), default="garaje", nullable=False) # "garaje", "relleno_sanitario"
    tiempo_servicio_min = Column(Float, default=15.0, nullable=False) # Descarga en relleno o preparación en garaje
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class PuntoRecoleccion(Base):
    __tablename__ = "puntos_recoleccion"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(150), nullable=False)
    descripcion = Column(String(255), nullable=True)
    latitud = Column(Float, nullable=False)
    longitud = Column(Float, nullable=False)
    demanda_kg = Column(Float, nullable=False, default=100.0)
    sector = Column(String(100), default="Centro", nullable=False)
    tipo_residuo = Column(String(50), default="Organicos", nullable=False) # Organicos, Plasticos, Papel y Carton, Vidrio, Metales, Otros
    prioridad = Column(String(20), default="Media", nullable=False) # Baja, Media, Alta, Critica
    tiempo_servicio_min = Column(Float, default=5.0, nullable=False)
    ventana_inicio = Column(String(10), default="06:00", nullable=False)
    ventana_fin = Column(String(10), default="14:00", nullable=False)
    estado = Column(String(30), default="pendiente", nullable=False) # pendiente, asignado, recolectado, parcialmente_recolectado
    activo = Column(Boolean, default=True, nullable=False)
    es_simulado = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class Vehiculo(Base):
    __tablename__ = "vehiculos"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(50), unique=True, index=True, nullable=False)
    nombre = Column(String(150), nullable=False)
    capacidad_kg = Column(Float, nullable=False, default=5000.0)
    estado_operativo = Column(String(50), default="operativo", nullable=False) # "operativo", "en_mantenimiento", "averiado"
    disponible = Column(Boolean, default=True, nullable=False)
    consumo_l_km = Column(Float, default=0.35, nullable=False) # Litros de diesel por km
    costo_km_bs = Column(Float, default=2.50, nullable=False) # Costo operativo por km en Bs
    velocidad_promedio_kmh = Column(Float, default=25.0, nullable=False) # Velocidad promedio urbana en km/h
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class Optimizacion(Base):
    __tablename__ = "optimizaciones"

    id = Column(Integer, primary_key=True, index=True)
    metodo = Column(String(50), nullable=False) # "sequential", "openmp", "mpi", "hybrid"
    status = Column(String(50), nullable=False) # "FEASIBLE", "INFEASIBLE", "ERROR"
    es_factible = Column(Boolean, default=False, nullable=False)
    tiempo_ms = Column(Float, default=0.0, nullable=False)
    distancia_total_km = Column(Float, default=0.0, nullable=False)
    combustible_estimado_l = Column(Float, default=0.0, nullable=False)
    costo_total_estimado_bs = Column(Float, default=0.0, nullable=False)
    distancia_ahorrada_km = Column(Float, default=0.0, nullable=False)
    combustible_ahorrado_l = Column(Float, default=0.0, nullable=False)
    costo_ahorrado_bs = Column(Float, default=0.0, nullable=False)
    total_viajes_relleno = Column(Integer, default=0, nullable=False)
    garaje_id = Column(Integer, nullable=True)
    relleno_id = Column(Integer, nullable=True)
    semilla = Column(Integer, default=42, nullable=False)
    iteraciones = Column(Integer, default=2000, nullable=False)
    num_puntos = Column(Integer, default=0, nullable=False)
    num_vehiculos = Column(Integer, default=0, nullable=False)
    num_hilos = Column(Integer, default=1, nullable=False)
    num_procesos = Column(Integer, default=1, nullable=False)
    evaluaciones = Column(Integer, default=0, nullable=False)
    mensaje = Column(Text, nullable=True)
    algoritmo = Column(String(100), default="Clarke-Wright + 2-Opt", nullable=False)
    tiempo_secuencial_ms = Column(Float, default=0.0, nullable=False)
    tiempo_paralelo_ms = Column(Float, default=0.0, nullable=False)
    speedup = Column(Float, default=1.0, nullable=False)
    eficiencia = Column(Float, default=1.0, nullable=False)
    cumple_restricciones = Column(Boolean, default=True, nullable=False)
    tiempo_total_recorrido_min = Column(Float, default=0.0, nullable=False)
    snapshot_resumen_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    rutas = relationship("Ruta", back_populates="optimizacion", cascade="all, delete-orphan")

class Ruta(Base):
    __tablename__ = "rutas"

    id = Column(Integer, primary_key=True, index=True)
    optimizacion_id = Column(Integer, ForeignKey("optimizaciones.id"), nullable=False)
    vehiculo_id = Column(Integer, nullable=False)
    vehiculo_codigo = Column(String(50), nullable=False)
    distancia_km = Column(Float, default=0.0, nullable=False)
    carga_kg = Column(Float, default=0.0, nullable=False)
    capacidad_kg = Column(Float, default=0.0, nullable=False)
    porcentaje_capacidad = Column(Float, default=0.0, nullable=False)
    puntos_asignados_count = Column(Integer, default=0, nullable=False)
    num_viajes = Column(Integer, default=1, nullable=False)
    tiempo_total_min = Column(Float, default=0.0, nullable=False)
    combustible_l = Column(Float, default=0.0, nullable=False)
    costo_bs = Column(Float, default=0.0, nullable=False)
    secuencia_puntos_json = Column(Text, nullable=False) # JSON array de IDs de puntos visitados
    viajes_detalle_json = Column(Text, default="[]", nullable=False) # JSON array con desglose de viajes hacia relleno y retorno
    snapshot_puntos_json = Column(Text, default="[]", nullable=False) # JSON array con datos congelados de los puntos atendidos

    optimizacion = relationship("Optimizacion", back_populates="rutas")

class Incidencia(Base):
    __tablename__ = "incidencias"

    id = Column(Integer, primary_key=True, index=True)
    tipo = Column(String(50), nullable=False) # averia_camion, calle_cerrada, punto_inaccesible, relleno_cerrado
    titulo = Column(String(150), nullable=False)
    descripcion = Column(Text, nullable=True)
    vehiculo_id = Column(Integer, nullable=True)
    punto_id = Column(Integer, nullable=True)
    activa = Column(Boolean, default=True, nullable=False)
    impacto_estimado = Column(Text, nullable=True)
    resolucion = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class DescargaRelleno(Base):
    __tablename__ = "descargas_relleno"

    id = Column(Integer, primary_key=True, index=True)
    optimizacion_id = Column(Integer, nullable=True)
    vehiculo_id = Column(Integer, nullable=False)
    vehiculo_codigo = Column(String(50), nullable=False)
    numero_viaje = Column(Integer, default=1, nullable=False)
    peso_descargado_kg = Column(Float, nullable=False)
    hora_llegada = Column(String(10), default="10:00", nullable=False)
    tiempo_descarga_min = Column(Float, default=15.0, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class BenchmarkResultado(Base):
    __tablename__ = "benchmark_resultados"

    id = Column(Integer, primary_key=True, index=True)
    fecha = Column(DateTime, default=datetime.utcnow, nullable=False)
    metodo = Column(String(50), nullable=False)
    tamano_problema = Column(String(50), nullable=False) # "Pequeno (15)", "Mediano (30)", "Grande (60)"
    num_puntos = Column(Integer, nullable=False)
    num_vehiculos = Column(Integer, nullable=False)
    iteraciones = Column(Integer, nullable=False)
    semilla = Column(Integer, nullable=False)
    num_hilos = Column(Integer, default=1, nullable=False)
    num_procesos = Column(Integer, default=1, nullable=False)
    tiempo_ms = Column(Float, nullable=False)
    distancia_km = Column(Float, nullable=False)
    evaluaciones = Column(Integer, default=0, nullable=False)
    speedup = Column(Float, default=1.0, nullable=False)
    eficiencia = Column(Float, default=1.0, nullable=False)
