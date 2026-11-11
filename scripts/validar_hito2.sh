#!/bin/bash
set -e

echo "======================================================================"
echo "  SIGREC - BATERÍA DE VALIDACIÓN INTEGRAL Y AUDITORÍA · HITO 2       "
echo "  TEL-420 · Sistemas Paralelos · UAJMS                                "
echo "======================================================================"

EVIDENCIAS_DIR="resultados/evidencias_hito2"
mkdir -p "$EVIDENCIAS_DIR"
LOG_FILE="$EVIDENCIAS_DIR/log_validacion_integral.txt"
exec > >(tee "$LOG_FILE") 2>&1

echo "Inicio de Validación: $(date '+%Y-%m-%d %H:%M:%S')"
echo "Directorio de Evidencias: $EVIDENCIAS_DIR"
echo "----------------------------------------------------------------------"

PASO_ACTUAL=0
TOTAL_PASOS=20
FALLOS=0

report_step() {
    PASO_ACTUAL=$((PASO_ACTUAL + 1))
    echo ""
    echo "[PASO $PASO_ACTUAL/$TOTAL_PASOS] $1"
}

check_status() {
    if [ $? -eq 0 ]; then
        echo "  -> ESTADO: [OK] $1"
    else
        echo "  -> ESTADO: [FALLO] $1"
        FALLOS=$((FALLOS + 1))
        echo "======================================================================"
        echo "  VALIDACIÓN FALLIDA EN EL PASO $PASO_ACTUAL"
        echo "  RESULTADO FINAL: FALLIDO"
        echo "======================================================================"
        exit 1
    fi
}

# 1. Comprobar Docker
report_step "Comprobar disponibilidad de Docker y Docker Compose"
docker --version > "$EVIDENCIAS_DIR/01_docker_version.txt"
docker compose version >> "$EVIDENCIAS_DIR/01_docker_version.txt"
check_status "Docker y Docker Compose disponibles"

# 2. Levantar los tres nodos
report_step "Levantar el clúster contenerizado de tres nodos (master, worker1, worker2)"
docker compose -f docker-compose.cluster.yml up -d > "$EVIDENCIAS_DIR/02_cluster_up.txt" 2>&1
check_status "Clúster levantado con docker compose -f docker-compose.cluster.yml up -d"

# 3. Verificar estado de los contenedores
report_step "Verificar estado activo de los contenedores"
docker compose -f docker-compose.cluster.yml ps > "$EVIDENCIAS_DIR/03_cluster_ps.txt"
cat "$EVIDENCIAS_DIR/03_cluster_ps.txt"
for c in sigrec_master sigrec_worker1 sigrec_worker2; do
    docker ps --format '{{.Names}}' | grep -q "^${c}$"
    check_status "Contenedor $c activo y en ejecución"
done

# 4. Ejecutar prueba de conectividad
report_step "Ejecutar prueba de conectividad y resolución de nombres"
./scripts/test_connectivity.sh > "$EVIDENCIAS_DIR/04_conectividad.txt" 2>&1
cat "$EVIDENCIAS_DIR/04_conectividad.txt"
check_status "Prueba de conectividad aprobada"

# 5. Ejecutar prueba SSH
report_step "Ejecutar prueba de autenticación SSH sin contraseña bidireccional"
docker exec sigrec_master ssh -o BatchMode=yes -o StrictHostKeyChecking=no worker1 hostname > "$EVIDENCIAS_DIR/05_ssh_test.txt"
docker exec sigrec_master ssh -o BatchMode=yes -o StrictHostKeyChecking=no worker2 hostname >> "$EVIDENCIAS_DIR/05_ssh_test.txt"
docker exec sigrec_worker1 ssh -o BatchMode=yes -o StrictHostKeyChecking=no master hostname >> "$EVIDENCIAS_DIR/05_ssh_test.txt"
docker exec sigrec_worker2 ssh -o BatchMode=yes -o StrictHostKeyChecking=no master hostname >> "$EVIDENCIAS_DIR/05_ssh_test.txt"
cat "$EVIDENCIAS_DIR/05_ssh_test.txt"
check_status "SSH sin contraseña verificado en todos los nodos"

