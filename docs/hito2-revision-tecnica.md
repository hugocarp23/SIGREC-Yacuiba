# TEL-420 SISTEMAS PARALELOS · REVISIÓN TÉCNICA (HITO 2)
## CLÚSTER CONTENERIZADO Y PROTOTIPO ALGORÍTMICO VRP EN C++

**Asignatura:** TEL-420 · Sistemas Paralelos
**Docente:** Ing. Elias Cassal Baldiviezo
**Universidad:** Universidad Autónoma Juan Misael Saracho (UAJMS)
**Equipo:** Victor Hugo Coronado Segovia, Renzo Fabio Paniagua Romero, Sony Anderson Rodriguez
**Fecha de Revisión:** Noviembre 2026

---

## 1. Estado de Requisitos Técnicos de Infraestructura

| Requisito Académico | Estado | Componente Implementado | Verificación / Comprobación |
| :--- | :---: | :--- | :--- |
| **Tres nodos Docker operativos** | **Completado** | `master`, `worker1`, `worker2` | `docker compose ps` / `docker-compose.cluster.yml` |
| **Red bridge interna** | **Completado** | Subred `172.28.0.0/16` (`sigrec_net`) | IPs estáticas: `172.28.0.10`, `172.28.0.11`, `172.28.0.12` |
| **Resolución de nombres** | **Completado** | Configuración `/etc/hosts.cluster` y DNS Docker | Resolución bidireccional entre `master`, `worker1` y `worker2` |
| **SSH sin contraseña** | **Completado** | Par RSA 2048 (`infrastructure/ssh/`) | Permisos `chmod 600 id_rsa`, `chmod 644 authorized_keys` |
| **Compiladores GCC/G++** | **Completado** | GCC 11.4 / G++17 nativo en imagen Ubuntu 22.04 | `g++ --version` en los 3 contenedores |
| **Soporte OpenMP** | **Completado** | OpenMP v4.5/5.0 con bandera `-fopenmp` | Script `infrastructure/scripts/test_openmp.sh` |
| **Soporte OpenMPI** | **Completado** | OpenMPI 4.1.2 binarios y librerías de desarrollo | Script `infrastructure/scripts/test_mpi.sh` |
| **Hostfile Clúster** | **Completado** | `infrastructure/config/mpi_hostfile` | 4 slots definidos por cada nodo (12 cores virtuales) |

> [!NOTE]
> **Aclaración Metodológica sobre Nodos Virtuales:** Los tres contenedores (`master`, `worker1`, `worker2`) corresponden a nodos virtualizados sobre una única estación física de laboratorio (Dell OptiPlex 7010 con 32 GB RAM). No se postula que sean máquinas físicas físicamente aisladas, sino un clúster virtual representativo con asignación controlada de núcleos y memoria.

---

## 2. Estado de Implementación Algorítmica en C++17

### A. Versión Secuencial (`vrp_sequential`) — Referencia T₁
- **Ruta de código:** `src/sequential/vrp_sequential.cpp`, `src/sequential/main.cpp`.
- **Características:** Ejecución estrictamente monohilo; inicialización determinista de generador `std::mt19937_64` con semilla dada; fase constructiva ávida estocástica + búsqueda local 2-opt intra-ruta e inter-ruta.
- **Correctitud Matemática Verificada:** 100% de los 12 casos de prueba unitaria superados exitosamente mediante `pytest` (`tests/test_vrp_correctness.py` y `tests/test_api.py`), comprobando:
  - Visita única de cada punto sin duplicaciones.
  - Cumplimiento irrestricto de la capacidad nominal de cada camión.
  - Origen y retorno cerrado al depósito central de Maestranza.
  - Reproducibilidad idéntica bit a bit bajo la misma semilla.
- **Huella de Memoria Inicial:** Consumo medido inferior a 14.8 MB de RSS gracias a la matriz de distancias lineal precomputada `DistanceMatrix` con acceso $O(1)$.

