# TEL-420 SISTEMAS PARALELOS · HITO 2
## INFORME DE MEDICIÓN DE HUELLA DE MEMORIA INICIAL Y CONSUMO DE RECURSOS

**Proyecto:** SIGREC – Optimización Paralela y Distribuida de Rutas para la Recolección de Residuos Sólidos en Yacuiba
**Asignatura:** TEL-420 · Sistemas Paralelos
**Universidad:** Universidad Autónoma Juan Misael Saracho (UAJMS)
**Estación de Trabajo:** Dell OptiPlex 7010 (virtualización de clúster con Docker)
**Fecha de Medición:** 6 de noviembre de 2026

---

## 1. Contexto y Objetivos de la Medición

En el marco del Hito 2 de la asignatura TEL-420, se exige determinar de forma empírica y rigurosa la huella de memoria inicial del sistema y el consumo de recursos de cómputo durante la resolución del Problema de Ruteo de Vehículos (VRP).

Las mediciones abarcan:
1. **Memoria global del host anfitrión** antes y durante la ejecución (`free -h`, `free -m`).
2. **Consumo de memoria y CPU por contenedor** (`docker stats --no-stream`).
3. **Huella de memoria residente máxima (Peak Resident Set Size - RSS)** de cada variante del algoritmo implementado en C++17 (`vrp_sequential`, `vrp_openmp`, `vrp_mpi`, `vrp_hybrid`).
4. **Tiempos de CPU** (usuario y sistema) registrados a nivel de llamada al sistema (`getrusage`).

> [!NOTE]
> **Aclaración Metodológica de Hardware:**
> El clúster de tres nodos (`master`, `worker1`, `worker2`) se encuentra desplegado de forma virtualizada sobre una estación física de laboratorio (Dell OptiPlex 7010 con procesador multinúcleo x86_64 y 32 GB de RAM DDR4). Los tres contenedores representan nodos virtualizados en una red bridge privada (`sigrec_net`, subred `172.29.0.0/16`), reservando la mayor parte de los recursos de hardware para el sistema operativo anfitrión.

---

## 2. Memoria del Sistema Anfitrión (Host)

Medición obtenida mediante `/usr/bin/free -h` y `/usr/bin/free -m`:

| Parámetro de Memoria | Valor Reportado (Legible) | Valor en MB | Porcentaje del Total |
| :--- | :---: | :---: | :---: |
| **Memoria RAM Total** | `31 GiB` | `31,780 MB` | 100.0% |
| **Memoria Usada por el Sistema** | `5.1 GiB` | `5,255 MB` | 16.5% |
| **Memoria Libre (Unallocated)** | `22 GiB` | `23,336 MB` | 73.4% |
| **Memoria Compartida (tmpfs)** | `1.1 GiB` | `1,093 MB` | 3.4% |
| **Buffers / Caché del Kernel** | `4.6 GiB` | `4,714 MB` | 14.8% |
| **Memoria RAM Disponible** | `25 GiB` | `26,525 MB` | **83.5%** |
| **Espacio de Swap Total** | `8.0 GiB` | `8,191 MB` | 100.0% |
| **Espacio de Swap Usado** | `0 B` | `0 MB` | **0.0%** |

### Análisis:
El sistema anfitrión dispone de más de 25 GiB de memoria RAM libre/disponible. El uso de Swap es nulo (0%), garantizando que ninguna operación de cómputo paralela incurra en degradación de rendimiento por paginación a disco.

---

## 3. Consumo de Memoria y CPU por Contenedor (Docker Stats)

Medición obtenida mediante `docker stats --no-stream` con los tres contenedores en ejecución activa:

