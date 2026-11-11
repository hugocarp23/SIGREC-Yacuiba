#!/bin/bash
set -e

echo "=========================================================="
echo "  SIGREC - Smoke Test OpenMP Multi-Hilo                   "
echo "=========================================================="

# Smoke test code for OpenMP runtime verification
TMP_SRC="/tmp/test_omp.cpp"
cat << 'EOF' > "$TMP_SRC"
#include <iostream>
#include <omp.h>

int main() {
    int max_threads = omp_get_max_threads();
    std::cout << "[OpenMP] Hilos máximos disponibles: " << max_threads << std::endl;

    #pragma omp parallel
    {
        int tid = omp_get_thread_num();
        int nthreads = omp_get_num_threads();
        #pragma omp single
        {
            std::cout << "[OpenMP] Ejecución paralela activa con " << nthreads << " hilos." << std::endl;
        }
    }
    return 0;
}
EOF

g++ -O2 -fopenmp "$TMP_SRC" -o /tmp/test_omp
/tmp/test_omp

echo "----------------------------------------------------------"
echo "[TEST] Probando variable OMP_NUM_THREADS:"
for t in 1 2 4; do
    echo -n "  -> OMP_NUM_THREADS=$t: "
    OMP_NUM_THREADS=$t /tmp/test_omp | grep "activa con"
done

echo "=========================================================="
echo "  Smoke test OpenMP superado con éxito."
echo "=========================================================="
rm -f "$TMP_SRC" /tmp/test_omp
