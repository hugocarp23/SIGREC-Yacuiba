import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { History, Truck, MapPin, Clock, ArrowRight, Eye, CheckCircle, XCircle } from 'lucide-react';

export const HistorialPage: React.FC = () => {
  const [historial, setHistorial] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [detalle, setDetalle] = useState<any | null>(null);

  const cargarHistorial = async () => {
    try {
      setLoading(true);
      const data = await api.getHistorial();
      setHistorial(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarHistorial();
  }, []);

  const verDetalle = async (id: number) => {
    try {
      const data = await api.getDetalleOptimizacion(id);
      setDetalle(data);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <History className="w-5 h-5 text-emerald-400" />
          Historial y Auditoría de Optimizaciones
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Registro histórico de corridas algorítmicas, tiempos, distancias y secuencias de asignación.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tabla de Historial */}
        <div className={`${detalle ? 'lg:col-span-2' : 'lg:col-span-3'} bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl`}>
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Corridas Registradas ({historial.length})
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-800/50 text-slate-400 border-b border-slate-800 uppercase font-semibold text-[11px]">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Método</th>
                  <th className="py-3 px-4">Distancia</th>
                  <th className="py-3 px-4">Tiempo</th>
                  <th className="py-3 px-4">Hilos/Proc</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {historial.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 px-4 text-slate-400">#{item.id}</td>
                    <td className="py-3 px-4 font-sans text-slate-300">
                      {new Date(item.fecha).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 uppercase font-bold text-emerald-400 text-[11px]">
                      {item.metodo}
                    </td>
                    <td className="py-3 px-4 font-bold text-white">
                      {item.distancia_total_km.toFixed(2)} km
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {item.tiempo_ms.toFixed(1)} ms
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {item.num_hilos}h / {item.num_procesos}p
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-sans bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => verDetalle(item.id)}
                        className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-sans transition inline-flex items-center gap-1"
                        title="Ver detalle de rutas"
                      >
                        <Eye className="w-3.5 h-3.5 text-emerald-400" /> Detalle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Panel Lateral de Detalle */}
        {detalle && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Detalle de Corrida #{detalle.id}
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Método: <b className="text-emerald-400 uppercase">{detalle.metodo}</b>
                </p>
              </div>
              <button
                onClick={() => setDetalle(null)}
                className="text-slate-400 hover:text-white text-xs"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 bg-slate-800/60 rounded-xl">
                <span className="text-[10px] text-slate-400 font-sans block">Distancia:</span>
                <span className="text-sm font-bold text-white">
                  {detalle.distancia_total_km.toFixed(2)} km
                </span>
              </div>
              <div className="p-2.5 bg-slate-800/60 rounded-xl">
                <span className="text-[10px] text-slate-400 font-sans block">Tiempo:</span>
                <span className="text-sm font-bold text-emerald-400">
                  {detalle.tiempo_ms.toFixed(1)} ms
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-300">
                Rutas de Vehículos ({detalle.rutas.length}):
              </p>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {detalle.rutas.map((r: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-800/50 rounded-xl border border-slate-700/60 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-200">{r.vehiculo_codigo}</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {r.distancia_km.toFixed(2)} km
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Carga: <b className="text-slate-200">{r.carga_kg} kg</b> / {r.capacidad_kg} kg
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 bg-slate-950 p-2 rounded-lg">
                      Paradas: [0 ➔ {r.secuencia.join(' ➔ ')} ➔ 0]
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
