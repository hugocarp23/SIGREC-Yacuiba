#include "vrp_hybrid.hpp"
#include "../../common/distance.hpp"
#include "../../common/validation.hpp"
#include "../../common/vrp_core.hpp"
#include <mpi.h>
#include <omp.h>
#include <algorithm>
#include <vector>

namespace sigrec {

enum HybridMpiTags {
    TAG_HYB_META = 200,
    TAG_HYB_ROUTES = 201
};

Solution VrpHybrid::solve(const ProblemInstance& instance, int rank, int size, int threads_per_proc) {
    // Sincronizar todos los procesos antes de iniciar la medición.
    MPI_Barrier(MPI_COMM_WORLD);
    double start_time = MPI_Wtime();

    // El proceso principal valida y comunica el resultado a todos.
    std::string feasibility_error;
    int instance_feasible = 1;

    if (rank == 0) {
        if (!SolutionValidator::check_instance_feasibility(instance, feasibility_error)) {
            instance_feasible = 0;
        }
    }

    MPI_Bcast(&instance_feasible, 1, MPI_INT, 0, MPI_COMM_WORLD);

    // Todos los procesos salen conjuntamente si la instancia no es factible.
    if (!instance_feasible) {
        Solution sol;

        if (rank == 0) {
            sol.feasible = false;
            sol.status = "INFEASIBLE";
            sol.message = feasibility_error;
            sol.method = "hybrid";
            sol.threads_used = threads_per_proc;
            sol.processes_used = size;
        }

        return sol;
    }

    DistanceMatrix dist_matrix;
    dist_matrix.build(instance.depot, instance.points);

    const int num_points = static_cast<int>(instance.points.size());
    std::vector<double> demands(num_points + 1, 0.0);
    for (int i = 0; i < num_points; ++i) {
        demands[i + 1] = instance.points[i].demand_kg;
    }

    const int total_iterations = std::max(1, instance.params.iterations);
    // Divide iterations evenly across MPI ranks
    int base_iters = total_iterations / size;
    int remainder = total_iterations % size;
    int local_iters = base_iters + (rank < remainder ? 1 : 0);

    if (threads_per_proc <= 0) {
        threads_per_proc = omp_get_max_threads();
    }
    omp_set_num_threads(threads_per_proc);

    VrpCore::CandidateSolution proc_best;
    proc_best.feasible = false;
    proc_best.total_distance_km = 1e18;
    uint64_t proc_evals = 0;

    // Multithreaded search within this MPI process
    #pragma omp parallel
    {
        int tid = omp_get_thread_num();

        // Unique deterministic seed: combines process rank and thread id
        uint64_t combo_seed = static_cast<uint64_t>(instance.params.seed)
            + static_cast<uint64_t>(rank) * 104729ULL
            + static_cast<uint64_t>(tid) * 7919ULL
            + 1ULL;
        std::mt19937_64 thread_rng(combo_seed);

        VrpCore::CandidateSolution thread_best;
        thread_best.feasible = false;
        thread_best.total_distance_km = 1e18;
        uint64_t thread_evals = 0;

        #pragma omp for schedule(dynamic, 16)
        for (int iter = 0; iter < local_iters; ++iter) {
            auto candidate = VrpCore::generate_random_solution(
                dist_matrix, demands, instance.vehicles, num_points, thread_rng
            );
            thread_evals++;

            if (candidate.feasible) {
                if (instance.params.local_search) {
                    VrpCore::optimize_local_search(candidate, dist_matrix, demands);
                }
                if (!thread_best.feasible || candidate.total_distance_km < thread_best.total_distance_km) {
                    thread_best = candidate;
                }
            }
        }

        #pragma omp critical (hybrid_proc_best_update)
        {
            proc_evals += thread_evals;
            if (thread_best.feasible) {
                if (!proc_best.feasible || thread_best.total_distance_km < proc_best.total_distance_km) {
                    proc_best = thread_best;
                }
            }
        }
    }

    // Reduce total evaluations across all MPI processes
    uint64_t global_evals = 0;
    MPI_Reduce(&proc_evals, &global_evals, 1, MPI_UNSIGNED_LONG_LONG, MPI_SUM, 0, MPI_COMM_WORLD);

    if (rank != 0) {
        int is_feasible = proc_best.feasible ? 1 : 0;
        int num_routes = static_cast<int>(proc_best.routes.size());
        double dist = proc_best.total_distance_km;

        double meta_buf[3] = { static_cast<double>(is_feasible), static_cast<double>(num_routes), dist };
        MPI_Send(meta_buf, 3, MPI_DOUBLE, 0, TAG_HYB_META, MPI_COMM_WORLD);

        if (is_feasible) {
            std::vector<int> flat_routes;
            for (const auto& rt : proc_best.routes) {
                flat_routes.push_back(static_cast<int>(rt.sequence.size()));
                for (int p : rt.sequence) {
                    flat_routes.push_back(p);
                }
            }
            int flat_size = static_cast<int>(flat_routes.size());
            MPI_Send(&flat_size, 1, MPI_INT, 0, TAG_HYB_ROUTES, MPI_COMM_WORLD);
            MPI_Send(flat_routes.data(), flat_size, MPI_INT, 0, TAG_HYB_ROUTES, MPI_COMM_WORLD);
        }

        double local_elapsed_ms = (MPI_Wtime() - start_time) * 1000.0;
        double max_elapsed_ms = 0.0;

        MPI_Reduce(
            &local_elapsed_ms,
            &max_elapsed_ms,
            1,
            MPI_DOUBLE,
            MPI_MAX,
            0,
            MPI_COMM_WORLD
        );

        Solution dummy;
        return dummy;
    } else {
        // Coordinator Rank 0
        VrpCore::CandidateSolution global_best = proc_best;

        for (int src_rank = 1; src_rank < size; ++src_rank) {
            double meta_buf[3];
            MPI_Recv(meta_buf, 3, MPI_DOUBLE, src_rank, TAG_HYB_META, MPI_COMM_WORLD, MPI_STATUS_IGNORE);

            bool src_feasible = (meta_buf[0] > 0.5);
            double src_dist = meta_buf[2];

            if (src_feasible) {
                int flat_size = 0;
                MPI_Recv(&flat_size, 1, MPI_INT, src_rank, TAG_HYB_ROUTES, MPI_COMM_WORLD, MPI_STATUS_IGNORE);
                std::vector<int> flat_routes(flat_size);
                MPI_Recv(flat_routes.data(), flat_size, MPI_INT, src_rank, TAG_HYB_ROUTES, MPI_COMM_WORLD, MPI_STATUS_IGNORE);

                if (!global_best.feasible || src_dist < global_best.total_distance_km) {
                    VrpCore::CandidateSolution src_sol;
                    src_sol.feasible = true;
                    src_sol.total_distance_km = src_dist;
                    src_sol.routes.resize(instance.vehicles.size());

                    size_t idx = 0;
                    for (size_t v = 0; v < instance.vehicles.size() && idx < flat_routes.size(); ++v) {
                        src_sol.routes[v].vehicle_id = instance.vehicles[v].id;
                        src_sol.routes[v].vehicle_code = instance.vehicles[v].code;
                        src_sol.routes[v].capacity_kg = instance.vehicles[v].capacity_kg;

                        int seq_len = flat_routes[idx++];
                        src_sol.routes[v].sequence.clear();
                        for (int k = 0; k < seq_len && idx < flat_routes.size(); ++k) {
                            src_sol.routes[v].sequence.push_back(flat_routes[idx++]);
                        }
                    }

                    VrpCore::evaluate_solution(src_sol, dist_matrix, demands);
                    global_best = src_sol;
                }
            }
        }

        double local_elapsed_ms = (MPI_Wtime() - start_time) * 1000.0;
        double max_elapsed_ms = 0.0;

        MPI_Reduce(
            &local_elapsed_ms,
            &max_elapsed_ms,
            1,
            MPI_DOUBLE,
            MPI_MAX,
            0,
            MPI_COMM_WORLD
        );

        double exec_ms = max_elapsed_ms;

        Solution sol = VrpCore::candidate_to_solution(
            global_best, instance, "hybrid", exec_ms, global_evals, threads_per_proc, size
        );

        auto val = SolutionValidator::validate_solution(instance, dist_matrix, sol);
        if (!val.is_valid && sol.feasible) {
            sol.feasible = false;
            sol.status = "INVALID_SOLUTION";
            sol.message = "Error de validación: " + val.error_message;
        }

        return sol;
    }
}

} // namespace sigrec