# 6. Compilar smoke test OpenMP
report_step "Compilar Smoke Test de OpenMP con -fopenmp"
docker exec sigrec_master bash -c "g++ -O2 -fopenmp /workspace/tests/smoke_test_openmp.cpp -o /workspace/build/smoke_openmp" > "$EVIDENCIAS_DIR/06_compile_smoke_openmp.txt" 2>&1
check_status "Smoke Test OpenMP compilado exitosamente"

# 7. Ejecutar smoke test OpenMP
report_step "Ejecutar Smoke Test de OpenMP con OMP_NUM_THREADS=4"
docker exec sigrec_master bash -c "OMP_NUM_THREADS=4 /workspace/build/smoke_openmp" > "$EVIDENCIAS_DIR/07_run_smoke_openmp.txt" 2>&1
cat "$EVIDENCIAS_DIR/07_run_smoke_openmp.txt"
check_status "Smoke Test OpenMP ejecutado exitosamente con 4 hilos"

# 8. Compilar smoke test MPI
report_step "Compilar Smoke Test de OpenMPI con mpic++"
docker exec sigrec_master bash -c "mpic++ -O2 /workspace/tests/smoke_test_mpi.cpp -o /workspace/build/smoke_mpi" > "$EVIDENCIAS_DIR/08_compile_smoke_mpi.txt" 2>&1
check_status "Smoke Test OpenMPI compilado exitosamente"

# 9. Ejecutar smoke test MPI distribuido
report_step "Ejecutar Smoke Test de OpenMPI distribuido en master, worker1 y worker2"
docker exec sigrec_master bash -c "mpirun --allow-run-as-root --host master:1,worker1:1,worker2:1 -n 3 /workspace/build/smoke_mpi" > "$EVIDENCIAS_DIR/09_run_smoke_mpi_distribuido.txt" 2>&1
cat "$EVIDENCIAS_DIR/09_run_smoke_mpi_distribuido.txt"
grep -q "Nodo: master" "$EVIDENCIAS_DIR/09_run_smoke_mpi_distribuido.txt"
grep -q "Nodo: worker1" "$EVIDENCIAS_DIR/09_run_smoke_mpi_distribuido.txt"
grep -q "Nodo: worker2" "$EVIDENCIAS_DIR/09_run_smoke_mpi_distribuido.txt"
check_status "Smoke Test MPI distribuido ejecutado en los tres nodos reales"

# 10. Compilar algoritmo secuencial
report_step "Compilar algoritmo secuencial (T1) con CMake"
docker exec sigrec_master bash -c "cd /workspace/build && cmake -DCMAKE_BUILD_TYPE=Release /workspace/src && make vrp_sequential" > "$EVIDENCIAS_DIR/10_compile_secuencial.txt" 2>&1
check_status "Algoritmo secuencial compilado"

# 11. Ejecutar algoritmo secuencial
report_step "Ejecutar algoritmo secuencial con datos de Yacuiba"
docker exec sigrec_master /workspace/build/vrp_sequential --input /workspace/data/demo_instance.json > "$EVIDENCIAS_DIR/11_run_secuencial.json"
cat "$EVIDENCIAS_DIR/11_run_secuencial.json" | grep -E "feasible|status|total_distance_km|execution_time_ms|threads_used"
grep -q '"feasible": true' "$EVIDENCIAS_DIR/11_run_secuencial.json"
check_status "Algoritmo secuencial ejecutado con solución factible"

# 12. Compilar algoritmo OpenMP
report_step "Compilar algoritmo paralelo OpenMP con CMake"
docker exec sigrec_master bash -c "cd /workspace/build && make vrp_openmp" > "$EVIDENCIAS_DIR/12_compile_openmp.txt" 2>&1
check_status "Algoritmo OpenMP compilado"

# 13. Ejecutar algoritmo OpenMP
report_step "Ejecutar algoritmo paralelo OpenMP con 4 hilos"
docker exec -e OMP_NUM_THREADS=4 sigrec_master /workspace/build/vrp_openmp --input /workspace/data/demo_instance.json > "$EVIDENCIAS_DIR/13_run_openmp.json"
cat "$EVIDENCIAS_DIR/13_run_openmp.json" | grep -E "feasible|status|total_distance_km|execution_time_ms|threads_used"
grep -q '"feasible": true' "$EVIDENCIAS_DIR/13_run_openmp.json"
check_status "Algoritmo OpenMP ejecutado con solución factible"

