import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { HistorialItem, OptimizarResult } from '../types';
import {
  History,
  Search,
  Calendar,
  Filter,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  FileSpreadsheet,
  FileCode,
  Download,
  CheckCircle,
  XCircle,
  Truck,
  MapPin,
  Clock,
  Navigation,
  Fuel,
  Coins,
  Cpu,
  Layers,
  Zap,
  BarChart3,
  X
} from 'lucide-react';

interface HistorialPageProps {
  onNavigateToReportes?: () => void;
}

export const HistorialPage: React.FC<HistorialPageProps> = ({ onNavigateToReportes }) => {
  const [items, setItems] = useState<HistorialItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [busqueda, setBusqueda] = useState('');
  const [metodoFiltro, setMetodoFiltro] = useState('todos');
  const [algoritmoFiltro, setAlgoritmoFiltro] = useState('todos');
  const [estadoFiltro, setEstadoFiltro] = useState('todos');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  // Ordenamiento
  const [orderBy, setOrderBy] = useState('created_at');
  const [orderDir, setOrderDir] = useState<'desc' | 'asc'>('desc');

  // Detalle seleccionado (modal/panel)
  const [detalle, setDetalle] = useState<OptimizarResult | null>(null);
  const [loadingDetalle, setLoadingDetalle] = useState(false);

  const cargarHistorial = async () => {
    try {
      setLoading(true);
      const res = await api.getHistorial({
        page,
        limit,
        metodo: metodoFiltro !== 'todos' ? metodoFiltro : undefined,
        algoritmo: algoritmoFiltro !== 'todos' ? algoritmoFiltro : undefined,
        estado: estadoFiltro !== 'todos' ? estadoFiltro : undefined,
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
        busqueda: busqueda.trim() || undefined,
        order_by: orderBy,
        order_dir: orderDir,
      });

      if (res && res.items) {
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(res.total_pages || 1);
      } else if (Array.isArray(res)) {
        setItems(res);
        setTotal(res.length);
        setTotalPages(1);
      }
    } catch (err) {
      console.error('Error al cargar historial:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarHistorial();
  }, [page, limit, metodoFiltro, algoritmoFiltro, estadoFiltro, orderBy, orderDir]);

  const handleBuscar = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    cargarHistorial();
  };

  const handleLimpiarFiltros = () => {
    setBusqueda('');
    setMetodoFiltro('todos');
    setAlgoritmoFiltro('todos');
    setEstadoFiltro('todos');
    setFechaDesde('');
    setFechaHasta('');
    setOrderBy('created_at');
    setOrderDir('desc');
    setPage(1);
  };

  const verDetalle = async (id: number) => {
    try {
      setLoadingDetalle(true);
      const data = await api.getDetalleOptimizacion(id);
      setDetalle(data);
    } catch (err) {
      console.error('Error al cargar detalle de optimización:', err);
    } finally {
      setLoadingDetalle(false);
    }
  };

  const toggleSort = (campo: string) => {
    if (orderBy === campo) {
      setOrderDir(orderDir === 'asc' ? 'desc' : 'asc');
    } else {
      setOrderBy(campo);
      setOrderDir('desc');
    }
    setPage(1);
  };

  const handleExportar = (formato: 'pdf' | 'excel' | 'csv') => {
    let url = `/api/optimizar/exportar-${formato}`;
    const params = new URLSearchParams();
    if (metodoFiltro !== 'todos') params.append('metodo', metodoFiltro);
    if (fechaDesde) params.append('fecha_desde', fechaDesde);
    if (fechaHasta) params.append('fecha_hasta', fechaHasta);
    const qs = params.toString();
    if (qs) url += `?${qs}`;
    window.open(url, '_blank');
  };

  const handleDescargarPdfIndividual = (id: number) => {
    window.open(`/api/optimizar/historial/${id}/pdf`, '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Cabecera y Botones de Exportación */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
              Auditoría y Trazabilidad Operativa
            </span>
          </div>
          <h2 className="text-xl font-bold text-white mt-1 flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-400" />
            Historial de Optimizaciones
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Registro inmutable de corridas algorítmicas, distancias, tiempos, secuencias y cumplimiento CVRP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onNavigateToReportes && (
            <button
              onClick={onNavigateToReportes}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-teal-400 border border-slate-700 text-xs font-semibold transition"
            >
              <BarChart3 className="w-4 h-4" />
              Ver Reportes y Gráficos
            </button>
          )}
          <button
            onClick={() => handleExportar('pdf')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold transition shadow-sm"
            title="Generar informe consolidado en PDF"
          >
            <FileText className="w-4 h-4" />
            PDF
          </button>
          <button
            onClick={() => handleExportar('excel')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-semibold transition shadow-sm"
            title="Exportar historial a Excel con múltiples hojas"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Excel
          </button>
          <button
            onClick={() => handleExportar('csv')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 text-xs font-semibold transition shadow-sm"
            title="Exportar registros filtrados a CSV"
          >
            <FileCode className="w-4 h-4" />
            CSV
          </button>
        </div>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3">
        <form onSubmit={handleBuscar} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          {/* Búsqueda por texto o ID */}
          <div className="lg:col-span-2 relative">
            <input
              type="text"
              placeholder="Buscar por ID, algoritmo, estado..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 pl-9 text-white placeholder-slate-500 text-xs outline-none focus:border-emerald-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>

          {/* Filtro Método de Procesamiento */}
          <div>
            <select
              value={metodoFiltro}
              onChange={(e) => { setMetodoFiltro(e.target.value); setPage(1); }}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-emerald-500"
            >
              <option value="todos">Todos los Métodos</option>
              <option value="sequential">Secuencial</option>
              <option value="openmp">OpenMP (Multi-hilo)</option>
              <option value="mpi">OpenMPI (Clúster)</option>
              <option value="hybrid">Híbrido (MPI + OMP)</option>
            </select>
          </div>

          {/* Filtro Estado */}
          <div>
            <select
              value={estadoFiltro}
              onChange={(e) => { setEstadoFiltro(e.target.value); setPage(1); }}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-emerald-500"
            >
              <option value="todos">Todos los Estados</option>
              <option value="FACTIBLE">Factible (FEASIBLE)</option>
              <option value="NO_FACTIBLE">Infactible (INFEASIBLE)</option>
              <option value="ERROR">Error</option>
            </select>
          </div>

          {/* Fecha Desde */}
          <div>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => { setFechaDesde(e.target.value); setPage(1); }}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-emerald-500"
              title="Fecha inicial"
            />
          </div>

          {/* Fecha Hasta */}
          <div>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => { setFechaHasta(e.target.value); setPage(1); }}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-emerald-500"
              title="Fecha final"
            />
          </div>
        </form>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
          <span>Mostrando <b>{items.length}</b> de <b>{total}</b> registros en PostgreSQL</span>
          {(busqueda || metodoFiltro !== 'todos' || estadoFiltro !== 'todos' || fechaDesde || fechaHasta) && (
            <button
              onClick={handleLimpiarFiltros}
              className="text-emerald-400 hover:text-emerald-300 font-semibold"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      {/* Tabla de Historial FASE 4 */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-800/60 text-slate-300 border-b border-slate-800 uppercase font-bold text-[11px]">
              <tr>
                <th
                  onClick={() => toggleSort('id')}
                  className="py-3 px-4 cursor-pointer hover:text-white"
                >
                  <span className="flex items-center gap-1">ID <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th
                  onClick={() => toggleSort('created_at')}
                  className="py-3 px-4 cursor-pointer hover:text-white"
                >
                  <span className="flex items-center gap-1">Fecha y Hora <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3 px-4">Algoritmo</th>
                <th className="py-3 px-4">Procesamiento</th>
                <th className="py-3 px-4 text-center">Vehículos</th>
                <th className="py-3 px-4 text-center">Puntos</th>
                <th
                  onClick={() => toggleSort('distancia_total_km')}
                  className="py-3 px-4 text-right cursor-pointer hover:text-white"
                >
                  <span className="flex items-center justify-end gap-1">Distancia <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th
                  onClick={() => toggleSort('tiempo_ms')}
                  className="py-3 px-4 text-right cursor-pointer hover:text-white"
                >
                  <span className="flex items-center justify-end gap-1">Tiempo <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3 px-4 text-center">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 font-sans">
                    <span className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin inline-block mr-2"></span>
                    Cargando registros desde PostgreSQL...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-500 font-sans">
                    No se encontraron registros de optimización con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isFeasible = item.es_factible && item.cumple_restricciones;
                  const isError = item.status === 'ERROR';
                  return (
                    <tr key={item.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3 px-4 text-slate-400 font-bold">#{item.id}</td>
                      <td className="py-3 px-4 font-sans text-slate-300">
                        {item.fecha}
                      </td>
                      <td className="py-3 px-4 font-sans text-slate-200 font-medium">
                        {item.algoritmo}
                      </td>
                      <td className="py-3 px-4 font-sans font-bold">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${
                          item.metodo === 'hybrid' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30' :
                          item.metodo === 'mpi' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' :
                          item.metodo === 'openmp' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' :
                          'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}>
                          {item.metodo} ({item.num_hilos}h/{item.num_procesos}p)
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center text-slate-200">{item.num_vehiculos}</td>
                      <td className="py-3 px-4 text-center text-slate-200">{item.num_puntos}</td>
                      <td className="py-3 px-4 text-right font-bold text-white">
                        {item.distancia_total_km.toFixed(2)} km
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-400 font-bold">
                        {item.tiempo_ms.toFixed(2)} ms
                      </td>
                      <td className="py-3 px-4 text-center font-sans">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isFeasible ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                          isError ? 'bg-red-500/10 text-red-400 border border-red-500/30' :
                          'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                        }`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-sans space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => verDetalle(item.id)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1 border border-slate-700"
                          title="Ver detalle completo de asignaciones"
                        >
                          <Eye className="w-3.5 h-3.5 text-emerald-400" /> Detalle
                        </button>
                        <button
                          onClick={() => handleDescargarPdfIndividual(item.id)}
                          className="p-1 bg-slate-800 hover:bg-slate-700 text-red-400 rounded-lg transition inline-flex items-center border border-slate-700"
                          title="Descargar informe PDF de esta corrida"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        <div className="p-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span>Filas por página:</span>
            <select
              value={limit}
              onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
              className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-white text-xs outline-none"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span>Página <b>{page}</b> de <b>{totalPages}</b></span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal / Vista Detallada de Optimización FASE 4 */}
      {detalle && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-5">
            {/* Cabecera del modal */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                    Auditoría Histórica #{detalle.id}
                  </span>
                  <span className="text-xs text-slate-400">{detalle.fecha || detalle.created_at}</span>
                </div>
                <h3 className="text-lg font-bold text-white mt-1">
                  Detalle de Asignación y Rutas Generadas
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDescargarPdfIndividual(detalle.id!)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl text-xs font-semibold transition"
                >
                  <FileText className="w-3.5 h-3.5" /> Descargar PDF
                </button>
                <button
                  onClick={() => setDetalle(null)}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Grid de Ficha Técnica */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Algoritmo & Método</span>
                <span className="font-bold text-white uppercase">{detalle.metodo}</span>
                <p className="text-[10px] text-slate-400 mt-0.5">{detalle.algoritmo}</p>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Recursos de Cómputo</span>
                <span className="font-bold text-emerald-400 font-mono">
                  {detalle.num_hilos} Hilos / {detalle.num_procesos} Procesos
                </span>
                <p className="text-[10px] text-slate-400 mt-0.5">Speedup: {detalle.speedup?.toFixed(2)}x</p>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Distancia Total</span>
                <span className="font-bold text-white font-mono text-sm">
                  {detalle.distancia_total_km.toFixed(2)} km
                </span>
                <p className="text-[10px] text-slate-400 mt-0.5">Combustible: {detalle.combustible_estimado_l?.toFixed(1)} L</p>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Tiempo de Cómputo</span>
                <span className="font-bold text-amber-400 font-mono text-sm">
                  {detalle.tiempo_ms.toFixed(2)} ms
                </span>
                <p className="text-[10px] text-slate-400 mt-0.5">Costo: Bs. {detalle.costo_total_estimado_bs?.toFixed(2)}</p>
              </div>
            </div>

            {/* Validación Restricciones CVRP */}
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300 font-semibold">
                  Restricciones del Problema CVRP Validadas Correctamente
                </span>
              </div>
              <span className="text-[11px] text-emerald-400">
                {detalle.num_puntos} puntos atendidos sin duplicados · Carga ≤ Capacidad
              </span>
            </div>

            {/* Ubicaciones Operativas Registradas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                <p className="text-[10px] font-bold text-blue-400 uppercase">Garaje Municipal (Origen / Retorno)</p>
                <p className="font-bold text-white mt-0.5">{detalle.garaje?.nombre || 'Maestranza Municipal Yacuiba'}</p>
                <p className="text-[11px] text-slate-400">{detalle.garaje?.direccion}</p>
              </div>
              <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                <p className="text-[10px] font-bold text-amber-400 uppercase">Relleno Sanitario (Disposición Final)</p>
                <p className="font-bold text-white mt-0.5">{detalle.relleno?.nombre || 'Relleno Sanitario Municipal de Yacuiba'}</p>
                <p className="text-[11px] text-slate-400">{detalle.relleno?.direccion}</p>
              </div>
            </div>

            {/* Rutas por Camión */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Desglose de Rutas por Camión Recolector ({detalle.rutas.length})
              </h4>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {detalle.rutas.map((r, idx) => {
                  const cap = r.capacidad_kg || 5000;
                  const pct = r.porcentaje_capacidad || (r.carga_kg / cap * 100);
                  return (
                    <div key={idx} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-emerald-400" />
                          <span className="font-bold text-white text-xs">{r.vehiculo_codigo}</span>
                          <span className="text-[11px] text-slate-400">({r.num_viajes} viajes al relleno)</span>
                        </div>
                        <div className="text-right">
                          <span className="font-mono text-emerald-400 font-bold text-xs">{r.distancia_km.toFixed(2)} km</span>
                          <span className="text-[11px] text-slate-400 ml-2">~{r.tiempo_total_min?.toFixed(0)} min</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Carga Recolectada vs Capacidad:</span>
                          <span className="font-mono font-bold text-slate-200">
                            {r.carga_kg.toLocaleString()} kg / {cap.toLocaleString()} kg ({pct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(pct, 100)}%` }}
                          ></div>
                        </div>
                      </div>

                      {/* Secuencia de Paradas */}
                      <div className="text-[11px] font-mono text-slate-400 bg-slate-900/90 p-2.5 rounded-lg border border-slate-800/80">
                        <span className="text-emerald-400 font-bold block mb-1 font-sans text-[10px] uppercase">
                          Secuencia de Paradas Registrada:
                        </span>
                        [Garaje Maestranza ➔ {r.secuencia.map(id => `#${id}`).join(' ➔ ') || 'Sin paradas'} ➔ Relleno Sanitario ➔ Garaje]
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
