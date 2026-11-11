import socket
import time
from typing import Dict, List
from ..schemas import ClusterStatus, NodoClúster


def check_tcp_port(host: str, port: int, timeout: float = 1.0) -> tuple[bool, float]:
    """Comprueba conectividad TCP y mide la latencia."""
    start = time.perf_counter()

    try:
        with socket.create_connection((host, port), timeout=timeout):
            latency = (time.perf_counter() - start) * 1000.0
            return True, round(latency, 2)
    except (OSError, TimeoutError):
        return False, 0.0


def get_cluster_status() -> ClusterStatus:
    """
    Comprueba la conectividad TCP al puerto SSH de los nodos
    dentro de la red Docker de SIGREC.
    """

    nodos_config = [
        {
            "nombre": "MASTER (Coordinador)",
            "ip": "172.29.0.10",
            "host": "master",
            "port": 22,
            "rol": "master",
        },
        {
            "nombre": "WORKER 1 (Procesamiento)",
            "ip": "172.29.0.11",
            "host": "worker1",
            "port": 22,
            "rol": "worker",
        },
        {
            "nombre": "WORKER 2 (Procesamiento)",
            "ip": "172.29.0.12",
            "host": "worker2",
            "port": 22,
            "rol": "worker",
        },
    ]

    nodos: List[NodoClúster] = []
    activos = 0

    for cfg in nodos_config:
        ok, lat = check_tcp_port(cfg["host"], cfg["port"])

        if ok:
            activos += 1
            detalles = (
                f"Host Docker {cfg['host']} accesible. "
                f"Puerto TCP {cfg['port']} (SSH) operativo."
            )
        else:
            detalles = (
                f"Sin conexión TCP con {cfg['host']} "
                f"({cfg['ip']}:{cfg['port']})."
            )

        nodos.append(
            NodoClúster(
                nombre=cfg["nombre"],
                ip=cfg["ip"],
                rol=cfg["rol"],
                conectado=ok,
                latencia_ms=lat if ok else None,
                detalles=detalles,
            )
        )

    return ClusterStatus(
        activo=(activos == len(nodos_config)),
        total_nodos=len(nodos_config),
        nodos_activos=activos,
        nodos=nodos,
    )
