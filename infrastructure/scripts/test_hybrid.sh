#!/bin/bash
set -e

echo "=========================================================="
echo "  SIGREC - Smoke Test Híbrido OpenMPI + OpenMP            "
echo "=========================================================="

TMP_SRC="/tmp/test_hybrid.cpp"
cat << 'EOF' > "$TMP_SRC"
#include <iostream>
#include <mpi.h>
#include <omp.h>
#include <unistd.h>

int main(int argc, char* argv[]) {
    int provided;
    MPI_Init_thread(&argc, &argv, MPI_THREAD_FUNNELED, &provided);

    int rank = 0, size = 1;
    MPI_Comm_rank(MPI_COMM_WORLD, &rank);
    MPI_Comm_size(MPI_COMM_WORLD, &size);

    char hostname[256];
    gethostname(hostname, sizeof(hostname));

    #pragma omp parallel
    {
        int tid = omp_get_thread_num();
        int nthreads = omp_get_num_threads();
        #pragma omp single
        {
            std::cout << "[HÍBRIDO] Nodo: " << hostname
                      << " | Rango MPI: " << rank << "/" << size
                      << " | Hilos OpenMP: " << nthreads << std::endl;
        }
    }

    MPI_Finalize();
    return 0;
}
EOF

mpic++ -O2 -fopenmp "$TMP_SRC" -o /tmp/test_hybrid

HOSTFILE="/workspace/infrastructure/config/mpi_hostfile"
if [ ! -f "$HOSTFILE" ]; then
    HOSTFILE="/tmp/default_hostfile"
    echo "master slots=2" > "$HOSTFILE"
    echo "worker1 slots=2" >> "$HOSTFILE"
    echo "worker2 slots=2" >> "$HOSTFILE"
fi

echo "[TEST] Ejecutando mpirun en clúster con 3 procesos x 2 hilos c/u..."
OMP_NUM_THREADS=2 mpirun --allow-run-as-root --hostfile "$HOSTFILE" -np 3 -x OMP_NUM_THREADS=2 /tmp/test_hybrid

echo "=========================================================="
echo "  Smoke test Híbrido superado con éxito."
echo "=========================================================="
rm -f "$TMP_SRC" /tmp/test_hybrid
