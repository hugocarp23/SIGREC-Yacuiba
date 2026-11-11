#pragma once

#include "model.hpp"
#include "distance.hpp"
#include <random>
#include <vector>

namespace sigrec {

class VrpCore {
public:
    // Represents an internal candidate solution during search
    struct CandidateRoute {
        int vehicle_id;
        std::string vehicle_code;
        double capacity_kg;
        double load_kg;
        double distance_km;
        std::vector<int> sequence; // indices in distance matrix (1..N)
    };

    struct CandidateSolution {
        bool feasible = false;
        double total_distance_km = 1e18;
        std::vector<CandidateRoute> routes;
        std::vector<int> unassigned_indices;
    };

    // Construct an initial feasible solution using randomized greedy nearest-neighbor
    static CandidateSolution generate_random_solution(
        const DistanceMatrix& dist_matrix,
        const std::vector<double>& demands,
        const std::vector<Vehicle>& vehicles,
        int num_points,
        std::mt19937_64& rng
    );

    // Apply 2-opt intra-route improvement
    static void apply_2opt(
        CandidateRoute& route,
        const DistanceMatrix& dist_matrix
    );

    // Apply inter-route customer relocation if feasible and improving
    static void apply_inter_route_relocate(
        CandidateSolution& sol,
        const DistanceMatrix& dist_matrix,
        const std::vector<double>& demands
    );

    // Full local search optimization on a candidate solution
    static void optimize_local_search(
        CandidateSolution& sol,
        const DistanceMatrix& dist_matrix,
        const std::vector<double>& demands
    );

    // Recalculate and verify distances and loads of a candidate solution
    static void evaluate_solution(
        CandidateSolution& sol,
        const DistanceMatrix& dist_matrix,
        const std::vector<double>& demands
    );

    // Convert CandidateSolution to user-facing Solution object
    static Solution candidate_to_solution(
        const CandidateSolution& candidate,
        const ProblemInstance& instance,
        const std::string& method,
        double execution_time_ms,
        uint64_t evaluations,
        int threads,
        int processes
    );
};

} // namespace sigrec
