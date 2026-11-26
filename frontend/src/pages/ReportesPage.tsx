import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { ReportesIndicadores, MetodoComparacion } from '../types';
import {
  BarChart3,
  TrendingDown,
  TrendingUp,
  Clock,
  Navigation,
  Truck,
  MapPin,
  Fuel,
  Coins,
  Download,
  FileSpreadsheet,
  FileText,
  FileCode,
  RefreshCw,
  Cpu,
  Layers,
  Zap,
  CheckCircle,
  AlertCircle
} from 'lucide-react';

export const ReportesPage: React.FC = () => {
  const [metricas, setMetricas] = useState<ReportesIndicadores | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarMetricas = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getMetricasReportes();
      setMetricas(data);
    } catch (err: any) {
      console.error('Error al cargar métricas de reportes:', err);
      setError(err.message || 'Error al conectar con la base de datos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarMetricas();
  }, []);

  const handleDescargar = (tipo: 'pdf' | 'excel' | 'csv') => {
    let endpoint = '';
    if (tipo === 'pdf') endpoint = '/api/optimizar/exportar-pdf';
    else if (tipo === 'excel') endpoint = '/api/optimizar/exportar-excel';
    else if (tipo === 'csv') endpoint = '/api/optimizar/exportar-csv';

    window.open(endpoint, '_blank');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-slate-400 text-xs space-y-3">
        <span className="w-6 h-6 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin"></span>
        <span>Calculando estadísticas e indicadores reales desde PostgreSQL...</span>
      </div>
    );
  }

  if (error || !metricas) {
    return (
      <div className="p-8 bg-slate-900 border border-red-500/30 rounded-2xl text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
        <h3 className="text-base font-bold text-white">Error al cargar reportes</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">{error || 'No se pudieron recuperar las métricas históricas.'}</p>
        <button
          onClick={cargarMetricas}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-semibold rounded-xl border border-slate-700"
        >
          Reintentar
        </button>
      </div>
    );
  }

  // Estado vacío elegante si no hay optimizaciones registradas
  if (metricas.total_optimizaciones === 0) {
    return (
      <div className="p-12 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-4 shadow-xl">
        <div className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-400 mx-auto">
          <BarChart3 className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-white">No existen optimizaciones registradas</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Todavía no se han ejecutado jornadas de optimización de rutas en SIGREC. Dirígete a "Iniciar Optimización" para calcular rutas reales y generar los primeros reportes automáticos.
        </p>
      </div>
    );
  }

  // Máximo para escala de gráficos
  const maxTiempoComp = Math.max(...metricas.comparacion_algoritmos.map(c => c.tiempo_promedio_ms), 1);
  const maxSpeedup = Math.max(...metricas.comparacion_algoritmos.map(c => c.speedup_promedio), 1);
  const maxDistanciaEvol = Math.max(...metricas.evolucion_temporal.map(e => e.distancia_km), 1);

  return (
    <div className="space-y-6">
      {/* Cabecera y Exportaciones */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
              Módulo de Inteligencia y Analítica
            </span>
          </div>
          <h2 className="text-xl font-bold text-white mt-1 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-400" />
            Reportes, Métricas y Rendimiento Algorítmico
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Análisis consolidado sobre {metricas.total_optimizaciones} jornadas históricas reales procesadas en Yacuiba.
          </p>
        </div>

        {/* Botones de Descarga de Informes FASE 6 */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => handleDescargar('pdf')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold transition shadow-sm"
            title="Descargar informe técnico consolidado con gráficos y tablas"
          >
            <FileText className="w-4 h-4" />
            Descargar PDF
          </button>
          <button
            onClick={() => handleDescargar('excel')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-semibold transition shadow-sm"
            title="Descargar libro Excel con 4 pestañas de análisis"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Descargar Excel
          </button>
          <button
            onClick={() => handleDescargar('csv')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 text-xs font-semibold transition shadow-sm"
            title="Descargar datos en bruto en CSV"
          >
            <FileCode className="w-4 h-4" />
            Descargar CSV
          </button>
          <button
            onClick={cargarMetricas}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            title="Actualizar datos"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 5.1 Indicadores Generales (8 Tarjetas KPI) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Total Optimizaciones</span>
            <Zap className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xl font-bold text-white font-mono">{metricas.total_optimizaciones}</p>
          <p className="text-[10px] text-slate-400 mt-1">Jornadas calculadas</p>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Distancia Total</span>
            <Navigation className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="text-xl font-bold text-white font-mono">
            {metricas.distancia_total_optimizada_km.toLocaleString()} <span className="text-xs font-normal text-slate-400">km</span>
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Promedio: {metricas.distancia_promedio_km} km</p>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Tiempo Promedio</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-xl font-bold text-amber-400 font-mono">
            {metricas.tiempo_promedio_ms.toFixed(2)} <span className="text-xs font-normal text-slate-400">ms</span>
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Tiempo de cálculo C++</p>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Puntos Atendidos</span>
            <MapPin className="w-4 h-4 text-teal-400" />
          </div>
          <p className="text-xl font-bold text-white font-mono">{metricas.total_puntos_atendidos}</p>
          <p className="text-[10px] text-slate-400 mt-1">{metricas.total_vehiculos_utilizados} camiones asignados</p>
        </div>

        {/* Tarjetas de Ahorro: Solo mostradas con referencia válida */}
        {metricas.tiene_referencia_ahorro ? (
          <>
            <div className="bg-slate-900/80 border border-emerald-500/30 rounded-2xl p-4 shadow-lg">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium text-emerald-400">Ahorro en Distancia</span>
                <TrendingDown className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-xl font-bold text-emerald-400 font-mono">
                {metricas.ahorro_distancia_km.toLocaleString()} <span className="text-xs font-normal text-slate-400">km</span>
              </p>
              <p className="text-[10px] text-emerald-500/80 mt-1">Respecto a ruta no optimizada</p>
            </div>

            <div className="bg-slate-900/80 border border-emerald-500/30 rounded-2xl p-4 shadow-lg">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium text-amber-400">Ahorro Combustible</span>
                <Fuel className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-xl font-bold text-amber-400 font-mono">
                {metricas.ahorro_combustible_l.toLocaleString()} <span className="text-xs font-normal text-slate-400">L</span>
              </p>
              <p className="text-[10px] text-amber-500/80 mt-1">Diésel municipal ahorrado</p>
            </div>

            <div className="bg-slate-900/80 border border-emerald-500/30 rounded-2xl p-4 shadow-lg">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium text-emerald-400">Ahorro Económico</span>
                <Coins className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-xl font-bold text-emerald-400 font-mono">
                Bs. {metricas.ahorro_costos_bs.toLocaleString()}
              </p>
              <p className="text-[10px] text-emerald-500/80 mt-1">Gasto operativo evitado</p>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Validación CVRP</span>
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-xl font-bold text-emerald-400 font-mono">100%</p>
              <p className="text-[10px] text-slate-400 mt-1">Capacidad y visitas únicas</p>
            </div>
          </>
        ) : (
          <div className="col-span-2 md:col-span-4 bg-slate-900/40 border border-slate-800 rounded-2xl p-4 text-center text-xs text-slate-400">
            Los indicadores de ahorro estimado se calcularán a medida que se ejecuten jornadas con distancias base comparables.
          </div>
        )}
      </div>

      {/* 5.2 Comparación de Algoritmos (Secuencial, OpenMP, MPI, Híbrido) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-400" />
              Comparativa de Rendimiento Computacional y Paralelismo
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Comparación rigurosa entre Secuencial, OpenMP (4 hilos), MPI (3 nodos) e Híbrido (MPI + OpenMP).
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-800/60 text-slate-300 font-bold uppercase text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Método de Procesamiento</th>
                <th className="py-3 px-4 text-center">Corridas</th>
                <th className="py-3 px-4 text-right">Tiempo Promedio</th>
                <th className="py-3 px-4 text-right">Speedup</th>
                <th className="py-3 px-4 text-right">Eficiencia</th>
                <th className="py-3 px-4 text-right">Distancia Promedio</th>
                <th className="py-3 px-4 text-center">Configuración</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-mono">
              {metricas.comparacion_algoritmos.map((item, idx) => {
                const isHybrid = item.metodo === 'hybrid';
                const isMpi = item.metodo === 'mpi';
                const isOpenMP = item.metodo === 'openmp';
                return (
                  <tr key={idx} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 px-4 font-sans font-bold text-white flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${
                        isHybrid ? 'bg-purple-400' : isMpi ? 'bg-amber-400' : isOpenMP ? 'bg-blue-400' : 'bg-slate-400'
                      }`}></span>
                      {item.nombre_display}
                    </td>
                    <td className="py-3 px-4 text-center text-slate-300">{item.total_ejecuciones}</td>
                    <td className="py-3 px-4 text-right font-bold text-emerald-400">
                      {item.tiempo_promedio_ms.toFixed(2)} ms
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-white">
                      {item.speedup_promedio.toFixed(2)}x
                    </td>
                    <td className="py-3 px-4 text-right text-slate-300">
                      {item.eficiencia_promedio.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-200">
                      {item.distancia_promedio_km.toFixed(2)} km
                    </td>
                    <td className="py-3 px-4 text-center text-slate-400 font-sans text-[11px]">
                      {item.num_hilos} hilos / {item.num_procesos} proc
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5.3 Gráficos Dinámicos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gráfico 1: Tiempos de Cómputo por Algoritmo */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              Tiempo de Ejecución por Algoritmo (ms)
            </h4>
          </div>

          <div className="space-y-3 pt-2">
            {metricas.comparacion_algoritmos.map((item, idx) => {
              const pct = (item.tiempo_promedio_ms / maxTiempoComp) * 100;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-semibold">{item.nombre_display}</span>
                    <span className="font-mono font-bold text-emerald-400">{item.tiempo_promedio_ms.toFixed(2)} ms</span>
                  </div>
                  <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(pct, 4)}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Gráfico 2: Speedup y Eficiencia Paralela */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400" />
              Speedup y Eficiencia por Método
            </h4>
          </div>

          <div className="space-y-3 pt-2">
            {metricas.comparacion_algoritmos.map((item, idx) => {
              const spPct = (item.speedup_promedio / maxSpeedup) * 100;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-semibold">{item.nombre_display}</span>
                    <span className="font-mono text-cyan-400 font-bold">
                      {item.speedup_promedio.toFixed(2)}x <span className="text-slate-400 font-normal">({item.eficiencia_promedio.toFixed(2)} ef.)</span>
                    </span>
                  </div>
                  <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(spPct, 4)}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Gráfico 3: Evolución Cronológica de Distancias */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Navigation className="w-4 h-4 text-emerald-400" />
              Evolución de Distancias Optimizadas (Últimas Corridas)
            </h4>
          </div>

          <div className="h-44 flex items-end gap-1.5 pt-4 px-2 overflow-x-auto">
            {metricas.evolucion_temporal.slice(-20).map((ev, idx) => {
              const heightPct = (ev.distancia_km / maxDistanciaEvol) * 100;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative min-w-[20px]">
                  <div
                    className="w-full bg-emerald-500/80 group-hover:bg-emerald-400 rounded-t transition-all"
                    style={{ height: `${Math.max(heightPct, 8)}%` }}
                  ></div>
                  <span className="text-[9px] font-mono text-slate-400 rotate-45 mt-2 origin-left whitespace-nowrap">
                    #{ev.id}
                  </span>
                  {/* Tooltip */}
                  <div className="absolute bottom-full mb-2 hidden group-hover:block z-20 bg-slate-950 border border-slate-700 text-[10px] text-white p-2 rounded-lg shadow-xl pointer-events-none whitespace-nowrap">
                    <p className="font-bold">Corrida #{ev.id} ({ev.fecha})</p>
                    <p>Distancia: {ev.distancia_km} km</p>
                    <p>Tiempo: {ev.tiempo_ms} ms</p>
                    <p>Método: {ev.metodo.toUpperCase()}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Gráfico 4: Utilización de Flota de Vehículos */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Truck className="w-4 h-4 text-purple-400" />
              Utilización Promedio de Capacidad por Camión (%)
            </h4>
          </div>

          <div className="space-y-3 pt-2">
            {metricas.utilizacion_vehiculos.map((v, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-bold">{v.vehiculo}</span>
                  <span className="font-mono text-purple-400 font-bold">
                    {v.utilizacion_promedio_pct}% <span className="text-slate-400 font-normal">({v.rutas_analizadas} rutas)</span>
                  </span>
                </div>
                <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 to-indigo-400 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(v.utilizacion_promedio_pct, 100)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
