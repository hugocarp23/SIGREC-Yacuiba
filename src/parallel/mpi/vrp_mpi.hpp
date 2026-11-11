#pragma once

#include "../../common/model.hpp"

namespace sigrec {

class VrpMPI {
public:
    static Solution solve(const ProblemInstance& instance, int rank, int size);
};

} // namespace sigrec
