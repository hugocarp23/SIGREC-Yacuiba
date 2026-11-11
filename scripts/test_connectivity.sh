#!/bin/bash
set -e

echo "=========================================================="
echo "  SIGREC - Verificación de Conectividad y Red Clúster     "
echo "  TEL-420 · Sistemas Paralelos · UAJMS                    "
echo "=========================================================="

# 1. Comprobar que los tres contenedores estén activos
echo "[Paso 1] Verificando estado activo de los tres nodos..."

is_running() {
    local cname=$1
    if docker ps --format '{{.Names}}' | grep -q "^${cname}$"; then
        return 0
    else
        return 1
    fi
}

if is_running "sigrec_master"; then
    echo "[OK] MASTER ACTIVO"
else
    echo "[FALLO] sigrec_master NO ESTÁ ACTIVO"
    exit 1
fi

if is_running "sigrec_worker1"; then
    echo "[OK] WORKER1 ACTIVO"
else
    echo "[FALLO] sigrec_worker1 NO ESTÁ ACTIVO"
    exit 1
fi

if is_running "sigrec_worker2"; then
    echo "[OK] WORKER2 ACTIVO"
else
    echo "[FALLO] sigrec_worker2 NO ESTÁ ACTIVO"
    exit 1
fi

# 2. Comprobar resolución de nombres
echo "[Paso 2] Verificando resolución de nombres entre nodos..."
RES_OK=true

# Master -> worker1, worker2
docker exec sigrec_master getent hosts worker1 >/dev/null 2>&1 || RES_OK=false
docker exec sigrec_master getent hosts worker2 >/dev/null 2>&1 || RES_OK=false

# Worker1 -> master, worker2
docker exec sigrec_worker1 getent hosts master >/dev/null 2>&1 || RES_OK=false
docker exec sigrec_worker1 getent hosts worker2 >/dev/null 2>&1 || RES_OK=false

# Worker2 -> master, worker1
docker exec sigrec_worker2 getent hosts master >/dev/null 2>&1 || RES_OK=false
docker exec sigrec_worker2 getent hosts worker1 >/dev/null 2>&1 || RES_OK=false

if [ "$RES_OK" = true ]; then
    echo "[OK] RESOLUCIÓN DE NOMBRES"
else
    echo "[FALLO] Error en la resolución de nombres entre nodos"
    exit 1
fi

# 3. Comprobar conectividad interna (ping bidireccional)
echo "[Paso 3] Verificando conectividad ICMP interna..."
PING_OK=true

docker exec sigrec_master ping -c 1 -W 2 worker1 >/dev/null 2>&1 || PING_OK=false
docker exec sigrec_master ping -c 1 -W 2 worker2 >/dev/null 2>&1 || PING_OK=false
docker exec sigrec_worker1 ping -c 1 -W 2 master >/dev/null 2>&1 || PING_OK=false
docker exec sigrec_worker1 ping -c 1 -W 2 worker2 >/dev/null 2>&1 || PING_OK=false
docker exec sigrec_worker2 ping -c 1 -W 2 master >/dev/null 2>&1 || PING_OK=false
docker exec sigrec_worker2 ping -c 1 -W 2 worker1 >/dev/null 2>&1 || PING_OK=false

if [ "$PING_OK" = true ]; then
    echo "[OK] CONECTIVIDAD INTERNA"
else
    echo "[FALLO] Error de conectividad interna por ping"
    exit 1
fi

# 4. Comprobar SSH sin contraseña entre los nodos
echo "[Paso 4] Verificando SSH sin contraseña entre nodos..."
SSH_OK=true

# Master -> worker1, worker2
docker exec sigrec_master ssh -o BatchMode=yes -o StrictHostKeyChecking=no worker1 hostname >/dev/null 2>&1 || SSH_OK=false
docker exec sigrec_master ssh -o BatchMode=yes -o StrictHostKeyChecking=no worker2 hostname >/dev/null 2>&1 || SSH_OK=false

# Worker1 -> master, worker2
docker exec sigrec_worker1 ssh -o BatchMode=yes -o StrictHostKeyChecking=no master hostname >/dev/null 2>&1 || SSH_OK=false
docker exec sigrec_worker1 ssh -o BatchMode=yes -o StrictHostKeyChecking=no worker2 hostname >/dev/null 2>&1 || SSH_OK=false

# Worker2 -> master, worker1
docker exec sigrec_worker2 ssh -o BatchMode=yes -o StrictHostKeyChecking=no master hostname >/dev/null 2>&1 || SSH_OK=false
docker exec sigrec_worker2 ssh -o BatchMode=yes -o StrictHostKeyChecking=no worker1 hostname >/dev/null 2>&1 || SSH_OK=false

if [ "$SSH_OK" = true ]; then
    echo "[OK] SSH SIN CONTRASEÑA"
else
    echo "[FALLO] Fallo en la autenticación SSH sin contraseña"
    exit 1
fi

echo "=========================================================="
echo "  TODAS LAS PRUEBAS DE CONECTIVIDAD SUPERADAS EXITOSAMENTE"
echo "=========================================================="
