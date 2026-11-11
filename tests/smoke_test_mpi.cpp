#include <iostream>
#include <vector>
#include <string>
#include <mpi.h>
#include <unistd.h>

int main(int argc, char* argv[]) {
    MPI_Init(&argc, &argv);

    int rank = 0;
    int size = 1;
    MPI_Comm_rank(MPI_COMM_WORLD, &rank);
    MPI_Comm_size(MPI_COMM_WORLD, &size);

    char hostname[256];
    int name_len = 0;
    MPI_Get_processor_name(hostname, &name_len);

    char sys_hostname[256];
    gethostname(sys_hostname, sizeof(sys_hostname));

    std::cout << "[SMOKE_TEST_MPI] Proceso Rango: " << rank
              << " / " << size
              << " | Nodo: " << hostname
              << " (sys: " << sys_hostname << ")" << std::endl;

    // Verificar comunicacion distribuida mediante reduccion
    int local_val = rank + 1;
    int global_sum = 0;
    MPI_Reduce(&local_val, &global_sum, 1, MPI_INT, MPI_SUM, 0, MPI_COMM_WORLD);

    if (rank == 0) {
        int expected = (size * (size + 1)) / 2;
        std::cout << "[SMOKE_TEST_MPI] Reduccion exitosa en Master: Suma total = "
                  << global_sum << " (Esperado = " << expected << ")" << std::endl;
        if (global_sum == expected) {
            std::cout << "[SMOKE_TEST_MPI] Verificacion distribuida exitosa en clúster." << std::endl;
        } else {
            std::cerr << "[SMOKE_TEST_MPI] Error en la suma global distribuida." << std::endl;
            MPI_Abort(MPI_COMM_WORLD, 1);
        }
    }

    MPI_Finalize();
    return 0;
}
