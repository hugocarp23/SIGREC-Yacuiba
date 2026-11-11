#!/bin/bash

echo "Deteniendo servicios de SIGREC..."

if [ -f /tmp/sigrec_backend.pid ]; then
    kill $(cat /tmp/sigrec_backend.pid) 2>/dev/null || true
    rm /tmp/sigrec_backend.pid
fi

if [ -f /tmp/sigrec_frontend.pid ]; then
    kill $(cat /tmp/sigrec_frontend.pid) 2>/dev/null || true
    rm /tmp/sigrec_frontend.pid
fi

if command -v docker &> /dev/null; then
    docker compose down 2>/dev/null || true
fi

echo "Servicios detenidos correctamente."
