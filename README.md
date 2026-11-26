# SIGREC – Optimización Paralela y Distribuida de Rutas para la Recolección de Residuos Sólidos en Yacuiba

**Asignatura:** TEL-420 · Sistemas Paralelos
**Carrera:** Ingeniería Informática / Telecomunicaciones
**Universidad:** Universidad Autónoma Juan Misael Saracho (UAJMS)
**Entorno de Laboratorio:** Estación Dell OptiPlex 7010 (Clúster virtualizado de 3 nodos en Docker)
**Hito 2:** Auditoría, Corrección y Validación Integral

---

## 1. Descripción del Proyecto

**SIGREC** es un sistema de cómputo de alto rendimiento y optimización logística diseñado para resolver el **Problema de Ruteo de Vehículos con Restricciones de Capacidad (CVRP - Capacitated Vehicle Routing Problem)**, aplicado a la gestión municipal de recolección de residuos sólidos en la ciudad de Yacuiba (Región Autónoma del Gran Chaco, Bolivia).

El sistema implementa cuatro arquitecturas de cómputo comparativas en **C++17**:
1. **Secuencial ($T_1$):** Versión monohilo de referencia.
2. **OpenMP:** Paralelización en memoria compartida multi-hilo.
3. **OpenMPI:** Paralelización en memoria distribuida sobre un clúster de tres nodos.
4. **Híbrida (MPI + OpenMP):** Paralelización multinivel combinando procesos entre nodos e hilos locales por procesador.

---

## 2. Problema Regional

La recolección de residuos en Yacuiba enfrenta desafíos operativos debido a la dispersión de puntos de generación (mercados, hospitales, centros educativos y barrios periféricos como San José, San Pedro, Palmarcito y Los Lapachos), la capacidad limitada de la flota de camiones recolectores de Maestranza y los altos costos de combustible por recorridos redundantes.

La optimización de rutas mediante algoritmos paralelos permite evaluar millones de configuraciones factibles en milisegundos, minimizando los kilómetros recorridos y las emisiones contaminantes.

---

## 3. Objetivo

Implementar, auditar y validar una plataforma de cómputo paralelo y distribuido basada en contenedores Docker (tres nodos: `master`, `worker1`, `worker2`), que ejecute de forma robusta y con correctitud matemática demostrada los algoritmos de resolución del VRP en sus variantes secuencial, OpenMP, OpenMPI e híbrida, obteniendo métricas reales de aceleración (*speedup*), eficiencia y huella de memoria.

---

## 4. Modelo Matemático VRP

El problema se formula formalmente como un Grafo Completo Dirigido $G = (V, A)$, donde el conjunto de vértices es $V = \{0, 1, \dots, n\}$, siendo el vértice $0$ el **Depósito Municipal de Maestranza Yacuiba** y $V' = \{1, \dots, n\}$ los puntos de recolección con demanda asociada $q_i > 0$. La flota está compuesta por $K$ camiones con capacidades nominales $Q_k$.

### Función Objetivo:
Minimizar la distancia total recorrida por todos los camiones:

$$\min Z = \sum_{k \in K} \sum_{i \in V} \sum_{j \in V} d_{ij} \cdot x_{ijk}$$

Donde $d_{ij}$ representa la distancia Haversine o geodésica entre los puntos $i$ y $j$, y $x_{ijk} \in \{0, 1\}$ es la variable binaria de decisión que indica si el vehículo $k$ viaja directamente del punto $i$ al punto $j$.

### Restricciones Principales:
1. **Visita Única:** Cada punto de recolección debe ser visitado exactamente una vez por un único camión:
   $$\sum_{k \in K} \sum_{j \in V, j \neq i} x_{ijk} = 1, \quad \forall i \in V'$$
2. **Conservación de Flujo:** Si un camión llega a un punto, debe salir de él:
   $$\sum_{i \in V, i \neq p} x_{ipk} - \sum_{j \in V, j \neq p} x_{pjk} = 0, \quad \forall p \in V', \forall k \in K$$