| Contenedor | Hostname | Rol | Memoria Usada | Límite Asignado | % Memoria Host | Tráfico Red (Net I/O) | E/S Disco (Block I/O) | PIDs |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `sigrec_master` | `master` | Coordinador y Cómputo | **71.33 MiB** | 31.04 GiB | 0.22% | 258 kB / 277 kB | 83.8 MB / 8.21 MB | 22 |
| `sigrec_worker1` | `worker1` | Nodo de Cómputo 1 | **4.60 MiB** | 31.04 GiB | 0.01% | 177 kB / 161 kB | 1.98 MB / 356 kB | 2 |
| `sigrec_worker2` | `worker2` | Nodo de Cómputo 2 | **3.16 MiB** | 31.04 GiB | 0.01% | 177 kB / 137 kB | 254 kB / 356 kB | 2 |
| **TOTAL CLÚSTER** | - | - | **79.09 MiB** | - | **0.24%** | - | - | 26 |

### Análisis:
La huella de memoria combinada de los tres contenedores es de aproximadamente **79.1 MiB**, lo cual representa menos del **0.25%** de la memoria física de la estación. Esto evidencia la alta eficiencia de la solución contenerizada con imágenes optimizadas y demonios SSH de bajo consumo.

---

## 4. Huella de Memoria Resident Set Size (RSS) y CPU de los Algoritmos en C++

Medición empírica realizada directamente en el espacio de usuario mediante la herramienta de instrumentación basada en llamadas del sistema `getrusage(RUSAGE_CHILDREN)` (`mem_measure`), ejecutando la instancia de demostración de recolección de residuos en Yacuiba (15 puntos, 3 camiones, 2,000 evaluaciones con búsqueda local 2-opt):

| Variante Algorítmica | Tecnología | Procesos / Hilos | Peak RSS (KB) | Peak RSS (MB) | User CPU Time (ms) | System CPU Time (ms) | Distancia VRP (km) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Secuencial ($T_1$)** | C++17 Monohilo | 1 proceso / 1 hilo | **4,060 KB** | **3.96 MB** | 2.48 ms | 1.66 ms | 13.1056 km |
| **OpenMP** | C++17 + OpenMP | 1 proceso / 4 hilos | **4,356 KB** | **4.25 MB** | 10.41 ms | 0.95 ms | 13.1056 km |
| **OpenMPI Distribuido** | C++17 + OpenMPI | 3 procesos (1/nodo) | **16,872 KB** | **16.48 MB** | 46.62 ms | 214.29 ms | 13.1056 km |
| **Híbrido MPI + OpenMP** | C++17 + MPI + OpenMP | 3 proc × 4 hilos (12) | **17,528 KB** | **17.12 MB** | 51.11 ms | 217.31 ms | 13.1056 km |

### Conclusiones de Huella de Memoria:
1. **Algoritmo Secuencial ($T_1$):**
   La versión secuencial requiere únicamente **3.96 MB** de memoria física residente. Esto se debe a que la estructura `DistanceMatrix` es linealizada y compacta en memoria contigua ($O(N^2)$ con $N=16$, menos de 2 KB), y el generador `std::mt19937_64` consume 2.5 KB de estado interno.
2. **Algoritmo OpenMP:**
   El incremento de memoria con 4 hilos es mínimo (+296 KB, alcanzando **4.25 MB**), correspondiendo a la pila privada (*stack*) asignada a cada hilo (`OMP_STACKSIZE`) y a los generadores pseudoaleatorios locales.
3. **Algoritmo MPI y Híbrido:**
   Las versiones distribuidas alcanzan una huella de **16.5 MB - 17.1 MB** en el proceso coordinador. Este incremento respecto al secuencial proviene de:
   - Inicialización del runtime de OpenMPI (`libmpi.so`).
   - Sockets de red interna y conexiones SSH entre `master`, `worker1` y `worker2`.
   - Búferes de serialización para `MPI_Bcast`, `MPI_Send` y `MPI_Recv`.
   Aún con dicho overhead, 17.1 MB representa una huella extremadamente ligera y apta para clústeres embebidos o de laboratorio.

---

## 5. Resumen de Evidencias Guardadas

Las salidas crudas de las pruebas de memoria se encuentran almacenadas y versionadas en:
- `resultados/evidencias_hito2/reporte_memoria_raw.txt`
