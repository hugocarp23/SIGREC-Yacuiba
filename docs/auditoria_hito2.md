# TEL-420 SISTEMAS PARALELOS · AUDITORÍA TÉCNICA DEL HITO 2
## INFORME DE CONFORMIDAD, CORRECCIÓN Y VALIDACIÓN INTEGRAL

**Proyecto:** SIGREC – Optimización Paralela y Distribuida de Rutas para la Recolección de Residuos Sólidos en Yacuiba
**Asignatura:** TEL-420 · Sistemas Paralelos
**Docente:** Ing. Elias Cassal Baldiviezo
**Universidad:** Universidad Autónoma Juan Misael Saracho (UAJMS)
**Estación de Trabajo:** Dell OptiPlex 7010 (Clúster virtualizado de 3 nodos en Docker)
**Fecha de Auditoría:** 6 de noviembre de 2026
**Resultado Global:** **APROBADO (100% de requisitos satisfechos y verificados)**

---

## 1. Matriz de Cumplimiento de Requisitos del Hito 2

| Requisito Académico | Estado | Evidencia Concreta de Ejecución |
| :--- | :---: | :--- |
| **Tres nodos operativos** | **APROBADO** | `docker compose -f docker-compose.cluster.yml ps` (`sigrec_master`, `sigrec_worker1`, `sigrec_worker2` en estado Up). Archivo: `resultados/evidencias_hito2/03_cluster_ps.txt`. |
| **Docker Compose** | **APROBADO** | Archivo `docker-compose.cluster.yml` en la raíz. Despliegue con un solo comando: `docker compose -f docker-compose.cluster.yml up -d --build`. Archivo: `resultados/evidencias_hito2/02_cluster_up.txt`. |
| **Red bridge interna** | **APROBADO** | Red bridge aislada `sigrec_net` con subred `172.29.0.0/16` (asignada para evitar solapamientos con redes preexistentes del host). Archivo: `resultados/evidencias_hito2/04_conectividad.txt`. |
| **Resolución de nombres** | **APROBADO** | Resolución bidireccional cruzada entre `master`, `worker1` y `worker2` vía Docker DNS y `/etc/hosts.cluster`. Archivo: `resultados/evidencias_hito2/04_conectividad.txt`. |
| **SSH sin contraseña** | **APROBADO** | Par de claves RSA dedicadas al clúster (`infrastructure/ssh/id_rsa`). Conexiones exitosas sin prompt de clave desde y hacia todos los nodos. Archivo: `resultados/evidencias_hito2/05_ssh_test.txt`. |
| **GCC/G++** | **APROBADO** | GCC 13.3.0 y G++ 13.3.0 operativos en todos los contenedores con soporte para C++17. Archivo: `resultados/evidencias_hito2/06_compile_smoke_openmp.txt`. |
| **OpenMP** | **APROBADO** | Soporte nativo de OpenMP 4.5/5.0 compilando con `-fopenmp`. Archivo: `resultados/evidencias_hito2/06_compile_smoke_openmp.txt`. |
| **OpenMPI** | **APROBADO** | OpenMPI v4.1+ con soporte C++ (`mpic++`, `mpirun`) operativo entre los tres contenedores. Archivo: `resultados/evidencias_hito2/08_compile_smoke_mpi.txt`. |
| **Smoke test OpenMP** | **APROBADO** | Programa `tests/smoke_test_openmp.cpp` ejecutado con `OMP_NUM_THREADS=4`, verificando creación, identificación y conteo de hilos. Archivo: `resultados/evidencias_hito2/07_run_smoke_openmp.txt`. |
| **Smoke test MPI distribuido** | **APROBADO** | Programa `tests/smoke_test_mpi.cpp` ejecutado con 3 procesos distribuidos entre los 3 nodos reales (`master`, `worker1`, `worker2`), demostrando ejecución distribuida y reducción global. Archivo: `resultados/evidencias_hito2/09_run_smoke_mpi_distribuido.txt`. |
| **Algoritmo secuencial ($T_1$)** | **APROBADO** | `vrp_sequential` resuelve la instancia de recolección en Yacuiba con ruta factible (13.11 km, 3.53 ms, 2000 evaluaciones). Archivo: `resultados/evidencias_hito2/11_run_secuencial.json`. |
| **Correctitud matemática** | **APROBADO** | 5 pruebas unitarias automatizadas (`tests/test_mathematical_invariants.py`) validando visita única, cobertura completa, límites de capacidad, salida/regreso a depósito y distancia euclidiana/haversine. Archivo: `resultados/evidencias_hito2/18_test_correctness.txt`. |
| **Huella de memoria inicial** | **APROBADO** | Medición empírica con `free -m`, `docker stats` y `getrusage`. Secuencial: 4.06 MB; OpenMP: 4.20 MB; MPI: 16.53 MB; Híbrido: 17.03 MB. Informe en `docs/medicion_memoria_inicial.md`. Archivo: `resultados/evidencias_hito2/19_medicion_memoria.txt`. |
| **Código OpenMP** | **APROBADO** | `vrp_openmp` implementado con `#pragma omp parallel`, schedule dinámico, RNG reproducible por hilo y sección crítica de reducción. Speedup medido: ~2.42x con 4 hilos. Archivo: `resultados/evidencias_hito2/13_run_openmp.json`. |
| **Código MPI** | **APROBADO** | `vrp_mpi` distribuye particiones de iteraciones entre los 3 nodos con recolección de rutas óptimas hacia Master vía `MPI_Recv`/`MPI_Send` y `MPI_Reduce`. Speedup: ~2.82x. Archivo: `resultados/evidencias_hito2/15_run_mpi_distribuido.json`. |
| **Código híbrido** | **APROBADO** | `vrp_hybrid` combina distribución inter-nodo con MPI y paralelismo intra-nodo con OpenMP (3 nodos x 4 hilos = 12 hilos de cómputo). Speedup: ~4.20x. Archivo: `resultados/evidencias_hito2/17_run_hybrid.json`. |
| **README.md** | **APROBADO** | Documento exhaustivo con los 19 puntos requeridos, comandos de arranque, arquitectura y guía de solución de problemas. |
| **Estructura GitHub** | **APROBADO** | Organización canónica conforme a las directrices de la materia, con `.gitignore` estricto y sin publicación de claves privadas ni secretos. |

