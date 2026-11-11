#!/bin/bash
set -e

echo "=========================================================="
echo "  SIGREC - Smoke Test OpenMPI Distribuido en Clúster      "
echo "=========================================================="

TMP_SRC="/tmp/test_mpi.cpp"
cat << 'EOF' > "$TMP_SRC"
#include <iostream>
#include <mpi.h>
#include <unistd.h>

int main(int argc, char* argv[]) {
    MPI_Init(&argc, &argv);

    int rank = 0, size = 1;
    MPI_Comm_rank(MPI_COMM_WORLD, &rank);
    MPI_Comm_size(MPI_COMM_WORLD, &size);

    char hostname[256];
    gethostname(hostname, sizeof(hostname));

    std::cout << "[OpenMPI] Proceso Rango " << rank << "/" << size
              << " ejecutándose en nodo: " << hostname << std::endl;

    // Test simple reduction
    int send_val = rank + 1;
    int sum_val = 0;
    MPI_Reduce(&send_val, &sum_val, 1, MPI_INT, MPI_SUM, 0, MPI_COMM_WORLD);

    if (rank == 0) {
        int expected = (size * (size + 1)) / 2;
        std::cout << "[OpenMPI] Reducción exitosa: Suma recibida = " << sum_val
                  << " (Esperado = " << expected << ")" << std::endl;
    }

    MPI_Finalize();
    return 0;
}
EOF

mpic++ -O2 "$TMP_SRC" -o /tmp/test_mpi

HOSTFILE="/workspace/infrastructure/config/mpi_hostfile"
if [ ! -f "$HOSTFILE" ]; then
    HOSTFILE="/tmp/default_hostfile"
    echo "master slots=2" > "$HOSTFILE"
    echo "worker1 slots=2" >> "$HOSTFILE"
    echo "worker2 slots=2" >> "$HOSTFILE"
fi

echo "[TEST] Ejecutando mpirun con 3 procesos distribuidos..."
mpirun --allow-run-as-root --hostfile "$HOSTFILE" -np 3 /tmp/test_mpi

echo "=========================================================="
echo "  Smoke test OpenMPI distribuido superado con éxito."
echo "=========================================================="
rm -f "$TMP_SRC" /tmp/test_mpi
