#pragma once

#include "model.hpp"
#include "distance.hpp"
#include <string>

namespace sigrec {

class SolutionValidator {
public:
    struct ValidationResult {
        bool is_valid = false;
        std::string error_message;
        double calculated_distance_km = 0.0;
        int visited_points_count = 0;
    };

    // Pre-flight check before running optimization
    static bool check_instance_feasibility(
        const ProblemInstance& instance,
        std::string& out_error
    );

    // Validate a generated solution against all CVRP constraints
    static ValidationResult validate_solution(
        const ProblemInstance& instance,
        const DistanceMatrix& dist_matrix,
        const Solution& solution
    );
};

} // namespace sigrec
