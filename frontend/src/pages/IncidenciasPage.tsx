import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Plus,
  Truck,
  MapPin,
  CheckCircle,
  XCircle,
  RefreshCw,
  Trash2,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { api } from '../api/client';
import { Vehiculo, PuntoRecoleccion, Incidencia } from '../types';

export const IncidenciasPage: React.FC<{ onNavigateToOptimizar?: () => void }> = ({
  onNavigateToOptimizar
}) => {
  const [incidencias, setIncidencias] = useState<Incidencia[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [puntos, setPuntos] = useState<PuntoRecoleccion[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Formulario nueva incidencia
  const [formTipo, setFormTipo] = useState<string>('averia_camion');
  const [formTitulo, setFormTitulo] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formVehiculoId, setFormVehiculoId] = useState<number | undefined>(undefined);
  const [formPuntoId, setFormPuntoId] = useState<number | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [incRes, vehRes, ptsRes] = await Promise.all([
        api.getIncidencias(),
        api.getVehiculos(),
        api.getPuntos(true)
      ]);
      setIncidencias(incRes);
      setVehiculos(vehRes);
      setPuntos(ptsRes);
      if (vehRes.length > 0 && !formVehiculoId) {
        setFormVehiculoId(vehRes[0].id);
      }
      if (ptsRes.length > 0 && !formPuntoId) {
        setFormPuntoId(ptsRes[0].id);
      }
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message || 'Error al cargar incidencias' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const handleCrearIncidencia = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMensaje(null);
    try {
      let titulo = formTitulo.trim();
      if (!titulo) {
        if (formTipo === 'averia_camion') {
          const v = vehiculos.find(x => x.id === Number(formVehiculoId));
          titulo = `Avería mecánica en ${v?.codigo || 'camión'}`;
        } else if (formTipo === 'calle_cerrada') {
          titulo = 'Cierre de vía por mantenimiento urbano';
        } else if (formTipo === 'punto_inaccesible') {
          const p = puntos.find(x => x.id === Number(formPuntoId));
          titulo = `Bloqueo de acceso al punto ${p?.nombre || ''}`;
        } else {
          titulo = 'Cierre temporal del Relleno Sanitario';
        }
      }

      const res = await api.createIncidencia({
        tipo: formTipo,
        titulo,
        descripcion: formDesc.trim() || undefined,
        vehiculo_id: formTipo === 'averia_camion' ? Number(formVehiculoId) : undefined,
        punto_id: formTipo === 'punto_inaccesible' ? Number(formPuntoId) : undefined,
        activa: true
      });

      setIncidencias([res, ...incidencias]);
      setShowModal(false);
      setFormTitulo('');
      setFormDesc('');
      setMensaje({
        tipo: 'ok',
        texto: 'Incidencia registrada. Los camiones o puntos afectados han sido actualizados.'
      });
      // Recargar vehículos/puntos para reflejar cambios de estado
      const [vRes, pRes] = await Promise.all([api.getVehiculos(), api.getPuntos(true)]);
      setVehiculos(vRes);
      setPuntos(pRes);
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolverIncidencia = async (id: number) => {
    try {
      const res = await api.updateIncidencia(id, { activa: false, resolucion: 'Incidencia atendida y resuelta' });
      setIncidencias(incidencias.map(inc => inc.id === id ? res : inc));
      setMensaje({ tipo: 'ok', texto: 'Incidencia marcada como resuelta. Capacidad rehabilitada.' });
      const [vRes, pRes] = await Promise.all([api.getVehiculos(), api.getPuntos(true)]);
      setVehiculos(vRes);
      setPuntos(pRes);
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    }
  };

  const handleEliminar = async (id: number) => {
    if (!window.confirm('¿Desea eliminar este registro de incidencia?')) return;
    try {
      await api.deleteIncidencia(id);
      setIncidencias(incidencias.filter(x => x.id !== id));
      setMensaje({ tipo: 'ok', texto: 'Incidencia eliminada.' });
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    }
  };

  const incidenciasActivas = incidencias.filter(i => i.activa);

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-amber-400" />
            Módulo de Incidencias Operativas y Reoptimización
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Gestione averías de camiones, calles cerradas y bloqueos en Yacuiba para reasignar la flota en tiempo real.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onNavigateToOptimizar && incidenciasActivas.length > 0 && (
            <button
              onClick={onNavigateToOptimizar}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold hover:bg-emerald-500/20 transition"
            >
              <RefreshCw className="w-4 h-4" />
              Reoptimizar con Flota Actual
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold hover:bg-emerald-600 transition shadow-lg shadow-emerald-500/20"
          >
            <Plus className="w-4 h-4" />
            Registrar Incidencia
          </button>
        </div>
      </div>

      {mensaje && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
            mensaje.tipo === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          <span>{mensaje.texto}</span>
          <button onClick={() => setMensaje(null)} className="text-slate-400 hover:text-white ml-2">×</button>
        </div>
      )}

      {/* Tarjetas resumen */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-400 font-medium">Incidencias Activas</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{incidenciasActivas.length}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Requieren atención o reoptimización</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-400 font-medium">Camiones Averiados / Fuera de Servicio</p>
          <p className="text-2xl font-bold text-red-400 mt-1">
            {vehiculos.filter(v => v.estado_operativo === 'averiado' || !v.disponible).length}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">De un total de {vehiculos.length} vehículos</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-400 font-medium">Puntos de Recojo Inactivos</p>
          <p className="text-2xl font-bold text-teal-400 mt-1">
            {puntos.filter(p => !p.activo).length}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Suspendidos por inaccesibilidad o cierre</p>
        </div>
      </div>

      {/* Lista de Incidencias */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            Registro de Incidencias Operativas
          </h3>
          <span className="text-xs text-slate-400">Total: {incidencias.length}</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Cargando incidencias...</div>
        ) : incidencias.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No hay incidencias registradas. El sistema opera normalmente sin bloqueos.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {incidencias.map((inc) => (
              <div key={inc.id} className="p-4 hover:bg-slate-800/30 transition flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        inc.activa
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      }`}
                    >
                      {inc.activa ? 'ACTIVA' : 'RESUELTA'}
                    </span>
                    <span className="text-xs font-semibold text-white">{inc.titulo}</span>
                  </div>

                  {inc.descripcion && (
                    <p className="text-xs text-slate-400">{inc.descripcion}</p>
                  )}

                  {inc.impacto_estimado && (
                    <p className="text-[11px] text-amber-300/80 font-mono">
                      Impacto: {inc.impacto_estimado}
                    </p>
                  )}

                  <p className="text-[10px] text-slate-500">
                    Registrado: {new Date(inc.created_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {inc.activa && (
                    <button
                      onClick={() => handleResolverIncidencia(inc.id)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20 transition"
                      title="Marcar como resuelta"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      Resolver
                    </button>
                  )}

                  <button
                    onClick={() => handleEliminar(inc.id)}
                    className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition"
                    title="Eliminar registro"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL REGISTRAR INCIDENCIA */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                Registrar Incidencia en Operación
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCrearIncidencia} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Tipo de Incidencia</label>
                <select
                  value={formTipo}
                  onChange={(e) => setFormTipo(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 outline-none"
                >
                  <option value="averia_camion">Avería mecánica de camión recolector</option>
                  <option value="calle_cerrada">Calle o tramo cerrado por obra/bloqueo</option>
                  <option value="punto_inaccesible">Punto de recolección inaccesible</option>
                  <option value="relleno_cerrado">Cierre temporal del Relleno Sanitario</option>
                </select>
              </div>

              {formTipo === 'averia_camion' && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Camión Afectado</label>
                  <select
                    value={formVehiculoId}
                    onChange={(e) => setFormVehiculoId(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 outline-none"
                  >
                    {vehiculos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.codigo} - {v.nombre} (Cap: {v.capacidad_kg} kg)
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-amber-400/80 mt-1">
                    * El camión se marcará automáticamente como no disponible para la optimización.
                  </p>
                </div>
              )}

              {formTipo === 'punto_inaccesible' && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Punto Inaccesible</label>
                  <select
                    value={formPuntoId}
                    onChange={(e) => setFormPuntoId(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 outline-none"
                  >
                    {puntos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} ({p.sector} - {p.demanda_kg} kg)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Título / Motivo (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ej: Falla en bomba hidráulica de compactación"
                  value={formTitulo}
                  onChange={(e) => setFormTitulo(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Descripción y Detalles Operativos</label>
                <textarea
                  rows={3}
                  placeholder="Detalles de la avería, ubicación actual o tiempo estimado de reparación..."
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold hover:bg-emerald-600 transition"
                >
                  {submitting ? 'Guardando...' : 'Confirmar e Inhabilitar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
