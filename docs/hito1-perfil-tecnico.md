# TEL-420 SISTEMAS PARALELOS · PERFIL TÉCNICO DE PROYECTO INTEGRADOR (HITO 1)

**Institución:** Universidad Autónoma Juan Misael Saracho (UAJMS) — Facultad de Ciencias Integradas de Yacuiba
**Carrera:** Ingeniería Informática | **Docente:** Ing. Elias Cassal Baldiviezo
**Equipo:** Victor Hugo Coronado Segovia, Renzo Fabio Paniagua Romero, Sony Anderson Rodriguez
**Proyecto:** **SIGREC** — *Sistema Inteligente de Gestión y Optimización Paralela y Distribuida de Rutas para la Recolección de Residuos Sólidos en Yacuiba, Tarija, Bolivia*

---

### 1. Descripción del Problema Regional en Yacuiba
La gestión integral de residuos sólidos en el municipio fronterizo de Yacuiba (Gran Chaco, Tarija) enfrenta desafíos logísticos críticos en la coordinación de su flota recolectora: recorridos dispersos sin planificación topológica, solapamiento de sectores (Centro, San Pedro, Barrio Nuevo, San José, El Prado, Los Lapachos), consumo excesivo de combustible y desgaste vehicular desproporcionado. La topología urbana y la variabilidad en los volúmenes de generación exigen modelar formalmente la recolección mediante optimización combinatoria. *(Nota de rigor metodológico: Los datos geográficos y volumétricos empleados en esta fase son **sintéticos y delimitados formalmente en Yacuiba**, estructurados para su reemplazo directo por información municipal oficial).*

### 2. Objetivo General y Específicos
**Objetivo General:** Desarrollar un sistema computacional de alto rendimiento que registre puntos de demanda, gestione la flota vehicular, calcule rutas de distancia mínima respetando capacidades estrictas y evalúe experimentalmente la aceleración de cómputo en arquitecturas paralelas y distribuidas.
**Objetivos Específicos:**
1. Formular el grafo municipal de recolección y registrar demandas en kilogramos.
2. Implementar en C++17 el motor de optimización combinatoria CVRP en 4 variantes: Secuencial (T₁), OpenMP (memoria compartida), OpenMPI (memoria distribuida) e Híbrido (MPI + OpenMP).
3. Desplegar un clúster contenerizado de 3 nodos (`master`, `worker1`, `worker2`) bajo Docker Compose con SSH sin contraseña.
4. Desarrollar una plataforma web completa (React, TypeScript, Tailwind, Leaflet, FastAPI, PostgreSQL).
5. Evaluar Speedup $S(p)$, Eficiencia $E(p)$ y contrastar frente a las leyes de Amdahl y Gustafson.

### 3. Modelo Matemático: Problema de Ruteo de Vehículos con Capacidad (CVRP)
Sea el grafo dirigido completo $G = (V, E)$ donde el vértice $0$ denota el **Depósito Municipal / Maestranza** y $V' = \{1, 2, \dots, n\}$ son los puntos de recolección con demanda conocida $q_i > 0$ ($q_0 = 0$). Se dispone de una flota de $m$ camiones $K = \{1, \dots, m\}$ con capacidad nominal $Q_k$. Las distancias $d_{ij}$ corresponden a la métrica ortodrómica de Haversine sobre coordenadas esféricas. La variable de decisión binaria $x_{ijk} \in \{0, 1\}$ indica si el camión $k$ viaja directamente del nodo $i$ al $j$.

$$\text{Minimizar } Z = \sum_{k \in K} \sum_{i \in V} \sum_{j \in V} d_{ij} \, x_{ijk}$$

**Sujeto a las restricciones:**
1. **Visita única por un solo vehículo:** $\sum_{k \in K} \sum_{j \in V, j \ne i} x_{ijk} = 1, \quad \forall i \in V'$
2. **Salida y retorno obligatorio al depósito:** $\sum_{j \in V'} x_{0jk} = \sum_{j \in V'} x_{j0k} \le 1, \quad \forall k \in K$
3. **Conservación de flujo en cada parada:** $\sum_{i \in V, i \ne p} x_{ipk} - \sum_{j \in V, j \ne p} x_{pjk} = 0, \quad \forall p \in V', \forall k \in K$
4. **Capacidad estricta de cada camión:** $\sum_{i \in V'} q_i \left( \sum_{j \in V} x_{ijk} \right) \le Q_k, \quad \forall k \in K$
5. **Eliminación de subciclos:** $\sum_{i, j \in S, i \ne j} x_{ijk} \le |S| - 1, \quad \forall S \subseteq V', |S| \ge 2, \forall k \in K$

### 4. Arquitectura de Clúster e Infraestructura Tecnológica
- **Clúster Docker (3 Nodos Virtuales):** Subred bridge `172.28.0.0/16`. Nodo `master` (172.28.0.10, coordinador de lotes), `worker1` (172.28.0.11), `worker2` (172.28.0.12). Llaves SSH RSA internas sin contraseña y hostfile OpenMPI. Diseñado para ejecutarse en estación de laboratorio Dell OptiPlex 7010 (32 GB RAM).
- **Motor C++:** C++17, GCC/G++, CMake, `#pragma omp parallel for`, `MPI_Scatter/Gather/Send/Recv/Reduce`, búsqueda local 2-Opt intra-ruta e inter-ruta.
- **Backend & Base de Datos:** Python 3.12, FastAPI, SQLAlchemy 2.0, PostgreSQL con fallback dinámico SQLite, autenticación JWT bcrypt.
- **Frontend & Visualización:** React 18, TypeScript, Vite, Tailwind CSS, Leaflet con tiles OpenStreetMap y trazado vectorial de rutas por color.

### 5. Resultados Esperados
Obtener una aceleración significativa ($S(p) > 3.5$ en 4 hilos OpenMP y $> 4.5$ en configuración híbrida 6P), demostrar la reducción de kilómetros recorridos y entregar una solución defendible técnicamente ante el tribunal evaluador.
