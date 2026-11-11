import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { ClusterStatusData } from '../types';
import { Server, RefreshCw, CheckCircle, XCircle, Terminal, Shield, Activity, Cpu } from 'lucide-react';

export const ClusterPage: React.FC = () => {
  const [status, setStatus] = useState<ClusterStatusData | null>(null);
  const [loading, setLoading] = useState(true);

  const consultarEstado = async () => {
    try {
      setLoading(true);
      const res = await api.getClusterStatus();
      setStatus(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    consultarEstado();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Server className="w-5 h-5 text-emerald-400" />
            Infraestructura de Clúster de Laboratorio (3 Nodos)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Monitor de estado real de contenedores Docker, red bridge y comunicación OpenMPI (TEL-420 Hito 2).
          </p>
        </div>

        <button
          onClick={consultarEstado}
          disabled={loading}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-2 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Verificar Conectividad
        </button>
      </div>

      {/* Cluster Overview Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`w-3 h-3 rounded-full ${
                status?.activo ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <h3 className="text-sm font-bold text-white">
              {status?.activo
                ? `Clúster Activo: ${status.nodos_activos} de ${status.total_nodos} Nodos en Línea`
                : 'Clúster No Inicializado (Modo Standalone / Fallback Local)'}
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Topología: Red interna Docker tipo bridge (172.29.0.0/16) con SSH sin contraseña entre nodos.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono">
          <div className="px-3 py-1.5 bg-slate-800 rounded-xl border border-slate-700">
            <span className="text-slate-400">Red: </span>
            <span className="text-emerald-400 font-bold">172.29.0.0/16</span>
          </div>
          <div className="px-3 py-1.5 bg-slate-800 rounded-xl border border-slate-700">
            <span className="text-slate-400">Slots: </span>
            <span className="text-cyan-400 font-bold">4 slots / nodo</span>
          </div>
        </div>
      </div>

      {/* Nodes Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {status?.nodos.map((nodo, idx) => (
          <div
            key={idx}
            className={`bg-slate-900 border rounded-2xl p-5 shadow-xl transition space-y-4 ${
              nodo.conectado
                ? 'border-emerald-500/30 hover:border-emerald-500/50'
                : 'border-slate-800'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                  {nodo.rol.toUpperCase()}
                </span>
                <h3 className="text-sm font-bold text-white mt-2">{nodo.nombre}</h3>
                <p className="text-xs font-mono text-emerald-400 mt-0.5">{nodo.ip}</p>
              </div>

              <span
                className={`p-1.5 rounded-xl border ${
                  nodo.conectado
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}
              >
                {nodo.conectado ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
              </span>
            </div>

            <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Estado de Red:</span>
                <span className={`font-semibold ${nodo.conectado ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {nodo.conectado ? 'Conectado (Puerto 22 OK)' : 'Sin respuesta'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Latencia TCP:</span>
                <span className="font-mono text-slate-200">
                  {nodo.latencia_ms ? `${nodo.latencia_ms} ms` : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Servicio SSH:</span>
                <span className="text-slate-300 font-mono text-[11px]">Puerto 22 accesible</span>
              </div>
            </div>

            <div className="p-2.5 bg-slate-950/60 rounded-xl border border-slate-800 text-[11px] text-slate-400">
              {nodo.detalles}
            </div>
          </div>
        ))}
      </div>

      {/* Terminal Commands Guide */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-400" />
          Comandos de Gestión del Clúster (Ubuntu / Dell OptiPlex 7010)
        </h3>

        <div className="space-y-3 text-xs font-mono">
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-500 font-sans font-semibold text-[10px] block">
              1. Levantar la infraestructura completa con Docker Compose:
            </span>
            <code className="text-emerald-400 select-all">docker compose up -d --build</code>
          </div>

          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-500 font-sans font-semibold text-[10px] block">
              2. Demostración de conectividad y ejecución paralela (Hito 2):
            </span>
            <code className="text-cyan-400 select-all">./scripts/demo_hito2.sh</code>
          </div>

          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-500 font-sans font-semibold text-[10px] block">
              3. Ejecutar benchmark automático en clúster:
            </span>
            <code className="text-amber-400 select-all">./scripts/benchmark.sh</code>
          </div>
        </div>
      </div>
    </div>
  );
};
