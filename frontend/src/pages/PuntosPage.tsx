import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { PuntoRecoleccion } from '../types';
import { LocationPickerMap } from '../components/LocationPickerMap';
import {
  Plus,
  Trash2,
  Pencil,
  Sparkles,
  Upload,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  AlertCircle,
  MapPin,
  Save,
  X
} from 'lucide-react';

export const PuntosPage: React.FC = () => {
  const [puntos, setPuntos] = useState<PuntoRecoleccion[]>([]);
  const [loading, setLoading] = useState(true);
  const [sectorFilter, setSectorFilter] = useState('todos');
  const [search, setSearch] = useState('');
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  // Modal Nuevo Punto
  const [showModal, setShowModal] = useState(false);
  const [formNombre, setFormNombre] = useState('');
  const [formLat, setFormLat] = useState(-21.9615);
  const [formLon, setFormLon] = useState(-63.6784);
  const [formDemanda, setFormDemanda] = useState(350);
  const [formSector, setFormSector] = useState('Centro');

  // Modal Edición de Punto
  const [showEditModal, setShowEditModal] = useState(false);
  const [puntoAEditar, setPuntoAEditar] = useState<PuntoRecoleccion | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [editDescripcion, setEditDescripcion] = useState('');
  const [editLatStr, setEditLatStr] = useState('-21.961500');
  const [editLonStr, setEditLonStr] = useState('-63.678400');
  const [editDemanda, setEditDemanda] = useState(350);
  const [editSector, setEditSector] = useState('Centro');
  const [editActivo, setEditActivo] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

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

  // Función de validación de coordenadas
  const validarCoordenadas = (
    latVal: string,
    lonVal: string
  ): { ok: boolean; error?: string; lat?: number; lon?: number } => {
    if (!latVal || latVal.trim() === '') {
      return { ok: false, error: 'El campo de latitud no puede estar vacío.' };
    }
    if (!lonVal || lonVal.trim() === '') {
      return { ok: false, error: 'El campo de longitud no puede estar vacío.' };
    }
    const latNum = Number(latVal);
    const lonNum = Number(lonVal);
    if (isNaN(latNum)) {
      return {
        ok: false,
        error: 'La latitud debe ser un número decimal válido (ej: -21.961500).',
      };
    }
    if (isNaN(lonNum)) {
      return {
        ok: false,
        error: 'La longitud debe ser un número decimal válido (ej: -63.678400).',
      };
    }
    if (latNum < -90 || latNum > 90) {
      return {
        ok: false,
        error: 'La latitud debe estar comprendida entre -90.0 y 90.0 grados.',
      };
    }
    if (lonNum < -180 || lonNum > 180) {
      return {
        ok: false,
        error: 'La longitud debe estar comprendida entre -180.0 y 180.0 grados.',
      };
    }
    return { ok: true, lat: latNum, lon: lonNum };
  };

  // Abrir Modal de Edición
  const handleAbrirEditar = (punto: PuntoRecoleccion) => {
    setPuntoAEditar(punto);
    setEditNombre(punto.nombre);
    setEditDescripcion(punto.descripcion || '');
    setEditLatStr(punto.latitud.toFixed(6));
    setEditLonStr(punto.longitud.toFixed(6));
    setEditDemanda(punto.demanda_kg);
    setEditSector(punto.sector);
    setEditActivo(punto.activo);
    setEditError(null);
    setShowEditModal(true);
  };

  // Guardar Cambios de Edición
  const handleGuardarEdicion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puntoAEditar) return;

    const validacion = validarCoordenadas(editLatStr, editLonStr);
    if (!validacion.ok || validacion.lat === undefined || validacion.lon === undefined) {
      setEditError(validacion.error || 'Coordenadas inválidas');
      return;
    }

    try {
      setGuardandoEdicion(true);
      setEditError(null);

      const actualizado = await api.updatePunto(puntoAEditar.id, {
        nombre: editNombre.trim(),
        descripcion: editDescripcion.trim(),
        latitud: validacion.lat,
        longitud: validacion.lon,
        demanda_kg: editDemanda,
        sector: editSector,
        activo: editActivo,
      });

      // Actualizar estado sin recargar toda la página
      setPuntos((prev) =>
        prev.map((p) => (p.id === actualizado.id ? actualizado : p))
      );

      setShowEditModal(false);
      setPuntoAEditar(null);
      setMensaje({
        tipo: 'ok',
        texto: `Punto #${actualizado.id} «${actualizado.nombre}» actualizado correctamente. Nuevas coordenadas: (${actualizado.latitud.toFixed(6)}, ${actualizado.longitud.toFixed(6)}).`,
      });
    } catch (err: any) {
      setEditError(err.message || 'Error al guardar los cambios en la base de datos.');
    } finally {
      setGuardandoEdicion(false);
    }
  };

  // Callback del mapa interactivo
  const handlePickerChange = (newLat: number, newLon: number) => {
    setEditLatStr(newLat.toFixed(6));
    setEditLonStr(newLon.toFixed(6));
    setEditError(null);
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

  const parsedEditLat = Number(editLatStr);
  const parsedEditLon = Number(editLonStr);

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
                <th className="py-3 px-4">N°</th>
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
              {puntosFiltrados.map((p, index) => (
                <tr key={p.id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-4 font-mono text-slate-400 font-semibold">{index + 1}</td>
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
                    <span className="text-emerald-400/90 font-semibold">{p.latitud.toFixed(6)}</span>
                    <span className="text-slate-600 mx-1">,</span>
                    <span className="text-teal-400/90 font-semibold">{p.longitud.toFixed(6)}</span>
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
                    <div className="flex items-center justify-end gap-1">
                      {/* BOTÓN EDITAR */}
                      <button
                        onClick={() => handleAbrirEditar(p)}
                        className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition"
                        title="Editar coordenadas y datos del punto"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      {/* BOTÓN ELIMINAR */}
                      <button
                        onClick={() => handleEliminar(p.id)}
                        className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition"
                        title="Eliminar punto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DE EDICIÓN DE PUNTO CON MAPA INTERACTIVO */}
      {showEditModal && puntoAEditar && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Editar Punto de Recolección
                  </h3>
                  <p className="text-xs text-slate-400">
                    Modifica sus coordenadas geográficas o datos operativos de recolección en Yacuiba.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowEditModal(false);
                  setPuntoAEditar(null);
                }}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Alerta de error si falla validación o guardado */}
            {editError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleGuardarEdicion} className="space-y-4">
              {/* Nombre y Sector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Nombre del Punto *
                  </label>
                  <input
                    type="text"
                    required
                    value={editNombre}
                    onChange={(e) => setEditNombre(e.target.value)}
                    placeholder="Ej: Mercado Central Yacuiba"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Sector
                  </label>
                  <select
                    value={editSector}
                    onChange={(e) => setEditSector(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition"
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

              {/* SECCIÓN DESTACADA: EDICIÓN DE COORDENADAS */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-slate-200">
                      Coordenadas Geográficas (Latitud y Longitud)
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">
                    WGS84 Decimal (6 decimales)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Latitud (-90.0 a 90.0) *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={editLatStr}
                        onChange={(e) => {
                          setEditLatStr(e.target.value);
                          const check = validarCoordenadas(e.target.value, editLonStr);
                          if (!check.ok) {
                            setEditError(check.error || null);
                          } else {
                            setEditError(null);
                          }
                        }}
                        placeholder="-21.961500"
                        className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-emerald-400 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Longitud (-180.0 a 180.0) *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={editLonStr}
                        onChange={(e) => {
                          setEditLonStr(e.target.value);
                          const check = validarCoordenadas(editLatStr, e.target.value);
                          if (!check.ok) {
                            setEditError(check.error || null);
                          } else {
                            setEditError(null);
                          }
                        }}
                        placeholder="-63.678400"
                        className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-teal-400 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition"
                      />
                    </div>
                  </div>
                </div>

                {/* MAPA INTERACTIVO PARA SELECCIONAR UBICACIÓN */}
                <LocationPickerMap
                  lat={!isNaN(parsedEditLat) ? parsedEditLat : puntoAEditar.latitud}
                  lon={!isNaN(parsedEditLon) ? parsedEditLon : puntoAEditar.longitud}
                  onChange={handlePickerChange}
                  pointName={editNombre || puntoAEditar.nombre}
                  height="260px"
                />
              </div>

              {/* Demanda y Descripción */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Demanda Estimada (kg) *
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    min="0"
                    value={editDemanda}
                    onChange={(e) => setEditDemanda(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500 transition"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Descripción / Referencia
                  </label>
                  <input
                    type="text"
                    value={editDescripcion}
                    onChange={(e) => setEditDescripcion(e.target.value)}
                    placeholder="Ej: Esquina este, acera frente al mercado"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition"
                  />
                </div>
              </div>

              {/* Botones de Acción */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-800 mt-4">
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={editActivo}
                      onChange={(e) => setEditActivo(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-emerald-500"
                    />
                    <span>Punto Activo para Recolección</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditModal(false);
                      setPuntoAEditar(null);
                    }}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoEdicion}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shadow-lg shadow-emerald-500/20"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{guardandoEdicion ? 'Guardando...' : 'Guardar Cambios'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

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
                    step="0.000001"
                    required
                    value={formLat}
                    onChange={(e) => setFormLat(parseFloat(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Longitud
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={formLon}
                    onChange={(e) => setFormLon(parseFloat(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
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
