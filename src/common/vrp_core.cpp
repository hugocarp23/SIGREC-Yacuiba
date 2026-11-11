#include "vrp_core.hpp"
#include <algorithm>
#include <limits>
#include <iostream>

namespace sigrec {

VrpCore::CandidateSolution VrpCore::generate_random_solution(
    const DistanceMatrix& dist_matrix,
    const std::vector<double>& demands,
    const std::vector<Vehicle>& vehicles,
    int num_points,
    std::mt19937_64& rng
) {
    CandidateSolution sol;
    sol.total_distance_km = 0.0;
    sol.feasible = false;

    // Vector of unvisited point indices (1..num_points)
    std::vector<int> unvisited(num_points);
    for (int i = 0; i < num_points; ++i) {
        unvisited[i] = i + 1;
    }
    // Random initial shuffle
    std::shuffle(unvisited.begin(), unvisited.end(), rng);

    sol.routes.resize(vehicles.size());
    for (size_t v = 0; v < vehicles.size(); ++v) {
        sol.routes[v].vehicle_id = vehicles[v].id;
        sol.routes[v].vehicle_code = vehicles[v].code;
        sol.routes[v].capacity_kg = vehicles[v].capacity_kg;
        sol.routes[v].load_kg = 0.0;
        sol.routes[v].distance_km = 0.0;
        sol.routes[v].sequence.clear();
    }

    std::vector<bool> visited(num_points + 1, false);
    int remaining = num_points;

    for (size_t v = 0; v < vehicles.size() && remaining > 0; ++v) {
        auto& route = sol.routes[v];
        int current_pos = 0; // Starts at depot

        while (true) {
            // Find candidates that fit in remaining capacity
            std::vector<int> candidates;
            candidates.reserve(remaining);
            for (int pt = 1; pt <= num_points; ++pt) {
                if (!visited[pt] && (route.load_kg + demands[pt] <= route.capacity_kg + 1e-4)) {
                    candidates.push_back(pt);
                }
            }

            if (candidates.empty()) {
                break; // Vehicle full or no more fit
            }

            // Sort top candidates by distance from current_pos
            std::sort(candidates.begin(), candidates.end(), [&](int a, int b) {
                return dist_matrix.get(current_pos, a) < dist_matrix.get(current_pos, b);
            });

            // Stochastic selection: pick from top 3 closest (or fewer if less available)
            int pool_size = std::min(static_cast<int>(candidates.size()), 3);
            std::uniform_int_distribution<int> dist(0, pool_size - 1);
            int selected_idx = candidates[dist(rng)];

            // Add selected point to route
            route.sequence.push_back(selected_idx);
            route.load_kg += demands[selected_idx];
            visited[selected_idx] = true;
            remaining--;
            current_pos = selected_idx;
        }
    }

    // Check unassigned
    for (int pt = 1; pt <= num_points; ++pt) {
        if (!visited[pt]) {
            sol.unassigned_indices.push_back(pt);
        }
    }

    sol.feasible = (sol.unassigned_indices.empty());
    evaluate_solution(sol, dist_matrix, demands);
    return sol;
}

void VrpCore::apply_2opt(CandidateRoute& route, const DistanceMatrix& dist_matrix) {
    if (route.sequence.size() < 4) return;

    bool improved = true;
    int max_passes = 50;
    int pass = 0;
    const int n = static_cast<int>(route.sequence.size());

    while (improved && pass < max_passes) {
        improved = false;
        pass++;

        for (int i = 0; i < n - 1; ++i) {
            for (int j = i + 1; j < n; ++j) {
                int prev_i = (i == 0) ? 0 : route.sequence[i - 1];
                int cur_i = route.sequence[i];
                int cur_j = route.sequence[j];
                int next_j = (j == n - 1) ? 0 : route.sequence[j + 1];

                double old_dist = dist_matrix.get(prev_i, cur_i) + dist_matrix.get(cur_j, next_j);
                double new_dist = dist_matrix.get(prev_i, cur_j) + dist_matrix.get(cur_i, next_j);

                if (new_dist + 1e-6 < old_dist) {
                    std::reverse(route.sequence.begin() + i, route.sequence.begin() + j + 1);
                    improved = true;
                    break;
                }
            }
            if (improved) break;
        }
    }
}

void VrpCore::apply_inter_route_relocate(
    CandidateSolution& sol,
    const DistanceMatrix& dist_matrix,
    const std::vector<double>& demands
) {
    if (sol.routes.size() < 2) return;

    for (size_t r1 = 0; r1 < sol.routes.size(); ++r1) {
        auto& route1 = sol.routes[r1];
        if (route1.sequence.empty()) continue;

        for (size_t r2 = 0; r2 < sol.routes.size(); ++r2) {
            if (r1 == r2) continue;
            auto& route2 = sol.routes[r2];

            for (size_t i = 0; i < route1.sequence.size(); ++i) {
                int pt = route1.sequence[i];
                double pt_demand = demands[pt];

                // Check capacity in route2
                if (route2.load_kg + pt_demand > route2.capacity_kg + 1e-4) {
                    continue;
                }

                // Removal savings from route1
                int prev1 = (i == 0) ? 0 : route1.sequence[i - 1];
                int cur1 = pt;
                int next1 = (i + 1 == route1.sequence.size()) ? 0 : route1.sequence[i + 1];
                double remove_delta = dist_matrix.get(prev1, next1) - (dist_matrix.get(prev1, cur1) + dist_matrix.get(cur1, next1));

                // Find best insertion position in route2
                double best_insert_delta = std::numeric_limits<double>::infinity();
                size_t best_pos = 0;

                for (size_t j = 0; j <= route2.sequence.size(); ++j) {
                    int prev2 = (j == 0) ? 0 : route2.sequence[j - 1];
                    int next2 = (j == route2.sequence.size()) ? 0 : route2.sequence[j];
                    double insert_delta = (dist_matrix.get(prev2, cur1) + dist_matrix.get(cur1, next2)) - dist_matrix.get(prev2, next2);
                    if (insert_delta < best_insert_delta) {
                        best_insert_delta = insert_delta;
                        best_pos = j;
                    }
                }

                if (remove_delta + best_insert_delta + 1e-6 < 0.0) {
                    // Beneficial relocate!
                    route1.sequence.erase(route1.sequence.begin() + i);
                    route1.load_kg -= pt_demand;

                    route2.sequence.insert(route2.sequence.begin() + best_pos, pt);
                    route2.load_kg += pt_demand;

                    // Re-evaluate affected routes
                    return; // Relocate performed
                }
            }
        }
    }
}

void VrpCore::optimize_local_search(
    CandidateSolution& sol,
    const DistanceMatrix& dist_matrix,
    const std::vector<double>& demands
) {
    if (!sol.feasible) return;

    // Apply intra-route 2-opt
    for (auto& route : sol.routes) {
        apply_2opt(route, dist_matrix);
    }

    // Apply inter-route relocate
    apply_inter_route_relocate(sol, dist_matrix, demands);

    // Final intra-route 2-opt cleanup
    for (auto& route : sol.routes) {
        apply_2opt(route, dist_matrix);
    }

    evaluate_solution(sol, dist_matrix, demands);
}

void VrpCore::evaluate_solution(
    CandidateSolution& sol,
    const DistanceMatrix& dist_matrix,
    const std::vector<double>& demands
) {
    sol.total_distance_km = 0.0;
    for (auto& route : sol.routes) {
        route.load_kg = 0.0;
        route.distance_km = 0.0;
        if (route.sequence.empty()) continue;

        int prev = 0;
        for (int pt : route.sequence) {
            route.load_kg += demands[pt];
            route.distance_km += dist_matrix.get(prev, pt);
            prev = pt;
        }
        route.distance_km += dist_matrix.get(prev, 0); // Return to depot
        sol.total_distance_km += route.distance_km;
    }
}

Solution VrpCore::candidate_to_solution(
    const CandidateSolution& candidate,
    const ProblemInstance& instance,
    const std::string& method,
    double execution_time_ms,
    uint64_t evaluations,
    int threads,
    int processes
) {
    Solution sol;
    sol.feasible = candidate.feasible;
    sol.status = candidate.feasible ? "FEASIBLE" : "INFEASIBLE";
    sol.message = candidate.feasible
        ? "Optimización finalizada exitosamente."
        : "No se encontró solución factible completa con los recursos provistos.";
    sol.total_distance_km = candidate.total_distance_km;
    sol.execution_time_ms = execution_time_ms;
    sol.evaluations = evaluations;
    sol.threads_used = threads;
    sol.processes_used = processes;
    sol.method = method;

    sol.routes.resize(candidate.routes.size());
    for (size_t r = 0; r < candidate.routes.size(); ++r) {
        const auto& c_rt = candidate.routes[r];
        auto& s_rt = sol.routes[r];
        s_rt.vehicle_id = c_rt.vehicle_id;
        s_rt.vehicle_code = c_rt.vehicle_code;
        s_rt.distance_km = c_rt.distance_km;
        s_rt.load_kg = c_rt.load_kg;
        s_rt.capacity_kg = c_rt.capacity_kg;
        s_rt.sequence.clear();
        for (int idx : c_rt.sequence) {
            // Convert distance matrix index (1-based) to point ID
            s_rt.sequence.push_back(instance.points[idx - 1].id);
        }
    }

    sol.unassigned_points.clear();
    for (int idx : candidate.unassigned_indices) {
        sol.unassigned_points.push_back(instance.points[idx - 1].id);
    }

    return sol;
}

} // namespace sigrec
