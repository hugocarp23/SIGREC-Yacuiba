#include <iostream>
#include <vector>
#include <string>
#include <omp.h>

int main() {
    int max_threads = omp_get_max_threads();
    std::cout << "[SMOKE_TEST_OPENMP] Hilos maximos configurados: " << max_threads << std::endl;

    int total_threads_detected = 0;

    #pragma omp parallel
    {
        int tid = omp_get_thread_num();
        int nthreads = omp_get_num_threads();

        #pragma omp single
        {
            total_threads_detected = nthreads;
            std::cout << "[SMOKE_TEST_OPENMP] Region paralela iniciada con un total de "
                      << nthreads << " hilos." << std::endl;
        }

        #pragma omp critical
        {
            std::cout << "  -> Hilo ID: " << tid
                      << " de " << nthreads << " hilos activos." << std::endl;
        }
    }

    std::cout << "[SMOKE_TEST_OPENMP] Verificacion exitosa. Total hilos utilizados: "
              << total_threads_detected << std::endl;

    return 0;
}
