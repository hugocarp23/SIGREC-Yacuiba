#!/bin/bash
set -e

echo "=========================================================="
echo "  SIGREC - Configuración y Compilación del Clúster C++   "
echo "  TEL-420 · Sistemas Paralelos · UAJMS                    "
echo "=========================================================="

# Añadir resolución de hosts si existe archivo de cluster
if [ -f /etc/hosts.cluster ]; then
    cat /etc/hosts.cluster >> /etc/hosts 2>/dev/null || true
fi

# Configurar permisos de SSH si se ejecuta como root
if [ -d /root/.ssh ]; then
    chmod 700 /root/.ssh
    chmod 600 /root/.ssh/id_rsa 2>/dev/null || true
    chmod 644 /root/.ssh/id_rsa.pub /root/.ssh/authorized_keys 2>/dev/null || true
fi

# Iniciar servicio SSH si no está corriendo
service ssh status > /dev/null 2>&1 || service ssh start

# Crear directorio build y compilar con CMake
echo "[1/3] Creando directorio de compilación..."
mkdir -p /workspace/build
cd /workspace/build

echo "[2/3] Configurando CMake con OpenMP y OpenMPI..."
cmake -DCMAKE_BUILD_TYPE=Release /workspace/src

echo "[3/3] Compilando ejecutables (Secuencial, OpenMP, MPI, Híbrido)..."
make -j$(nproc)

echo "=========================================================="
echo "  Compilación completada exitosamente. Binarios listos:  "
ls -lh /workspace/build/vrp_* 2>/dev/null || true
echo "=========================================================="
