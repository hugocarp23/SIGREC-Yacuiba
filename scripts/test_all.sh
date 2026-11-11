#!/bin/bash
set -e

echo "=========================================================="
echo "  SIGREC - Batería Integral de Pruebas y Validación       "
echo "  TEL-420 · Sistemas Paralelos · UAJMS                    "
echo "=========================================================="

PYTHON_BIN="python3"
if ! command -v python3 &> /dev/null; then
    PYTHON_BIN="python"
fi

echo "[1/3] Ejecutando pruebas unitarias y de invariantes matemáticos con pytest..."
PYTHONPATH=. $PYTHON_BIN -m pytest tests/ -v

echo "[2/3] Verificando generación y consistencia de gráficos de rendimiento..."
$PYTHON_BIN scripts/analyze_benchmarks.py

echo "[3/3] Verificando infraestructura de Clúster (si Docker está activo)..."
if command -v docker &> /dev/null && docker info &> /dev/null; then
    echo "      Docker disponible. Ejecutando verificación de contenedores..."
    docker compose ps
else
    echo "      Docker daemon no activo en este host. Prueba de clúster pendiente para entorno con Docker."
fi

echo "=========================================================="
echo "  TODAS LAS PRUEBAS COMPLETADAS CON ÉXITO                 "
echo "=========================================================="
