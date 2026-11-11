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
  }) {
    return request<OptimizarResult>('/optimizar', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async getHistorial() {
    return request<any[]>('/optimizar/historial');
  },

  async getDetalleOptimizacion(id: number) {
    return request<any>(`/optimizar/historial/${id}`);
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

  // Clúster
  async getClusterStatus() {
    return request<ClusterStatusData>('/cluster/status');
  },
};
