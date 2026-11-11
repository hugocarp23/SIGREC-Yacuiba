#pragma once

#include <string>
#include <vector>
#include <cstdint>

namespace sigrec {

struct Depot {
    int id = 0;
    std::string name = "Depósito Municipal Yacuiba";
    double lat = -21.9615;
    double lon = -63.6784;
};

struct Point {
    int id = 0;
    std::string name;
    double lat = 0.0;
    double lon = 0.0;
    double demand_kg = 0.0;
    std::string sector;
    bool is_active = true;
};

struct Vehicle {
    int id = 0;
    std::string code;
    double capacity_kg = 5000.0;
    bool is_available = true;
};

struct Route {
    int vehicle_id = 0;
    std::string vehicle_code;
    std::vector<int> sequence; // list of point IDs visited (excluding depot at start/end)
    double distance_km = 0.0;
    double load_kg = 0.0;
    double capacity_kg = 0.0;
};

struct Solution {
    bool feasible = false;
    std::string status = "INFEASIBLE";
    std::string message;
    double total_distance_km = 0.0;
    double execution_time_ms = 0.0;
    uint64_t evaluations = 0;
    int threads_used = 1;
    int processes_used = 1;
    std::string method = "sequential";
    std::vector<Route> routes;
    std::vector<int> unassigned_points;
};

struct AlgorithmParams {
    uint32_t seed = 42;
    int iterations = 2000;
    bool local_search = true;
    int num_threads = 1;
    int num_processes = 1;
};

struct ProblemInstance {
    Depot depot;
    std::vector<Point> points;
    std::vector<Vehicle> vehicles;
    AlgorithmParams params;
};

} // namespace sigrec
