import logging
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.exc import OperationalError
import bcrypt

from .config import settings
from .models import Base, User, Deposito, Vehiculo, PuntoRecoleccion

logger = logging.getLogger("sigrec.database")

# Configurar motor con fallback automático a SQLite si PostgreSQL no está disponible
def get_engine():
    try:
        engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)
        # Test connection
        with engine.connect():
            logger.info("Conexión exitosa a PostgreSQL: %s", settings.DATABASE_URL)
            return engine
    except Exception as e:
        logger.warning(
            "No se pudo conectar a PostgreSQL (%s). Utilizando base de datos local SQLite: %s",
            e, settings.SQLITE_FALLBACK_URL
        )
        return create_engine(
            settings.SQLITE_FALLBACK_URL,
            connect_args={"check_same_thread": False}
        )

engine = get_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

def init_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Migración defensiva no destructiva de columnas históricas
        try:
            with engine.begin() as conn:
                conn.execute(text("""
                    ALTER TABLE optimizaciones ADD COLUMN IF NOT EXISTS algoritmo character varying(100) DEFAULT 'Clarke-Wright + 2-Opt';
                    ALTER TABLE optimizaciones ADD COLUMN IF NOT EXISTS tiempo_secuencial_ms double precision DEFAULT 0.0;
                    ALTER TABLE optimizaciones ADD COLUMN IF NOT EXISTS tiempo_paralelo_ms double precision DEFAULT 0.0;
                    ALTER TABLE optimizaciones ADD COLUMN IF NOT EXISTS speedup double precision DEFAULT 1.0;
                    ALTER TABLE optimizaciones ADD COLUMN IF NOT EXISTS eficiencia double precision DEFAULT 1.0;
                    ALTER TABLE optimizaciones ADD COLUMN IF NOT EXISTS cumple_restricciones boolean DEFAULT true;
                    ALTER TABLE optimizaciones ADD COLUMN IF NOT EXISTS tiempo_total_recorrido_min double precision DEFAULT 0.0;
                    ALTER TABLE optimizaciones ADD COLUMN IF NOT EXISTS snapshot_resumen_json text;

                    ALTER TABLE rutas ADD COLUMN IF NOT EXISTS porcentaje_capacidad double precision DEFAULT 0.0;
                    ALTER TABLE rutas ADD COLUMN IF NOT EXISTS puntos_asignados_count integer DEFAULT 0;
                    ALTER TABLE rutas ADD COLUMN IF NOT EXISTS snapshot_puntos_json text DEFAULT '[]';

                    CREATE INDEX IF NOT EXISTS ix_optimizaciones_created_at ON optimizaciones(created_at);
                    CREATE INDEX IF NOT EXISTS ix_optimizaciones_metodo ON optimizaciones(metodo);
                    CREATE INDEX IF NOT EXISTS ix_optimizaciones_es_factible ON optimizaciones(es_factible);
                    CREATE INDEX IF NOT EXISTS ix_rutas_optimizacion_id ON rutas(optimizacion_id);
                """))
        except Exception as mig_err:
            logger.warning("Aviso durante migración de esquema: %s", mig_err)

        # 1. Crear usuario administrador inicial
        admin_email = "admin@sigrec.uajms.bo"
        admin = db.query(User).filter(User.email == admin_email).first()
        if not admin:
            admin = User(
                email=admin_email,
                hashed_password=hash_password("admin123"),
                full_name="Administrador SIGREC UAJMS",
                role="admin",
                is_active=True
            )
            db.add(admin)
            logger.info("Usuario administrador creado: %s / admin123", admin_email)

        # 2. Crear depósito inicial de Yacuiba si no existe
        deposito = db.query(Deposito).first()
        if not deposito:
            deposito = Deposito(
                nombre="Depósito Municipal Maestranza Yacuiba [SIMULADO]",
                direccion="Zona Maestranza / Relleno Sanitario Municipal de Yacuiba",
                latitud=-21.9615,
                longitud=-63.6784,
                estado="activo"
            )
            db.add(deposito)

        # 3. Crear vehículos iniciales
        if db.query(Vehiculo).count() == 0:
            vehiculos_iniciales = [
                Vehiculo(codigo="CAM-01", nombre="Mercedes-Benz Atego Compactador", capacidad_kg=5000.0, estado_operativo="operativo", disponible=True),
                Vehiculo(codigo="CAM-02", nombre="Volvo FL Recolector Municipal", capacidad_kg=5000.0, estado_operativo="operativo", disponible=True),
                Vehiculo(codigo="CAM-03", nombre="Hino 500 Soporte Chaco", capacidad_kg=3500.0, estado_operativo="operativo", disponible=True),
            ]
            db.add_all(vehiculos_iniciales)

        # 4. Crear puntos sintéticos iniciales de Yacuiba
        if db.query(PuntoRecoleccion).count() == 0:
            puntos_iniciales = [
                PuntoRecoleccion(nombre="Mercado Central Yacuiba", descripcion="Punto de acopio comercial", latitud=-21.9628, longitud=-63.6780, demanda_kg=520.0, sector="Centro", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Hospital Rubén Zelaya", descripcion="Área sanitaria principal", latitud=-21.9645, longitud=-63.6735, demanda_kg=680.0, sector="San José", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Barrio Nuevo Escuela", descripcion="Unidad Educativa Chaco", latitud=-21.9540, longitud=-63.6820, demanda_kg=420.0, sector="Barrio Nuevo", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Plaza Principal 12 de Agosto", descripcion="Zona cívica central", latitud=-21.9605, longitud=-63.6765, demanda_kg=310.0, sector="Centro", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Terminal de Buses Yacuiba", descripcion="Flujo constante de pasajeros", latitud=-21.9750, longitud=-63.6650, demanda_kg=590.0, sector="El Prado", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Mercado Campesino Yacuiba", descripcion="Acopio mayorista de productos", latitud=-21.9710, longitud=-63.6700, demanda_kg=750.0, sector="San Pedro", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Barrio San Pedro Norte", descripcion="Zona residencial alta densidad", latitud=-21.9480, longitud=-63.6850, demanda_kg=380.0, sector="San Pedro", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Barrio Palmarcito Plaza", descripcion="Área recreativa vecinal", latitud=-21.9680, longitud=-63.6610, demanda_kg=410.0, sector="Palmarcito", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Zona Estación Ferrocarril", descripcion="Andén y aduana ferroviaria", latitud=-21.9580, longitud=-63.6740, demanda_kg=360.0, sector="Centro", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Barrio Los Lapachos Sur", descripcion="Zona residencial periurbana", latitud=-21.9800, longitud=-63.6580, demanda_kg=490.0, sector="Los Lapachos", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Complejo Deportivo Yacuiba", descripcion="Instalaciones deportivas municipales", latitud=-21.9660, longitud=-63.6880, demanda_kg=340.0, sector="San José", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Av. San Martín Comercial", descripcion="Corredor bancario y comercial", latitud=-21.9630, longitud=-63.6750, demanda_kg=610.0, sector="Centro", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Barrio Héroes del Chaco", descripcion="Zona habitacional", latitud=-21.9510, longitud=-63.6790, demanda_kg=430.0, sector="Barrio Nuevo", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Av. Libertadores Rotonda", descripcion="Intersección sur de transporte", latitud=-21.9730, longitud=-63.6680, demanda_kg=390.0, sector="El Prado", activo=True, es_simulado=True),
                PuntoRecoleccion(nombre="Barrio Soberanía", descripcion="Extremo este residencial", latitud=-21.9850, longitud=-63.6550, demanda_kg=460.0, sector="Los Lapachos", activo=True, es_simulado=True),
            ]
            db.add_all(puntos_iniciales)

        db.commit()
    except Exception as e:
        db.rollback()
        logger.error("Error al inicializar la base de datos: %s", e)
    finally:
        db.close()
