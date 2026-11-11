import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Deposito } from '../types';
import { LeafletMap } from '../components/LeafletMap';
import { Warehouse, Save, CheckCircle, MapPin } from 'lucide-react';

export const DepositoPage: React.FC = () => {
  const [deposito, setDeposito] = useState<Deposito | null>(null);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [latitud, setLatitud] = useState(-21.9615);
  const [longitud, setLongitud] = useState(-63.6784);

  const cargarDeposito = async () => {
    try {
      setLoading(true);
      const data = await api.getDeposito();
      setDeposito(data);
      setNombre(data.nombre);
      setDireccion(data.direccion);
      setLatitud(data.latitud);
      setLongitud(data.longitud);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDeposito();
  }, []);

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    try {
      const updated = await api.updateDeposito({
        nombre,
        direccion,
        latitud,
        longitud,
      });
      setDeposito(updated);
      setMensaje('Configuración del depósito actualizada correctamente.');
    } catch (err: any) {
      console.error(err);
    } finally {
      setGuardando(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400 text-xs">
        <span className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mr-3"></span>
        Cargando configuración del depósito...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">
          Configuración del Depósito Central
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Punto de origen y retorno obligatorio de todos los recorridos vehiculares en Yacuiba.
        </p>
      </div>

      {mensaje && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-400 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4" /> {mensaje}
          </span>
          <button onClick={() => setMensaje(null)} className="text-slate-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Formulario */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-800">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
              <Warehouse className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Datos de Maestranza / Depósito</h3>
              <p className="text-[11px] text-slate-400">
                Coordenadas base para la matriz de distancias
              </p>
            </div>
          </div>

          <form onSubmit={handleGuardar} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Nombre de la Instalación
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Dirección / Referencia Urbana
              </label>
              <input
                type="text"
                required
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Latitud
                </label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={latitud}
                  onChange={(e) => setLatitud(parseFloat(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Longitud
                </label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={longitud}
                  onChange={(e) => setLongitud(parseFloat(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full mt-4 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20 disabled:opacity-50"
            >
              {guardando ? (
                'Guardando...'
              ) : (
                <>
                  <Save className="w-4 h-4" /> Guardar Cambios
                </>
              )}
            </button>
          </form>
        </div>

        {/* Mapa de visualización del depósito */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-red-400" />
            Ubicación en el Entorno Urbano de Yacuiba:
          </p>
          <LeafletMap depot={deposito} points={[]} height="380px" />
        </div>
      </div>
    </div>
  );
};
