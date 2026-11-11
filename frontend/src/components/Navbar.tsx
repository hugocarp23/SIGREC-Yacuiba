import React from 'react';
import { LogOut, Server, ShieldCheck, Activity } from 'lucide-react';
import { ClusterStatusData } from '../types';

interface NavbarProps {
  userName: string;
  userRole: string;
  clusterStatus?: ClusterStatusData | null;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  userName,
  userRole,
  clusterStatus,
  onLogout
}) => {
  const isOnline = clusterStatus?.activo ?? false;
  const activeNodes = clusterStatus?.nodos_activos ?? 0;

  return (
    <header className="h-16 bg-slate-900/90 backdrop-blur border-b border-slate-800 px-6 flex items-center justify-between sticky top-0 z-40">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black text-sm tracking-wider">
            SG
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-100 flex items-center gap-2">
              SIGREC
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-normal">
                Yacuiba · Gran Chaco
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              TEL-420 Sistemas Paralelos · UAJMS
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Cluster Status Pill */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800/80 border border-slate-700 text-xs">
          <span className="relative flex h-2.5 w-2.5">
            {isOnline ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </>
            ) : (
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
            )}
          </span>
          <Server className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-300 font-medium">
            Clúster: {isOnline ? `${activeNodes}/3 Nodos OK` : 'Modo Standalone'}
          </span>
        </div>

        {/* User Info & Logout */}
        <div className="flex items-center gap-3 pl-3 border-l border-slate-800">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-semibold text-slate-200">{userName}</p>
            <p className="text-[10px] text-emerald-400 font-medium flex items-center justify-end gap-1">
              <ShieldCheck className="w-3 h-3" /> {userRole.toUpperCase()}
            </p>
          </div>
          <button
            onClick={onLogout}
            title="Cerrar sesión"
            className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