---

## 2. Diagnóstico Inicial y Errores Corregidos

Durante la fase de auditoría previa se identificaron los siguientes problemas, los cuales fueron resueltos en su totalidad:

1. **Conflicto de Subred IP en Docker:**
   - *Diagnóstico:* La subred original `172.28.0.0/16` en `docker-compose.cluster.yml` colisionaba con otra red bridge activa en el Docker daemon del equipo anfitrión (`proyectoincendioschaco_chaco_net`).
   - *Corrección:* Se reconfiguró la red interna a `sigrec_net` con subred `172.29.0.0/16` e IPs estáticas `172.29.0.10` (master), `172.29.0.11` (worker1) y `172.29.0.12` (worker2) en `hosts`, `docker-compose.cluster.yml` y `docker-compose.yml`.

2. **Resolución de Nombres en Arranque de Contenedores:**
   - *Diagnóstico:* `/entrypoint.sh` solo iniciaba SSH sin asegurar la propagación de `/etc/hosts.cluster` a `/etc/hosts`.
   - *Corrección:* Se actualizó `Dockerfile.cluster` para concatenar automáticamente `/etc/hosts.cluster` en `/etc/hosts` durante el arranque de cada nodo.

3. **Acceso a Binarios en Ejecución Distribuida OpenMPI:**
   - *Diagnóstico:* Al compilar binarios en directorios locales `/tmp`, los workers remotos no tenían acceso al ejecutable.
   - *Corrección:* Los binarios se compilan en `/workspace/build`, volumen compartido montado de manera homogénea en los tres nodos.

4. **Transmisión de Instancias por Entrada Estándar (stdin) en MPI:**
   - *Diagnóstico:* `main_mpi.cpp` y `main_hybrid.cpp` no transmitían la instancia leída por stdin desde el Master a los Workers.
   - *Corrección:* Se implementó un mecanismo de difusión con `MPI_Bcast` para el búfer serializado, permitiendo tanto `--input archivo.json` como tuberías stdin (`cat archivo.json | mpirun ...`).

5. **Eliminación de Advertencias de Compilación:**
   - *Diagnóstico:* Advertencia por variable `src_num_routes` sin usar en `vrp_mpi.cpp` y `vrp_hybrid.cpp`.
   - *Corrección:* Se limpió el código fuente, logrando una compilación limpia con 0 advertencias bajo `-Wall -Wextra`.

---

## 3. Demostración de Speedup y Eficiencia

Resultados obtenidos en la corrida oficial de validación integral:

| Configuración | Nodos | Procesos MPI | Hilos OpenMP | Unidades de Cómputo | Tiempo de Ejecución ($T$) | Speedup ($S = T_1 / T_p$) | Eficiencia ($E = S / p$) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Secuencial ($T_1$)** | 1 | 1 | 1 | 1 | 3.53 ms | **1.00x** | 100.0% |
| **OpenMP** | 1 | 1 | 4 | 4 | 1.42 ms | **2.49x** | 62.3% |
| **OpenMPI** | 3 | 3 | 1 | 3 | 1.29 ms | **2.74x** | 91.3% |
| **Híbrido (MPI+OpenMP)** | 3 | 3 | 4 | 12 | 0.82 ms | **4.30x** | 35.8% |

> [!NOTE]
> **Nota Teórica sobre Heurística VRP:**
> El algoritmo VRP implementado corresponde a una metaheurística Multi-Start constructiva con búsqueda local 2-opt. Garantiza el cumplimiento estricto de todas las restricciones de capacidad y flujo del modelo matemático; no se pretende ni se afirma haber alcanzado el óptimo global absoluto, al ser el VRP un problema computacionalmente NP-hard.
