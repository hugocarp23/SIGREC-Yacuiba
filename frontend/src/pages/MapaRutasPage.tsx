import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Deposito, PuntoRecoleccion, RutaResult, OptimizarResult } from '../types';
import { LeafletMap, SimulationState, SimulationProgressData } from '../components/LeafletMap';
import {
  Map as MapIcon,
  Truck,
  Play,
  Pause,
  RotateCcw,
  Compass,
  Gauge,
  CheckCircle,
  AlertCircle,
  Sparkles,
  Layers,
  Camera,
  Navigation
} from 'lucide-react';

interface MapaRutasPageProps {
  currentResult?: OptimizarResult | null;
}

export const MapaRutasPage: React.FC<MapaRutasPageProps> = ({ currentResult }) => {
  const [deposito, setDeposito] = useState<Deposito | null>(null);
  const [relleno, setRelleno] = useState<Deposito | null>(null);
  const [puntos, setPuntos] = useState<PuntoRecoleccion[]>([]);
  const [rutas, setRutas] = useState<RutaResult[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  // Control de trazado por calles (Street Routing)
  const [followStreets, setFollowStreets] = useState<boolean>(true);

  // Estado de la Simulación
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<number>(2); // 1x, 2x, 4x, 8x
  const [followCamera, setFollowCamera] = useState<boolean>(true);
  const [simulatedVehicleId, setSimulatedVehicleId] = useState<number | null>(null);

  // Telemetría en vivo de la simulación
  const [simProgress, setSimProgress] = useState<SimulationProgressData | null>(null);
  const [simFinished, setSimFinished] = useState<boolean>(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [dep, pts, rel] = await Promise.all([
          api.getGaraje(),
          api.getPuntos(false),
          api.getRelleno(),
        ]);
        setDeposito(dep);
        setPuntos(pts);
        setRelleno(rel);

        if (currentResult?.rutas && currentResult.rutas.length > 0) {
          setRutas(currentResult.rutas);
          setSimulatedVehicleId(currentResult.rutas[0].vehiculo_id);
        } else {
          // Si no hay resultado en memoria, buscar la última optimización del historial
          const hist = await api.getHistorial();
          if (hist && hist.length > 0) {
            const detalle = await api.getDetalleOptimizacion(hist[0].id);
            if (detalle?.rutas && detalle.rutas.length > 0) {
              setRutas(detalle.rutas);
              setSimulatedVehicleId(detalle.rutas[0].vehiculo_id);
            }
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [currentResult]);

  // Si cambia el vehículo seleccionado en las pestañas, alinearlo con la simulación
  const handleSelectVehicle = (vId: number | null) => {
    setSelectedVehicleId(vId);
    if (vId !== null) {
      setSimulatedVehicleId(vId);
    } else if (rutas.length > 0) {
      setSimulatedVehicleId(rutas[0].vehiculo_id);
    }
  };

  // Controles de Simulación
  const handleStartSimulation = () => {
    setIsSimulating(true);
    setIsPaused(false);
    setSimFinished(false);
  };

  const handleTogglePause = () => {
    setIsPaused((prev) => !prev);
  };

  const handleResetSimulation = () => {
    setIsSimulating(false);
    setIsPaused(false);
    setSimProgress(null);
    setSimFinished(false);
    // Breve timeout para recrear la simulación en punto 0 si se desea volver a iniciar
    setTimeout(() => {
      setIsSimulating(true);
    }, 50);
  };

  const handleStopSimulation = () => {
    setIsSimulating(false);
    setIsPaused(false);
    setSimProgress(null);
    setSimFinished(false);
  };

  const handleSimulationProgress = (data: SimulationProgressData) => {
    setSimProgress(data);
    if (data.isFinished) {
      setSimFinished(true);
    }
  };

  const totalDistancia = rutas.reduce((acc, r) => acc + r.distancia_km, 0);
  const totalCarga = rutas.reduce((acc, r) => acc + r.carga_kg, 0);
  const totalCap = rutas.reduce((acc, r) => acc + r.capacidad_kg, 0);

  const pointMap = new Map<number, PuntoRecoleccion>();
  puntos.forEach((p) => pointMap.set(p.id, p));

  const simulationState: SimulationState = {
    isActive: isSimulating,
    isPaused: isPaused,
    speed: simSpeed,
    selectedVehicleId: simulatedVehicleId,
    followCamera: followCamera,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96 text-slate-400 text-xs">
        <span className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mr-3"></span>
        Cargando mapa cartográfico de Yacuiba...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encabezado Principal */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <MapIcon className="w-5 h-5 text-emerald-400" />
            Visualización Cartográfica y Simulación de Rutas (Yacuiba)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Trazado realista por calles con OSRM y simulación animada de camión recolector de residuos.
          </p>
        </div>

        {/* Resumen numérico */}
        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-xs">
          <div>
            <span className="text-slate-400">Distancia Total: </span>
            <b className="text-white font-mono">{totalDistancia.toFixed(2)} km</b>
          </div>
          <span className="text-slate-700">|</span>
          <div>
            <span className="text-slate-400">Carga Flota: </span>
            <b className="text-emerald-400 font-mono">
              {totalCarga.toLocaleString()} / {totalCap.toLocaleString()} kg
            </b>
          </div>
        </div>
      </div>

      {/* Barra de Configuración y Simulación Interactiva */}
      {rutas.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Lado Izquierdo: Botones de control de simulación */}
            <div className="flex flex-wrap items-center gap-2.5">
              {!isSimulating ? (
                <button
                  onClick={handleStartSimulation}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition transform hover:-translate-y-0.5 active:translate-y-0"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Iniciar Simulación de Camión</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleTogglePause}
                    className={`flex items-center gap-1.5 px-3.5 py-2 font-bold text-xs rounded-xl border transition ${
                      isPaused
                        ? 'bg-emerald-500 text-white border-emerald-400 hover:bg-emerald-400'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/50 hover:bg-amber-500/30'
                    }`}
                  >
                    {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                    <span>{isPaused ? 'Reanudar' : 'Pausar'}</span>
                  </button>

                  <button
                    onClick={handleResetSimulation}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition"
                    title="Reiniciar camión al depósito"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reiniciar</span>
                  </button>

                  <button
                    onClick={handleStopSimulation}
                    className="flex items-center gap-1.5 px-3 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-semibold rounded-xl border border-red-500/30 transition"
                  >
                    <span>Detener</span>
                  </button>
                </div>
              )}

              {/* Selector de Velocidad */}
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-500 px-2 flex items-center gap-1">
                  <Gauge className="w-3 h-3 text-slate-400" /> Vel:
                </span>
                {[1, 2, 4, 8].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => setSimSpeed(spd)}
                    className={`px-2.5 py-1 text-xs rounded-lg font-mono font-bold transition ${
                      simSpeed === spd
                        ? 'bg-emerald-500 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            {/* Lado Derecho: Toggles de Modo Callejero y Cámara */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Toggle de Street Routing OSRM */}
              <button
                onClick={() => setFollowStreets(!followStreets)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  followStreets
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/20'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-300'
                }`}
                title="Alternar entre trazado por calles reales (OSRM) o línea recta directa"
              >
                <Compass className={`w-3.5 h-3.5 ${followStreets ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span>Modo Calles (OSRM): <b>{followStreets ? 'ACTIVO' : 'Línea Recta'}</b></span>
              </button>

              {/* Toggle Cámara Seguir */}
              <button
                onClick={() => setFollowCamera(!followCamera)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  followCamera
                    ? 'bg-blue-500/10 text-blue-400 border-blue-500/40 hover:bg-blue-500/20'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-300'
                }`}
                title="Centrar mapa automáticamente en el camión"
              >
                <Camera className={`w-3.5 h-3.5 ${followCamera ? 'text-blue-400' : 'text-slate-500'}`} />
                <span>Seguir Camión: <b>{followCamera ? 'SÍ' : 'NO'}</b></span>
              </button>
            </div>
          </div>

          {/* Selector de Vehículo a Visualizar/Simular */}
          <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-800/80">
            <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap">
              Vehículo en Mapa:
            </span>
            <button
              onClick={() => handleSelectVehicle(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border whitespace-nowrap ${
                selectedVehicleId === null
                  ? 'bg-emerald-500 text-white border-emerald-500 shadow-md shadow-emerald-500/20'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              Ver Todas las Rutas ({rutas.length})
            </button>
            {rutas.map((r) => {
              const isSelected = selectedVehicleId === r.vehiculo_id || (selectedVehicleId === null && simulatedVehicleId === r.vehiculo_id);
              return (
                <button
                  key={r.vehiculo_id}
                  onClick={() => handleSelectVehicle(r.vehiculo_id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition border whitespace-nowrap ${
                    isSelected
                      ? 'bg-emerald-500 text-white border-emerald-500 shadow-md shadow-emerald-500/20'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>{r.vehiculo_codigo}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    ({r.distancia_km.toFixed(1)} km)
                  </span>
                </button>
              );
            })}
          </div>

          {/* Panel de Telemetría en Vivo de la Simulación */}
          {isSimulating && simProgress && (
            <div className="bg-slate-950/80 border border-emerald-500/30 rounded-xl p-3.5 space-y-2.5 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                  <b className="text-emerald-400 font-mono font-bold">{simProgress.vehicleCode}</b>
                  <span className="text-slate-400 font-medium">— {simProgress.currentStatus}</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono">
                  <span className="text-slate-400">
                    Paradas: <b className="text-white">{simProgress.visitedCount} / {simProgress.totalStops}</b>
                  </span>
                  <span className="text-slate-700">|</span>
                  <span className="text-slate-400">
                    Carga: <b className="text-emerald-400">{simProgress.currentLoadKg.toLocaleString()} / {simProgress.capacityKg.toLocaleString()} kg</b>
                  </span>
                  <span className="text-slate-700">|</span>
                  <span className="text-slate-400">
                    Progreso: <b className="text-amber-400 font-bold">{simProgress.progress}%</b>
                  </span>
                </div>
              </div>

              {/* Barra de Progreso del Recorrido */}
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(2, Math.min(100, simProgress.progress))}%` }}
                />
              </div>

              {simFinished && (
                <div className="bg-emerald-500/20 border border-emerald-500/40 rounded-lg p-2 text-xs text-emerald-300 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                    ¡Recorrido completado! El camión retornó al Depósito Maestranza habiendo recolectado todos los residuos.
                  </span>
                  <button
                    onClick={handleResetSimulation}
                    className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-400 text-white rounded text-[11px] font-bold"
                  >
                    Repetir Simulación
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Map */}
      <div className="shadow-2xl">
        <LeafletMap
          depot={deposito}
          relleno={relleno}
          points={puntos}
          routes={rutas}
          selectedVehicleId={selectedVehicleId}
          height="540px"
          followStreets={followStreets}
          simulation={simulationState}
          onSimulationProgress={handleSimulationProgress}
          onSimulationFinish={() => setSimFinished(true)}
        />
      </div>

      {/* Cards de Desglose de Cada Camión */}
      {rutas.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rutas.map((r, idx) => {
            const isSelected = selectedVehicleId === null || selectedVehicleId === r.vehiculo_id;
            if (!isSelected) return null;

            const porcentajeCarga = Math.min(100, (r.carga_kg / Math.max(1, r.capacidad_kg)) * 100);

            return (
              <div
                key={idx}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-3 hover:border-slate-700 transition"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-emerald-400" />
                    <span className="font-bold text-slate-200 text-xs">{r.vehiculo_codigo}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedVehicleId(r.vehiculo_id);
                        setSimulatedVehicleId(r.vehiculo_id);
                        setIsSimulating(true);
                        setIsPaused(false);
                      }}
                      className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold rounded-lg border border-emerald-500/30 flex items-center gap-1 transition"
                      title="Simular solo este camión"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Simular
                    </button>
                    <span className="font-mono text-xs font-bold text-emerald-400">
                      {r.distancia_km.toFixed(2)} km
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-400">Capacidad Ocupada:</span>
                    <span className="font-mono text-slate-200">
                      {r.carga_kg} / {r.capacidad_kg} kg ({porcentajeCarga.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full rounded-full"
                      style={{ width: `${porcentajeCarga}%` }}
                    />
                  </div>
                </div>

                <div>
                  <p className="text-[11px] text-slate-400 font-medium mb-1">
                    Secuencia de Recolección ({r.secuencia.length} paradas):
                  </p>
                  <div className="bg-slate-950/60 rounded-xl p-2.5 border border-slate-800/80 text-[11px] font-mono space-y-1 max-h-32 overflow-y-auto">
                    <div className="text-red-400 font-semibold">🚩 0. Depósito Maestranza</div>
                    {r.secuencia.map((ptId, sIdx) => {
                      const pt = pointMap.get(ptId);
                      return (
                        <div key={sIdx} className="text-slate-300 flex items-center justify-between">
                          <span>
                            {sIdx + 1}. {pt?.nombre ?? 'Punto'}
                          </span>
                          <span className="text-emerald-400 font-bold">{pt?.demanda_kg ?? 0} kg</span>
                        </div>
                      );
                    })}
                    <div className="text-red-400 font-semibold">🏁 Retorno a Depósito Maestranza</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-8 bg-slate-900 border border-slate-800 rounded-2xl text-center text-xs text-slate-400">
          <AlertCircle className="w-8 h-8 text-slate-500 mx-auto mb-2" />
          <p>Aún no se han generado rutas optimizadas.</p>
          <p className="text-slate-500 mt-1">
            Vaya a la pestaña "Optimizar Rutas" para ejecutar el cálculo.
          </p>
        </div>
      )}
    </div>
  );
};
