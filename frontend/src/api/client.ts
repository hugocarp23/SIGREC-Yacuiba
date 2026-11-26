import {
  DashboardData,
  PuntoRecoleccion,
  Vehiculo,
  Deposito,
  OptimizarResult,
  BenchmarkResult,
  ClusterStatusData
} from '../types';

const API_BASE = '/api';

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem('sigrec_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeader(),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = `Error ${response.status}: ${response.statusText}`;
    try {
      const errJson = await response.json();
      if (errJson.detail) errorDetail = errJson.detail;
    } catch {}
    throw new Error(errorDetail);
  }

  return response.json();
}

export const api = {
  // Auth
  async login(email: string, password: string) {
    return request<{ access_token: string; token_type: string; user_name: string; user_role: string }>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
  },

  // Dashboard
  async getDashboard() {
    return request<DashboardData>('/dashboard');
  },

  // Puntos
  async getPuntos(soloActivos = false, sector?: string) {
    let url = `/puntos?solo_activos=${soloActivos}`;
    if (sector && sector !== 'todos') url += `&sector=${encodeURIComponent(sector)}`;
    return request<PuntoRecoleccion[]>(url);
  },

  async createPunto(data: Partial<PuntoRecoleccion>) {
    return request<PuntoRecoleccion>('/puntos', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updatePunto(id: number, data: Partial<PuntoRecoleccion>) {
    return request<PuntoRecoleccion>(`/puntos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deletePunto(id: number) {
    return request<{ mensaje: string }>(`/puntos/${id}`, {
      method: 'DELETE',
    });
  },

  async generarPuntosSinteticos(cantidad = 15, semilla = 42, reemplazar = false) {
    return request<PuntoRecoleccion[]>(
      `/puntos/generar-sinteticos?cantidad=${cantidad}&semilla=${semilla}&reemplazar=${reemplazar}`,
      { method: 'POST' }
    );
  },

  async importarCsv(file: File) {
    const formData = new FormData();
    formData.append('archivo', file);
    const headers = getAuthHeader();

    const res = await fetch(`${API_BASE}/puntos/importar-csv`, {
      method: 'POST',
      headers,
      body: formData,
    });
    if (!res.ok) throw new Error('Error al importar archivo CSV');
    return res.json();
  },

  // Vehículos
  async getVehiculos(soloDisponibles = false) {
    return request<Vehiculo[]>(`/vehiculos?solo_disponibles=${soloDisponibles}`);
  },

  async createVehiculo(data: Partial<Vehiculo>) {
    return request<Vehiculo>('/vehiculos', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateVehiculo(id: number, data: Partial<Vehiculo>) {
    return request<Vehiculo>(`/vehiculos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteVehiculo(id: number) {
    return request<{ mensaje: string }>(`/vehiculos/${id}`, {
      method: 'DELETE',
    });
  },

  // Depósito
  async getDeposito() {
    return request<Deposito>('/deposito');
  },

  async updateDeposito(data: Partial<Deposito>) {
    return request<Deposito>('/deposito', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Optimización
  async optimizar(params: {
    punto_ids?: number[];
    vehiculo_ids?: number[];
    metodo: string;
    semilla: number;
    iteraciones: number;
    busqueda_local: boolean;
    num_hilos: number;
    num_procesos: number;
    precio_diesel_bs?: number;
    hora_inicio?: string;
  }) {
    return request<OptimizarResult>('/optimizar', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async getHistorial(params?: {
    page?: number;
    limit?: number;
    metodo?: string;
    algoritmo?: string;
    fecha_desde?: string;
    fecha_hasta?: string;
    estado?: string;
    busqueda?: string;
    order_by?: string;
    order_dir?: string;
  }) {
    let url = '/optimizar/historial';
    if (params) {
      const q = new URLSearchParams();
      if (params.page !== undefined) q.append('page', params.page.toString());
      if (params.limit !== undefined) q.append('limit', params.limit.toString());
      if (params.metodo) q.append('metodo', params.metodo);
      if (params.algoritmo) q.append('algoritmo', params.algoritmo);
      if (params.fecha_desde) q.append('fecha_desde', params.fecha_desde);
      if (params.fecha_hasta) q.append('fecha_hasta', params.fecha_hasta);
      if (params.estado) q.append('estado', params.estado);
      if (params.busqueda) q.append('busqueda', params.busqueda);
      if (params.order_by) q.append('order_by', params.order_by);
      if (params.order_dir) q.append('order_dir', params.order_dir);
      const qs = q.toString();
      if (qs) url += `?${qs}`;
    }
    return request<any>(url);
  },

  async getDetalleOptimizacion(id: number) {
    return request<OptimizarResult>(`/optimizar/historial/${id}`);
  },

  async getMetricasReportes() {
    return request<any>('/optimizar/reportes/metricas');
  },

  // Benchmark
  async ejecutarBenchmark(params: {
    tamano: string;
    iteraciones: number;
    repeticiones: number;
    semilla: number;
    hilos_openmp: number[];
    procesos_mpi: number[];
  }) {
    return request<BenchmarkResult>('/benchmark', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async getResultadosBenchmark() {
    return request<any[]>('/benchmark/resultados');
  },

  // Ubicaciones Operativas (Garaje y Relleno Sanitario)
  async getUbicaciones() {
    return request<Deposito[]>('/deposito/todos');
  },

  async getGaraje() {
    return request<Deposito>('/deposito/garaje');
  },

  async getRelleno() {
    return request<Deposito>('/deposito/relleno');
  },

  async updateUbicacion(id: number, data: Partial<Deposito>) {
    return request<Deposito>(`/deposito/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Incidencias
  async getIncidencias(soloActivas = false) {
    return request<any[]>(`/incidencias?solo_activas=${soloActivas}`);
  },

  async createIncidencia(data: any) {
    return request<any>('/incidencias', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateIncidencia(id: number, data: any) {
    return request<any>(`/incidencias/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteIncidencia(id: number) {
    return request<{ mensaje: string }>(`/incidencias/${id}`, {
      method: 'DELETE',
    });
  },

  async getHistorialDescargas() {
    return request<any[]>('/optimizar/historial-descargas');
  },

  // Clúster
  async getClusterStatus() {
    return request<ClusterStatusData>('/cluster/status');
  },
};
