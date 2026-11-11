import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { DashboardData } from '../types';
import {
  Truck,
  MapPin,
  Route,
  Scale,
  Navigation,
  Server,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Play
} from 'lucide-react';

interface DashboardPageProps {
  onNavigate: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 10000); // Polling cada 10s
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96 text-slate-400 text-xs">
        <span className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mr-3"></span>
        Cargando indicadores municipales de Yacuiba...
      </div>
    );
  }

  const statCards = [
    {
      title: 'Camiones de Recolección',
      value: `${data?.vehiculos_disponibles ?? 0} / ${data?.total_vehiculos ?? 0}`,
      subtitle: 'Disponibles para despacho',
      icon: Truck,
      color: 'emerald',
    },
    {
      title: 'Puntos de Recojo Activos',
      value: `${data?.puntos_activos ?? 0} / ${data?.total_puntos ?? 0}`,
      subtitle: 'Demanda censada en Yacuiba',
      icon: MapPin,
      color: 'teal',
    },
    {
      title: 'Residuos Sólidos Estimados',
      value: `${(data?.demanda_total_kg ?? 0).toLocaleString()} kg`,
      subtitle: `Capacidad flota: ${(data?.capacidad_total_kg ?? 0).toLocaleString()} kg`,
      icon: Scale,
      color: 'cyan',
    },
    {
      title: 'Distancia Planificada',
      value: `${data?.distancia_acumulada_km ?? 0} km`,
      subtitle: `${data?.total_optimizaciones ?? 0} ejecuciones registradas`,
      icon: Navigation,
      color: 'amber',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900 border border-emerald-500/30 rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
        <div>
          <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-full uppercase tracking-wider">
            Sistema Activo · Municipalidad de Yacuiba
          </span>
          <h2 className="text-xl font-bold text-white mt-2">
            Panel General de Optimización de Residuos
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Cálculo de rutas óptimas (CVRP) para recolección en los distritos de Yacuiba utilizando computación paralela en clúster virtualizado de 3 nodos.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('optimizar')}
            className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-xs px-4 py-2.5 rounded-xl flex items-center gap-2 transition shadow-lg shadow-emerald-500/20"
          >
            <Play className="w-4 h-4 fill-current" />
            Nueva Optimización
          </button>
          <button
            onClick={() => onNavigate('mapa')}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs px-4 py-2.5 rounded-xl flex items-center gap-2 transition border border-slate-700"
          >
            <Route className="w-4 h-4" />
            Ver Mapa
          </button>
        </div>
      </div>

      {/* Real Indicators Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div
              key={i}
              className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg relative overflow-hidden group hover:border-slate-700 transition"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-400">{card.title}</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-white tracking-tight">{card.value}</p>
              <p className="text-[11px] text-slate-400 mt-1">{card.subtitle}</p>
            </div>
          );
        })}
      </div>

      {/* Cluster and Recent Runs Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cluster Status Widget */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <Server className="w-4 h-4 text-emerald-400" />
              Estado del Clúster de Laboratorio
            </h3>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                data?.cluster_online
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}
            >
              {data?.cluster_online ? 'ONLINE' : 'STANDALONE'}
            </span>
          </div>

          <p className="text-xs text-slate-400 mb-4">
            Infraestructura contenerizada Docker con SSH passwordless y OpenMPI configurada para la estación Dell OptiPlex 7010.
          </p>

          <div className="space-y-2.5">
            {[
              { name: 'Master (172.29.0.10)', role: 'Coordinador MPI' },
              { name: 'Worker 1 (172.29.0.11)', role: 'Nodo de Cómputo' },
              { name: 'Worker 2 (172.29.0.12)', role: 'Nodo de Cómputo' },
            ].map((node, idx) => (
              <div
                key={idx}
                className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/50 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-200">{node.name}</p>
                  <p className="text-[10px] text-slate-400">{node.role}</p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  Configurado
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={() => onNavigate('cluster')}
            className="w-full mt-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs rounded-xl border border-slate-700 transition"
          >
            Diagnóstico Completo del Clúster
          </button>
        </div>

        {/* Recent Optimizations */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              Últimas Optimizaciones Ejecutadas
            </h3>
            <button
              onClick={() => onNavigate('historial')}
              className="text-xs text-emerald-400 hover:underline font-medium"
            >
              Ver historial completo
            </button>
          </div>

          {data?.optimizaciones_recientes && data.optimizaciones_recientes.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="pb-2.5 font-semibold">ID</th>
                    <th className="pb-2.5 font-semibold">Fecha</th>
                    <th className="pb-2.5 font-semibold">Método</th>
                    <th className="pb-2.5 font-semibold">Distancia</th>
                    <th className="pb-2.5 font-semibold">Tiempo</th>
                    <th className="pb-2.5 font-semibold">Puntos/Veh.</th>
                    <th className="pb-2.5 font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {data.optimizaciones_recientes.map((opt) => (
                    <tr key={opt.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-2.5 text-slate-400">#{opt.id}</td>
                      <td className="py-2.5 text-slate-300">{opt.fecha}</td>
                      <td className="py-2.5 font-mono text-emerald-400 uppercase">
                        {opt.metodo}
                      </td>
                      <td className="py-2.5 font-semibold text-slate-100">
                        {opt.distancia_km.toFixed(2)} km
                      </td>
                      <td className="py-2.5 text-slate-300 font-mono">
                        {opt.tiempo_ms.toFixed(1)} ms
                      </td>
                      <td className="py-2.5 text-slate-400">
                        {opt.puntos} pts / {opt.vehiculos} veh.
                      </td>
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">
                          {opt.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-10 text-slate-500 text-xs">
              <p>No se han registrado optimizaciones aún.</p>
              <button
                onClick={() => onNavigate('optimizar')}
                className="mt-3 px-3 py-1.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 rounded-lg text-xs hover:bg-emerald-500/30 transition"
              >
                Ejecutar primer cálculo VRP
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
