import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import init_db
from .routers import auth, puntos, vehiculos, deposito, optimizar, benchmark, dashboard, cluster, incidencias, reportes

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("sigrec")

# Inicialización inmediata de base de datos
init_db()

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Iniciando SIGREC Backend - TEL-420 UAJMS...")
    init_db()
    yield
    logger.info("Apagando SIGREC Backend...")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    description="API REST para la Gestión y Optimización Paralela de Rutas de Recolección de Residuos Sólidos en Yacuiba, Bolivia.",
    lifespan=lifespan
)

# Permitir CORS para desarrollo y producción
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registrar Routers
app.include_router(auth.router, prefix=settings.API_PREFIX)
app.include_router(puntos.router, prefix=settings.API_PREFIX)
app.include_router(vehiculos.router, prefix=settings.API_PREFIX)
app.include_router(deposito.router, prefix=settings.API_PREFIX)
app.include_router(optimizar.router, prefix=settings.API_PREFIX)
app.include_router(benchmark.router, prefix=settings.API_PREFIX)
app.include_router(dashboard.router, prefix=settings.API_PREFIX)
app.include_router(cluster.router, prefix=settings.API_PREFIX)
app.include_router(incidencias.router, prefix=settings.API_PREFIX)
app.include_router(reportes.router, prefix=settings.API_PREFIX)

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "system": "SIGREC",
        "version": settings.PROJECT_VERSION,
        "region": "Yacuiba, Tarija, Bolivia",
        "course": "TEL-420 Sistemas Paralelos"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=8000, reload=True)
