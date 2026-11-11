export interface User {
  id: number;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export interface PuntoRecoleccion {
  id: number;
  nombre: string;
  descripcion?: string;
  latitud: number;
  longitud: number;
  demanda_kg: number;
  sector: string;
  activo: boolean;
  es_simulado: boolean;
  created_at: string;
}

export interface Vehiculo {
  id: number;
  codigo: string;
  nombre: string;
  capacidad_kg: number;
  estado_operativo: string;
  disponible: boolean;
  created_at: string;
}

export interface Deposito {
  id: number;
  nombre: string;
  direccion: string;
  latitud: number;
  longitud: number;
  estado: string;
}

export interface RutaResult {
  vehiculo_id: number;
  vehiculo_codigo: string;
  distancia_km: number;
  carga_kg: number;
  capacidad_kg: number;
  secuencia: number[]; // point IDs
}

export interface OptimizarResult {
  id?: number;
  es_factible: boolean;
  status: string;
  metodo: string;
  distancia_total_km: number;
  tiempo_ms: number;
  evaluaciones: number;
  num_hilos: number;
  num_procesos: number;
  rutas: RutaResult[];
  puntos_no_asignados: number[];
  mensaje?: string;
}

export interface BenchmarkFila {
  configuracion: string;
  metodo: string;
  unidades_p: number;
  hilos: number;
  procesos: number;
  tiempo_ms: number;
  distancia_km: number;
  speedup: number;
  eficiencia: number;
  evaluaciones: number;
}

export interface BenchmarkResult {
  tamano: string;
  puntos_totales: number;
  vehiculos_totales: number;
  referencia_t1_ms: number;
  filas: BenchmarkFila[];
}

export interface DashboardData {
  total_vehiculos: number;
  vehiculos_disponibles: number;
  total_puntos: number;
  puntos_activos: number;
  demanda_total_kg: number;
  capacidad_total_kg: number;
  total_optimizaciones: number;
  distancia_acumulada_km: number;
  optimizaciones_recientes: Array<{
    id: number;
    fecha: string;
    metodo: string;
    status: string;
    distancia_km: number;
    tiempo_ms: number;
    puntos: number;
    vehiculos: number;
  }>;
  cluster_online: boolean;
  nodos_conectados: number;
}

export interface NodoCluster {
  nombre: string;
  ip: string;
  rol: string;
  conectado: boolean;
  latencia_ms?: number;
  detalles?: string;
}

export interface ClusterStatusData {
  activo: boolean;
  total_nodos: number;
  nodos_activos: number;
  nodos: NodoCluster[];
}
