#include "vrp_mpi.hpp"
#include "../../common/distance.hpp"
#include "../../common/validation.hpp"
#include "../../common/vrp_core.hpp"
#include <mpi.h>
#include <algorithm>
#include <vector>

namespace sigrec {

enum MpiTags {
    TAG_RESULT_META = 100,
    TAG_RESULT_ROUTES = 101
};

Solution VrpMPI::solve(const ProblemInstance& instance, int rank, int size) {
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
            sol.method = "mpi";
            sol.threads_used = 1;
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

    // Deterministic independent seed per rank
    uint64_t rank_seed = static_cast<uint64_t>(instance.params.seed) + static_cast<uint64_t>(rank) * 104729ULL + 1ULL;
    std::mt19937_64 rank_rng(rank_seed);

    VrpCore::CandidateSolution local_best;
    local_best.feasible = false;
    local_best.total_distance_km = 1e18;
    uint64_t local_evals = 0;

    for (int iter = 0; iter < local_iters; ++iter) {
        auto candidate = VrpCore::generate_random_solution(
            dist_matrix, demands, instance.vehicles, num_points, rank_rng
        );
        local_evals++;

        if (candidate.feasible) {
            if (instance.params.local_search) {
                VrpCore::optimize_local_search(candidate, dist_matrix, demands);
            }
            if (!local_best.feasible || candidate.total_distance_km < local_best.total_distance_km) {
                local_best = candidate;
            }
        }
    }

    // Reduce total evaluations across all ranks
    uint64_t global_evals = 0;
    MPI_Reduce(&local_evals, &global_evals, 1, MPI_UNSIGNED_LONG_LONG, MPI_SUM, 0, MPI_COMM_WORLD);

    // Master collects and recovers the winning route
    if (rank != 0) {
        // Pack local_best into buffer
        // Meta: [feasible (0/1), num_routes, total_distance_km]
        int is_feasible = local_best.feasible ? 1 : 0;
        int num_routes = static_cast<int>(local_best.routes.size());
        double dist = local_best.total_distance_km;

        double meta_buf[3] = { static_cast<double>(is_feasible), static_cast<double>(num_routes), dist };
        MPI_Send(meta_buf, 3, MPI_DOUBLE, 0, TAG_RESULT_META, MPI_COMM_WORLD);

        if (is_feasible) {
            // Flatten route sequences: for each route: [count, p1, p2, ...]
            std::vector<int> flat_routes;
            for (const auto& rt : local_best.routes) {
                flat_routes.push_back(static_cast<int>(rt.sequence.size()));
                for (int p : rt.sequence) {
                    flat_routes.push_back(p);
                }
            }
            int flat_size = static_cast<int>(flat_routes.size());
            MPI_Send(&flat_size, 1, MPI_INT, 0, TAG_RESULT_ROUTES, MPI_COMM_WORLD);
            MPI_Send(flat_routes.data(), flat_size, MPI_INT, 0, TAG_RESULT_ROUTES, MPI_COMM_WORLD);
        }

        // Tiempo local del proceso, incluyendo el envío de resultados.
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
        // Coordinator (Rank 0)
        VrpCore::CandidateSolution global_best = local_best;

        for (int src_rank = 1; src_rank < size; ++src_rank) {
            double meta_buf[3];
            MPI_Recv(meta_buf, 3, MPI_DOUBLE, src_rank, TAG_RESULT_META, MPI_COMM_WORLD, MPI_STATUS_IGNORE);

            bool src_feasible = (meta_buf[0] > 0.5);
            double src_dist = meta_buf[2];

            if (src_feasible) {
                int flat_size = 0;
                MPI_Recv(&flat_size, 1, MPI_INT, src_rank, TAG_RESULT_ROUTES, MPI_COMM_WORLD, MPI_STATUS_IGNORE);
                std::vector<int> flat_routes(flat_size);
                MPI_Recv(flat_routes.data(), flat_size, MPI_INT, src_rank, TAG_RESULT_ROUTES, MPI_COMM_WORLD, MPI_STATUS_IGNORE);

                if (!global_best.feasible || src_dist < global_best.total_distance_km) {
                    // Reconstruct candidate from flat routes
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

        // El coordinador mide hasta recibir los resultados de los trabajadores.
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
            global_best, instance, "mpi", exec_ms, global_evals, 1, size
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
