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
    __tablename__ = "depositos"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(150), nullable=False, default="Depósito Municipal Maestranza Yacuiba")
    direccion = Column(String(255), default="Zona Maestranza / Relleno Sanitario Yacuiba")
    latitud = Column(Float, nullable=False, default=-21.9615)
    longitud = Column(Float, nullable=False, default=-63.6784)
    estado = Column(String(50), default="activo", nullable=False)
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
    activo = Column(Boolean, default=True, nullable=False)
    es_simulado = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class Vehiculo(Base):
    __tablename__ = "vehiculos"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(50), unique=True, index=True, nullable=False)
    nombre = Column(String(150), nullable=False)
    capacidad_kg = Column(Float, nullable=False, default=5000.0)
    estado_operativo = Column(String(50), default="operativo", nullable=False)
    disponible = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class Optimizacion(Base):
    __tablename__ = "optimizaciones"

    id = Column(Integer, primary_key=True, index=True)
    metodo = Column(String(50), nullable=False) # "sequential", "openmp", "mpi", "hybrid"
    status = Column(String(50), nullable=False) # "FEASIBLE", "INFEASIBLE", "ERROR"
    es_factible = Column(Boolean, default=False, nullable=False)
    tiempo_ms = Column(Float, default=0.0, nullable=False)
    distancia_total_km = Column(Float, default=0.0, nullable=False)
    semilla = Column(Integer, default=42, nullable=False)
    iteraciones = Column(Integer, default=2000, nullable=False)
    num_puntos = Column(Integer, default=0, nullable=False)
    num_vehiculos = Column(Integer, default=0, nullable=False)
    num_hilos = Column(Integer, default=1, nullable=False)
    num_procesos = Column(Integer, default=1, nullable=False)
    evaluaciones = Column(Integer, default=0, nullable=False)
    mensaje = Column(Text, nullable=True)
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
    secuencia_puntos_json = Column(Text, nullable=False) # JSON array of visited point IDs

    optimizacion = relationship("Optimizacion", back_populates="rutas")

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
