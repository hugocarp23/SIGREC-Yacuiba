# GUÍA DE DEMOSTRACIÓN EN VIVO (PASO A PASO)
## TEL-420 SISTEMAS PARALELOS · EVALUACIÓN FINAL SIGREC

---

## 1. Preparación Previa al Examen
1. Asegurarse de tener el repositorio clonado en el entorno de evaluación (Ubuntu o Windows):
   ```bash
   cd d:\proyecto   # (o /workspace en Linux)
   ```
2. Iniciar los servicios del sistema:
   ```bash
   # En Windows:
   .\scripts\start.bat

   # En Linux / Clúster Docker:
   ./scripts/start.sh
   ```
3. Abrir en el navegador web:
   - **Frontend SIGREC:** `http://localhost:5173`
   - **Documentación OpenAPI (Swagger):** `http://localhost:8000/docs`

---

## 2. Demostración en Terminal (Hito 2 y Motor C++)

Ejecutar el script maestro de diagnóstico y auditoría de Hito 2:
```bash
./scripts/demo_hito2.sh
```

**Puntos a explicar al docente durante la salida del terminal:**
1. **Recursos del Host:** Mostrar la salida de `lscpu` y `free -h`, demostrando que los núcleos y memoria se ajustan al hardware físico real.
2. **Nodos del Clúster:** Mostrar los 3 contenedores activos (`sigrec_master`, `sigrec_worker1`, `sigrec_worker2`) en `docker compose ps`.
3. **Conectividad y SSH Passwordless:** Señalar el mensaje `OK` en los pings y en las conexiones SSH sin contraseña entre los 3 nodos.
4. **Ejecución C++:** Mostrar que se ejecuta el binario Secuencial, OpenMP (4 hilos) y OpenMPI (3 nodos), observando la disminución del tiempo de cómputo y el reporte del estatus `FEASIBLE`.

---

## 3. Demostración de la Plataforma Web en Vivo

### Paso 1: Autenticación Segura
- Mostrar pantalla de login en `http://localhost:5173`.
- Ingresar con credenciales:
  - **Correo:** `admin@sigrec.uajms.bo`
  - **Contraseña:** `admin123`
- Resaltar que las contraseñas están protegidas mediante hash bcrypt y que se emite un token JWT.

### Paso 2: Dashboard Principal
- Señalar los 4 indicadores reales: Camiones disponibles, Puntos activos, Demanda total en kg y Distancia acumulada.
- Mostrar el widget del Clúster indicando el estado de Master, Worker1 y Worker2.

### Paso 3: Gestión de Puntos de Recolección en Yacuiba
- Entrar a **Puntos de Recojo**.
- Mostrar que cada punto tiene sector (Centro, San Pedro, Barrio Nuevo, etc.), coordenadas reales del polígono urbano de Yacuiba y demanda estimada.
- Resaltar la etiqueta `[SIMULADO]`, explicando que se respeta el rigor académico de no inventar datos oficiales no verificados.
- Presionar el botón **Generar Datos Yacuiba** para demostrar la generación estocástica instantánea.

### Paso 4: Configuración del Depósito Central
- Entrar a **Depósito Maestranza**.
- Mostrar las coordenadas del depósito en Yacuiba (-21.9615, -63.6784) y su marcador rojo en el mapa interactivo.

### Paso 5: Optimización de Rutas en Tiempo Real
- Entrar a **Optimizar Rutas**.
- Explicar la barra de factibilidad: la demanda seleccionada debe ser menor o igual a la capacidad de los camiones.
- Seleccionar método **OpenMP (Memoria Compartida)** con **4 hilos**.
- Configurar 2,000 iteraciones y semilla 42.
- Presionar **Ejecutar Optimización VRP**.
- Observar el resultado en milisegundos:
  - Total distancia calculada (ej. ~41.2 km).
  - Tiempo de cómputo exacto.
  - Asignación de paradas a cada camión (`CAM-01`, `CAM-02`, `CAM-03`).

### Paso 6: Visualización Cartográfica con Leaflet
- Presionar **Ver Rutas en Mapa Geográfico** (o pestaña **Mapa Interactivo**).
- Mostrar las rutas de colores independientes trazadas sobre el mapa de OpenStreetMap en Yacuiba:
  - Verde: Ruta 1
  - Cyan: Ruta 2
  - Naranja: Ruta 3
- Hacer clic en una ruta para mostrar el popup con la distancia del recorrido y la carga acumulada.
- Aislar un camión mediante el selector superior para mostrar su circuito cerrado: Depósito ➔ Paradas ➔ Depósito.

### Paso 7: Benchmarking Comparativo y Exportación
- Entrar a **Benchmarking Paralelo**.
- Explicar brevemente las fórmulas visibles de Speedup $S(p)$ y Eficiencia $E(p)$.
- Presionar **Iniciar Benchmark**.
- Mostrar cómo se actualizan los gráficos de tiempo de ejecución y la curva de Speedup frente a la línea ideal.
- Presionar **Exportar CSV** y abrir el archivo generado para demostrar la reproducibilidad científica de los resultados.
