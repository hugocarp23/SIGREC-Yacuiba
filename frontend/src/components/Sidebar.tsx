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
  FileCheck
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onSelectTab }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'puntos', label: 'Puntos de Recojo', icon: MapPin },
    { id: 'vehiculos', label: 'Camiones y Flota', icon: Truck },
    { id: 'deposito', label: 'Depósito Maestranza', icon: Warehouse },
    { id: 'optimizar', label: 'Optimizar Rutas', icon: Route },
    { id: 'mapa', label: 'Mapa Interactivo', icon: Map },
    { id: 'benchmark', label: 'Benchmarking Paralelo', icon: Zap },
    { id: 'historial', label: 'Historial y Reportes', icon: History },
    { id: 'cluster', label: 'Nodos del Clúster', icon: Server },
  ];

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-[calc(100vh-4rem)] sticky top-16 select-none">
      <div className="p-4 border-b border-slate-800/80">
        <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50">
          <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
            Proyecto Integrador
          </p>
          <p className="text-xs text-slate-300 font-medium mt-0.5">
            Optimización CVRP en Yacuiba
          </p>
          <div className="mt-2 text-[10px] text-slate-400 space-y-0.5">
            <p>• OpenMP Multi-Hilo</p>
            <p>• OpenMPI Distribuido</p>
            <p>• Arquitectura Híbrida</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 text-[11px] text-slate-500 space-y-1">
        <p className="font-semibold text-slate-400">Docente:</p>
        <p>Ing. Elias Cassal Baldiviezo</p>
        <p className="font-semibold text-slate-400 mt-2">Integrantes:</p>
        <p>• Victor Hugo Coronado S.</p>
        <p>• Renzo Fabio Paniagua R.</p>
        <p>• Sony Anderson Rodriguez</p>
      </div>
    </aside>
  );
};
