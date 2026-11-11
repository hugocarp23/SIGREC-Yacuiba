from fastapi import APIRouter
from ..schemas import ClusterStatus
from ..services.cluster_monitor import get_cluster_status

router = APIRouter(prefix="/cluster", tags=["Infraestructura y Clúster"])

@router.get("/status", response_model=ClusterStatus)
def estado_cluster():
    """Retorna el estado de conectividad real de Master, Worker1 y Worker2."""
    return get_cluster_status()
