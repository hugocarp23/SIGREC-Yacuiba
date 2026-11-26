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
  tipo_residuo?: string;
  prioridad?: string;
  tiempo_servicio_min?: number;
  ventana_inicio?: string;
  ventana_fin?: string;
  estado?: string;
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
  consumo_l_km?: number;
  costo_km_bs?: number;
  velocidad_promedio_kmh?: number;
  created_at: string;
}

export interface Deposito {
  id: number;
  nombre: string;
  direccion: string;
  latitud: number;
  longitud: number;
  estado: string;
  tipo: 'garaje' | 'relleno_sanitario' | string;
  tiempo_servicio_min?: number;
  created_at?: string;
}

export interface ViajeDetalle {
  numero_viaje: number;
  origen: string;
  puntos_visitados: number[];
  carga_recolectada_kg: number;
  destino_descarga: string;
  distancia_tramo_km: number;
  tiempo_estimado_min: number;
  hora_descarga_estimada?: string;
}

export interface RutaResult {
  vehiculo_id: number;
  vehiculo_codigo: string;
  distancia_km: number;
  carga_kg: number;
  capacidad_kg: number;
  porcentaje_capacidad?: number;
  puntos_asignados_count?: number;
  num_viajes?: number;
  tiempo_total_min?: number;
  combustible_l?: number;
  costo_bs?: number;
  secuencia: number[]; // point IDs
  viajes?: ViajeDetalle[];
  puntos_detalle?: Array<{
    id: number;
    nombre: string;
    latitud: number;
    longitud: number;
    demanda_kg: number;
    sector: string;
    prioridad?: string;
  }>;
}

export interface OptimizarResult {
  id?: number;
  es_factible: boolean;
  status: string;
  algoritmo?: string;
  metodo: string;
  distancia_total_km: number;
  tiempo_ms: number;
  tiempo_secuencial_ms?: number;
  tiempo_paralelo_ms?: number;
  speedup?: number;
  eficiencia?: number;
  cumple_restricciones?: boolean;
  num_puntos?: number;
  num_vehiculos?: number;
  tiempo_total_recorrido_min?: number;
  combustible_estimado_l?: number;
  costo_total_estimado_bs?: number;
  distancia_ahorrada_km?: number;
  combustible_ahorrado_l?: number;
  costo_ahorrado_bs?: number;
  total_viajes_relleno?: number;
  garaje?: Deposito;
  relleno?: Deposito;
  evaluaciones: number;
  num_hilos: number;
  num_procesos: number;
  rutas: RutaResult[];
  puntos_no_asignados: number[];
  mensaje?: string;
  created_at?: string;
  fecha?: string;
}

export interface HistorialItem {
  id: number;
  fecha: string;
  created_at: string;
  algoritmo: string;
  metodo: string;
  num_vehiculos: number;
  num_puntos: number;
  distancia_total_km: number;
  tiempo_ms: number;
  tiempo_secuencial_ms: number;
  tiempo_paralelo_ms: number;
  speedup: number;
  eficiencia: number;
  num_hilos: number;
  num_procesos: number;
  combustible_estimado_l: number;
  costo_total_estimado_bs: number;
  total_viajes_relleno: number;
  status: string;
  es_factible: boolean;
  cumple_restricciones: boolean;
  mensaje?: string;
}

export interface HistorialResponse {
  items: HistorialItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface MetodoComparacion {
  metodo: string;
  nombre_display: string;
  total_ejecuciones: number;
  tiempo_promedio_ms: number;
  speedup_promedio: number;
  eficiencia_promedio: number;
  distancia_promedio_km: number;
  num_hilos: number;
  num_procesos: number;
}

export interface ReportesIndicadores {
  total_optimizaciones: number;
  distancia_total_optimizada_km: number;
  distancia_promedio_km: number;
  tiempo_promedio_ms: number;
  total_vehiculos_utilizados: number;
  total_puntos_atendidos: number;
  ahorro_distancia_km: number;
  ahorro_combustible_l: number;
  ahorro_costos_bs: number;
  tiene_referencia_ahorro: boolean;
  comparacion_algoritmos: MetodoComparacion[];
  evolucion_temporal: Array<{
    id: number;
    fecha: string;
    metodo: string;
    distancia_km: number;
    tiempo_ms: number;
    speedup: number;
    eficiencia: number;
    combustible_l: number;
    costo_bs: number;
  }>;
  utilizacion_vehiculos: Array<{
    vehiculo: string;
    utilizacion_promedio_pct: number;
    rutas_analizadas: number;
  }>;
}

export interface Incidencia {
  id: number;
  tipo: 'averia_camion' | 'calle_cerrada' | 'punto_inaccesible' | 'relleno_cerrado' | string;
  titulo: string;
  descripcion?: string;
  vehiculo_id?: number;
  punto_id?: number;
  activa: boolean;
  impacto_estimado?: string;
  resolucion?: string;
  created_at: string;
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
  combustible_total_l?: number;
  costo_total_bs?: number;
  barrios_atendidos?: number;
  puntos_criticos_count?: number;
  optimizaciones_recientes: Array<{
    id: number;
    fecha: string;
    metodo: string;
    status: string;
    distancia_km: number;
    tiempo_ms: number;
    puntos: number;
    vehiculos: number;
    combustible_l?: number;
    costo_bs?: number;
    viajes_relleno?: number;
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
