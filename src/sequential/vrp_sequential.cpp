#include "vrp_sequential.hpp"
#include "../common/distance.hpp"
#include "../common/validation.hpp"
#include "../common/vrp_core.hpp"
#include <chrono>

namespace sigrec {

Solution VrpSequential::solve(const ProblemInstance& instance) {
    auto start_time = std::chrono::high_resolution_clock::now();

    std::string feasibility_error;
    if (!SolutionValidator::check_instance_feasibility(instance, feasibility_error)) {
        Solution sol;
        sol.feasible = false;
        sol.status = "INFEASIBLE";
        sol.message = feasibility_error;
        sol.method = "sequential";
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

    std::mt19937_64 rng(instance.params.seed);
    VrpCore::CandidateSolution best_solution;
    best_solution.feasible = false;
    best_solution.total_distance_km = 1e18;

    uint64_t evals = 0;
    const int total_iterations = std::max(1, instance.params.iterations);

    for (int iter = 0; iter < total_iterations; ++iter) {
        auto candidate = VrpCore::generate_random_solution(
            dist_matrix, demands, instance.vehicles, num_points, rng
        );
        evals++;

        if (candidate.feasible) {
            if (instance.params.local_search) {
                VrpCore::optimize_local_search(candidate, dist_matrix, demands);
            }
            if (!best_solution.feasible || candidate.total_distance_km < best_solution.total_distance_km) {
                best_solution = candidate;
            }
        }
    }

    auto end_time = std::chrono::high_resolution_clock::now();
    double exec_ms = std::chrono::duration<double, std::milli>(end_time - start_time).count();

    Solution sol = VrpCore::candidate_to_solution(
        best_solution, instance, "sequential", exec_ms, evals, 1, 1
    );

    // Run final formal validation
    auto val = SolutionValidator::validate_solution(instance, dist_matrix, sol);
    if (!val.is_valid && sol.feasible) {
        sol.feasible = false;
        sol.status = "INVALID_SOLUTION";
        sol.message = "Error de validación: " + val.error_message;
    }

    return sol;
}

} // namespace sigrec
