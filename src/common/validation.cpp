#include "validation.hpp"
#include <unordered_set>
#include <unordered_map>
#include <numeric>
#include <sstream>

namespace sigrec {

bool SolutionValidator::check_instance_feasibility(
    const ProblemInstance& instance,
    std::string& out_error
) {
    if (instance.points.empty()) {
        out_error = "Instancia sin puntos de recolección activos.";
        return false;
    }

    if (instance.vehicles.empty()) {
        out_error = "No hay vehículos disponibles en la flota.";
        return false;
    }

    double total_demand = 0.0;
    double max_vehicle_cap = 0.0;
    for (const auto& v : instance.vehicles) {
        if (v.is_available && v.capacity_kg > max_vehicle_cap) {
            max_vehicle_cap = v.capacity_kg;
        }
    }

    for (const auto& pt : instance.points) {
        if (!pt.is_active) continue;
        if (pt.demand_kg < 0.0) {
            out_error = "El punto '" + pt.name + "' tiene demanda negativa.";
            return false;
        }
        if (pt.demand_kg > max_vehicle_cap) {
            std::ostringstream ss;
            ss << "El punto '" << pt.name << "' tiene una demanda (" << pt.demand_kg
               << " kg) mayor a la capacidad máxima de cualquier camión disponible ("
               << max_vehicle_cap << " kg).";
            out_error = ss.str();
            return false;
        }
        total_demand += pt.demand_kg;
    }

    double total_capacity = 0.0;
    for (const auto& v : instance.vehicles) {
        if (v.is_available) {
            total_capacity += v.capacity_kg;
        }
    }

    if (total_demand > total_capacity) {
        std::ostringstream ss;
        ss << "Escenario infactible: La demanda total acumulada (" << total_demand
           << " kg) excede la capacidad total de la flota disponible ("
           << total_capacity << " kg).";
        out_error = ss.str();
        return false;
    }

    return true;
}

SolutionValidator::ValidationResult SolutionValidator::validate_solution(
    const ProblemInstance& instance,
    const DistanceMatrix& dist_matrix,
    const Solution& solution
) {
    ValidationResult res;
    res.is_valid = false;
    res.calculated_distance_km = 0.0;

    // Build lookup for point ID to demand and index
    std::unordered_map<int, double> demand_map;
    std::unordered_map<int, int> matrix_idx_map;
    std::unordered_set<int> all_point_ids;

    for (size_t i = 0; i < instance.points.size(); ++i) {
        const auto& pt = instance.points[i];
        if (!pt.is_active) continue;
        demand_map[pt.id] = pt.demand_kg;
        matrix_idx_map[pt.id] = static_cast<int>(i) + 1; // 1-based index in distance matrix
        all_point_ids.insert(pt.id);
    }

    std::unordered_map<int, double> vehicle_cap_map;
    for (const auto& v : instance.vehicles) {
        vehicle_cap_map[v.id] = v.capacity_kg;
    }

    std::unordered_set<int> visited_points;
    double sum_distance = 0.0;

    for (const auto& route : solution.routes) {
        if (route.sequence.empty()) continue;

        // Check vehicle capacity
        auto v_it = vehicle_cap_map.find(route.vehicle_id);
        double cap = (v_it != vehicle_cap_map.end()) ? v_it->second : 0.0;

        double route_load = 0.0;
        double route_dist = 0.0;

        int prev_idx = 0; // Starts at depot (idx 0)
        for (int pt_id : route.sequence) {
            // Check existence
            if (demand_map.find(pt_id) == demand_map.end()) {
                res.error_message = "Punto desconocido o inactivo en ruta: ID " + std::to_string(pt_id);
                return res;
            }

            // Check duplicate visit
            if (visited_points.find(pt_id) != visited_points.end()) {
                res.error_message = "Violación de visita única: El punto ID " + std::to_string(pt_id) + " fue visitado más de una vez.";
                return res;
            }
            visited_points.insert(pt_id);

            route_load += demand_map[pt_id];
            int curr_idx = matrix_idx_map[pt_id];
            route_dist += dist_matrix.get(prev_idx, curr_idx);
            prev_idx = curr_idx;
        }

        // Return to depot
        route_dist += dist_matrix.get(prev_idx, 0);

        if (route_load > cap + 1e-4) {
            std::ostringstream ss;
            ss << "Violación de capacidad en vehículo " << route.vehicle_code
               << " (ID " << route.vehicle_id << "): Carga " << route_load
               << " kg supera capacidad nominal de " << cap << " kg.";
            res.error_message = ss.str();
            return res;
        }

        sum_distance += route_dist;
    }

    res.visited_points_count = static_cast<int>(visited_points.size());
    res.calculated_distance_km = sum_distance;

    // Check if any active point was omitted
    if (visited_points.size() != all_point_ids.size()) {
        std::ostringstream ss;
        ss << "Puntos omitidos: Se visitaron " << visited_points.size()
           << " de " << all_point_ids.size() << " puntos activos.";
        res.error_message = ss.str();
        return res;
    }

    res.is_valid = true;
    return res;
}

} // namespace sigrec
