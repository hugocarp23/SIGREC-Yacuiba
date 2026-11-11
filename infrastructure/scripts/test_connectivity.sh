#!/bin/bash
set -e

echo "=========================================================="
echo "  SIGREC - Prueba de Conectividad y SSH sin Contraseña   "
echo "  Verificación de Nodos: Master, Worker1, Worker2        "
echo "=========================================================="

NODES=("master" "worker1" "worker2")
ALL_SUCCESS=true

for node in "${NODES[@]}"; do
    echo -n "[TEST] Ping a nodo '$node': "
    if ping -c 1 -W 2 "$node" > /dev/null 2>&1; then
        echo "OK"
    else
        echo "FALLO (No responde ping)"
        ALL_SUCCESS=false
    fi

    echo -n "[TEST] SSH sin contraseña a '$node': "
    if ssh -o BatchMode=yes -o ConnectTimeout=3 "$node" "hostname" > /dev/null 2>&1; then
        REMOTE_HOST=$(ssh -o BatchMode=yes "$node" "hostname")
        echo "OK (Respondió: $REMOTE_HOST)"
    else
        echo "FALLO (No se pudo conectar por SSH)"
        ALL_SUCCESS=false
    fi
done

echo "----------------------------------------------------------"
if [ "$ALL_SUCCESS" = true ]; then
    echo " RESULTADO: Todos los nodos están comunicados correctamente."
    exit 0
else
    echo " RESULTADO: Se encontraron fallos de conectividad en el clúster."
    exit 1
fi
