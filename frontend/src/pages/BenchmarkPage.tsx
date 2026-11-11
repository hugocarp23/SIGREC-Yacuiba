import React, { useState } from 'react';
import { api } from '../api/client';
import { BenchmarkResult, BenchmarkFila } from '../types';
import {
  Zap,
  Play,
  Download,
  BarChart2,
  TrendingUp,
  Cpu,
  Layers,
  HelpCircle,
  FileSpreadsheet
} from 'lucide-react';

export const BenchmarkPage: React.FC = () => {
  const [tamano, setTamano] = useState<'pequeno' | 'mediano' | 'grande'>('pequeno');
  const [iteraciones, setIteraciones] = useState(1500);
  const [repeticiones, setRepeticiones] = useState(3);
  const [semilla, setSemilla] = useState(42);

  const [ejecutando, setEjecutando] = useState(false);
  const [resultado, setResultado] = useState<BenchmarkResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleEjecutarBenchmark = async () => {
    setEjecutando(true);
    setErrorMsg(null);
    try {
      const res = await api.ejecutarBenchmark({
        tamano,
        iteraciones,
        repeticiones,
        semilla,
        hilos_openmp: [1, 2, 4],
        procesos_mpi: [1, 2, 3],
      });
      setResultado(res);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al ejecutar la batería de benchmarking.');
    } finally {
      setEjecutando(false);
    }
  };

  const handleExportarCsv = () => {
    window.open('/api/benchmark/exportar/csv', '_blank');
  };

  const handleExportarJson = () => {
    window.open('/api/benchmark/exportar/json', '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-emerald-400" />
            Evaluación Experimental y Benchmarking Paralelo
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Comparación rigurosa de tiempos de cómputo, Speedup S(p), Eficiencia E(p) y leyes de Amdahl / Gustafson.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportarCsv}
            className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-2 transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            Exportar CSV
          </button>
          <button
            onClick={handleExportarJson}
            className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-2 transition"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            Exportar JSON
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Fórmulas Obligatorias Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-emerald-400" />
          Fundamentos Teóricos y Métricas Formales de Rendimiento
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono">
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-500 block uppercase font-sans font-bold">
              Speedup Observado
            </span>
            <span className="text-emerald-400 text-sm font-bold">S(p) = T₁ / Tₚ</span>
            <p className="text-[10px] text-slate-400 font-sans mt-1">
              Aceleración relativa frente a la referencia secuencial T₁.
            </p>
          </div>

          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-500 block uppercase font-sans font-bold">
              Eficiencia Paralela
            </span>
            <span className="text-cyan-400 text-sm font-bold">E(p) = S(p) / p</span>
            <p className="text-[10px] text-slate-400 font-sans mt-1">
              Aprovechamiento de cada unidad de procesamiento (ideal = 1.0).
            </p>
          </div>

          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-500 block uppercase font-sans font-bold">
              Ley de Amdahl (Carga Fija)
            </span>
            <span className="text-amber-400 text-xs font-bold">S(p) = 1 / [(1-f) + f/p]</span>
            <p className="text-[10px] text-slate-400 font-sans mt-1">
              Límite teórico asintótico por la fracción secuencial (1-f).
            </p>
          </div>

          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-500 block uppercase font-sans font-bold">
              Ley de Gustafson (Escalado)
            </span>
            <span className="text-purple-400 text-xs font-bold">SG(p) = p - α(p-1)</span>
            <p className="text-[10px] text-slate-400 font-sans mt-1">
              Speedup cuando el tamaño del problema crece con p.
            </p>
          </div>
        </div>
      </div>

      {/* Configuración del Experimento */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Tamaño del Problema
            </label>
            <select
              value={tamano}
              onChange={(e) => setTamano(e.target.value as any)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:border-emerald-500"
            >
              <option value="pequeno">Pequeño (15 puntos de recojo)</option>
              <option value="mediano">Mediano (30 puntos de recojo)</option>
              <option value="grande">Grande (60 puntos de recojo)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Iteraciones por Ejecución
            </label>
            <input
              type="number"
              step="500"
              min="500"
              max="20000"
              value={iteraciones}
              onChange={(e) => setIteraciones(parseInt(e.target.value) || 1000)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2.5 font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Repeticiones (Promedio)
            </label>
            <input
              type="number"
              min="1"
              max="5"
              value={repeticiones}
              onChange={(e) => setRepeticiones(parseInt(e.target.value) || 3)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2.5 font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            onClick={handleEjecutarBenchmark}
            disabled={ejecutando}
            className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20"
          >
            {ejecutando ? (
              <span className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                Midiendo Tiempos...
              </span>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" /> Iniciar Benchmark
              </>
            )}
          </button>
        </div>
      </div>

      {/* Resultados de Benchmarking */}
      {resultado && (
        <div className="space-y-6">
          {/* Gráficos Comparativos SVG Interactivos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Gráfico 1: Tiempo de Ejecución (ms) */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-emerald-400" />
                Tiempo de Ejecución por Configuración (ms)
              </h3>
              <div className="space-y-3">
                {resultado.filas.map((f, idx) => {
                  const maxTime = Math.max(...resultado.filas.map((r) => r.tiempo_ms), 1);
                  const pct = Math.max(5, (f.tiempo_ms / maxTime) * 100);
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300 font-medium">{f.configuracion}</span>
                        <span className="font-mono text-emerald-400 font-bold">
                          {f.tiempo_ms.toFixed(1)} ms
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Gráfico 2: Speedup vs Ideal Lineal */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                Speedup S(p) vs Aceleración Lineal Ideal
              </h3>
              <div className="space-y-3">
                {resultado.filas.map((f, idx) => {
                  const maxP = Math.max(...resultado.filas.map((r) => r.unidades_p), 1);
                  const pctSpeedup = Math.min(100, (f.speedup / maxP) * 100);
                  const pctIdeal = (f.unidades_p / maxP) * 100;
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300 font-medium">
                          {f.configuracion} (p={f.unidades_p})
                        </span>
                        <span className="font-mono text-cyan-400 font-bold">
                          {f.speedup.toFixed(2)}x{' '}
                          <span className="text-[10px] text-slate-500">
                            (E={f.eficiencia.toFixed(2)})
                          </span>
                        </span>
                      </div>
                      <div className="relative w-full bg-slate-800 h-3 rounded-full overflow-hidden">
                        {/* Barra Ideal (referencia) */}
                        <div
                          className="absolute top-0 bottom-0 bg-slate-700/60 rounded-full"
                          style={{ width: `${pctIdeal}%` }}
                          title={`Ideal lineal: ${f.unidades_p}x`}
                        />
                        {/* Barra Medida */}
                        <div
                          className="relative bg-cyan-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${pctSpeedup}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Tabla Comparativa Rigurosa */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Tabla de Resultados Experimentales
              </h3>
              <span className="text-xs text-slate-400 font-mono">
                Línea base T₁: {resultado.referencia_t1_ms} ms
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-800/50 text-slate-400 border-b border-slate-800 uppercase font-semibold text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Configuración</th>
                    <th className="py-3 px-4">Método</th>
                    <th className="py-3 px-4 text-center">Unidades (p)</th>
                    <th className="py-3 px-4 text-right">Tiempo (ms)</th>
                    <th className="py-3 px-4 text-right">Distancia (km)</th>
                    <th className="py-3 px-4 text-center">Speedup S(p)</th>
                    <th className="py-3 px-4 text-center">Eficiencia E(p)</th>
                    <th className="py-3 px-4 text-right">Evaluaciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {resultado.filas.map((f, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-4 font-sans font-medium text-slate-200">
                        {f.configuracion}
                      </td>
                      <td className="py-3 px-4 uppercase text-emerald-400 text-[11px]">
                        {f.metodo}
                      </td>
                      <td className="py-3 px-4 text-center text-slate-300">{f.unidades_p}</td>
                      <td className="py-3 px-4 text-right font-bold text-white">
                        {f.tiempo_ms.toFixed(1)}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-300">
                        {f.distancia_km.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-cyan-400">
                        {f.speedup.toFixed(2)}x
                      </td>
                      <td className="py-3 px-4 text-center text-emerald-400">
                        {f.eficiencia.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-400">
                        {f.evaluaciones.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
