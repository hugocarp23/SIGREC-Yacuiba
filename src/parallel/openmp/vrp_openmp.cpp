#include "vrp_openmp.hpp"
#include "../../common/distance.hpp"
#include "../../common/validation.hpp"
#include "../../common/vrp_core.hpp"
#include <omp.h>
#include <algorithm>

namespace sigrec {

Solution VrpOpenMP::solve(const ProblemInstance& instance) {
    double start_wtime = omp_get_wtime();

    std::string feasibility_error;
    if (!SolutionValidator::check_instance_feasibility(instance, feasibility_error)) {
        Solution sol;
        sol.feasible = false;
        sol.status = "INFEASIBLE";
        sol.message = feasibility_error;
        sol.method = "openmp";
        sol.threads_used = 1;
        sol.processes_used = 1;
        return sol;
    }

    DistanceMatrix dist_matrix;
    dist_matrix.build(instance.depot, instance.points);

    const int num_points = static_cast<int>(instance.points.size());
    std::vector<double> demands(num_points + 1, 0.0);
    for (int i = 0; i < num_points; ++i) {
        demands[i + 1] = instance.points[i].demand_kg;
    }

    int requested_threads = instance.params.num_threads;
    if (requested_threads <= 0) {
        requested_threads = omp_get_max_threads();
    }
    omp_set_num_threads(requested_threads);

    VrpCore::CandidateSolution global_best;
    global_best.feasible = false;
    global_best.total_distance_km = 1e18;

    uint64_t total_evals = 0;
    const int total_iterations = std::max(1, instance.params.iterations);
    int actual_threads_used = requested_threads;

    #pragma omp parallel
    {
        int tid = omp_get_thread_num();
        int num_threads = omp_get_num_threads();
        #pragma omp single
        {
            actual_threads_used = num_threads;
        }

        // Distinct reproducible seed per thread
        uint64_t thread_seed = static_cast<uint64_t>(instance.params.seed) + static_cast<uint64_t>(tid) * 7919ULL + 1ULL;
        std::mt19937_64 thread_rng(thread_seed);

        VrpCore::CandidateSolution thread_best;
        thread_best.feasible = false;
        thread_best.total_distance_km = 1e18;
        uint64_t thread_evals = 0;

        #pragma omp for schedule(dynamic, 16)
        for (int iter = 0; iter < total_iterations; ++iter) {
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

        // Thread-safe reduction of best solution
        #pragma omp critical (vrp_global_best_update)
        {
            total_evals += thread_evals;
            if (thread_best.feasible) {
                if (!global_best.feasible || thread_best.total_distance_km < global_best.total_distance_km) {
                    global_best = thread_best;
                }
            }
        }
    }

    double end_wtime = omp_get_wtime();
    double exec_ms = (end_wtime - start_wtime) * 1000.0;

    Solution sol = VrpCore::candidate_to_solution(
        global_best, instance, "openmp", exec_ms, total_evals, actual_threads_used, 1
    );

    auto val = SolutionValidator::validate_solution(instance, dist_matrix, sol);
    if (!val.is_valid && sol.feasible) {
        sol.feasible = false;
        sol.status = "INVALID_SOLUTION";
        sol.message = "Error de validación: " + val.error_message;
    }

    return sol;
}

} // namespace sigrec
