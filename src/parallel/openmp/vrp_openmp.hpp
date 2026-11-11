#pragma once

#include "../../common/model.hpp"

namespace sigrec {

class VrpOpenMP {
public:
    static Solution solve(const ProblemInstance& instance);
};

} // namespace sigrec
