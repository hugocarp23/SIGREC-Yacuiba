#include <iostream>
#include <string>
#include "../common/model.hpp"
#include "../common/json_io.hpp"
#include "vrp_sequential.hpp"

int main(int argc, char* argv[]) {
    std::string input_path;
    std::string output_path;

    for (int i = 1; i < argc; ++i) {
        std::string arg = argv[i];
        if (arg == "--input" && i + 1 < argc) {
            input_path = argv[++i];
        } else if (arg == "--output" && i + 1 < argc) {
            output_path = argv[++i];
        }
    }

    sigrec::ProblemInstance instance;
    std::string err;

    if (!input_path.empty()) {
        if (!sigrec::JsonIO::load_instance_from_file(input_path, instance, err)) {
            std::cerr << "{\"error\": \"" << err << "\"}" << std::endl;
            return 1;
        }
    } else {
        // Read from stdin
        std::string buffer, line;
        while (std::getline(std::cin, line)) {
            buffer += line + "\n";
        }
        if (!sigrec::JsonIO::parse_instance(buffer, instance, err)) {
            std::cerr << "{\"error\": \"" << err << "\"}" << std::endl;
            return 1;
        }
    }

    sigrec::Solution solution = sigrec::VrpSequential::solve(instance);
    std::string json_out = sigrec::JsonIO::serialize_solution(solution);

    if (!output_path.empty()) {
        if (!sigrec::JsonIO::save_solution_to_file(output_path, solution, err)) {
            std::cerr << "{\"error\": \"" << err << "\"}" << std::endl;
            return 1;
        }
    } else {
        std::cout << json_out << std::endl;
    }

    return solution.feasible ? 0 : 2;
}
