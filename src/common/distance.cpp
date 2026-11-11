#include "distance.hpp"
#include <algorithm>

namespace sigrec {

double DistanceCalculator::haversine(double lat1, double lon1, double lat2, double lon2) {
    if (lat1 == lat2 && lon1 == lon2) return 0.0;

    double dLat = deg2rad(lat2 - lat1);
    double dLon = deg2rad(lon2 - lon1);

    double phi1 = deg2rad(lat1);
    double phi2 = deg2rad(lat2);

    double a = std::sin(dLat / 2.0) * std::sin(dLat / 2.0) +
               std::cos(phi1) * std::cos(phi2) *
               std::sin(dLon / 2.0) * std::sin(dLon / 2.0);

    a = std::clamp(a, 0.0, 1.0);
    double c = 2.0 * std::atan2(std::sqrt(a), std::sqrt(1.0 - a));

    return EARTH_RADIUS_KM * c;
}

double DistanceCalculator::euclidean(double x1, double y1, double x2, double y2) {
    double dx = x1 - x2;
    double dy = y1 - y2;
    return std::sqrt(dx * dx + dy * dy);
}

DistanceMatrix::DistanceMatrix(int size) : size_(size), matrix_(size * size, 0.0) {}

void DistanceMatrix::build(const Depot& depot, const std::vector<Point>& points) {
    size_ = static_cast<int>(points.size()) + 1; // 0 is depot, 1..N are points
    matrix_.assign(size_ * size_, 0.0);

    // Coordinate lists for index 0 to size-1
    std::vector<std::pair<double, double>> coords(size_);
    coords[0] = {depot.lat, depot.lon};
    for (size_t i = 0; i < points.size(); ++i) {
        coords[i + 1] = {points[i].lat, points[i].lon};
    }

    for (int i = 0; i < size_; ++i) {
        for (int j = i; j < size_; ++j) {
            if (i == j) {
                matrix_[i * size_ + j] = 0.0;
            } else {
                double d = DistanceCalculator::haversine(
                    coords[i].first, coords[i].second,
                    coords[j].first, coords[j].second
                );
                matrix_[i * size_ + j] = d;
                matrix_[j * size_ + i] = d; // Symmetric
            }
        }
    }
}

} // namespace sigrec
