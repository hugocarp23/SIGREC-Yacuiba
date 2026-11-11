# PREGUNTAS TÉCNICAS DEL DOCENTE Y RESPUESTAS DEFENDIBLES
## TEL-420 SISTEMAS PARALELOS · ING. ELIAS CASSAL BALDIVIEZO
### PROYECTO SIGREC — UAJMS

---

### 1. ¿Por qué se utiliza el modelo VRP y no simplemente TSP (Problema del Viajante)?
**Respuesta Técnica:**
> *"El TSP asume un único agente con capacidad infinita que visita todos los puntos y regresa al origen. En la realidad municipal de Yacuiba, un solo camión no puede recolectar las toneladas de residuos de toda la ciudad debido al límite físico de compactación (5,000 kg). Por ello es imprescindible utilizar el **Problema de Ruteo de Vehículos con Capacidad (CVRP)**, que generaliza al TSP particionando el conjunto de clientes entre múltiples vehículos con restricciones de capacidad independientes, manteniendo la conservación de flujo desde y hacia el depósito central de Maestranza."*

---

### 2. ¿Qué diferencia conceptual y técnica existe entre OpenMP y MPI?
**Respuesta Técnica:**
> *"La diferencia fundamental radica en el **modelo de memoria y comunicación**:*
> *• **OpenMP** opera bajo el paradigma de **Memoria Compartida**. Todos los hilos residen en el mismo espacio de direcciones del sistema operativo (un solo proceso). La comunicación entre hilos se realiza de forma implícita leyendo y escribiendo en la memoria RAM compartida, requiriendo directivas como `#pragma omp critical` o `atomic` para evitar condiciones de carrera.*
> *• **MPI (Message Passing Interface)** opera bajo el paradigma de **Memoria Distribuida**. Cada proceso posee un espacio de memoria completamente privado y aislado (pueden ejecutarse en diferentes computadoras o contenedores). La comunicación es siempre explícita a través del envío y recepción de paquetes de red mediante llamadas como `MPI_Send`, `MPI_Recv`, `MPI_Scatter` o `MPI_Reduce`.*
> *En SIGREC utilizamos OpenMP para paralelizar dentro de los núcleos de cada procesador y MPI para distribuir la carga entre los 3 nodos del clúster."*

---

### 3. ¿Qué arquitectura de la taxonomía de Flynn representa nuestro sistema y por qué?
**Respuesta Técnica:**
> *"Representa una arquitectura **MIMD (Multiple Instruction stream, Multiple Data stream)**.*
> *Es MIMD porque cada hilo en OpenMP y cada proceso en OpenMPI ejecuta flujos de instrucciones asíncronos e independientes sobre conjuntos de datos distintos (diferentes secuencias de candidatos generadas con semillas independientes), a diferencia de SIMD (como las instrucciones vectoriales AVX o GPUs) donde todos los núcleos ejecutan la misma instrucción al unísono en sincronía de reloj."*

---

### 4. ¿Por qué es adecuado el modelo MIMD para este problema de optimización?
**Respuesta Técnica:**
> *"Porque el algoritmo de optimización heurística con búsqueda local 2-opt presenta **bifurcaciones y tiempos de convergencia no homogéneos**. Cada trayectoria estocástica explora un vecindario con distinta cantidad de pasos antes de alcanzar un mínimo local. Una arquitectura SIMD sufriría de divergencia de hilos (bloqueo por el camino más largo). MIMD permite que cada procesador opere a su propio ritmo sin esperas activas innecesarias."*

---

### 5. ¿Cómo se distribuyen los candidatos entre los procesos y cómo se evita la duplicidad?
**Respuesta Técnica:**
> *"La distribución se realiza particionando el espacio de iteraciones $I$ entre los $P$ procesos: cada proceso recibe un bloque de tamaño $I/P$.*
> *Para evitar que dos procesos exploren las mismas soluciones, empleamos **generadores pseudoaleatorios `std::mt19937_64` con semillas deterministas ortogonales**:*
> $$\text{Semilla}_{\text{proceso}} = \text{Semilla Base} + \text{Rank} \times 104729 + 1$$
> *Al ser $104729$ un número primo grande, las secuencias pseudoaleatorias de cada proceso son estadísticamente independientes, garantizando la exploración de regiones disjuntas del espacio de búsqueda sin repetir evaluaciones."*

---

### 6. ¿Cómo se evita una condición de carrera (Race Condition) en la versión OpenMP?
**Respuesta Técnica:**
> *"Se evita mediante **aislamiento de memoria privada y reducción crítica**.*
> *Dentro de la región `#pragma omp parallel`:*
> *1. Cada hilo instancia variables privadas: su propio generador PRNG, su contador de evaluaciones y su objeto `thread_best`.*
> *2. Durante el bucle `#pragma omp for schedule(dynamic, 16)`, los hilos leen la matriz de distancias (que es de solo lectura y libre de carreras).*
> *3. Únicamente cuando un hilo finaliza su lote y desea actualizar la mejor solución global, entra a la directiva `#pragma omp critical (vrp_global_best_update)`.*
> *Esto garantiza exclusión mutua estricta sin contención excesiva, ya que el bloqueo crítico ocurre únicamente al mejorar la cota superior."*

---

