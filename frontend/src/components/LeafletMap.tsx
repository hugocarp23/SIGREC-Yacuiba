import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import { Deposito, PuntoRecoleccion, RutaResult } from '../types';
import { getStreetRoute, calculateBearing, haversineDistanceKm } from '../services/routingService';

export interface SimulationState {
  isActive: boolean;
  isPaused: boolean;
  speed: number;
  selectedVehicleId: number | null;
  followCamera: boolean;
}

export interface SimulationProgressData {
  progress: number;
  vehicleCode: string;
  currentLat: number;
  currentLon: number;
  currentLoadKg: number;
  capacityKg: number;
  visitedCount: number;
  totalStops: number;
  currentStatus: string;
  isFinished: boolean;
  speed: number;
}

interface LeafletMapProps {
  depot?: Deposito | null;
  relleno?: Deposito | null;
  points: PuntoRecoleccion[];
  routes?: RutaResult[];
  selectedVehicleId?: number | null;
  height?: string;
  followStreets?: boolean;
  simulation?: SimulationState;
  onSimulationProgress?: (data: SimulationProgressData) => void;
  onSimulationFinish?: () => void;
}

const ROUTE_COLORS = [
  '#10b981', // Emerald
  '#06b6d4', // Cyan
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Violet
  '#3b82f6', // Blue
];

