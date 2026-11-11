#pragma once

#include <vector>
#include <cmath>
#include "model.hpp"

namespace sigrec {

class DistanceCalculator {
public:
    static constexpr double EARTH_RADIUS_KM = 6371.0088;
    static constexpr double PI = 3.14159265358979323846;

    // Convert degrees to radians
    static inline double deg2rad(double deg) {
        return deg * (PI / 180.0);
    }

    // Great-circle Haversine formula between two geographic coordinates
    static double haversine(double lat1, double lon1, double lat2, double lon2);

    // Euclidean distance in 2D space
    static double euclidean(double x1, double y1, double x2, double y2);
};

class DistanceMatrix {
private:
    int size_ = 0;
    std::vector<double> matrix_; // Flattened NxN matrix for cache efficiency

public:
    DistanceMatrix() = default;
    explicit DistanceMatrix(int size);

    void build(const Depot& depot, const std::vector<Point>& points);

    inline double get(int i, int j) const {
        return matrix_[i * size_ + j];
    }

    inline int size() const {
        return size_;
    }
};

} // namespace sigrec