# 14. Compilar algoritmo MPI
report_step "Compilar algoritmo distribuido OpenMPI con CMake"
docker exec sigrec_master bash -c "cd /workspace/build && make vrp_mpi" > "$EVIDENCIAS_DIR/14_compile_mpi.txt" 2>&1
check_status "Algoritmo OpenMPI compilado"

# 15. Ejecutar algoritmo MPI distribuido
report_step "Ejecutar algoritmo OpenMPI distribuido en los tres nodos del clúster"
docker exec sigrec_master bash -c "mpirun --allow-run-as-root --host master:1,worker1:1,worker2:1 -n 3 /workspace/build/vrp_mpi --input /workspace/data/demo_instance.json" > "$EVIDENCIAS_DIR/15_run_mpi_distribuido.json"
cat "$EVIDENCIAS_DIR/15_run_mpi_distribuido.json" | grep -E "feasible|status|total_distance_km|execution_time_ms|processes_used"
grep -q '"feasible": true' "$EVIDENCIAS_DIR/15_run_mpi_distribuido.json"
check_status "Algoritmo OpenMPI distribuido ejecutado exitosamente"

# 16. Compilar algoritmo híbrido
report_step "Compilar algoritmo híbrido OpenMPI + OpenMP con CMake"
docker exec sigrec_master bash -c "cd /workspace/build && make vrp_hybrid" > "$EVIDENCIAS_DIR/16_compile_hybrid.txt" 2>&1
check_status "Algoritmo híbrido compilado"

# 17. Ejecutar algoritmo híbrido
report_step "Ejecutar algoritmo híbrido distribuido (3 nodos x 4 hilos = 12 hilos)"
docker exec sigrec_master bash -c "mpirun --allow-run-as-root -x OMP_NUM_THREADS=4 --host master:1,worker1:1,worker2:1 -n 3 /workspace/build/vrp_hybrid --input /workspace/data/demo_instance.json" > "$EVIDENCIAS_DIR/17_run_hybrid.json"
cat "$EVIDENCIAS_DIR/17_run_hybrid.json" | grep -E "feasible|status|total_distance_km|execution_time_ms|threads_used|processes_used"
grep -q '"feasible": true' "$EVIDENCIAS_DIR/17_run_hybrid.json"
check_status "Algoritmo híbrido ejecutado exitosamente"

# 18. Ejecutar pruebas de correctitud
report_step "Ejecutar batería de pruebas de invariantes y correctitud matemática"
python3 tests/test_mathematical_invariants.py > "$EVIDENCIAS_DIR/18_test_correctness.txt" 2>&1
cat "$EVIDENCIAS_DIR/18_test_correctness.txt"
grep -q "OK" "$EVIDENCIAS_DIR/18_test_correctness.txt"
check_status "Todas las pruebas de correctitud matemática aprobadas"

# 19. Medir memoria
report_step "Medir huella de memoria inicial y consumo de recursos"
./scripts/medir_memoria.sh > "$EVIDENCIAS_DIR/19_medicion_memoria.txt" 2>&1
cat "$EVIDENCIAS_DIR/19_medicion_memoria.txt"
check_status "Medición de memoria y recursos completada"

# 20. Guardar evidencias
report_step "Consolidar y verificar evidencias del Hito 2"
ls -lh "$EVIDENCIAS_DIR" > /tmp/tmp_evidencias.txt
mv /tmp/tmp_evidencias.txt "$EVIDENCIAS_DIR/20_indice_evidencias.txt"
cat "$EVIDENCIAS_DIR/20_indice_evidencias.txt"
check_status "Todas las evidencias archivadas en $EVIDENCIAS_DIR"

echo ""
echo "======================================================================"
echo "  RESULTADO FINAL DE LA VALIDACIÓN INTEGRAL: APROBADO"
echo "  TODOS LOS REQUISITOS DEL HITO 2 HAN SIDO SATISFECHOS Y VERIFICADOS"
echo "======================================================================"