export const LeafletMap: React.FC<LeafletMapProps> = ({
  depot,
  relleno,
  points,
  routes = [],
  selectedVehicleId = null,
  height = '520px',
  followStreets = true,
  simulation,
  onSimulationProgress,
  onSimulationFinish,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const staticLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const simLayerGroupRef = useRef<L.LayerGroup | null>(null);

  // Almacenar las geometrías de las calles calculadas por vehículo
  const [streetGeometries, setStreetGeometries] = useState<Map<number, [number, number][]>>(new Map());
  const [isLoadingStreets, setIsLoadingStreets] = useState<boolean>(false);

  // Referencias para el bucle de animación de la simulación
  const animFrameIdRef = useRef<number | null>(null);
  const truckMarkerRef = useRef<L.Marker | null>(null);
  const simProgressRef = useRef<{
    routeIndex: number;
    eventIndex: number;
    distanceAlong: number;
    lastTime: number;
    visitedPoints: Set<number>;
    currentLoad: number;
    pauseTimerRemaining: number;
    isPausedForPickup: boolean;
    isPausedForDump: boolean;
    lastDumpKg: number;
    pickupPointId: number | null;
  }>({
    routeIndex: 0,
    eventIndex: 0,
    distanceAlong: 0,
    lastTime: 0,
    visitedPoints: new Set(),
    currentLoad: 0,
    pauseTimerRemaining: 0,
    isPausedForPickup: false,
    isPausedForDump: false,
    lastDumpKg: 0,
    pickupPointId: null,
  });

  // 1. Inicializar mapa una sola vez
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const defaultLat = depot?.latitud ?? -21.9615;
      const defaultLon = depot?.longitud ?? -63.6784;

      const map = L.map(mapContainerRef.current, {
        center: [defaultLat, defaultLon],
        zoom: 14,
        zoomControl: true,
      });

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | SIGREC Yacuiba',
        maxZoom: 19,
      }).addTo(map);

      staticLayerGroupRef.current = L.layerGroup().addTo(map);
      simLayerGroupRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
    }

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 2. Calcular geometrías por calles con OSRM cuando cambian rutas o modo callejero
  useEffect(() => {
    let isCancelled = false;

    const resolveStreets = async () => {
      if (!routes || routes.length === 0 || !depot) {
        setStreetGeometries(new Map());
        return;
      }

      setIsLoadingStreets(true);
      const newGeomMap = new Map<number, [number, number][]>();
      const pointMap = new Map<number, PuntoRecoleccion>();
      points.forEach((p) => pointMap.set(p.id, p));

      for (const route of routes) {
        if (!route.secuencia || route.secuencia.length === 0) continue;

        // Construir el recorrido respetando los viajes y las descargas.
        const waypoints: [number, number][] = [[depot.latitud, depot.longitud]];

        const addWaypoint = (coord: [number, number]) => {
          const last = waypoints[waypoints.length - 1];
          if (!last || last[0] !== coord[0] || last[1] !== coord[1]) {
            waypoints.push(coord);
          }
        };

        if (route.viajes && route.viajes.length > 0 && relleno) {
          for (const viaje of route.viajes) {
            for (const ptId of viaje.puntos_visitados) {
              const pt = pointMap.get(ptId);
              if (pt) {
                addWaypoint([pt.latitud, pt.longitud]);
              }
            }

            // Cada viaje termina en el relleno sanitario para descargar.
            addWaypoint([relleno.latitud, relleno.longitud]);
          }
        } else {
          // Compatibilidad con rutas antiguas sin detalle de viajes.
          for (const ptId of route.secuencia) {
            const pt = pointMap.get(ptId);
            if (pt) {
              addWaypoint([pt.latitud, pt.longitud]);
            }
          }

          if (relleno) {
            addWaypoint([relleno.latitud, relleno.longitud]);
          }
        }

        // Después de la última descarga, regresar a Maestranza.
        addWaypoint([depot.latitud, depot.longitud]);

        if (followStreets) {
          try {
            const streetRes = await getStreetRoute(waypoints);
            if (!isCancelled) {
              newGeomMap.set(route.vehiculo_id, streetRes.coordinates);
            }
          } catch {
            if (!isCancelled) {
              newGeomMap.set(route.vehiculo_id, waypoints);
            }
          }
        } else {
          // Línea directa original
          newGeomMap.set(route.vehiculo_id, waypoints);
        }
      }

      if (!isCancelled) {
        setStreetGeometries(newGeomMap);
        setIsLoadingStreets(false);
      }
    };

    resolveStreets();

    return () => {
      isCancelled = true;
    };
  }, [routes, points, depot, relleno, followStreets]);

  // 3. Renderizar marcadores estáticos (depósito, puntos, polilíneas de calles)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const staticGroup = staticLayerGroupRef.current;
    if (!map || !staticGroup) return;

    staticGroup.clearLayers();

    const bounds: L.LatLngTuple[] = [];

    // Marcador del Depósito Municipal Maestranza
    if (depot) {
      const depotPos: L.LatLngTuple = [depot.latitud, depot.longitud];
      bounds.push(depotPos);

      const depotIcon = L.divIcon({
        className: 'custom-depot-marker',
        html: `<div style="width: 32px; height: 32px; background: #dc2626; border: 2.5px solid white; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 14px rgba(220, 38, 38, 0.8); color: white; font-weight: bold; font-size: 13px;">D</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const depotMarker = L.marker(depotPos, { icon: depotIcon }).addTo(staticGroup);
      depotMarker.bindPopup(`
        <div style="font-family: inherit; color: #0f172a; min-width: 200px;">
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
            <span style="font-size: 16px;">📍</span>
            <b style="color: #dc2626; font-size: 13px;">${depot.nombre}</b>
          </div>
          <small style="color: #475569; display: block; margin-bottom: 6px;">${depot.direccion}</small>
          <div style="background: #f1f5f9; padding: 6px 8px; border-radius: 6px; font-size: 11px;">
            <b>Centro de Operaciones y Maestranza</b><br/>
            <span>Punto de salida y retorno obligatorio</span><br/>
            <span style="color: #64748b;">Coord: ${depot.latitud.toFixed(4)}, ${depot.longitud.toFixed(4)}</span>
          </div>
        </div>
      `);
    }

    // Marcador del Relleno Sanitario Municipal (Descarga y Disposición Final)
    if (relleno) {
      const rellenoPos: L.LatLngTuple = [relleno.latitud, relleno.longitud];
      bounds.push(rellenoPos);

      const rellenoIcon = L.divIcon({
        className: 'custom-relleno-marker',
        html: `<div style="width: 32px; height: 32px; background: #d97706; border: 2.5px solid white; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 14px rgba(217, 119, 6, 0.8); color: white; font-weight: bold; font-size: 13px;">R</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const rellenoMarker = L.marker(rellenoPos, { icon: rellenoIcon }).addTo(staticGroup);
      rellenoMarker.bindPopup(`
        <div style="font-family: inherit; color: #0f172a; min-width: 210px;">
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
            <span style="font-size: 16px;">♻️</span>
            <b style="color: #d97706; font-size: 13px;">${relleno.nombre}</b>
          </div>
          <small style="color: #475569; display: block; margin-bottom: 6px;">${relleno.direccion}</small>
          <div style="background: #fef3c7; padding: 6px 8px; border-radius: 6px; font-size: 11px; color: #92400e;">
            <b>Relleno Sanitario / Disposición Final</b><br/>
            <span>Punto de descarga intermedia y final</span><br/>
            <span>Tiempo de descarga: <b>${relleno.tiempo_servicio_min || 15} min</b></span><br/>
            <span style="color: #b45309;">Coord: ${relleno.latitud.toFixed(4)}, ${relleno.longitud.toFixed(4)}</span>
          </div>
        </div>
      `);
    }

    const pointMap = new Map<number, PuntoRecoleccion>();
    points.forEach((p) => pointMap.set(p.id, p));

    // Marcadores de los Puntos de Recolección
    points.forEach((p, idx) => {
      const pos: L.LatLngTuple = [p.latitud, p.longitud];
      bounds.push(pos);

      const isCollected = simProgressRef.current.visitedPoints.has(p.id);

      const ptIcon = L.divIcon({
        className: `custom-point-marker ${isCollected ? 'collected' : ''}`,
        html: `<div style="width: 24px; height: 24px; background: ${isCollected ? '#059669' : p.activo ? '#10b981' : '#64748b'}; border: 2px solid white; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 10px; box-shadow: 0 2px 6px rgba(0,0,0,0.5);">
          ${isCollected ? '✓' : idx + 1}
        </div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker(pos, { icon: ptIcon }).addTo(staticGroup);
      marker.bindPopup(`
        <div style="font-family: inherit; color: #0f172a; min-width: 190px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
            <b style="font-size: 13px;">${idx + 1}. ${p.nombre}</b>
            <span style="font-size: 10px; font-weight: bold; background: ${isCollected ? '#dcfce7' : '#f1f5f9'}; color: ${isCollected ? '#15803d' : '#475569'}; padding: 2px 6px; border-radius: 4px;">
              ${isCollected ? '✓ RECOLECTADO' : 'PENDIENTE'}
            </span>
          </div>
          <div style="font-size: 11px; color: #334155; line-height: 1.5;">
            <span>Sector: <b>${p.sector}</b></span><br/>
            <span>Demanda: <b style="color: #059669;">${p.demanda_kg} kg</b></span><br/>
            <span>Estado: ${p.activo ? '✅ Activo' : '❌ Inactivo'}</span><br/>
            <small style="color: #64748b;">${p.es_simulado ? '⚠️ [Dato Sintético / Simulado]' : 'Oficial'}</small>
          </div>
        </div>
      `);
    });

    // Dibujar las rutas siguiendo las calles
    if (routes && routes.length > 0) {
      routes.forEach((route, idx) => {
        if (selectedVehicleId !== null && route.vehiculo_id !== selectedVehicleId) {
          return;
        }

        const color = ROUTE_COLORS[idx % ROUTE_COLORS.length];
        const coords = streetGeometries.get(route.vehiculo_id);

        if (!coords || coords.length < 2) return;

        // Añadir a los bounds
        coords.forEach((c) => bounds.push(c));

        // 1. Trazado de halo/borde para contraste sobre calles
        L.polyline(coords, {
          color: '#0f172a',
          weight: 6,
          opacity: 0.6,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(staticGroup);

        // 2. Línea principal de la ruta
        const polyline = L.polyline(coords, {
          color: color,
          weight: 4,
          opacity: 0.9,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(staticGroup);

        polyline.bindPopup(`
          <div style="font-family: inherit; color: #0f172a; min-width: 200px;">
            <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
              <span style="font-size: 16px;">🚛</span>
              <b style="color: ${color}; font-size: 13px;">Ruta: ${route.vehiculo_codigo}</b>
            </div>
            <div style="font-size: 11px; color: #334155; line-height: 1.6;">
              <span>Distancia oficial: <b>${route.distancia_km.toFixed(2)} km</b></span><br/>
              <span>Trazado: <b style="color: #059669;">${followStreets ? 'Por calles reales (OSRM)' : 'Línea directa'}</b></span><br/>
              <span>Carga asignada: <b>${route.carga_kg} / ${route.capacidad_kg} kg</b> (${((route.carga_kg / route.capacidad_kg) * 100).toFixed(1)}%)</span><br/>
              <span>Puntos de recolección: <b>${route.secuencia.length} paradas</b></span>
            </div>
          </div>
        `);
      });
    }

    if (bounds.length > 0 && (!simulation || !simulation.isActive)) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 15 });
    }
  }, [depot, relleno, points, routes, selectedVehicleId, streetGeometries, followStreets]);

  // 4. Lógica de Simulación del Camión de Basura con requestAnimationFrame
  useEffect(() => {
    const map = mapInstanceRef.current;
    const simGroup = simLayerGroupRef.current;
    if (!map || !simGroup) return;

    // Si no está activa la simulación, limpiar capas de simulación
    if (!simulation || !simulation.isActive) {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
        animFrameIdRef.current = null;
      }
      simGroup.clearLayers();
      truckMarkerRef.current = null;
      simProgressRef.current = {
        routeIndex: 0,
        eventIndex: 0,
        distanceAlong: 0,
        lastTime: 0,
        visitedPoints: new Set(),
        currentLoad: 0,
        pauseTimerRemaining: 0,
        isPausedForPickup: false,
        isPausedForDump: false,
        lastDumpKg: 0,
        pickupPointId: null,
      };
      return;
    }

    // Identificar qué ruta simular
    let targetRoute = routes[0];
    if (simulation.selectedVehicleId !== null) {
      targetRoute = routes.find((r) => r.vehiculo_id === simulation.selectedVehicleId) || routes[0];
    } else if (selectedVehicleId !== null) {
      targetRoute = routes.find((r) => r.vehiculo_id === selectedVehicleId) || routes[0];
    }

    if (!targetRoute) return;

    // Obtener las coordenadas de la ruta por calles
    const pathCoords = streetGeometries.get(targetRoute.vehiculo_id);
    if (!pathCoords || pathCoords.length < 2 || !depot) return;

    // Mapeo de paradas en el trayecto
    const pointMap = new Map<number, PuntoRecoleccion>();
    points.forEach((p) => pointMap.set(p.id, p));

    // Precalcular distancias acumuladas a lo largo de los vértices
    const segDistances: number[] = [];
    const cumDistances: number[] = [0];
    let totalPathDistKm = 0;

    for (let i = 0; i < pathCoords.length - 1; i++) {
      const d = haversineDistanceKm(
        pathCoords[i][0],
        pathCoords[i][1],
        pathCoords[i + 1][0],
        pathCoords[i + 1][1]
      );
      segDistances.push(d);
      totalPathDistKm += d;
      cumDistances.push(totalPathDistKm);
    }

    // Eventos ordenados sobre el recorrido: recolecciones y descargas.
    type RouteEvent = {
      type: 'pickup' | 'dump';
      ptId?: number;
      point?: PuntoRecoleccion;
      approxDistanceKm: number;
    };
    const routeEvents: RouteEvent[] = [];
    let searchFromIndex = 0;

    const addRouteEvent = (
      type: 'pickup' | 'dump',
      coord: [number, number],
      point?: PuntoRecoleccion
    ) => {
      let closestIdx = searchFromIndex;
      let minDistance = Number.POSITIVE_INFINITY;

      for (let j = searchFromIndex; j < pathCoords.length; j++) {
        const distance = haversineDistanceKm(
          coord[0], coord[1], pathCoords[j][0], pathCoords[j][1]
        );
        if (distance < minDistance) {
          minDistance = distance;
          closestIdx = j;
        }
      }

      routeEvents.push({
        type,
        ptId: point?.id,
        point,
        approxDistanceKm: cumDistances[closestIdx],
      });
      searchFromIndex = closestIdx;
    };

    if (targetRoute.viajes && targetRoute.viajes.length > 0) {
      for (const viaje of targetRoute.viajes) {
        for (const ptId of viaje.puntos_visitados) {
          const point = pointMap.get(ptId);
          if (point) {
            addRouteEvent('pickup', [point.latitud, point.longitud], point);
          }
        }
        if (relleno) {
          addRouteEvent('dump', [relleno.latitud, relleno.longitud]);
        }
      }
    } else {
      // Compatibilidad con rutas antiguas sin detalle de viajes.
      for (const ptId of targetRoute.secuencia) {
        const point = pointMap.get(ptId);
        if (point) {
          addRouteEvent('pickup', [point.latitud, point.longitud], point);
        }
      }
    }

    // Crear el marcador del camión de basura si no existe
    const createTruckIcon = (bearing: number, vehicleCode: string) => {
      return L.divIcon({
        className: 'custom-truck-marker',
        html: `
          <div style="position: relative; width: 44px; height: 44px;">
            <!-- Badge con Código del Camión -->
            <div style="
              position: absolute; top: -14px; left: 50%; transform: translateX(-50%);
              background: #0f172a; color: #10b981; font-weight: 800; font-size: 10px;
              padding: 2px 6px; border-radius: 4px; border: 1.5px solid #10b981;
              white-space: nowrap; box-shadow: 0 2px 6px rgba(0,0,0,0.6); z-index: 30;
            ">
              🚛 ${vehicleCode}
            </div>

            <!-- Camión con rotación según la calle -->
            <div class="truck-inner" style="
              width: 44px; height: 44px;
              background: linear-gradient(135deg, #059669 0%, #10b981 100%);
              border: 2.5px solid #ffffff;
              border-radius: 12px;
              display: flex; align-items: center; justify-content: center;
              box-shadow: 0 4px 15px rgba(16, 185, 129, 0.7), 0 0 0 3px rgba(16, 185, 129, 0.3);
              transform: rotate(${bearing}deg);
            ">
              <!-- SVG Camión de Basura Municipal -->
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                <path d="M15 18H9" />
                <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                <circle cx="17" cy="18" r="2" fill="white" />
                <circle cx="7" cy="18" r="2" fill="white" />
              </svg>
            </div>
          </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      });
    };

    if (!truckMarkerRef.current) {
      const initialPos: L.LatLngTuple = pathCoords[0];
      const initialBearing = pathCoords.length > 1
        ? calculateBearing(pathCoords[0][0], pathCoords[0][1], pathCoords[1][0], pathCoords[1][1])
        : 0;

      const marker = L.marker(initialPos, {
        icon: createTruckIcon(initialBearing, targetRoute.vehiculo_codigo),
        zIndexOffset: 1000,
      }).addTo(simGroup);

      truckMarkerRef.current = marker;
    }

    // Traza de la ruta recorrida en vivo
    let traveledPolyline: L.Polyline | null = null;
    traveledPolyline = L.polyline([pathCoords[0]], {
      color: '#34d399',
      weight: 6,
      opacity: 0.9,
    }).addTo(simGroup);

    // Función principal de animación
    const stepAnimation = (timestamp: number) => {
      if (!simProgressRef.current.lastTime) {
        simProgressRef.current.lastTime = timestamp;
      }
      const dt = (timestamp - simProgressRef.current.lastTime) / 1000;
      simProgressRef.current.lastTime = timestamp;

      // Si la simulación está en pausa global
      if (simulation.isPaused) {
        animFrameIdRef.current = requestAnimationFrame(stepAnimation);
        return;
      }

      // Pausa breve al recolectar residuos o descargar en el vertedero.
      if (simProgressRef.current.isPausedForPickup || simProgressRef.current.isPausedForDump) {
        simProgressRef.current.pauseTimerRemaining -= dt;
        if (simProgressRef.current.pauseTimerRemaining <= 0) {
          simProgressRef.current.isPausedForPickup = false;
          simProgressRef.current.isPausedForDump = false;
          simProgressRef.current.pickupPointId = null;
        } else {
          animFrameIdRef.current = requestAnimationFrame(stepAnimation);
          return;
        }
      }

      // Velocidad base del camión de basura: 30 km/h escalado por simulation.speed
      // 30 km/h = 8.33 m/s = 0.00833 km/s
      const speedKmPerSec = (0.009 * (simulation.speed || 1));
      simProgressRef.current.distanceAlong += speedKmPerSec * dt;

      const currentDist = simProgressRef.current.distanceAlong;
      const progressRatio = Math.min(1, totalPathDistKm > 0 ? currentDist / totalPathDistKm : 1);

      // Procesar recolecciones y descargas en el orden de los viajes.
      const nextEvent = routeEvents[simProgressRef.current.eventIndex];

      if (nextEvent && currentDist >= nextEvent.approxDistanceKm - 0.03) {
        simProgressRef.current.eventIndex += 1;

        if (nextEvent.type === 'pickup' && nextEvent.point && nextEvent.ptId !== undefined) {
          simProgressRef.current.visitedPoints.add(nextEvent.ptId);
          simProgressRef.current.currentLoad += nextEvent.point.demanda_kg;
          simProgressRef.current.isPausedForPickup = true;
          simProgressRef.current.isPausedForDump = false;
          simProgressRef.current.pauseTimerRemaining = Math.max(0.2, 0.9 / (simulation.speed || 1));
          simProgressRef.current.pickupPointId = nextEvent.ptId;
        } else if (nextEvent.type === 'dump') {
          simProgressRef.current.lastDumpKg = simProgressRef.current.currentLoad;
          simProgressRef.current.currentLoad = 0;
          simProgressRef.current.isPausedForDump = true;
          simProgressRef.current.isPausedForPickup = false;
          simProgressRef.current.pauseTimerRemaining = Math.max(0.4, 1.5 / (simulation.speed || 1));
          simProgressRef.current.pickupPointId = null;
        }
      }

      // Determinar en qué subsegmento está el camión
      let segIdx = 0;
      while (segIdx < cumDistances.length - 2 && cumDistances[segIdx + 1] < currentDist) {
        segIdx++;
      }

      const p1 = pathCoords[segIdx];
      const p2 = pathCoords[Math.min(segIdx + 1, pathCoords.length - 1)];

      const segStartDist = cumDistances[segIdx];
      const segLength = segDistances[segIdx] || 0.0001;
      const fraction = Math.max(0, Math.min(1, (currentDist - segStartDist) / segLength));

      // Posición interpolada suave
      const currLat = p1[0] + (p2[0] - p1[0]) * fraction;
      const currLon = p1[1] + (p2[1] - p1[1]) * fraction;
      const bearing = calculateBearing(p1[0], p1[1], p2[0], p2[1]);

      // Actualizar posición y rotación del camión
      if (truckMarkerRef.current) {
        truckMarkerRef.current.setLatLng([currLat, currLon]);
        truckMarkerRef.current.setIcon(createTruckIcon(bearing, targetRoute.vehiculo_codigo));
      }

      // Actualizar trazado recorrido
      const traveledPoints: L.LatLngTuple[] = [];
      for (let j = 0; j <= segIdx; j++) {
        traveledPoints.push(pathCoords[j]);
      }
      traveledPoints.push([currLat, currLon]);
      if (traveledPolyline) {
        traveledPolyline.setLatLngs(traveledPoints);
      }

      // Centrar cámara en el camión si followCamera está activo
      if (simulation.followCamera && map) {
        map.panTo([currLat, currLon], { animate: false });
      }

      // Estado descriptivo de la simulación
      let statusText = `Circulando por calles hacia parada`;
      if (simProgressRef.current.isPausedForDump) {
        statusText = `♻️ Descargando ${simProgressRef.current.lastDumpKg.toFixed(1)} kg en el Relleno Sanitario`;
      } else if (simProgressRef.current.isPausedForPickup && simProgressRef.current.pickupPointId) {
        const pt = pointMap.get(simProgressRef.current.pickupPointId);
        statusText = `🛑 Cargando residuos en #${pt?.id} ${pt?.nombre} (+${pt?.demanda_kg} kg)`;
      } else if (progressRatio >= 0.98) {
        statusText = `🏁 Retornando a Maestranza Yacuiba`;
      } else {
        // Identificar el siguiente evento del recorrido
        const nextEvent = routeEvents[simProgressRef.current.eventIndex];
        if (nextEvent?.type === 'pickup' && nextEvent.point) {
          statusText = `En ruta hacia #${nextEvent.point.id} ${nextEvent.point.nombre}`;
        } else if (nextEvent?.type === 'dump') {
          statusText = `En ruta hacia el Relleno Sanitario para descargar`;
        }
      }

      // Notificar progreso al componente padre
      if (onSimulationProgress) {
        onSimulationProgress({
          progress: Math.round(progressRatio * 100),
          vehicleCode: targetRoute.vehiculo_codigo,
          currentLat: currLat,
          currentLon: currLon,
          currentLoadKg: Math.min(targetRoute.capacidad_kg, simProgressRef.current.currentLoad),
          capacityKg: targetRoute.capacidad_kg,
          visitedCount: simProgressRef.current.visitedPoints.size,
          totalStops: targetRoute.secuencia.length,
          currentStatus: statusText,
          isFinished: progressRatio >= 1,
          speed: simulation.speed || 1,
        });
      }

      // Verificar si completó el recorrido
      if (progressRatio >= 1) {
        if (onSimulationFinish) {
          onSimulationFinish();
        }
        return;
      }

      animFrameIdRef.current = requestAnimationFrame(stepAnimation);
    };

    animFrameIdRef.current = requestAnimationFrame(stepAnimation);

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
        animFrameIdRef.current = null;
      }
      if (traveledPolyline) {
        simGroup.removeLayer(traveledPolyline);
      }
    };
  }, [simulation?.isActive, simulation?.isPaused, simulation?.speed, simulation?.selectedVehicleId, simulation?.followCamera, streetGeometries, routes, points, depot, relleno]);

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950" style={{ height }}>
      {/* Contenedor del Mapa Leaflet */}
      <div ref={mapContainerRef} className="w-full h-full z-10" />

      {/* Indicador de carga de calles OSRM */}
      {isLoadingStreets && (
        <div className="absolute top-3 left-3 z-20 bg-slate-900/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2.5 shadow-xl animate-pulse">
          <span className="w-4 h-4 border-2 border-emerald-500/30 border-t-emerald-400 rounded-full animate-spin"></span>
          <span>Trazando rutas por calles de Yacuiba con OSRM...</span>
        </div>
      )}

      {/* Leyenda y Estado inferior */}
      <div className="absolute bottom-3 left-3 z-20 bg-slate-900/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-slate-700/80 text-[11px] text-slate-300 flex items-center gap-3.5 shadow-xl">
        <span className="flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block"></span> Depósito
        </span>
        <span className="flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span> Punto Recojo
        </span>
        {followStreets && (
          <span className="flex items-center gap-1.5 text-emerald-400 font-semibold border-l border-slate-700 pl-3">
            🛣️ Rutas por Calles
          </span>
        )}
        {simulation?.isActive && (
          <span className="flex items-center gap-1.5 text-amber-400 font-bold border-l border-slate-700 pl-3 animate-pulse">
            🚛 Simulación Activa
          </span>
        )}
      </div>
    </div>
  );
};
