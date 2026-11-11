#include "json_io.hpp"
#include <fstream>
#include <sstream>
#include <iostream>
#include <cctype>
#include <iomanip>

namespace sigrec {

// Helper parser utilities
static void skip_ws(const std::string& s, size_t& i) {
    while (i < s.size() && (std::isspace(static_cast<unsigned char>(s[i])) || s[i] == '\r' || s[i] == '\n')) {
        i++;
    }
}

static std::string parse_string(const std::string& s, size_t& i) {
    std::string res;
    if (i >= s.size() || s[i] != '"') return res;
    i++; // Skip opening quote
    while (i < s.size()) {
        char c = s[i++];
        if (c == '"') {
            return res;
        } else if (c == '\\' && i < s.size()) {
            char esc = s[i++];
            if (esc == '"') res.push_back('"');
            else if (esc == '\\') res.push_back('\\');
            else if (esc == '/') res.push_back('/');
            else if (esc == 'n') res.push_back('\n');
            else if (esc == 't') res.push_back('\t');
            else res.push_back(esc);
        } else {
            res.push_back(c);
        }
    }
    return res;
}

static double parse_number(const std::string& s, size_t& i) {
    skip_ws(s, i);
    size_t start = i;
    if (i < s.size() && (s[i] == '-' || s[i] == '+')) i++;
    while (i < s.size() && (std::isdigit(static_cast<unsigned char>(s[i])) || s[i] == '.' || s[i] == 'e' || s[i] == 'E' || s[i] == '-' || s[i] == '+')) {
        i++;
    }
    try {
        return std::stod(s.substr(start, i - start));
    } catch (...) {
        return 0.0;
    }
}

static bool parse_bool(const std::string& s, size_t& i) {
    skip_ws(s, i);
    if (s.compare(i, 4, "true") == 0) {
        i += 4;
        return true;
    }
    if (s.compare(i, 5, "false") == 0) {
        i += 5;
        return false;
    }
    return false;
}

bool JsonIO::parse_instance(const std::string& json, ProblemInstance& out_instance, std::string& out_error) {
    size_t i = 0;
    skip_ws(json, i);
    if (i >= json.size() || json[i] != '{') {
        out_error = "Formato JSON inválido: debe comenzar con '{'";
        return false;
    }
    i++;

    while (i < json.size()) {
        skip_ws(json, i);
        if (i < json.size() && json[i] == '}') {
            i++;
            break;
        }
        if (i < json.size() && json[i] == ',') {
            i++;
            continue;
        }
        std::string key = parse_string(json, i);
        skip_ws(json, i);
        if (i >= json.size() || json[i] != ':') {
            out_error = "Se esperaba ':' después de clave " + key;
            return false;
        }
        i++; // skip ':'
        skip_ws(json, i);

        if (key == "depot") {
            if (json[i] == '{') {
                i++;
                while (i < json.size() && json[i] != '}') {
                    skip_ws(json, i);
                    if (json[i] == ',') { i++; continue; }
                    if (json[i] == '}') break;
                    std::string dkey = parse_string(json, i);
                    skip_ws(json, i);
                    if (json[i] == ':') i++;
                    skip_ws(json, i);
                    if (dkey == "id") out_instance.depot.id = static_cast<int>(parse_number(json, i));
                    else if (dkey == "name") out_instance.depot.name = parse_string(json, i);
                    else if (dkey == "lat") out_instance.depot.lat = parse_number(json, i);
                    else if (dkey == "lon") out_instance.depot.lon = parse_number(json, i);
                    else {
                        // skip
                        while (i < json.size() && json[i] != ',' && json[i] != '}') i++;
                    }
                }
                if (i < json.size() && json[i] == '}') i++;
            }
        } else if (key == "points") {
            if (json[i] == '[') {
                i++;
                while (i < json.size()) {
                    skip_ws(json, i);
                    if (json[i] == ']') { i++; break; }
                    if (json[i] == ',') { i++; continue; }
                    if (json[i] == '{') {
                        i++;
                        Point p;
                        while (i < json.size() && json[i] != '}') {
                            skip_ws(json, i);
                            if (json[i] == ',') { i++; continue; }
                            if (json[i] == '}') break;
                            std::string pkey = parse_string(json, i);
                            skip_ws(json, i);
                            if (json[i] == ':') i++;
                            skip_ws(json, i);
                            if (pkey == "id") p.id = static_cast<int>(parse_number(json, i));
                            else if (pkey == "name") p.name = parse_string(json, i);
                            else if (pkey == "lat") p.lat = parse_number(json, i);
                            else if (pkey == "lon") p.lon = parse_number(json, i);
                            else if (pkey == "demand_kg") p.demand_kg = parse_number(json, i);
                            else if (pkey == "sector") p.sector = parse_string(json, i);
                            else if (pkey == "is_active") p.is_active = parse_bool(json, i);
                            else {
                                while (i < json.size() && json[i] != ',' && json[i] != '}') i++;
                            }
                        }
                        if (i < json.size() && json[i] == '}') i++;
                        if (p.is_active) {
                            out_instance.points.push_back(p);
                        }
                    }
                }
            }
        } else if (key == "vehicles") {
            if (json[i] == '[') {
                i++;
                while (i < json.size()) {
                    skip_ws(json, i);
                    if (json[i] == ']') { i++; break; }
                    if (json[i] == ',') { i++; continue; }
                    if (json[i] == '{') {
                        i++;
                        Vehicle v;
                        while (i < json.size() && json[i] != '}') {
                            skip_ws(json, i);
                            if (json[i] == ',') { i++; continue; }
                            if (json[i] == '}') break;
                            std::string vkey = parse_string(json, i);
                            skip_ws(json, i);
                            if (json[i] == ':') i++;
                            skip_ws(json, i);
                            if (vkey == "id") v.id = static_cast<int>(parse_number(json, i));
                            else if (vkey == "code") v.code = parse_string(json, i);
                            else if (vkey == "capacity_kg") v.capacity_kg = parse_number(json, i);
                            else if (vkey == "is_available") v.is_available = parse_bool(json, i);
                            else {
                                while (i < json.size() && json[i] != ',' && json[i] != '}') i++;
                            }
                        }
                        if (i < json.size() && json[i] == '}') i++;
                        if (v.is_available) {
                            out_instance.vehicles.push_back(v);
                        }
                    }
                }
            }
        } else if (key == "params") {
            if (json[i] == '{') {
                i++;
                while (i < json.size() && json[i] != '}') {
                    skip_ws(json, i);
                    if (json[i] == ',') { i++; continue; }
                    if (json[i] == '}') break;
                    std::string prkey = parse_string(json, i);
                    skip_ws(json, i);
                    if (json[i] == ':') i++;
                    skip_ws(json, i);
                    if (prkey == "seed") out_instance.params.seed = static_cast<uint32_t>(parse_number(json, i));
                    else if (prkey == "iterations") out_instance.params.iterations = static_cast<int>(parse_number(json, i));
                    else if (prkey == "local_search") out_instance.params.local_search = parse_bool(json, i);
                    else if (prkey == "num_threads") out_instance.params.num_threads = static_cast<int>(parse_number(json, i));
                    else if (prkey == "num_processes") out_instance.params.num_processes = static_cast<int>(parse_number(json, i));
                    else {
                        while (i < json.size() && json[i] != ',' && json[i] != '}') i++;
                    }
                }
                if (i < json.size() && json[i] == '}') i++;
            }
        } else {
            // Unknown key, skip value
            if (json[i] == '{') {
                int depth = 1; i++;
                while (i < json.size() && depth > 0) {
                    if (json[i] == '{') depth++;
                    else if (json[i] == '}') depth--;
                    i++;
                }
            } else if (json[i] == '[') {
                int depth = 1; i++;
                while (i < json.size() && depth > 0) {
                    if (json[i] == '[') depth++;
                    else if (json[i] == ']') depth--;
                    i++;
                }
            } else if (json[i] == '"') {
                parse_string(json, i);
            } else {
                while (i < json.size() && json[i] != ',' && json[i] != '}') i++;
            }
        }
    }
    return true;
}

bool JsonIO::load_instance_from_file(const std::string& filepath, ProblemInstance& out_instance, std::string& out_error) {
    std::ifstream file(filepath);
    if (!file.is_open()) {
        out_error = "No se pudo abrir el archivo de entrada: " + filepath;
        return false;
    }
    std::stringstream buffer;
    buffer << file.rdbuf();
    return parse_instance(buffer.str(), out_instance, out_error);
}

std::string JsonIO::serialize_solution(const Solution& sol) {
    std::ostringstream ss;
    ss << std::fixed << std::setprecision(4);
    ss << "{\n";
    ss << "  \"feasible\": " << (sol.feasible ? "true" : "false") << ",\n";
    ss << "  \"status\": \"" << sol.status << "\",\n";
    ss << "  \"message\": \"" << sol.message << "\",\n";
    ss << "  \"total_distance_km\": " << sol.total_distance_km << ",\n";
    ss << "  \"execution_time_ms\": " << sol.execution_time_ms << ",\n";
    ss << "  \"evaluations\": " << sol.evaluations << ",\n";
    ss << "  \"threads_used\": " << sol.threads_used << ",\n";
    ss << "  \"processes_used\": " << sol.processes_used << ",\n";
    ss << "  \"method\": \"" << sol.method << "\",\n";
    ss << "  \"routes\": [\n";

    for (size_t r = 0; r < sol.routes.size(); ++r) {
        const auto& rt = sol.routes[r];
        ss << "    {\n";
        ss << "      \"vehicle_id\": " << rt.vehicle_id << ",\n";
        ss << "      \"vehicle_code\": \"" << rt.vehicle_code << "\",\n";
        ss << "      \"distance_km\": " << rt.distance_km << ",\n";
        ss << "      \"load_kg\": " << rt.load_kg << ",\n";
        ss << "      \"capacity_kg\": " << rt.capacity_kg << ",\n";
        ss << "      \"sequence\": [";
        for (size_t s = 0; s < rt.sequence.size(); ++s) {
            ss << rt.sequence[s] << (s + 1 < rt.sequence.size() ? ", " : "");
        }
        ss << "]\n";
        ss << "    }" << (r + 1 < sol.routes.size() ? "," : "") << "\n";
    }

    ss << "  ],\n";
    ss << "  \"unassigned_points\": [";
    for (size_t u = 0; u < sol.unassigned_points.size(); ++u) {
        ss << sol.unassigned_points[u] << (u + 1 < sol.unassigned_points.size() ? ", " : "");
    }
    ss << "]\n";
    ss << "}\n";
    return ss.str();
}

bool JsonIO::save_solution_to_file(const std::string& filepath, const Solution& solution, std::string& out_error) {
    std::ofstream file(filepath);
    if (!file.is_open()) {
        out_error = "No se pudo crear o escribir en el archivo: " + filepath;
        return false;
    }
    file << serialize_solution(solution);
    return true;
}

} // namespace sigrec
