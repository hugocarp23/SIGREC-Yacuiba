#pragma once

#include "../../common/model.hpp"

namespace sigrec {

class VrpHybrid {
public:
    static Solution solve(const ProblemInstance& instance, int rank, int size, int threads_per_proc);
};

} // namespace sigrec
