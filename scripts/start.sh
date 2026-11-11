#!/bin/bash
set -e

echo "=========================================================="
echo "  INICIANDO SISTEMA INTEGRAL SIGREC                       "
echo "  Yacuiba · Tarija · TEL-420 Sistemas Paralelos          "
echo "=========================================================="

# 1. Comprobar si Docker está disponible para el clúster
if command -v docker &> /dev/null && docker info &> /dev/null; then
    echo "[1/3] Levantando infraestructura de clúster Docker (Master + 2 Workers)..."
    docker compose up -d
else
    echo "[1/3] ADVERTENCIA: Docker daemon no detectado en el host."
    echo "      SIGREC operará en modo de desarrollo local con fallback."
fi

# 2. Iniciar Backend FastAPI
echo "[2/3] Iniciando Backend FastAPI en segundo plano (puerto 8000)..."
PYTHON_BIN="python3"
if ! command -v python3 &> /dev/null; then
    PYTHON_BIN="python"
fi

$PYTHON_BIN -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo $BACKEND_PID > /tmp/sigrec_backend.pid
echo "      Backend iniciado (PID: $BACKEND_PID) en http://localhost:8000"

# 3. Iniciar Frontend Vite
echo "[3/3] Iniciando Frontend React/Vite en http://localhost:5173..."
cd frontend
if [ -d "node_modules" ]; then
    npm run dev &
    FRONTEND_PID=$!
    echo $FRONTEND_PID > /tmp/sigrec_frontend.pid
    echo "      Frontend iniciado (PID: $FRONTEND_PID)"
else
    echo "      Advertencia: Ejecute 'npm install' en la carpeta frontend antes de iniciar la interfaz."
fi

echo "=========================================================="
echo "  SIGREC está operativo en: http://localhost:5173         "
echo "  Documentación OpenAPI:   http://localhost:8000/docs     "
echo "=========================================================="
