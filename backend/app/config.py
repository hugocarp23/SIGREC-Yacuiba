import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "SIGREC - Optimización de Rutas de Residuos Sólidos"
    PROJECT_VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"

    # Base de datos: PostgreSQL por defecto, fallback dinámico a SQLite para desarrollo local
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "sqlite:///./sigrec_local.db"
    )
    SQLITE_FALLBACK_URL: str = "sqlite:///./sigrec_local.db"

    # Seguridad y autenticación
    SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-only-insecure-key-change-before-deployment")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 # 24 horas

    # Configuración de Clúster
    CLUSTER_MASTER_HOST: str = os.getenv("CLUSTER_MASTER_HOST", "master")
    CLUSTER_SSH_PORT: int = int(os.getenv("CLUSTER_SSH_PORT", "2222"))
    BINARY_PATH: str = os.getenv("BINARY_PATH", "./build")

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
