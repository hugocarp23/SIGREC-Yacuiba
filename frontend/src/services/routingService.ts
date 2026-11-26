/**
 * SIGREC - Servicio de Enrutamiento Geográfico por Calles (Street Routing)
 * Utiliza Open Source Routing Machine (OSRM) para trazar rutas precisas siguiendo las calles de Yacuiba.
 * Incluye caché en memoria y fallback automático a trazado directo si la red no está disponible.
 */

// Caché en memoria para evitar llamadas redundantes a la API de enrutamiento
const routeCache = new Map<string, [number, number][]>();

/**
 * Obtiene la geometría detallada que sigue las calles entre una secuencia de coordenadas [lat, lon].
 * @param waypoints Array de coordenadas [[lat, lon], ...]
 * @returns Array de coordenadas detalladas [[lat, lon], ...] que siguen las calles.
 */
export async function getStreetRoute(
  waypoints: [number, number][]
): Promise<{ coordinates: [number, number][]; distanceMeters?: number }> {
  if (!waypoints || waypoints.length < 2) {
    return { coordinates: waypoints || [] };
  }

  // Generar clave de caché con precisión de 5 decimales
  const cacheKey = waypoints
    .map(([lat, lon]) => `${lat.toFixed(5)},${lon.toFixed(5)}`)
    .join(';');

  if (routeCache.has(cacheKey)) {
    return { coordinates: routeCache.get(cacheKey)! };
  }

  try {
    // Si la ruta tiene menos de 25 puntos, resolvemos todo el recorrido en una sola llamada
    if (waypoints.length <= 25) {
      const coordString = waypoints
        .map(([lat, lon]) => `${lon.toFixed(6)},${lat.toFixed(6)}`)
        .join(';');

      const url = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000); // 6s timeout

      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
          const rawCoords: [number, number][] = data.routes[0].geometry.coordinates;
          // OSRM ajusta los puntos a las calles; recuperamos las coordenadas
          // originales para conectar las rutas exactamente con los marcadores.
          const snappedWaypoints: [number, number][] =
            (data.waypoints || []).map((w: any) => [w.location[1], w.location[0]]);

          const distanceMeters = data.routes[0].distance;
          let leafletCoords: [number, number][];

          if (snappedWaypoints.length === waypoints.length && rawCoords.length > 0) {
            leafletCoords = [];
            let cursor = 0;

            for (let i = 0; i < snappedWaypoints.length; i++) {
              const [snapLat, snapLon] = snappedWaypoints[i];
              let nearestIndex = cursor;
              let minDistance = Infinity;

              for (let j = cursor; j < rawCoords.length; j++) {
                const [lon, lat] = rawCoords[j];
                const distance = Math.hypot(lat - snapLat, lon - snapLon);

                if (distance < minDistance) {
                  minDistance = distance;
                  nearestIndex = j;
                }
              }

              // Agregar el tramo de calle hasta el punto ajustado por OSRM.
              for (let j = cursor; j <= nearestIndex; j++) {
                const [lon, lat] = rawCoords[j];
                leafletCoords.push([lat, lon]);
              }

              if (i === 0) {
                // Conectar el inicio de la ruta con el marcador del depósito.
                leafletCoords.unshift(waypoints[0]);
              } else if (i < snappedWaypoints.length - 1) {
                // Conectar cada parada intermedia con su marcador original.
                leafletCoords.push(waypoints[i]);
              } else {
                // Conectar el último punto con el marcador final del depósito.
                leafletCoords.push(waypoints[i]);
              }

              cursor = nearestIndex + 1;
            }
          } else {
            // Compatibilidad si OSRM no devuelve todos los puntos de referencia.
            leafletCoords = rawCoords.map(([lon, lat]) => [lat, lon]);
            leafletCoords = [waypoints[0], ...leafletCoords, waypoints[waypoints.length - 1]];
          }

          routeCache.set(cacheKey, leafletCoords);
          return { coordinates: leafletCoords, distanceMeters };
        }
      }
    } else {
      // Para rutas muy extensas, procesamos por segmentos de pares consecutivos
      const allCoords: [number, number][] = [];
      let totalDistance = 0;

      for (let i = 0; i < waypoints.length - 1; i++) {
        const start = waypoints[i];
        const end = waypoints[i + 1];
        const segRes = await getSegmentRoute(start, end);
        totalDistance += segRes.distanceMeters || 0;

        if (i === 0) {
          allCoords.push(...segRes.coordinates);
        } else {
          // Omitir el primer punto para evitar duplicar el nodo de unión
          allCoords.push(...segRes.coordinates.slice(1));
        }
      }

      if (allCoords.length > 0) {
        routeCache.set(cacheKey, allCoords);
        return { coordinates: allCoords, distanceMeters: totalDistance };
      }
    }
  } catch (error) {
    console.warn('[StreetRouting] Error al consultar OSRM, aplicando fallback directo:', error);
  }

  // Fallback seguro: devolver los waypoints originales (línea directa)
  return { coordinates: waypoints };
}

/**
 * Consulta un segmento específico de dos puntos en OSRM
 */
async function getSegmentRoute(
  start: [number, number],
  end: [number, number]
): Promise<{ coordinates: [number, number][]; distanceMeters?: number }> {
  const url = `https://router.project-osrm.org/route/v1/driving/${start[1].toFixed(6)},${start[0].toFixed(6)};${end[1].toFixed(6)},${end[0].toFixed(6)}?overview=full&geometries=geojson`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
        const rawCoords: [number, number][] = data.routes[0].geometry.coordinates;
        return {
          coordinates: rawCoords.map(([lon, lat]) => [lat, lon]),
          distanceMeters: data.routes[0].distance,
        };
      }
    }
  } catch {}

  return { coordinates: [start, end] };
}

/**
 * Calcula el ángulo de orientación (bearing / heading) entre dos coordenadas geográficas en grados (0 a 360).
 */
export function calculateBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const dLon = toRad(lon2 - lon1);
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);

  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);

  let bearing = toDeg(Math.atan2(y, x));
  bearing = (bearing + 360) % 360; // Normalizar entre 0 y 360
  return bearing;
}

/**
 * Calcula la distancia Haversine en kilómetros entre dos coordenadas
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  if (lat1 === lat2 && lon1 === lon2) return 0;
  const R = 6371.0;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
