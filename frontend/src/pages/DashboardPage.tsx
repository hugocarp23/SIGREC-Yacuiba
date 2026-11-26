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
  Play,
  Fuel,
  Coins,
  ShieldAlert,
  BarChart3,
  Warehouse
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
    const interval = setInterval(loadData, 10000);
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
      title: 'Flota de Camiones',
      value: `${data?.vehiculos_disponibles ?? 0} / ${data?.total_vehiculos ?? 0}`,
      subtitle: 'Camiones operativos listos',
      icon: Truck,
      color: 'emerald',
    },
    {
      title: 'Puntos de Recojo Activos',
      value: `${data?.puntos_activos ?? 0} / ${data?.total_puntos ?? 0}`,
      subtitle: `${data?.barrios_atendidos ?? 0} distritos censados`,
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
      subtitle: `${data?.total_optimizaciones ?? 0} jornadas calculadas`,
      icon: Navigation,
      color: 'amber',
    },
    {
      title: 'Consumo Diésel Estimado',
      value: `${data?.combustible_total_l ?? 0} L`,
      subtitle: 'Cálculo según carga y tramos',
      icon: Fuel,
      color: 'emerald',
    },
    {
      title: 'Costo Operativo Estimado',
      value: `Bs ${(data?.costo_total_bs ?? 0).toLocaleString()}`,
      subtitle: 'Combustible y rodaje municipal',
      icon: Coins,
      color: 'teal',
    },
    {
      title: 'Puntos Críticos',
      value: `${data?.puntos_criticos_count ?? 0}`,
      subtitle: 'Alta demanda / prioridad',
      icon: AlertTriangle,
      color: 'amber',
    },
    {
      title: 'Nodos de Clúster Activos',
      value: `${data?.nodos_conectados ?? 3} / 3`,
      subtitle: 'Master, Worker 1 y Worker 2',
      icon: Server,
      color: 'cyan',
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
            Panel General de Recolección y Gestión de Residuos
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Optimización CVRP con múltiples viajes al Relleno Sanitario, estimación de costos y computación paralela en clúster virtualizado.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => onNavigate('optimizar')}
            className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-2 transition shadow-lg shadow-emerald-500/20"
          >
            <Play className="w-4 h-4 fill-current" />
            INICIAR OPTIMIZACIÓN
          </button>
          <button
            onClick={() => onNavigate('incidencias')}
            className="bg-slate-800 hover:bg-slate-700 text-amber-400 font-semibold text-xs px-4 py-2.5 rounded-xl flex items-center gap-2 transition border border-slate-700"
          >
            <ShieldAlert className="w-4 h-4" />
            Incidencias
          </button>
          <button
            onClick={() => onNavigate('reportes')}
            className="bg-slate-800 hover:bg-slate-700 text-teal-400 font-semibold text-xs px-4 py-2.5 rounded-xl flex items-center gap-2 transition border border-slate-700"
          >
            <BarChart3 className="w-4 h-4" />
            Reportes y Métricas
          </button>
        </div>
      </div>

      {/* Grid de 8 Indicadores Clave */}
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
            Infraestructura contenerizada con SSH sin contraseña y OpenMPI en red bridge 172.29.0.0/16.
          </p>

          <div className="space-y-2.5">
            {[
              { name: 'Master (172.29.0.10:2222)', role: 'Coordinador MPI' },
              { name: 'Worker 1 (172.29.0.11:2223)', role: 'Nodo de Cómputo' },
              { name: 'Worker 2 (172.29.0.12:2224)', role: 'Nodo de Cómputo' },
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
                  Conectado
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Runs Table */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Route className="w-4 h-4 text-emerald-400" />
                Últimas Optimizaciones Realizadas
              </h3>
              <button
                onClick={() => onNavigate('historial')}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
              >
                Ver historial completo →
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[11px] uppercase">
                    <th className="py-2.5 font-semibold">ID</th>
                    <th className="py-2.5 font-semibold">Fecha</th>
                    <th className="py-2.5 font-semibold">Método</th>
                    <th className="py-2.5 font-semibold">Distancia</th>
                    <th className="py-2.5 font-semibold">Combustible</th>
                    <th className="py-2.5 font-semibold">Costo Est.</th>
                    <th className="py-2.5 font-semibold">Descargas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {data?.optimizaciones_recientes && data.optimizaciones_recientes.length > 0 ? (
                    data.optimizaciones_recientes.map((opt) => (
                      <tr key={opt.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-2.5 text-slate-400">#{opt.id}</td>
                        <td className="py-2.5 text-slate-300 font-sans">{opt.fecha}</td>
                        <td className="py-2.5">
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase font-sans font-bold">
                            {opt.metodo}
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-200 font-bold">{opt.distancia_km} km</td>
                        <td className="py-2.5 text-amber-400">{opt.combustible_l || 0} L</td>
                        <td className="py-2.5 text-emerald-400">Bs {opt.costo_bs || 0}</td>
                        <td className="py-2.5 text-teal-400">{opt.viajes_relleno || 1} viajes</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500 font-sans">
                        No hay optimizaciones registradas aún. Inicie una nueva jornada.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Ubicación base: Maestranza Yacuiba</span>
            <span>Destino: Relleno Sanitario Municipal</span>
          </div>
        </div>
      </div>
    </div>
  );
};