### 7. ¿Qué ocurre si un vehículo supera su capacidad nominal y cómo se maneja?
**Respuesta Técnica:**
> *"El sistema implementa dos mecanismos de defensa:*
> *1. **Fase Constructiva:** El generador estocástico rechaza cualquier cliente cuya demanda $q_i$ sumada a la carga acumulada exceda $Q_k$. Si no caben más clientes, el camión cierra su recorrido regresando al depósito y se despacha la siguiente unidad.*
> *2. **Validador Formal (`SolutionValidator`):** Tras la optimización, se ejecuta una verificación formal independiente en C++ y Python. Si por error numérico una ruta excediera la capacidad en más de una tolerancia $\epsilon = 10^{-4}$ kg, la solución es clasificada automáticamente como `INFEASIBLE` y no se asigna al usuario."*

---

### 8. ¿Cómo se calcula el Speedup y qué representa físicamente?
**Respuesta Técnica:**
> *"El Speedup se define como:*
> $$S(p) = \frac{T_1}{T_p}$$
> *donde $T_1$ es el tiempo medido del algoritmo secuencial puro (ejecutado con un solo hilo y sin sobrecargas de sincronización), y $T_p$ es el tiempo del mismo algoritmo ejecutado con $p$ procesadores.*
> *Físicamente representa el factor de aceleración: por ejemplo, un Speedup de $3.5\times$ indica que el cálculo es tres veces y media más rápido que en la máquina monohilo."*

---

### 9. ¿Por qué la Eficiencia paralela puede disminuir al aumentar el número de núcleos?
**Respuesta Técnica:**
> *"La Eficiencia $E(p) = S(p)/p$ disminuye por cuatro factores físicos ineludibles:*
> *1. **Sobrecarga de Sincronización:** Costo temporal de crear hilos (`pthread_create`), distribuir tareas dinámicas y la contención en secciones críticas.*
> *2. **Latencia de Comunicación (Modelo LogP):** En MPI, el empaquetado de secuencias y el retardo en la pila de red TCP.*
> *3. **Cuello de Botella Secuencial (Ley de Amdahl):** La fracción del código que no se puede paralelizar (inicialización de matriz de distancias, I/O JSON y recolección final).*
> *4. **Contención de Memoria (Memory Wall):** Competencia de los núcleos por el ancho de banda del canal de memoria RAM al acceder a las matrices."*

---

### 10. ¿Qué representa la Ley de Amdahl y cuál es su implicación en SIGREC?
**Respuesta Técnica:**
> *"La Ley de Amdahl establece el límite máximo teórico de aceleración con una carga fija:*
> $$S(p) = \frac{1}{(1-f) + \frac{f}{p}}$$
> *Si la fracción paralelizable es $f = 0.92$ (el $92\%$ del tiempo se pasa en la evaluación de candidatos y 2-opt), incluso con infinitos procesadores el speedup jamás podrá superar:*
> $$S_{\max} = \frac{1}{1 - 0.92} = 12.5\times$$
> *Esto nos enseña que para seguir escalando debemos minimizar la fracción secuencial de lectura y serialización."*

---

### 11. ¿Cuál es el cuello de botella de la comunicación en MPI y cómo se mitiga?
**Respuesta Técnica:**
> *"El cuello de botella en MPI es la **latencia de transmisión y el tiempo de serialización** de estructuras de datos no contiguas.*
> *Lo mitigamos mediante una estrategia de **granularidad gruesa (coarse-grained parallelism)**:*
> *En lugar de comunicar cada paso elemental o cada intercambio 2-opt, cada proceso ejecuta su lote de miles de iteraciones de forma completamente aislada. La comunicación de red ocurre **una sola vez al final del cálculo**, donde solo se transmiten los metadatos y la ruta de costo mínimo ganadora empaquetada en un arreglo contiguo de enteros (`MPI_INT`), minimizando el producto $L \times o$ del modelo LogP."*

---

### 12. ¿Por qué utilizar una arquitectura Híbrida (MPI + OpenMP)?
**Respuesta Técnica:**
> *"Porque se adapta a la topología de hardware de los supercomputadores modernos y clústeres de servidores (computadoras multicore interconectadas en red).*
> *Si usáramos solo MPI con muchos procesos en una misma máquina física, desperdiciaríamos memoria duplicando la matriz de distancias en cada proceso y saturaríamos la interfaz de red interna de bucle local. Con el enfoque Híbrido:*
> *• **MPI** distribuye el cómputo a nivel de nodo o contenedor, superando la limitación de memoria de una sola máquina.*
> *• **OpenMP** explota la memoria compartida local dentro de cada nodo sin sobrecarga de red.*
> *Esto proporciona el mayor rendimiento absoluto ($4.76\times$ de speedup)."*

---

### 13. ¿Cómo se demuestra que una ruta calculada es factible y no tiene cruces o subciclos?
**Respuesta Técnica:**
> *"Se demuestra mediante dos verificaciones:*
> *1. **Topológica:** La formulación de subciclos asegura que toda secuencia comience en $0$ (depósito), encadene $k$ paradas conectadas y termine en $0$. La búsqueda local 2-opt calcula la ganancia geométrica de aristas cruzadas; si dos segmentos $(i, i+1)$ y $(j, j+1)$ se intersectan, la distancia ortodrómica invertida reduce el costo total, eliminando el cruce.*
> *2. **Conjuntista:** Se comprueba que la unión de conjuntos de paradas de todos los vehículos $\bigcup \text{secuencia}_k = V'$ y su intersección $\bigcap \text{secuencia}_k = \emptyset$, certificando que cada contenedor de residuos fue visitado una y solo una vez."*