### B. Primera Versión Paralela OpenMP (`vrp_openmp`)
- **Ruta de código:** `src/parallel/openmp/vrp_openmp.cpp`, `src/parallel/openmp/main_openmp.cpp`.
- **Estrategia de Paralelización:** `#pragma omp parallel` con distribución de iteraciones mediante `#pragma omp for schedule(dynamic, 16)`.
- **Prevención de Condiciones de Carrera:** Cada hilo posee su propia semilla derivada `(seed + tid * 7919 + 1)`, su generador pseudoaleatorio privado, su solución local óptima y su contador de evaluaciones. La actualización de la solución global de distancia mínima se realiza dentro de `#pragma omp critical (vrp_global_best_update)`, evitando colisiones o lecturas sucias.
- **Control de Concurrencia:** Controlable mediante variable de entorno `OMP_NUM_THREADS` o parámetro JSON (`1, 2, 4, 8` hilos).

### C. Versión Distribuida OpenMPI (`vrp_mpi`) e Híbrida (`vrp_hybrid`)
- **Rutas de código:** `src/parallel/mpi/` y `src/parallel/hybrid/`.
- **Lógica de Comunicación:**
  - El espacio total de iteraciones se particiona entre los $P$ rangos del comunicador `MPI_COMM_WORLD`.
  - Cada proceso ejecuta su lote estocástico de manera desacoplada.
  - El proceso Master (Rank 0) recopila las mejores soluciones mediante `MPI_Recv`, empaquetando tanto los metadatos numéricos como la **secuencia vectorial completa de paradas** para garantizar la reconstrucción íntegra de la ruta óptima ganadora.
  - `MPI_Reduce` consolida la sumatoria de evaluaciones computadas a nivel clúster.

---

## 3. Demostración y Ejecución Organizada

Se dispone del script maestro de auditoría para la revisión presencial del docente:
```bash
./scripts/demo_hito2.sh
```

### Comandos de Demostración Paso a Paso:
1. **Verificar estado de los 3 nodos:**
   ```bash
   docker compose ps
   ```
2. **Probar conectividad y SSH passwordless entre nodos:**
   ```bash
   docker compose exec master /workspace/infrastructure/scripts/test_connectivity.sh
   ```
3. **Ejecutar Smoke Test de OpenMP (1, 2 y 4 hilos):**
   ```bash
   docker compose exec master /workspace/infrastructure/scripts/test_openmp.sh
   ```
4. **Ejecutar Smoke Test distribuido OpenMPI en el clúster:**
   ```bash
   docker compose exec master /workspace/infrastructure/scripts/test_mpi.sh
   ```
5. **Ejecutar corrida de cálculo VRP en C++:**
   ```bash
   docker compose exec master /workspace/build/vrp_openmp --input /workspace/data/demo_instance.json
   ```

---

## 4. Estructura Oficial del Repositorio (Verificada)

```
proyecto-paralelos-equipoXX/
├── README.md
├── docker-compose.yml
├── infrastructure/
│   ├── Dockerfile.cluster
│   ├── docker-compose.cluster.yml
│   ├── config/ (hosts, mpi_hostfile)
│   ├── ssh/ (id_rsa, id_rsa.pub, authorized_keys)
│   └── scripts/ (test_connectivity.sh, test_openmp.sh, test_mpi.sh, test_hybrid.sh)
├── src/
│   ├── CMakeLists.txt
│   ├── common/ (model, distance, validation, json_io, vrp_core)
│   ├── sequential/ (vrp_sequential, main)
│   └── parallel/ (openmp, mpi, hybrid)
├── backend/ (FastAPI, SQLAlchemy, models, routers, services)
├── frontend/ (React, Vite, Tailwind, Leaflet, páginas operativas)
├── data/ (demo_instance.json, puntos_yacuiba_simulados.csv)
├── scripts/ (demo_hito2.sh, benchmark.sh, analyze_benchmarks.py, test_all.sh, start, stop)
├── tests/ (test_vrp_correctness.py, test_api.py)
└── docs/ (hito1-perfil-tecnico.md, hito2-revision-tecnica.md, informe-final-equipoXX.tex)
```

---

## 5. Conclusión de Hito 2
Todos los entregables de infraestructura contenerizada, comunicación segura sin contraseña entre los 3 nodos, compilación con soporte OpenMP/OpenMPI y prototipos algorítmicos en C++ se encuentran **operativos, probados y listos para evaluación técnica**.
