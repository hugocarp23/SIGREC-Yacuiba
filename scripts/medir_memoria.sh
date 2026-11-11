#!/bin/bash
set -e

echo "=========================================================="
echo "  SIGREC - Medición de Huella de Memoria y Recursos      "
echo "  TEL-420 · Sistemas Paralelos · UAJMS                    "
echo "=========================================================="

OUTPUT_DIR="resultados/evidencias_hito2"
mkdir -p "$OUTPUT_DIR"

MEM_REPORT="$OUTPUT_DIR/reporte_memoria_raw.txt"
echo "Timestamp: $(date '+%Y-%m-%d %H:%M:%S')" > "$MEM_REPORT"
echo "=== 1. MEMORIA DEL SISTEMA ANFITRIÓN (HOST) ===" >> "$MEM_REPORT"
free -h >> "$MEM_REPORT"
free -m >> "$MEM_REPORT"

echo -e "\n=== 2. ESTADO Y CONSUMO DE RECURSOS DE CONTENEDORES (DOCKER STATS) ===" >> "$MEM_REPORT"
docker stats --no-stream sigrec_master sigrec_worker1 sigrec_worker2 >> "$MEM_REPORT"

echo -e "\n=== 3. HUELLA DE MEMORIA RSS Y TIEMPOS DE CPU EN C++ ===" >> "$MEM_REPORT"

docker exec sigrec_master bash -c '
echo "--- ALGORITMO SECUENCIAL (T1) ---"
/workspace/build/mem_measure /workspace/build/vrp_sequential --input /workspace/data/demo_instance.json 2>&1 | grep -E "Peak|CPU"

echo "--- ALGORITMO OPENMP (4 hilos) ---"
OMP_NUM_THREADS=4 /workspace/build/mem_measure /workspace/build/vrp_openmp --input /workspace/data/demo_instance.json 2>&1 | grep -E "Peak|CPU"

echo "--- ALGORITMO OPENMPI (3 procesos en clúster) ---"
/workspace/build/mem_measure mpirun --allow-run-as-root --host master:1,worker1:1,worker2:1 -n 3 /workspace/build/vrp_mpi --input /workspace/data/demo_instance.json 2>&1 | grep -E "Peak|CPU"

echo "--- ALGORITMO HÍBRIDO (3 procesos x 4 hilos = 12 hilos) ---"
/workspace/build/mem_measure mpirun --allow-run-as-root -x OMP_NUM_THREADS=4 --host master:1,worker1:1,worker2:1 -n 3 /workspace/build/vrp_hybrid --input /workspace/data/demo_instance.json 2>&1 | grep -E "Peak|CPU"
' >> "$MEM_REPORT"

cat "$MEM_REPORT"
echo "=========================================================="
echo "  Medición completada. Evidencia guardada en: $MEM_REPORT"
echo "=========================================================="
