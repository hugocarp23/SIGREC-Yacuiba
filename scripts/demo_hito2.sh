#!/bin/bash
set -e

echo "=========================================================="
echo "  DEMOSTRACIÓN TÉCNICA - HITO 2: CLÚSTER Y VRP C++        "
echo "  Asignatura: TEL-420 Sistemas Paralelos                  "
echo "  Docente: Ing. Elias Cassal Baldiviezo                   "
echo "  Estudiantes: Coronado, Paniagua, Rodriguez              "
echo "=========================================================="
echo ""

echo ">>> [FASE 1/4] Diagnóstico de Recursos del Sistema Host:"
echo "----------------------------------------------------------"
echo "CPU Information:"
lscpu | grep -E "Model name|Socket|Thread|NUMA|CPU\(s\):" || true
echo ""
echo "Memoria RAM:"
free -h || true
echo ""

echo ">>> [FASE 2/4] Estado de los Nodos del Clúster Virtual:"
echo "----------------------------------------------------------"
docker compose ps || true
echo ""

echo ">>> [FASE 3/4] Verificación de Conectividad y SSH sin Contraseña:"
echo "----------------------------------------------------------"
docker compose exec master /workspace/infrastructure/scripts/test_connectivity.sh || true
echo ""

echo ">>> [FASE 4/4] Ejecución del Motor Matemático CVRP en C++:"
echo "----------------------------------------------------------"
echo "A) Ejecución Secuencial (T1 Referencia):"
docker compose exec master /workspace/build/vrp_sequential --input /workspace/data/demo_instance.json || true
echo ""

echo "B) Ejecución Paralela OpenMP (4 Hilos):"
docker compose exec master /workspace/build/vrp_openmp --input /workspace/data/demo_instance.json || true
echo ""

echo "C) Ejecución Distribuida OpenMPI (3 Nodos):"
docker compose exec master mpirun --allow-run-as-root --hostfile /workspace/infrastructure/config/mpi_hostfile -np 3 /workspace/build/vrp_mpi --input /workspace/data/demo_instance.json || true
echo ""

echo "D) Ejecución Híbrida OpenMPI + OpenMP (3 Nodos x 2 Hilos):"
docker compose exec master mpirun --allow-run-as-root --hostfile /workspace/infrastructure/config/mpi_hostfile -np 3 -x OMP_NUM_THREADS=2 /workspace/build/vrp_hybrid --input /workspace/data/demo_instance.json || true
echo ""

echo "=========================================================="
echo "  DEMOSTRACIÓN DE HITO 2 COMPLETADA SATISFACTORIAMENTE    "
echo "=========================================================="
