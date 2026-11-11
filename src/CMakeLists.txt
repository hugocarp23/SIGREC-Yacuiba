cmake_minimum_required(VERSION 3.16)
project(SIGREC_VRP_ENGINE VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Optimization flags
if(CMAKE_CXX_COMPILER_ID MATCHES "GNU|Clang")
    add_compile_options(-O3 -Wall -Wextra -pthread)
endif()

# Common library
add_library(vrp_common STATIC
    common/distance.cpp
    common/distance.hpp
    common/validation.cpp
    common/validation.hpp
    common/json_io.cpp
    common/json_io.hpp
    common/vrp_core.cpp
    common/vrp_core.hpp
    common/model.hpp
)
target_include_directories(vrp_common PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/common)

# 1. Sequential Target
add_executable(vrp_sequential
    sequential/main.cpp
    sequential/vrp_sequential.cpp
    sequential/vrp_sequential.hpp
)
target_link_libraries(vrp_sequential PRIVATE vrp_common)

# 2. OpenMP Target
find_package(OpenMP)
if(OpenMP_CXX_FOUND)
    add_executable(vrp_openmp
        parallel/openmp/main_openmp.cpp
        parallel/openmp/vrp_openmp.cpp
        parallel/openmp/vrp_openmp.hpp
    )
    target_link_libraries(vrp_openmp PRIVATE vrp_common OpenMP::OpenMP_CXX)
    message(STATUS "OpenMP encontrado. Objetivo vrp_openmp habilitado.")
else()
    message(WARNING "OpenMP no encontrado. Objetivo vrp_openmp deshabilitado.")
endif()

# 3. OpenMPI Target
find_package(MPI)
if(MPI_CXX_FOUND)
    add_executable(vrp_mpi
        parallel/mpi/main_mpi.cpp
        parallel/mpi/vrp_mpi.cpp
        parallel/mpi/vrp_mpi.hpp
    )
    target_link_libraries(vrp_mpi PRIVATE vrp_common MPI::MPI_CXX)
    message(STATUS "MPI encontrado. Objetivo vrp_mpi habilitado.")

    # 4. Hybrid Target (MPI + OpenMP)
    if(OpenMP_CXX_FOUND)
        add_executable(vrp_hybrid
            parallel/hybrid/main_hybrid.cpp
            parallel/hybrid/vrp_hybrid.cpp
            parallel/hybrid/vrp_hybrid.hpp
        )
        target_link_libraries(vrp_hybrid PRIVATE vrp_common MPI::MPI_CXX OpenMP::OpenMP_CXX)
        message(STATUS "Híbrido (MPI + OpenMP) habilitado.")
    endif()
else()
    message(WARNING "MPI no encontrado. Objetivos vrp_mpi y vrp_hybrid deshabilitados.")
endif()
