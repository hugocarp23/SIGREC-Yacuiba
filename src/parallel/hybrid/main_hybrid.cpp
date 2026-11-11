#include <iostream>
#include <string>
#include <fstream>
#include <sstream>
#include <mpi.h>
#include <omp.h>
#include "../../common/model.hpp"
#include "../../common/json_io.hpp"
#include "vrp_hybrid.hpp"

int main(int argc, char* argv[]) {
    int provided = 0;
    MPI_Init_thread(&argc, &argv, MPI_THREAD_FUNNELED, &provided);

    int rank = 0;
    int size = 1;
    MPI_Comm_rank(MPI_COMM_WORLD, &rank);
    MPI_Comm_size(MPI_COMM_WORLD, &size);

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
    std::string json_buffer;

    if (rank == 0) {
        if (!input_path.empty()) {
            if (!sigrec::JsonIO::load_instance_from_file(input_path, instance, err)) {
                std::cerr << "{\"error\": \"" << err << "\"}" << std::endl;
            } else {
                std::ifstream f(input_path);
                if (f.is_open()) {
                    std::stringstream ss;
                    ss << f.rdbuf();
                    json_buffer = ss.str();
                }
            }
        } else {
            std::string line;
            while (std::getline(std::cin, line)) {
                json_buffer += line + "\n";
            }

            // El proceso principal también debe interpretar el JSON recibido.
            if (!sigrec::JsonIO::parse_instance(json_buffer, instance, err)) {
                std::cerr << "{\"error\": \"" << err << "\"}" << std::endl;
                MPI_Abort(MPI_COMM_WORLD, 1);
                return 1;
            }
        }
    }

    int buf_len = static_cast<int>(json_buffer.size());
    MPI_Bcast(&buf_len, 1, MPI_INT, 0, MPI_COMM_WORLD);

    if (buf_len <= 0) {
        MPI_Finalize();
        return 1;
    }

    if (rank != 0) {
        json_buffer.resize(buf_len);
    }
    MPI_Bcast(&json_buffer[0], buf_len, MPI_CHAR, 0, MPI_COMM_WORLD);

    if (rank != 0) {
        if (!sigrec::JsonIO::parse_instance(json_buffer, instance, err)) {
            MPI_Finalize();
            return 1;
        }
    }

    int threads = instance.params.num_threads > 0 ? instance.params.num_threads : 2;
    sigrec::Solution solution = sigrec::VrpHybrid::solve(instance, rank, size, threads);

    if (rank == 0) {
        std::string json_out = sigrec::JsonIO::serialize_solution(solution);
        if (!output_path.empty()) {
            if (!sigrec::JsonIO::save_solution_to_file(output_path, solution, err)) {
                std::cerr << "{\"error\": \"" << err << "\"}" << std::endl;
            }
        } else {
            std::cout << json_out << std::endl;
        }
    }

    MPI_Finalize();
    return (rank == 0 && solution.feasible) ? 0 : (rank == 0 ? 2 : 0);
}
