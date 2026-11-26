import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Deposito } from '../types';
import { LocationPickerMap } from '../components/LocationPickerMap';
import { Warehouse, Trash2, Save, CheckCircle, MapPin, Clock } from 'lucide-react';

export const DepositoPage: React.FC = () => {
  const [ubicaciones, setUbicaciones] = useState<Deposito[]>([]);
  const [selectedUbicacion, setSelectedUbicacion] = useState<Deposito | null>(null);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  // Campos de edición
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [latitud, setLatitud] = useState(-21.9615);
  const [longitud, setLongitud] = useState(-63.6784);
  const [tiempoServicio, setTiempoServicio] = useState(15.0);

  const cargarUbicaciones = async () => {
    try {
      setLoading(true);
      const data = await api.getUbicaciones();
      setUbicaciones(data);
      if (data.length > 0) {
        seleccionarUbicacion(data[0]);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const seleccionarUbicacion = (ub: Deposito) => {
    setSelectedUbicacion(ub);
    setNombre(ub.nombre);
    setDireccion(ub.direccion);
    setLatitud(ub.latitud);
    setLongitud(ub.longitud);
    setTiempoServicio(ub.tiempo_servicio_min || 15.0);
    setMensaje(null);
  };

  useEffect(() => {
    cargarUbicaciones();
  }, []);

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUbicacion) return;
    setGuardando(true);
    setMensaje(null);
    try {
      const updated = await api.updateUbicacion(selectedUbicacion.id, {
        nombre,
        direccion,
        latitud,
        longitud,
        tiempo_servicio_min: Number(tiempoServicio)
      });
      setUbicaciones(ubicaciones.map(u => u.id === updated.id ? updated : u));
      setSelectedUbicacion(updated);
      setMensaje(`Ubicación "${updated.nombre}" actualizada correctamente.`);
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
        Cargando ubicaciones operativas de Yacuiba...
      </div>
    );
  }

  const garaje = ubicaciones.find(u => u.tipo === 'garaje');
  const relleno = ubicaciones.find(u => u.tipo === 'relleno_sanitario');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Warehouse className="w-6 h-6 text-emerald-400" />
          Configuración de Ubicaciones Operativas
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          El <b>Garaje Maestranza</b> (salida y retorno de camiones) y el <b>Relleno Sanitario</b> (descarga final) son dos lugares geográficamente distintos en Yacuiba.
        </p>
      </div>

      {mensaje && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-400 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4" /> {mensaje}
          </span>
          <button onClick={() => setMensaje(null)} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* Selector de Ubicación */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Garaje Card */}
        <div
          onClick={() => garaje && seleccionarUbicacion(garaje)}
          className={`cursor-pointer rounded-2xl p-4 border transition-all ${
            selectedUbicacion?.id === garaje?.id
              ? 'bg-slate-900 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xl'
              : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Warehouse className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">{garaje?.nombre}</span>
                <span className="text-[10px] uppercase font-bold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">
                  GARAJE
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{garaje?.direccion}</p>
              <p className="text-[10px] text-slate-500 font-mono mt-1">
                Coord: {garaje?.latitud.toFixed(4)}, {garaje?.longitud.toFixed(4)}
              </p>
            </div>
          </div>
        </div>

        {/* Relleno Sanitario Card */}
        <div
          onClick={() => relleno && seleccionarUbicacion(relleno)}
          className={`cursor-pointer rounded-2xl p-4 border transition-all ${
            selectedUbicacion?.id === relleno?.id
              ? 'bg-slate-900 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xl'
              : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">{relleno?.nombre}</span>
                <span className="text-[10px] uppercase font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">
                  VERTEDERO
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{relleno?.direccion}</p>
              <p className="text-[10px] text-slate-500 font-mono mt-1">
                Coord: {relleno?.latitud.toFixed(4)}, {relleno?.longitud.toFixed(4)} • Descarga: {relleno?.tiempo_servicio_min || 15} min
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Editor y Mapa */}
      {selectedUbicacion && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Formulario */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 pb-3 border-b border-slate-800">
              <MapPin className="w-4 h-4 text-emerald-400" />
              Editar Ubicación: {selectedUbicacion.nombre}
            </h3>

            <form onSubmit={handleGuardar} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Nombre Oficial</label>
                <input
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Dirección / Referencia</label>
                <input
                  type="text"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Latitud</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={latitud}
                    onChange={(e) => setLatitud(parseFloat(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-emerald-400 focus:border-emerald-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Longitud</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={longitud}
                    onChange={(e) => setLongitud(parseFloat(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-teal-400 focus:border-emerald-500 outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {selectedUbicacion.tipo === 'relleno_sanitario' ? 'Tiempo de Descarga en Relleno (min)' : 'Tiempo de Salida / Preparación en Garaje (min)'}
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={tiempoServicio}
                  onChange={(e) => setTiempoServicio(parseFloat(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:border-emerald-500 outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={guardando}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 text-white font-bold text-xs hover:bg-emerald-600 transition shadow-lg shadow-emerald-500/20"
              >
                <Save className="w-4 h-4" />
                {guardando ? 'Guardando...' : 'Guardar Coordenadas y Configuración'}
              </button>
            </form>
          </div>

          {/* Selector en Mapa */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-400" />
              Selección en Mapa de Yacuiba
            </h3>
            <p className="text-[11px] text-slate-400">
              Haz clic sobre el mapa o arrastra el marcador para fijar la ubicación exacta.
            </p>

            <LocationPickerMap
              lat={latitud}
              lon={longitud}
              pointName={nombre}
              height="320px"
              onChange={(newLat, newLon) => {
                setLatitud(newLat);
                setLongitud(newLon);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
