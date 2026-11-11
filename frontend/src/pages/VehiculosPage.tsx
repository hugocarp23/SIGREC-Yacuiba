import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Vehiculo } from '../types';
import { Plus, Trash2, Truck, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

export const VehiculosPage: React.FC = () => {
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  // Formulario nuevo vehículo
  const [formCodigo, setFormCodigo] = useState('');
  const [formNombre, setFormNombre] = useState('');
  const [formCapacidad, setFormCapacidad] = useState(5000);

  const cargarVehiculos = async () => {
    try {
      setLoading(true);
      const data = await api.getVehiculos();
      setVehiculos(data);
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarVehiculos();
  }, []);

  const handleToggleDisponible = async (vehiculo: Vehiculo) => {
    try {
      await api.updateVehiculo(vehiculo.id, { disponible: !vehiculo.disponible });
      setVehiculos((prev) =>
        prev.map((v) => (v.id === vehiculo.id ? { ...v, disponible: !v.disponible } : v))
      );
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    }
  };

  const handleEliminar = async (id: number) => {
    if (!confirm('¿Confirma la baja de este camión recolector de la flota?')) return;
    try {
      await api.deleteVehiculo(id);
      setVehiculos((prev) => prev.filter((v) => v.id !== id));
      setMensaje({ tipo: 'ok', texto: 'Vehículo eliminado correctamente.' });
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    }
  };

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const nuevo = await api.createVehiculo({
        codigo: formCodigo.toUpperCase().trim(),
        nombre: formNombre.trim(),
        capacidad_kg: formCapacidad,
        estado_operativo: 'operativo',
        disponible: true,
      });
      setVehiculos((prev) => [...prev, nuevo]);
      setShowModal(false);
      setFormCodigo('');
      setFormNombre('');
      setMensaje({ tipo: 'ok', texto: 'Vehículo agregado exitosamente a la flota.' });
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    }
  };

  const capacidadTotal = vehiculos
    .filter((v) => v.disponible)
    .reduce((acc, v) => acc + v.capacidad_kg, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">
            Flota de Camiones Recolectores
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Control de unidades vehiculares, capacidades máximas y disponibilidad operativa.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold px-3.5 py-2 rounded-xl flex items-center gap-2 transition shadow-lg shadow-emerald-500/20"
        >
          <Plus className="w-4 h-4" />
          Registrar Camión
        </button>
      </div>

      {mensaje && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between border ${
            mensaje.tipo === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}
        >
          <span>{mensaje.texto}</span>
          <button onClick={() => setMensaje(null)} className="text-slate-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* Fleet Capacity Summary Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">Capacidad Operativa Total</p>
            <p className="text-xl font-bold text-white tracking-tight">
              {capacidadTotal.toLocaleString()} kg
            </p>
          </div>
        </div>
        <div className="text-xs text-slate-400 sm:text-right">
          <p>
            Flota activa: <b className="text-slate-200">{vehiculos.filter((v) => v.disponible).length}</b> de{' '}
            <b className="text-slate-200">{vehiculos.length}</b> unidades
          </p>
          <p className="text-[11px] text-emerald-400 mt-0.5">
            Cumple con restricción estricta de capacidad CVRP
          </p>
        </div>
      </div>

      {/* Grid of Vehicles */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {vehiculos.map((v) => (
          <div
            key={v.id}
            className={`bg-slate-900 border rounded-2xl p-5 transition shadow-lg ${
              v.disponible ? 'border-slate-800 hover:border-slate-700' : 'border-slate-800/40 opacity-60'
            }`}
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                  {v.codigo}
                </span>
                <h3 className="text-sm font-bold text-white mt-2">{v.nombre}</h3>
              </div>
              <button
                onClick={() => handleEliminar(v.id)}
                className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition"
                title="Dar de baja vehículo"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="my-4 pt-3 border-t border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Capacidad Máxima:</span>
                <span className="font-bold text-slate-100 font-mono">
                  {v.capacidad_kg.toLocaleString()} kg
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Estado Operativo:</span>
                <span className="text-slate-300 capitalize">{v.estado_operativo}</span>
              </div>
            </div>

            <button
              onClick={() => handleToggleDisponible(v)}
              className={`w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition ${
                v.disponible
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {v.disponible ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5" /> Disponible para Ruteo
                </>
              ) : (
                <>
                  <XCircle className="w-3.5 h-3.5" /> No Disponible
                </>
              )}
            </button>
          </div>
        ))}
      </div>

      {/* Modal Nuevo Vehículo */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-4">
              Registrar Camión Recolector
            </h3>
            <form onSubmit={handleCrear} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Código de Identificación
                </label>
                <input
                  type="text"
                  required
                  value={formCodigo}
                  onChange={(e) => setFormCodigo(e.target.value)}
                  placeholder="Ej: CAM-04"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 uppercase focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nombre o Modelo del Vehículo
                </label>
                <input
                  type="text"
                  required
                  value={formNombre}
                  onChange={(e) => setFormNombre(e.target.value)}
                  placeholder="Ej: Mercedes-Benz Atego Compactador 15T"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Capacidad de Carga Máxima (kg)
                </label>
                <input
                  type="number"
                  step="100"
                  required
                  min="500"
                  value={formCapacidad}
                  onChange={(e) => setFormCapacidad(parseFloat(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800 mt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-semibold transition"
                >
                  Guardar Vehículo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
