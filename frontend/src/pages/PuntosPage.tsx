import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { PuntoRecoleccion } from '../types';
import {
  Plus,
  Trash2,
  Sparkles,
  Upload,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react';

export const PuntosPage: React.FC = () => {
  const [puntos, setPuntos] = useState<PuntoRecoleccion[]>([]);
  const [loading, setLoading] = useState(true);
  const [sectorFilter, setSectorFilter] = useState('todos');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  // Formulario nuevo punto
  const [formNombre, setFormNombre] = useState('');
  const [formLat, setFormLat] = useState(-21.9615);
  const [formLon, setFormLon] = useState(-63.6784);
  const [formDemanda, setFormDemanda] = useState(350);
  const [formSector, setFormSector] = useState('Centro');

  const cargarPuntos = async () => {
    try {
      setLoading(true);
      const data = await api.getPuntos(false, sectorFilter);
      setPuntos(data);
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarPuntos();
  }, [sectorFilter]);

  const handleToggleActivo = async (punto: PuntoRecoleccion) => {
    try {
      await api.updatePunto(punto.id, { activo: !punto.activo });
      setPuntos((prev) =>
        prev.map((p) => (p.id === punto.id ? { ...p, activo: !p.activo } : p))
      );
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    }
  };

  const handleEliminar = async (id: number) => {
    if (!confirm('¿Confirma la eliminación de este punto de recolección?')) return;
    try {
      await api.deletePunto(id);
      setPuntos((prev) => prev.filter((p) => p.id !== id));
      setMensaje({ tipo: 'ok', texto: 'Punto eliminado exitosamente.' });
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    }
  };

  const handleGenerarSinteticos = async () => {
    try {
      setLoading(true);
      const nuevos = await api.generarPuntosSinteticos(15, 42, false);
      setPuntos((prev) => [...prev, ...nuevos]);
      setMensaje({
        tipo: 'ok',
        texto: `Se generaron ${nuevos.length} puntos sintéticos delimitados en Yacuiba.`,
      });
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSubirCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLoading(true);
      const res = await api.importarCsv(file);
      setMensaje({
        tipo: 'ok',
        texto: `Importación CSV finalizada: ${res.importados} puntos cargados correctamente.`,
      });
      cargarPuntos();
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleCrearPunto = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const nuevo = await api.createPunto({
        nombre: formNombre,
        latitud: formLat,
        longitud: formLon,
        demanda_kg: formDemanda,
        sector: formSector,
        activo: true,
        es_simulado: false,
      });
      setPuntos((prev) => [...prev, nuevo]);
      setShowModal(false);
      setFormNombre('');
      setMensaje({ tipo: 'ok', texto: 'Punto creado exitosamente.' });
    } catch (err: any) {
      setMensaje({ tipo: 'err', texto: err.message });
    }
  };

  const puntosFiltrados = puntos.filter((p) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      p.nombre.toLowerCase().includes(term) ||
      p.sector.toLowerCase().includes(term) ||
      p.id.toString().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header and Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">
            Puntos de Recolección de Residuos
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Administración, demanda en kilogramos y geolocalización en Yacuiba.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-2 transition">
            <Upload className="w-3.5 h-3.5 text-slate-400" />
            Importar CSV
            <input type="file" accept=".csv" onChange={handleSubirCsv} className="hidden" />
          </label>

          <button
            onClick={handleGenerarSinteticos}
            className="bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 border border-teal-500/30 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-2 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            Generar Datos Yacuiba
          </button>

          <button
            onClick={() => setShowModal(true)}
            className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold px-3.5 py-2 rounded-xl flex items-center gap-2 transition shadow-lg shadow-emerald-500/20"
          >
            <Plus className="w-4 h-4" />
            Nuevo Punto
          </button>
        </div>
      </div>

      {/* Feedback Alert */}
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

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por nombre o sector..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-800/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500 transition"
          >
            <option value="todos">Todos los Sectores</option>
            <option value="Centro">Centro</option>
            <option value="San Pedro">San Pedro</option>
            <option value="Barrio Nuevo">Barrio Nuevo</option>
            <option value="San José">San José</option>
            <option value="El Prado">El Prado</option>
            <option value="Los Lapachos">Los Lapachos</option>
            <option value="Palmarcito">Palmarcito</option>
          </select>
          <span className="text-xs text-slate-400 font-mono">
            ({puntosFiltrados.length} puntos)
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-800/50 text-slate-400 border-b border-slate-800 uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Nombre del Punto</th>
                <th className="py-3 px-4">Sector</th>
                <th className="py-3 px-4">Coordenadas</th>
                <th className="py-3 px-4">Demanda (kg)</th>
                <th className="py-3 px-4">Origen</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {puntosFiltrados.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-4 font-mono text-slate-400">#{p.id}</td>
                  <td className="py-3 px-4 font-medium text-slate-200">
                    {p.nombre}
                    {p.descripcion && (
                      <p className="text-[10px] text-slate-500">{p.descripcion}</p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-300">
                    <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-medium text-[11px] border border-slate-700/60">
                      {p.sector}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                    {p.latitud.toFixed(4)}, {p.longitud.toFixed(4)}
                  </td>
                  <td className="py-3 px-4 font-bold text-emerald-400 font-mono">
                    {p.demanda_kg.toFixed(1)} kg
                  </td>
                  <td className="py-3 px-4">
                    {p.es_simulado ? (
                      <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded font-medium">
                        Simulado
                      </span>
                    ) : (
                      <span className="text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded font-medium">
                        Municipal
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      onClick={() => handleToggleActivo(p)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                        p.activo
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                          : 'bg-slate-800 text-slate-500 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {p.activo ? (
                        <>
                          <CheckCircle className="w-3 h-3" /> Activo
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3" /> Inactivo
                        </>
                      )}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => handleEliminar(p.id)}
                      className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition"
                      title="Eliminar punto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nuevo Punto */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-4">
              Registrar Nuevo Punto de Recolección
            </h3>
            <form onSubmit={handleCrearPunto} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nombre del Punto
                </label>
                <input
                  type="text"
                  required
                  value={formNombre}
                  onChange={(e) => setFormNombre(e.target.value)}
                  placeholder="Ej: Barrio San Pedro Esquina Plaza"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Latitud
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={formLat}
                    onChange={(e) => setFormLat(parseFloat(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Longitud
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={formLon}
                    onChange={(e) => setFormLon(parseFloat(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Demanda Estimada (kg)
                  </label>
                  <input
                    type="number"
                    step="1"
                    required
                    min="1"
                    value={formDemanda}
                    onChange={(e) => setFormDemanda(parseFloat(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Sector
                  </label>
                  <select
                    value={formSector}
                    onChange={(e) => setFormSector(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Centro">Centro</option>
                    <option value="San Pedro">San Pedro</option>
                    <option value="Barrio Nuevo">Barrio Nuevo</option>
                    <option value="San José">San José</option>
                    <option value="El Prado">El Prado</option>
                    <option value="Los Lapachos">Los Lapachos</option>
                    <option value="Palmarcito">Palmarcito</option>
                  </select>
                </div>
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
                  Guardar Punto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
