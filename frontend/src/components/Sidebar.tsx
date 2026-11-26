import React from 'react';
import {
  LayoutDashboard,
  MapPin,
  Truck,
  Warehouse,
  Route,
  Map,
  Zap,
  History,
  Server,
  ShieldAlert,
  BarChart3
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onSelectTab }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard General', icon: LayoutDashboard },
    { id: 'optimizar', label: 'Iniciar Optimización', icon: Route },
    { id: 'mapa', label: 'Mapa de Yacuiba', icon: Map },
    { id: 'incidencias', label: 'Incidencias y Reoptimización', icon: ShieldAlert },
    { id: 'puntos', label: 'Puntos de Recojo', icon: MapPin },
    { id: 'vehiculos', label: 'Camiones y Flota', icon: Truck },
    { id: 'deposito', label: 'Ubicaciones (Garaje / Relleno)', icon: Warehouse },
    { id: 'benchmark', label: 'Benchmarking Académico', icon: Zap },
    { id: 'historial', label: 'Historial de Optimizaciones', icon: History },
    { id: 'reportes', label: 'Reportes y Estadísticas', icon: BarChart3 },
    { id: 'cluster', label: 'Nodos del Clúster', icon: Server },
  ];

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-[calc(100vh-4rem)] sticky top-16 select-none flex-shrink-0">
      <div className="p-4 border-b border-slate-800/80">
        <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50">
          <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
            SIGREC Yacuiba
          </p>
          <p className="text-xs text-slate-300 font-medium mt-0.5">
            Optimización CVRP Multiviaje
          </p>
          <div className="mt-2 text-[10px] text-slate-400 space-y-0.5">
            <p>• Clúster MPI (3 Nodos)</p>
            <p>• OpenMP 12 Hilos</p>
            <p>• Relleno Sanitario + Garaje</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 text-[10px] text-slate-500 space-y-0.5">
        <p className="font-semibold text-slate-400">TEL-420 · Sistemas Paralelos</p>
        <p>Docente: Ing. Elias Cassal B.</p>
        <p className="text-slate-500 pt-1">Dell OptiPlex 7010 · UAJMS</p>
      </div>
    </aside>
  );
};
