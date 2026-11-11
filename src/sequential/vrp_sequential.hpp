#pragma once

#include "model.hpp"

namespace sigrec {

class VrpSequential {
public:
    static Solution solve(const ProblemInstance& instance);
};

} // namespace sigrec
