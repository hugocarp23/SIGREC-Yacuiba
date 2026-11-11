# GUÍA DE DEFENSA TÉCNICA · PROYECTO INTEGRADOR SIGREC
## TEL-420 SISTEMAS PARALELOS · UAJMS

**Docente:** Ing. Elias Cassal Baldiviezo
**Equipo de Estudiantes:**
- Victor Hugo Coronado Segovia
- Renzo Fabio Paniagua Romero
- Sony Anderson Rodriguez

---

## 1. Esquema General de la Defensa (20 Minutos)

La defensa se divide estrictamente en dos bloques pedagógicos de 10 minutos:
1. **Bloque 1 (10 min): Exposición Teórica y Arquitectónica**
   - Contexto del problema regional de recolección en Yacuiba.
   - Formulación matemática del CVRP (función objetivo y 5 restricciones).
   - Taxonomía de Flynn (MIMD) y modelo LogP de comunicación.
   - Paradigmas paralelos: OpenMP (memoria compartida) vs OpenMPI (memoria distribuida) vs Híbrido.
   - Resultados experimentales, Speedup $S(p)$, Eficiencia $E(p)$, y contraste con Leyes de Amdahl y Gustafson.
2. **Bloque 2 (10 min): Demostración en Vivo del Sistema**
   - Verificación de la infraestructura del clúster Docker (3 nodos: Master, Worker1, Worker2).
   - Ejecución del script `./scripts/demo_hito2.sh` comprobando conectividad SSH y OpenMPI.
   - Demostración de la plataforma web SIGREC (FastAPI + React + Leaflet):
     - Autenticación con JWT.
     - Gestión de flota vehicular y puntos de demanda.
     - Ejecución de optimización en vivo comparando Secuencial vs OpenMP vs MPI.
     - Visualización cartográfica de rutas asignadas en el mapa de Yacuiba.
     - Gráficos interactivos de benchmarking y exportación de métricas.

---

## 2. Argumentación Técnica Central del Proyecto

### ¿Por qué la Recolección de Residuos en Yacuiba requiere Computación Paralela?
El problema de ruteo de vehículos con capacidad (CVRP) es **NP-Hard**. Encontrar la solución óptima exacta mediante fuerza bruta o programación lineal entera mixta requeriría evaluar $O(n!)$ combinaciones, lo cual es inabordable para tiempos interactivos de despacho municipal (superior a la edad del universo para $n > 30$).

Mediante una **metaheurística multi-arranque estocástica acoplada con 2-opt**, el espacio de búsqueda se particiona en miles de trayectorias independientes. La computación paralela permite que $p$ unidades de procesamiento exploren simultáneamente distintas regiones del espacio de estados, logrando en milisegundos soluciones de alta calidad con reducción del $15\%$ al $20\%$ en kilómetros recorridos.