3. **Restricción de Capacidad:** La carga acumulada en cualquier ruta no puede exceder la capacidad del camión:
   $$\sum_{i \in V'} q_i \sum_{j \in V} x_{ijk} \le Q_k, \quad \forall k \in K$$
4. **Circuito Cerrado al Depósito:** Toda ruta activa debe originarse y concluir en el depósito central:
   $$\sum_{j \in V'} x_{0jk} \le 1, \quad \sum_{i \in V'} x_{i0k} \le 1, \quad \forall k \in K$$
5. **Eliminación de Subciclos:** Se impide la existencia de ciclos desconectados del depósito mediante formulación MTZ.

> [!NOTE]
> **Aclaración sobre la Heurística:** Al ser el VRP un problema computacionalmente NP-hard, el motor de SIGREC emplea una metaheurística estocástica constructiva Multi-Start con búsqueda local 2-opt. Garantiza el cumplimiento irrestricto de todas las restricciones de factibilidad, sin afirmar optimalidad global absoluta.

---

## 5. Arquitectura del Clúster

El entorno distribuido está compuesto por tres nodos virtualizados mediante Docker Compose conectados a una red interna bridge:

```
                  ┌────────────────────────┐
                  │      Host Anfitrión     │
                  │   Dell OptiPlex 7010   │
                  └───────────┬────────────┘
                              │
               Red Bridge Docker: sigrec_net (172.29.0.0/16)
                              │
       ┌──────────────────────┼──────────────────────┐
       │                      │                      │
┌──────▼────────┐      ┌──────▼────────┐      ┌──────▼────────┐
│ sigrec_master │      │ sigrec_worker1│      │ sigrec_worker2│
│  172.29.0.10  │      │  172.29.0.11  │      │  172.29.0.12  │
│ Puerto: 2222  │      │ Puerto: 2223  │      │ Puerto: 2224  │
│ (Coordinador) │      │  (Cómputo 1)  │      │  (Cómputo 2)  │
└───────────────┘      └───────────────┘      └───────────────┘
```

- **Master (`sigrec_master`):** Carga los datos de la instancia, coordina la ejecución mediante OpenMPI, ejecuta tareas locales y recolecta las soluciones ganadoras.
- **Worker 1 (`sigrec_worker1`) y Worker 2 (`sigrec_worker2`):** Nodos dedicados al procesamiento de lotes paralelos de candidatos VRP.

---

## 6. Tecnologías Utilizadas

- **Lenguaje:** C++17 (estándar ISO/IEC 14882:2017).
- **Compilador:** GCC / G++ 13.3.0 (`-O3 -Wall -Wextra`).
- **Sistema Base:** Ubuntu 24.04 / 22.04 LTS.
- **Gestor de Compilación:** CMake 3.16+.
- **Paralelismo de Memoria Compartida:** OpenMP v4.5/5.0.
- **Cómputo Distribuido:** OpenMPI 4.1.2+.
- **Virtualización:** Docker 29.x y Docker Compose v5.x.
- **Pruebas y Automatización:** Python 3 (módulo nativo `unittest`) y Bash scripting.

---

## 7. Estructura del Repositorio

```
proyecto/
├── docker-compose.cluster.yml     # Archivo oficial de arranque del clúster de 3 nodos
├── docker-compose.yml             # Despliegue completo con backend y frontend
├── .gitignore                     # Reglas de seguridad y exclusión
├── README.md                      # Manual técnico de usuario y documentación integral
│
├── src/                           # Código fuente en C++17
│   ├── CMakeLists.txt             # Script de construcción CMake
│   ├── common/                    # Librería común de soporte VRP
│   │   ├── model.hpp              # Estructuras de datos (Depot, Point, Vehicle, Route, Solution)
│   │   ├── distance.hpp/.cpp      # Cálculo de distancias Haversine y matriz simétrica
│   │   ├── validation.hpp/.cpp    # Validador formal de invariantes matemáticos
│   │   ├── vrp_core.hpp/.cpp      # Núcleo metaheurístico multi-start y 2-opt
│   │   └── json_io.hpp/.cpp       # Serialización y deserialización JSON
│   ├── sequential/                # Algoritmo Secuencial (T1 de referencia)
│   └── parallel/
│       ├── openmp/                # Versión multi-hilo OpenMP
│       ├── mpi/                   # Versión distribuida OpenMPI
│       └── hybrid/                # Versión híbrida MPI + OpenMP
│
├── infrastructure/                # Configuración de clúster y red
│   ├── Dockerfile.cluster         # Definición de contenedor nodo clúster
│   ├── config/
│   │   ├── hosts                  # Resolución IP fija (172.29.0.0/16)
│   │   └── mpi_hostfile           # Asignación de slots por nodo
│   └── ssh/                       # Claves SSH internas dedicadas al clúster
│
├── data/                          # Instancias y datos de recolección
│   ├── demo_instance.json         # Instancia JSON para validación en Yacuiba
│   ├── puntos_yacuiba_simulados.csv # Coordenadas y demandas simuladas
│   ├── input/                     # Instancias de entrada
│   └── synthetic/                 # Datos sintéticos documentados
│
├── scripts/                       # Scripts de automatización y validación
│   ├── test_connectivity.sh       # Verificación de red y SSH entre los 3 nodos
│   ├── medir_memoria.sh           # Medición empírica de memoria y CPU
│   └── validar_hito2.sh           # Batería integral de 20 pasos de validación del Hito 2
│
├── tests/                         # Pruebas y smoke tests
│   ├── smoke_test_openmp.cpp      # Smoke test OpenMP
│   ├── smoke_test_mpi.cpp         # Smoke test OpenMPI distribuido
│   └── test_mathematical_invariants.py # Batería de invariantes matemáticos
│
├── docs/                          # Documentación formal de auditoría
│   ├── auditoria_hito2.md         # Matriz de cumplimiento y evidencias
│   └── medicion_memoria_inicial.md # Informe empírico de memoria y CPU
│
└── resultados/
    └── evidencias_hito2/          # Salidas reales de ejecución de pruebas
```

---

## 8. Requisitos Previos

- Sistema Operativo Linux (Ubuntu 20.04+, Debian 11+, Fedora o compatible).
- Docker Engine instalado y activo (`docker --version`).
- Docker Compose plugin instalado (`docker compose version`).
- Usuario con privilegios para interactuar con el socket Docker (`sudo usermod -aG docker $USER`).

---

## 9. Instalación

Clonar el repositorio y ubicarse en el directorio raíz del proyecto:
```bash
cd /home/firnt/proyecto
```

Asegurar los permisos de ejecución en los scripts de control y llaves SSH:
```bash
chmod +x scripts/*.sh infrastructure/scripts/*.sh
chmod 600 infrastructure/ssh/id_rsa
chmod 644 infrastructure/ssh/id_rsa.pub infrastructure/ssh/authorized_keys
```

---

## 10. Arranque del Clúster

Para compilar y levantar los tres nodos del clúster (`master`, `worker1`, `worker2`) en segundo plano, ejecute el **comando oficial**:

```bash
docker compose -f docker-compose.cluster.yml up -d --build
```

Para comprobar que los tres contenedores estén en estado activo:
```bash
docker compose -f docker-compose.cluster.yml ps
```

---

## 11. Prueba de Conectividad

Verifique el estado de los contenedores, la resolución de nombres DNS, la conectividad ICMP y el acceso SSH sin contraseña:

```bash
./scripts/test_connectivity.sh
```

Salida esperada:
```
[OK] MASTER ACTIVO
[OK] WORKER1 ACTIVO
[OK] WORKER2 ACTIVO
[OK] RESOLUCIÓN DE NOMBRES
[OK] CONECTIVIDAD INTERNA
[OK] SSH SIN CONTRASEÑA
```

---

## 12. Configuración SSH

La comunicación entre nodos utiliza un par de claves RSA de 2048 bits dedicadas estrictamente al entorno del clúster de laboratorio (`infrastructure/ssh/`).
- El servicio SSH escucha en el puerto 22 de cada contenedor (mapeado a 2222, 2223 y 2224 en el host).
- La configuración interna `/etc/ssh/ssh_config` desactiva la comprobación estricta de host (`StrictHostKeyChecking no`), permitiendo la conexión automática y desatendida entre Master y Workers.

Para probar la conexión manual desde el Master hacia los Workers:
```bash
docker exec -it sigrec_master ssh worker1 hostname
docker exec -it sigrec_master ssh worker2 hostname
```

---

## 13. Compilación Secuencial ($T_1$)

La compilación se gestiona mediante CMake dentro del volumen compartido `/workspace/build`:

```bash
docker exec sigrec_master bash -c "cd /workspace/build && cmake -DCMAKE_BUILD_TYPE=Release /workspace/src && make vrp_sequential"
```

Ejecución del algoritmo secuencial:
```bash
docker exec sigrec_master /workspace/build/vrp_sequential --input /workspace/data/demo_instance.json
```

---

## 14. Ejecución OpenMP

Compilación del objetivo OpenMP:
```bash
docker exec sigrec_master bash -c "cd /workspace/build && make vrp_openmp"
```

Ejecución especificando el número de hilos mediante variable de entorno:
```bash
docker exec -e OMP_NUM_THREADS=4 sigrec_master /workspace/build/vrp_openmp --input /workspace/data/demo_instance.json
```

---

## 15. Ejecución MPI Distribuida

Compilación del objetivo distribuido:
```bash
docker exec sigrec_master bash -c "cd /workspace/build && make vrp_mpi"
```

Ejecución distribuyendo un proceso por nodo en los tres contenedores del clúster:
```bash
docker exec sigrec_master bash -c "mpirun --allow-run-as-root --host master:1,worker1:1,worker2:1 -n 3 /workspace/build/vrp_mpi --input /workspace/data/demo_instance.json"
```

---

## 16. Ejecución Híbrida (MPI + OpenMP)

Compilación del objetivo híbrido:
```bash
docker exec sigrec_master bash -c "cd /workspace/build && make vrp_hybrid"
```

Ejecución distribuyendo 3 procesos MPI (1 por contenedor) y 4 hilos OpenMP por proceso (total 12 unidades de cómputo concurrentes):
```bash
docker exec sigrec_master bash -c "mpirun --allow-run-as-root -x OMP_NUM_THREADS=4 --host master:1,worker1:1,worker2:1 -n 3 /workspace/build/vrp_hybrid --input /workspace/data/demo_instance.json"
```

---

## 17. Pruebas de Correctitud Matemática

Para ejecutar la suite de comprobación rigurosa de los 8 invariantes matemáticos del VRP:
```bash
python3 tests/test_mathematical_invariants.py
```

La suite valida automáticamente:
1. Ningún punto de recolección se visita más de una vez.
2. Todos los puntos activos obligatorios son atendidos.
3. Ningún vehículo excede su capacidad nominal en kg.
4. Todas las rutas inician en el depósito municipal.
5. Todas las rutas concluyen en el depósito municipal.
6. La distancia total reportada coincide exactamente con la sumatoria de arcos individuales.
7. Las rutas son factibles y satisfacen el balance de flujo.
8. Las versiones paralelas (OpenMP, MPI e Híbrida) conservan idéntica factibilidad y restricciones.

---

## 18. Medición de Memoria Inicial

Para registrar la huella de memoria del host, el consumo de cada contenedor y el Resident Set Size (RSS) de cada variante algorítmica:
```bash
./scripts/medir_memoria.sh
```

El informe técnico detallado se encuentra documentado en:
`docs/medicion_memoria_inicial.md`

---

## 19. Solución de Errores Frecuentes

### A. Conflicto de Subred IP (`Pool overlaps with other one on this address space`)
- **Causa:** La subred `172.28.0.0/16` ya está ocupada por otra red en Docker.
- **Solución:** SIGREC utiliza la subred `172.29.0.0/16`. Si fuera necesario modificarla, edite `docker-compose.cluster.yml` y `infrastructure/config/hosts`.

### B. Error al ejecutar OpenMPI como root (`OMPI_ALLOW_RUN_AS_ROOT`)
- **Causa:** OpenMPI por defecto previene la ejecución con usuario `root`.
- **Solución:** Las variables `OMPI_ALLOW_RUN_AS_ROOT=1` y `OMPI_ALLOW_RUN_AS_ROOT_CONFIRM=1` están configuradas en `Dockerfile.cluster`. Al invocar `mpirun`, agregue la bandera `--allow-run-as-root`.

### C. Error `cannot find executable` en Workers remotos
- **Causa:** El ejecutable se compiló en una ruta local al contenedor que no forma parte del volumen compartido.
- **Solución:** Compile siempre en `/workspace/build`, directorio montado en todos los nodos en la misma ruta absoluta.

---

## 20. Batería de Validación Integral (Comando Único)

Para auditar y validar automáticamente los 20 requisitos del Hito 2 en una sola corrida:

```bash
./scripts/validar_hito2.sh
```

El script finalizará mostrando claramente:
```
======================================================================
  RESULTADO FINAL DE LA VALIDACIÓN INTEGRAL: APROBADO
  TODOS LOS REQUISITOS DEL HITO 2 HAN SIDO SATISFECHOS Y VERIFICADOS
======================================================================
```
Las evidencias correspondientes se archivan en `resultados/evidencias_hito2/`.

---

## 21. Requerimientos Avanzados de Operación Logística (Prompt Maestro Definitivo)

### A. Diferenciación Geográfica: Garaje Maestranza vs. Relleno Sanitario
- **Garaje / Depósito de Camiones (`tipo: garaje`):** Ubicado en la zona urbana de Maestranza Municipal (`lat: -21.9615, lon: -63.6784`). Punto oficial de salida al iniciar la jornada y de retorno final para estacionamiento y custodia de la flota.
- **Relleno Sanitario / Disposición Final (`tipo: relleno_sanitario`):** Ubicado en las afueras de Yacuiba (`lat: -21.9777, lon: -63.6386`). Destino exclusivo de descarga y vaciado de tolva de residuos con un tiempo estándar de descarga de 15 minutos por viaje.

### B. Múltiples Viajes (Multi-Trip CVRP) y Descargas Registradas
Cuando la carga acumulada de un camión alcanza su capacidad máxima nominal, el sistema programa automáticamente el desvío hacia el Relleno Sanitario Municipal, registra el peso descargado, la hora estimada y el tiempo de vaciado, reinicia la capacidad disponible a cero y continúa con los puntos pendientes antes de retornar a Maestranza.

### C. Modelo de Combustible y Costos Operativos
- **Consumo de Diésel:** $C_v = d \cdot c_{\text{base}} \cdot \left(1 + 0.20 \cdot \frac{L}{Q}\right)$ litros, donde $d$ es la distancia recorrida, $c_{\text{base}} = 0.35$ L/km y $L/Q$ es el factor de carga transportada.
- **Costo Operativo en Bolivianos:** $\text{Costo Total} = (C_v \cdot 3.74\text{ Bs/L}) + (d \cdot 2.50\text{ Bs/km})$.
- **Ahorro Estimado:** Comparativa contra la ruta secuencial sin optimización, registrando un ahorro operativo promedio de entre 25% y 35% en kilómetros y combustible.

### D. Módulo de Incidencias y Reoptimización Dinámica
Permite responder en tiempo real ante eventos imprevistos:
1. **Avería mecánica de camión:** Inhabilita el vehículo y reasigna automáticamente sus puntos pendientes a la flota disponible recalculando la jornada.
2. **Calle o tramo bloqueado / Punto inaccesible:** Reubica o suspende temporalmente el servicio en el punto afectado.
3. **Cierre temporal del Relleno Sanitario:** Suspende las descargas hacia ese destino y alerta al despachador.

### E. Módulo de Clasificación y Aprovechamiento de Residuos
Genera analíticas de economía circular municipal:
- Desglose por 6 fracciones: *Orgánicos (50%), Plásticos (20%), Papel/Cartón (12%), Vidrio (8%), Metales (5%), Otros (5%)*.
- Estimación de material potencialmente recuperable (compostaje y reciclaje) vs. disposición final en relleno.
- Ranking de barrios críticos por volumen y densidad de generación.

### F. Separación entre Operación Cotidiana y Benchmarking Académico
- **Operación Municipal:** Un único botón central **«INICIAR OPTIMIZACIÓN»** que ejecuta la mejor configuración paralela del clúster con resolución factible garantizada y desglose logístico completo.
- **Benchmarking Académico:** Sección especializada para medir rigurosamente tiempos de cómputo, evaluaciones por segundo, aceleración (*Speedup*), eficiencia y consumo de memoria entre las 4 modalidades (*Secuencial, OpenMP, MPI e Híbrido*).
