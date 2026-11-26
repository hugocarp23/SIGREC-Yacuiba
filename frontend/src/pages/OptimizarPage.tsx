import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Deposito, PuntoRecoleccion, Vehiculo, OptimizarResult } from '../types';
import {
  Play,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Settings,
  Truck,
  MapPin,
  Clock,
  Warehouse,
  Trash2,
  Fuel,
  Coins,
  TrendingDown,
  Layers,
  ChevronDown,
  ChevronUp,
  History,
  FileText
} from 'lucide-react';

interface OptimizarPageProps {
  onOptimized: (resultado: OptimizarResult) => void;
  onNavigateToMap: () => void;
  onNavigateToHistorial?: () => void;
}

export const OptimizarPage: React.FC<OptimizarPageProps> = ({
  onOptimized,
  onNavigateToMap,
  onNavigateToHistorial,
}) => {
  const [puntos, setPuntos] = useState<PuntoRecoleccion[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [garaje, setGaraje] = useState<Deposito | null>(null);
  const [relleno, setRelleno] = useState<Deposito | null>(null);
  const [loading, setLoading] = useState(true);

  // Selecciones
  const [selectedPuntoIds, setSelectedPuntoIds] = useState<number[]>([]);
  const [selectedVehiculoIds, setSelectedVehiculoIds] = useState<number[]>([]);

  // Parámetros de la Jornada
  const [horaInicio, setHoraInicio] = useState('06:00');
  const [precioDiesel, setPrecioDiesel] = useState(3.74);

  // Parámetros avanzados plegables
  const [mostrarAvanzado, setMostrarAvanzado] = useState(false);
  const [metodo, setMetodo] = useState<'sequential' | 'openmp' | 'mpi' | 'hybrid'>('hybrid');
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
        const [pts, vecs, gRes, rRes] = await Promise.all([
          api.getPuntos(true),
          api.getVehiculos(true),
          api.getGaraje(),
          api.getRelleno(),
        ]);
        setPuntos(pts);
        setVehiculos(vecs);
        setGaraje(gRes);
        setRelleno(rRes);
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
        precio_diesel_bs: precioDiesel,
        hora_inicio: horaInicio,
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
        Cargando parámetros de jornada y flota municipal...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabecera y Botón Principal */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
              Planificación Operativa Diaria
            </span>
          </div>
          <h2 className="text-xl font-bold text-white mt-1">
            Optimización de Rutas de Recolección en Yacuiba
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Salida de Maestranza Municipal, visitas a puntos, descargas intermedias en Relleno Sanitario y retorno al garaje.
          </p>
        </div>

        <div>
          <button
            onClick={handleEjecutar}
            disabled={ejecutando}
            className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 text-white font-bold text-sm hover:bg-emerald-600 transition shadow-lg shadow-emerald-500/25 disabled:opacity-50"
          >
            {ejecutando ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                Calculando Rutas Óptimas...
              </>
            ) : (
              <>
                <Play className="w-5 h-5 fill-current" />
                INICIAR OPTIMIZACIÓN
              </>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-300 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
            {errorMsg}
          </span>
          <button onClick={() => setErrorMsg(null)} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* Ubicaciones Clave: Garaje vs Relleno Sanitario */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 flex-shrink-0">
            <Warehouse className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="text-[10px] uppercase font-bold text-blue-400 tracking-wider">Garaje de Origen y Retorno</p>
            <p className="text-xs font-bold text-white mt-0.5">{garaje?.nombre || 'Maestranza Municipal'}</p>
            <p className="text-[11px] text-slate-400">{garaje?.direccion}</p>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">Lugar de Descarga / Disposición Final</p>
            <p className="text-xs font-bold text-white mt-0.5">{relleno?.nombre || 'Relleno Sanitario Municipal'}</p>
            <p className="text-[11px] text-slate-400">{relleno?.direccion}</p>
          </div>
        </div>
      </div>

      {/* Configuración de Jornada y Selección */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Camiones */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-400" />
              Camiones Disponibles ({selectedVehiculoIds.length}/{vehiculos.length})
            </h3>
            <button
              onClick={() =>
                setSelectedVehiculoIds(
                  selectedVehiculoIds.length === vehiculos.length ? [] : vehiculos.map((v) => v.id)
                )
              }
              className="text-[11px] text-emerald-400 hover:underline font-medium"
            >
              {selectedVehiculoIds.length === vehiculos.length ? 'Deseleccionar' : 'Todos'}
            </button>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {vehiculos.map((v) => {
              const checked = selectedVehiculoIds.includes(v.id);
              return (
                <label
                  key={v.id}
                  className={`flex items-center justify-between p-2 rounded-xl text-xs cursor-pointer border transition ${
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
                          setSelectedVehiculoIds(selectedVehiculoIds.filter((id) => id !== v.id));
                        } else {
                          setSelectedVehiculoIds([...selectedVehiculoIds, v.id]);
                        }
                      }}
                      className="rounded border-slate-700 text-emerald-500 focus:ring-0"
                    />
                    <span className="font-semibold">{v.codigo}</span>
                    <span className="text-slate-400 text-[11px]">({v.nombre})</span>
                  </div>
                  <span className="font-mono text-emerald-400 font-bold">{v.capacidad_kg} kg</span>
                </label>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-800 text-[11px] flex justify-between text-slate-400">
            <span>Capacidad Total Flota:</span>
            <span className="font-mono font-bold text-emerald-400">{totalCapacidadSeleccionada} kg</span>
          </div>
        </div>

        {/* Puntos de Recolección */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-400" />
              Puntos a Atender ({selectedPuntoIds.length}/{puntos.length})
            </h3>
            <button
              onClick={() =>
                setSelectedPuntoIds(
                  selectedPuntoIds.length === puntos.length ? [] : puntos.map((p) => p.id)
                )
              }
              className="text-[11px] text-emerald-400 hover:underline font-medium"
            >
              {selectedPuntoIds.length === puntos.length ? 'Deseleccionar' : 'Todos'}
            </button>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {puntos.map((p, index) => {
              const checked = selectedPuntoIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={`flex items-center justify-between p-2 rounded-xl text-xs cursor-pointer border transition ${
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
                    <span className="truncate max-w-[140px] text-slate-300">
                      {index + 1}. {p.nombre}
                    </span>
                  </div>
                  <span className="font-mono text-emerald-400 font-bold">{p.demanda_kg} kg</span>
                </label>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-800 text-[11px] flex justify-between text-slate-400">
            <span>Demanda Total Residuos:</span>
            <span className="font-mono font-bold text-amber-400">{totalDemandaSeleccionada} kg</span>
          </div>
        </div>

        {/* Parámetros Operativos de la Jornada */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
          <div className="pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              Parámetros de Operación
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Hora de Salida de Maestranza</label>
              <input
                type="text"
                value={horaInicio}
                onChange={(e) => setHoraInicio(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Precio Diésel (Bs / Litro)</label>
              <input
                type="number"
                step="0.01"
                value={precioDiesel}
                onChange={(e) => setPrecioDiesel(parseFloat(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500 font-mono"
              />
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setMostrarAvanzado(!mostrarAvanzado)}
                className="text-[11px] text-slate-400 hover:text-emerald-400 flex items-center gap-1 font-medium transition"
              >
                {mostrarAvanzado ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                {mostrarAvanzado ? 'Ocultar Opciones de Clúster' : 'Opciones Avanzadas de Clúster'}
              </button>

              {mostrarAvanzado && (
                <div className="mt-2.5 p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-[11px]">
                  <div>
                    <label className="text-slate-400 block mb-0.5">Modo de Cómputo</label>
                    <select
                      value={metodo}
                      onChange={(e) => setMetodo(e.target.value as any)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-white text-[11px] outline-none"
                    >
                      <option value="hybrid">Híbrido (MPI + OpenMP 12 Hilos)</option>
                      <option value="mpi">OpenMPI (3 Nodos Virtuales)</option>
                      <option value="openmp">OpenMP (Multi-hilo Local)</option>
                      <option value="sequential">Secuencial de Referencia</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-400 block mb-0.5">Iteraciones</label>
                      <input
                        type="number"
                        value={iteraciones}
                        onChange={(e) => setIteraciones(parseInt(e.target.value))}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-white text-[11px] font-mono outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-0.5">Hilos OMP</label>
                      <input
                        type="number"
                        value={numHilos}
                        onChange={(e) => setNumHilos(parseInt(e.target.value))}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-white text-[11px] font-mono outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Resultados de la Solución Calculada */}
      {resultado && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">
                  Solución Operativa Factible Generada
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Calculada con algoritmo <b>{resultado.metodo.toUpperCase()}</b> en {resultado.tiempo_ms} ms.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {resultado.id && (
                <button
                  onClick={() => window.open(`/api/optimizar/historial/${resultado.id}/pdf`, '_blank')}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-bold transition"
                  title="Descargar informe PDF de esta optimización"
                >
                  <FileText className="w-3.5 h-3.5" />
                  PDF
                </button>
              )}
              {onNavigateToHistorial && (
                <button
                  onClick={onNavigateToHistorial}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold transition"
                >
                  <History className="w-3.5 h-3.5 text-emerald-400" />
                  Ver Historial
                </button>
              )}
              <button
                onClick={onNavigateToMap}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold hover:bg-emerald-500/20 transition"
              >
                Ver en Mapa
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tarjetas de Métricas de Costos y Combustible */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400">Distancia Total Recorrida</p>
              <p className="text-lg font-bold text-white font-mono mt-0.5">
                {resultado.distancia_total_km} <span className="text-xs text-slate-400">km</span>
              </p>
              <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                <TrendingDown className="w-3 h-3" /> Ahorro: {resultado.distancia_ahorrada_km} km
              </p>
            </div>

            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Fuel className="w-3 h-3 text-amber-400" /> Combustible Estimado
              </p>
              <p className="text-lg font-bold text-amber-400 font-mono mt-0.5">
                {resultado.combustible_estimado_l} <span className="text-xs text-slate-400">L</span>
              </p>
              <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                <TrendingDown className="w-3 h-3" /> Ahorro: {resultado.combustible_ahorrado_l} L
              </p>
            </div>

            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Coins className="w-3 h-3 text-emerald-400" /> Costo de Combustible
              </p>
              <p className="text-lg font-bold text-emerald-400 font-mono mt-0.5">
                Bs {resultado.costo_total_estimado_bs}
              </p>
              <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                <TrendingDown className="w-3 h-3" /> Ahorro en combustible: Bs {resultado.costo_ahorrado_bs}
              </p>
            </div>

            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Trash2 className="w-3 h-3 text-teal-400" /> Descargas en Relleno
              </p>
              <p className="text-lg font-bold text-teal-400 font-mono mt-0.5">
                {resultado.total_viajes_relleno} <span className="text-xs text-slate-400">viajes</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                15 min por descarga
              </p>
            </div>
          </div>

          {/* Rutas por Camión */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Asignación de Rutas y Horarios por Vehículo
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {resultado.rutas.map((r) => (
                <div
                  key={r.vehiculo_id}
                  className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold text-white">{r.vehiculo_codigo}</span>
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      {r.carga_kg} / {r.capacidad_kg} kg
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-400 font-mono">
                    <div>
                      <span>Recorrido:</span>
                      <p className="font-bold text-white">{r.distancia_km} km</p>
                    </div>
                    <div>
                      <span>Tiempo Estimado:</span>
                      <p className="font-bold text-white">{r.tiempo_total_min} min</p>
                    </div>
                    <div>
                      <span>Combustible:</span>
                      <p className="font-bold text-white">{r.combustible_l} L</p>
                    </div>
                  </div>

                  {r.viajes && r.viajes.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-800/80 text-[11px]">
                      <p className="text-[10px] uppercase font-bold text-slate-400">Desglose de Viajes y Descargas:</p>
                      {r.viajes.map((v) => (
                        <div key={v.numero_viaje} className="bg-slate-900/80 p-2 rounded-lg border border-slate-800/80 flex items-center justify-between">
                          <div>
                            <span className="text-slate-300 font-semibold">Viaje #{v.numero_viaje}: </span>
                            <span className="text-slate-400">{v.puntos_visitados.length} paradas</span>
                            <span className="text-slate-500"> → Descarga en {v.destino_descarga}</span>
                          </div>
                          <div className="text-right font-mono">
                            <span className="text-emerald-400 font-bold">{v.carga_recolectada_kg} kg</span>
                            {v.hora_descarga_estimada && (
                              <p className="text-[10px] text-slate-400">Hora: {v.hora_descarga_estimada}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
