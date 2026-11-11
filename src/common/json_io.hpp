#pragma once

#include "model.hpp"
#include <string>

namespace sigrec {

class JsonIO {
public:
    // Parse problem instance from JSON string
    static bool parse_instance(const std::string& json_str, ProblemInstance& out_instance, std::string& out_error);

    // Read problem instance from file path
    static bool load_instance_from_file(const std::string& filepath, ProblemInstance& out_instance, std::string& out_error);

    // Serialize solution to JSON string
    static std::string serialize_solution(const Solution& solution);

    // Save solution to file path
    static bool save_solution_to_file(const std::string& filepath, const Solution& solution, std::string& out_error);
};

} // namespace sigrec
