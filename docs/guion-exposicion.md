# GUION DE EXPOSICIÓN ORAL Y DEMOSTRACIÓN (20 MINUTOS)
## TEL-420 SISTEMAS PARALELOS · SIGREC

---

### PARTE 1: EXPOSICIÓN ORAL (10 Minutos)

#### Minuto 0:00 – 1:30 | Introducción y Contexto Regional (Expositor 1: Victor Hugo Coronado)
> *"Buenos días Ing. Elias Cassal y compañeros. Presentamos el proyecto integrador **SIGREC: Sistema Inteligente de Gestión y Optimización Paralela y Distribuida de Rutas para la Recolección de Residuos Sólidos en Yacuiba**.*
> *En Yacuiba, la logística de aseo urbano se enfrenta a recorridos extensos, consumo elevado de combustible y sectores dispersos como San Pedro, Barrio Nuevo, San José y Los Lapachos. El ruteo empírico causa ineficiencias graves. Por ello, modelamos el problema como un CVRP formal, implementado en C++17 nativo con compilación paralela."*

#### Minuto 1:30 – 4:00 | Modelo Matemático CVRP (Expositor 2: Renzo Fabio Paniagua)
> *"El modelo matemático formula un grafo $G=(V,E)$ donde el vértice 0 representa el Depósito de Maestranza. La función objetivo minimiza la suma total de distancias $\min Z = \sum d_{ij} x_{ijk}$.*
> *Garantizamos 5 restricciones inviolables:*
> *1. Visita única: cada punto es visitado una sola vez por un solo camión.*
> *2. Conservación de flujo: los camiones inician y finalizan en Maestranza.*
> *3. Continuidad: lo que entra a una parada intermedia debe salir.*
> *4. Capacidad de carga: la suma de residuos en una ruta no puede superar $Q_k$.*
> *5. Eliminación de subciclos desconectados.*
> *Las distancias se computan en coordenadas esféricas mediante la fórmula de Haversine sobre una matriz precomputada de acceso $O(1)$."*

#### Minuto 4:00 – 7:00 | Arquitectura Paralela y Taxonomía de Flynn (Expositor 3: Sony Anderson Rodriguez)
> *"En la taxonomía de Flynn, nuestro sistema opera bajo la arquitectura **MIMD** (Multiple Instruction, Multiple Data).*
> *Diseñamos tres niveles computacionales:*
> *1. **OpenMP (Memoria Compartida):** Con `#pragma omp parallel for dynamic`, cada hilo evalúa candidatos independientes con generadores de números pseudoaleatorios privados y semillas distintas, consolidando la mejor ruta dentro de una sección crítica sin condiciones de carrera.*
> *2. **OpenMPI (Memoria Distribuida):** Coordinamos un clúster de 3 nodos virtualizados en Docker (Master, Worker1, Worker2) con red bridge y SSH sin contraseña. El Master distribuye lotes, los esclavos computan y devuelven la ruta completa con `MPI_Send/Recv`, y `MPI_Reduce` totaliza evaluaciones.*
> *3. **Híbrido (MPI + OpenMP):** Escalamiento masivo combinando nodos distribuidos y multihilo local."*

#### Minuto 7:00 – 10:00 | Resultados Experimentales y Leyes de Rendimiento (Expositor 1 y 2)
> *"Medimos experimentalmente la aceleración respecto a la referencia monohilo $T_1 = 284.5\text{ ms}$:*
> *• Con 4 hilos OpenMP logramos $T = 81.3\text{ ms}$, alcanzando un **Speedup de 3.50x** y una **Eficiencia del 88%**.*
> *• En la versión distribuida MPI con 3 nodos obtuvimos $T = 108.6\text{ ms}$ ($2.62\text{x}$).*
> *• En configuración Híbrida (3 nodos $\times$ 2 hilos = 6 unidades), el tiempo bajó a $59.8\text{ ms}$, con un **Speedup de 4.76x**.*
> *Al contrastar con la Ley de Amdahl, determinamos una fracción paralelizable experimental $f \approx 0.92$, lo que demuestra el excelente aprovechamiento de la concurrencia."*

---

### PARTE 2: DEMOSTRACIÓN EN VIVO (10 Minutos)

#### Minuto 10:00 – 13:00 | Verificación del Clúster y Scripts de Hito 2
1. Ejecutar en terminal:
   ```bash
   ./scripts/demo_hito2.sh
   ```
2. Mostrar en pantalla la respuesta del clúster:
   - Diagnóstico de CPU y memoria (`lscpu`, `free -h`).
   - Estado de los 3 contenedores (`master`, `worker1`, `worker2`).
   - Ping y conexión SSH passwordless entre nodos.
   - Ejecución del binario secuencial, OpenMP y OpenMPI reportando tiempo y distancia.

#### Minuto 13:00 – 17:00 | Plataforma Web SIGREC en Tiempo Real
1. Abrir navegador en `http://localhost:5173`.
2. Iniciar sesión con `admin@sigrec.uajms.bo` / `admin123`.
3. Navegar a **Dashboard**: mostrar indicadores reales y estado del clúster.
4. Navegar a **Puntos de Recojo**: mostrar los 15 puntos iniciales en Yacuiba (con etiqueta `[SIMULADO]`) y generar 15 adicionales con un clic.
5. Navegar a **Camiones y Flota**: verificar capacidades de 5,000 kg y 3,500 kg.
6. Navegar a **Optimizar Rutas**:
   - Seleccionar método **OpenMP (4 hilos)**.
   - Presionar **Ejecutar Optimización VRP**.
   - Observar cálculo en tiempo real: estatus `FEASIBLE`, tiempo en milisegundos y rutas asignadas.
7. Navegar a **Mapa Interactivo**:
   - Mostrar polilíneas trazadas sobre el mapa real de Yacuiba.
   - Seleccionar un camión individual para aislar su recorrido.
   - Destacar el punto rojo del Depósito Maestranza y los puntos verdes numerados.

#### Minuto 17:00 – 20:00 | Benchmarking en Vivo y Conclusiones
1. Navegar a **Benchmarking Paralelo**:
   - Ejecutar la batería comparativa.
   - Mostrar las barras de tiempo y las curvas de Speedup $S(p)$ vs aceleración lineal ideal.
   - Descargar el archivo CSV exportado.
2. Concluir agradeciendo al docente e invitando a la ronda de preguntas.
