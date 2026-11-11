import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Deposito, PuntoRecoleccion, Vehiculo, OptimizarResult } from '../types';
import {
  Play,
  Cpu,
  Server,
  Zap,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Settings,
  Truck,
  MapPin,
  Clock,
  Layers
} from 'lucide-react';

interface OptimizarPageProps {
  onOptimized: (resultado: OptimizarResult) => void;
  onNavigateToMap: () => void;
}

export const OptimizarPage: React.FC<OptimizarPageProps> = ({
  onOptimized,
  onNavigateToMap,
}) => {
  const [puntos, setPuntos] = useState<PuntoRecoleccion[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [deposito, setDeposito] = useState<Deposito | null>(null);
  const [loading, setLoading] = useState(true);

  // Selecciones
  const [selectedPuntoIds, setSelectedPuntoIds] = useState<number[]>([]);
  const [selectedVehiculoIds, setSelectedVehiculoIds] = useState<number[]>([]);

  // Parámetros de ejecución
  const [metodo, setMetodo] = useState<'sequential' | 'openmp' | 'mpi' | 'hybrid'>('openmp');
  const [semilla, setSemilla] = useState(42);
  const [iteraciones, setIteraciones] = useState(2000);
  const [busquedaLocal, setBusquedaLocal] = useState(true);
  const [numHilos, setNumHilos] = useState(4);
  const [numProcesos, setNumProcesos] = useState(3);

  // Estado de ejecución
  const [ejecutando, setEjecutando] = useState(false);
  const [resultado, setResultado] = useState<OptimizarResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [pts, vecs, dep] = await Promise.all([
          api.getPuntos(true),
          api.getVehiculos(true),
          api.getDeposito(),
        ]);
        setPuntos(pts);
        setVehiculos(vecs);
        setDeposito(dep);
        setSelectedPuntoIds(pts.map((p) => p.id));
        setSelectedVehiculoIds(vecs.map((v) => v.id));
      } catch (err: any) {
        setErrorMsg(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const totalDemandaSeleccionada = puntos
    .filter((p) => selectedPuntoIds.includes(p.id))
    .reduce((acc, p) => acc + p.demanda_kg, 0);

  const totalCapacidadSeleccionada = vehiculos
    .filter((v) => selectedVehiculoIds.includes(v.id))
    .reduce((acc, v) => acc + v.capacidad_kg, 0);

  const esEscenarioFactible = totalDemandaSeleccionada <= totalCapacidadSeleccionada;

  const handleEjecutar = async () => {
    if (selectedPuntoIds.length === 0) {
      setErrorMsg('Debe seleccionar al menos un punto de recolección activo.');
      return;
    }
    if (selectedVehiculoIds.length === 0) {
      setErrorMsg('Debe seleccionar al menos un camión recolector disponible.');
      return;
    }

    setEjecutando(true);
    setErrorMsg(null);
    setResultado(null);

    try {
      const res = await api.optimizar({
        punto_ids: selectedPuntoIds,
        vehiculo_ids: selectedVehiculoIds,
        metodo,
        semilla,
        iteraciones,
        busqueda_local: busquedaLocal,
        num_hilos: numHilos,
        num_procesos: numProcesos,
      });

      setResultado(res);
      onOptimized(res);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al ejecutar la optimización');
    } finally {
      setEjecutando(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96 text-slate-400 text-xs">
        <span className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mr-3"></span>
        Cargando parámetros de ruteo...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">
          Motor de Optimización de Rutas CVRP
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Configuración algorítmica y ejecución en arquitecturas Secuencial, OpenMP, OpenMPI e Híbrida.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" /> {errorMsg}
          </span>
          <button onClick={() => setErrorMsg(null)} className="text-slate-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* Grid: Configuración a la izquierda, Resumen a la derecha */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {/* 1. Selección de Método de Computación */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2 mb-3">
              <Cpu className="w-4 h-4 text-emerald-400" />
              1. Seleccionar Arquitectura y Paradigma de Cómputo
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'sequential',
                  nombre: 'Secuencial (Referencia T1)',
                  desc: 'Ejecución mono-hilo para medición de línea base y speedup.',
                  icon: Clock,
                  badge: '1 Core',
                },
                {
                  id: 'openmp',
                  nombre: 'OpenMP (Memoria Compartida)',
                  desc: 'Paralelismo multi-hilo en la CPU local con partición de iteraciones.',
                  icon: Cpu,
                  badge: `${numHilos} Hilos`,
                },
                {
                  id: 'mpi',
                  nombre: 'OpenMPI (Memoria Distribuida)',
                  desc: 'Distribución en clúster Docker de 3 nodos (Master + 2 Workers).',
                  icon: Server,
                  badge: `${numProcesos} Procesos`,
                },
                {
                  id: 'hybrid',
                  nombre: 'Híbrido (MPI + OpenMP)',
                  desc: 'Distribución entre nodos con procesamiento multihilo interno.',
                  icon: Layers,
                  badge: `${numProcesos * numHilos} P Cores`,
                },
              ].map((m) => {
                const isSelected = metodo === m.id;
                const Icon = m.icon;
                return (
                  <div
                    key={m.id}
                    onClick={() => setMetodo(m.id as any)}
                    className={`cursor-pointer p-4 rounded-xl border transition-all ${
                      isSelected
                        ? 'bg-emerald-500/10 border-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                        : 'bg-slate-800/40 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-emerald-400' : 'text-slate-400'}`} />
                        <span className="text-xs font-bold">{m.nombre}</span>
                      </div>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        isSelected ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400'
                      }`}>
                        {m.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{m.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Parámetros del Algoritmo Heurístico */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2 mb-4">
              <Settings className="w-4 h-4 text-emerald-400" />
              2. Parámetros de la Metaheurística Multi-Start
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Iteraciones / Reinicios
                </label>
                <input
                  type="number"
                  min="50"
                  max="50000"
                  step="100"
                  value={iteraciones}
                  onChange={(e) => setIteraciones(parseInt(e.target.value) || 1000)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[10px] text-slate-500 mt-1">Candidatos a evaluar</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Semilla Pseudoaleatoria
                </label>
                <input
                  type="number"
                  value={semilla}
                  onChange={(e) => setSemilla(parseInt(e.target.value) || 42)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[10px] text-slate-500 mt-1">Garantiza reproducibilidad</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Búsqueda Local 2-Opt
                </label>
                <button
                  type="button"
                  onClick={() => setBusquedaLocal(!busquedaLocal)}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                    busquedaLocal
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {busquedaLocal ? '✅ Activada (2-Opt)' : '❌ Desactivada'}
                </button>
                <p className="text-[10px] text-slate-500 mt-1">Elimina cruces de ruta</p>
              </div>
            </div>

            {/* Configuración de Hilos y Procesos según método */}
            {(metodo === 'openmp' || metodo === 'hybrid') && (
              <div className="mt-4 pt-4 border-t border-slate-800/80">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Hilos OpenMP por Proceso: <span className="text-emerald-400 font-mono">{numHilos}</span>
                </label>
                <input
                  type="range"
                  min="1"
                  max="8"
                  value={numHilos}
                  onChange={(e) => setNumHilos(parseInt(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-1 font-mono">
                  <span>1 Hilo</span>
                  <span>2 Hilos</span>
                  <span>4 Hilos</span>
                  <span>8 Hilos</span>
                </div>
              </div>
            )}

            {(metodo === 'mpi' || metodo === 'hybrid') && (
              <div className="mt-4 pt-4 border-t border-slate-800/80">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Procesos OpenMPI Distribuidos: <span className="text-cyan-400 font-mono">{numProcesos}</span>
                </label>
                <input
                  type="range"
                  min="1"
                  max="6"
                  value={numProcesos}
                  onChange={(e) => setNumProcesos(parseInt(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-1 font-mono">
                  <span>1 Proceso</span>
                  <span>3 Nodos Clúster</span>
                  <span>6 Procesos</span>
                </div>
              </div>
            )}
          </div>

          {/* 3. Selección de Puntos y Camiones */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                3. Puntos de Recolección a Optimizar ({selectedPuntoIds.length}/{puntos.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setSelectedPuntoIds(
                    selectedPuntoIds.length === puntos.length ? [] : puntos.map((p) => p.id)
                  )
                }
                className="text-[11px] text-emerald-400 hover:underline font-medium"
              >
                {selectedPuntoIds.length === puntos.length ? 'Deseleccionar todos' : 'Seleccionar todos'}
              </button>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-2">
              {puntos.map((p) => {
                const checked = selectedPuntoIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer border transition ${
                      checked
                        ? 'bg-slate-800/60 border-slate-700 text-slate-200'
                        : 'bg-slate-950/40 border-slate-900 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          if (checked) {
                            setSelectedPuntoIds(selectedPuntoIds.filter((id) => id !== p.id));
                          } else {
                            setSelectedPuntoIds([...selectedPuntoIds, p.id]);
                          }
                        }}
                        className="rounded border-slate-700 text-emerald-500 focus:ring-0"
                      />
                      <span>
                        #{p.id} - {p.nombre} ({p.sector})
                      </span>
                    </div>
                    <span className="font-mono text-emerald-400 font-bold">{p.demanda_kg} kg</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Panel Lateral: Factibilidad y Botón de Ejecución */}
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Verificación de Factibilidad
            </h3>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Demanda Seleccionada:</span>
                  <span className="font-mono font-bold text-slate-100">
                    {totalDemandaSeleccionada.toLocaleString()} kg
                  </span>
                </div>
                <div className="flex justify-between text-xs mb-2">
                  <span className="text-slate-400">Capacidad Total Flota:</span>
                  <span className="font-mono font-bold text-slate-100">
                    {totalCapacidadSeleccionada.toLocaleString()} kg
                  </span>
                </div>

                {/* Progress bar de carga */}
                <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      esEscenarioFactible ? 'bg-emerald-500' : 'bg-red-500'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        (totalDemandaSeleccionada / Math.max(1, totalCapacidadSeleccionada)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                  esEscenarioFactible
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}
              >
                {esEscenarioFactible ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Escenario Factible: Capacidad suficiente para cubrir la demanda.</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Escenario Infactible: La demanda excede la capacidad de la flota.</span>
                  </>
                )}
              </div>
            </div>

            <button
              onClick={handleEjecutar}
              disabled={ejecutando || !esEscenarioFactible || selectedPuntoIds.length === 0}
              className="w-full mt-4 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-xs py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 transition shadow-xl shadow-emerald-500/20"
            >
              {ejecutando ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  Optimizando con {metodo.toUpperCase()}...
                </span>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  Ejecutar Optimización VRP
                </>
              )}
            </button>
          </div>

          {/* Resultado de la Ejecución */}
          {resultado && (
            <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Resultado del Cálculo
                </span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded font-mono font-bold">
                  {resultado.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-800/60 rounded-xl">
                  <p className="text-slate-400">Distancia Total:</p>
                  <p className="text-lg font-bold text-white font-mono mt-0.5">
                    {resultado.distancia_total_km.toFixed(2)} km
                  </p>
                </div>
                <div className="p-3 bg-slate-800/60 rounded-xl">
                  <p className="text-slate-400">Tiempo de Cómputo:</p>
                  <p className="text-lg font-bold text-emerald-400 font-mono mt-0.5">
                    {resultado.tiempo_ms.toFixed(1)} ms
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-300">
                  Rutas Generadas ({resultado.rutas.length} camiones):
                </p>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {resultado.rutas.map((r, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 bg-slate-800/40 rounded-lg text-xs border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-bold text-slate-200">{r.vehiculo_codigo}</p>
                        <p className="text-[10px] text-slate-400">
                          {r.secuencia.length} paradas · {r.carga_kg} / {r.capacidad_kg} kg
                        </p>
                      </div>
                      <span className="font-mono text-emerald-400 font-semibold">
                        {r.distancia_km.toFixed(2)} km
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={onNavigateToMap}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-emerald-400 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 border border-emerald-500/30 transition"
              >
                <span>Ver Rutas en Mapa Geográfico</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
