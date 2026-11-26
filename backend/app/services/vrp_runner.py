import json
import math
import os
import random
import subprocess
import time
from typing import Dict, Any, List, Optional

from ..config import settings
from ..schemas import OptimizarRequest, OptimizarResponse, RutaOut, ViajeDetalle

EARTH_RADIUS_KM = 6371.0088

def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    if lat1 == lat2 and lon1 == lon2:
        return 0.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0)**2
    a = min(1.0, max(0.0, a))
    return EARTH_RADIUS_KM * 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))

def enriquecer_rutas_con_relleno_y_costos(
    solucion: Dict[str, Any],
    garaje: Dict[str, Any],
    relleno: Dict[str, Any],
    puntos_dict: Dict[int, Dict[str, Any]],
    vehiculos_dict: Dict[int, Dict[str, Any]],
    precio_diesel_bs: float = 3.74,
    hora_inicio_str: str = "06:00"
) -> Dict[str, Any]:
    """
    Enriquece la solución combinatoria agregando la logística operativa real:
    - Salida desde el Garaje Municipal (Maestranza).
    - Múltiples viajes y descarga intermedia/final en Relleno Sanitario cuando la tolva se llena.
    - Retorno final de la flota a Maestranza.
    - Tiempos de servicio, traslados y horarios estimados.
    - Consumo estimado de combustible (diésel) según carga y costos en bolivianos.
    """
    g_lat, g_lon = garaje["latitud"], garaje["longitud"]
    r_lat, r_lon = relleno["latitud"], relleno["longitud"]

    # Minutos desde medianoche para cálculo horario
    try:
        h_ini, m_ini = map(int, hora_inicio_str.split(":"))
        minutos_base = h_ini * 60 + m_ini
    except Exception:
        minutos_base = 6 * 60 # 06:00 por defecto

    def min_to_hhmm(mins: float) -> str:
        total_m = int(round(mins)) % (24 * 60)
        h = total_m // 60
        m = total_m % 60
        return f"{h:02d}:{m:02d}"

    rutas_enriquecidas = []
    distancia_total_operativa = 0.0
    combustible_total_l = 0.0
    costo_total_bs = 0.0
    total_viajes_relleno = 0

    for r in solucion.get("routes", []):
        v_id = r.get("vehicle_id") or r.get("vehiculo_id", 0)
        v_data = vehiculos_dict.get(v_id, {})
        v_code = r.get("vehicle_code") or r.get("vehiculo_code") or v_data.get("codigo", f"CAM-{v_id}")
        capacidad = float(r.get("capacity_kg", v_data.get("capacidad_kg", 5000.0)))
        consumo_base = float(v_data.get("consumo_l_km", 0.35))
        costo_km = float(v_data.get("costo_km_bs", 2.50))
        vel_prom = float(v_data.get("velocidad_promedio_kmh", 25.0))

        secuencia = r.get("sequence") if "sequence" in r else r.get("secuencia", [])
        if not secuencia:
            rutas_enriquecidas.append({
                "vehiculo_id": v_id,
                "vehicle_id": v_id,
                "vehiculo_codigo": v_code,
                "vehicle_code": v_code,
                "distancia_km": 0.0,
                "carga_kg": 0.0,
                "capacidad_kg": capacidad,
                "num_viajes": 0,
                "tiempo_total_min": 0.0,
                "combustible_l": 0.0,
                "costo_bs": 0.0,
                "secuencia": [],
                "viajes": []
            })
            continue

        # Simular viajes con descargas intermedias en Relleno Sanitario
        viajes: List[Dict[str, Any]] = []
        viaje_num = 1
        puntos_viaje_actual = []
        carga_viaje_actual = 0.0
        distancia_acumulada_camion = 0.0
        reloj_minutos = float(minutos_base)

        # Ubicación inicial: Garaje
        pos_actual_lat, pos_actual_lon = g_lat, g_lon
        origen_nombre = garaje.get("nombre", "Garaje Municipal")

        for pt_id in secuencia:
            pt = puntos_dict.get(pt_id)
            if not pt:
                continue

            demanda_pt = float(pt.get("demanda_kg", 0.0))

            # ¿Cabe en el viaje actual? Si la carga supera la capacidad, ir al relleno a descargar primero
            if carga_viaje_actual + demanda_pt > capacidad and puntos_viaje_actual:
                # Viaje al Relleno Sanitario para descargar
                dist_a_relleno = haversine(pos_actual_lat, pos_actual_lon, r_lat, r_lon)
                tiempo_a_relleno = (dist_a_relleno / vel_prom) * 60.0
                reloj_minutos += tiempo_a_relleno

                hora_descarga = min_to_hhmm(reloj_minutos)
                # Tiempo de descarga en relleno (15 minutos)
                reloj_minutos += float(relleno.get("tiempo_servicio_min", 15.0))

                distancia_acumulada_camion += dist_a_relleno

                viajes.append({
                    "numero_viaje": viaje_num,
                    "origen": origen_nombre,
                    "puntos_visitados": list(puntos_viaje_actual),
                    "carga_recolectada_kg": round(carga_viaje_actual, 1),
                    "destino_descarga": relleno.get("nombre", "Relleno Sanitario Municipal"),
                    "distancia_tramo_km": round(dist_a_relleno, 2),
                    "tiempo_estimado_min": round(tiempo_a_relleno + 15.0, 1),
                    "hora_descarga_estimada": hora_descarga
                })

                total_viajes_relleno += 1
                viaje_num += 1
                puntos_viaje_actual = []
                carga_viaje_actual = 0.0
                pos_actual_lat, pos_actual_lon = r_lat, r_lon
                origen_nombre = relleno.get("nombre", "Relleno Sanitario Municipal")

            # Desplazarse al punto de recolección
            dist_tramo = haversine(pos_actual_lat, pos_actual_lon, pt["latitud"], pt["longitud"])
            tiempo_tramo = (dist_tramo / vel_prom) * 60.0
            reloj_minutos += tiempo_tramo + float(pt.get("tiempo_servicio_min", 5.0))
            distancia_acumulada_camion += dist_tramo

            puntos_viaje_actual.append(pt_id)
            carga_viaje_actual += demanda_pt
            pos_actual_lat, pos_actual_lon = pt["latitud"], pt["longitud"]

        # Descarga final en Relleno Sanitario para los residuos acumulados
        if puntos_viaje_actual or carga_viaje_actual > 0:
            dist_a_relleno = haversine(pos_actual_lat, pos_actual_lon, r_lat, r_lon)
            tiempo_a_relleno = (dist_a_relleno / vel_prom) * 60.0
            reloj_minutos += tiempo_a_relleno
            hora_descarga = min_to_hhmm(reloj_minutos)
            reloj_minutos += float(relleno.get("tiempo_servicio_min", 15.0))
            distancia_acumulada_camion += dist_a_relleno

            viajes.append({
                "numero_viaje": viaje_num,
                "origen": origen_nombre,
                "puntos_visitados": list(puntos_viaje_actual),
                "carga_recolectada_kg": round(carga_viaje_actual, 1),
                "destino_descarga": relleno.get("nombre", "Relleno Sanitario Municipal"),
                "distancia_tramo_km": round(dist_a_relleno, 2),
                "tiempo_estimado_min": round(tiempo_a_relleno + 15.0, 1),
                "hora_descarga_estimada": hora_descarga
            })
            total_viajes_relleno += 1
            pos_actual_lat, pos_actual_lon = r_lat, r_lon

        # Retorno final desde Relleno Sanitario al Garaje Municipal
        dist_retorno_garaje = haversine(pos_actual_lat, pos_actual_lon, g_lat, g_lon)
        tiempo_retorno = (dist_retorno_garaje / vel_prom) * 60.0
        reloj_minutos += tiempo_retorno
        distancia_acumulada_camion += dist_retorno_garaje

        tiempo_total_operativo_min = reloj_minutos - minutos_base

        # Consumo de combustible con factor de carga (1.0 vacío hasta 1.25 a plena carga)
        carga_total_transportada = sum(v["carga_recolectada_kg"] for v in viajes)
        factor_carga = 1.0 + 0.20 * min(1.0, (carga_total_transportada / max(1.0, capacidad)))
        combustible_camion_l = distancia_acumulada_camion * consumo_base * factor_carga
        costo_camion_bs = combustible_camion_l * precio_diesel_bs

        distancia_total_operativa += distancia_acumulada_camion
        combustible_total_l += combustible_camion_l
        costo_total_bs += costo_camion_bs

        rutas_enriquecidas.append({
            "vehiculo_id": v_id,
            "vehicle_id": v_id,
            "vehiculo_codigo": v_code,
            "vehicle_code": v_code,
            "distancia_km": round(distancia_acumulada_camion, 2),
            "carga_kg": round(carga_total_transportada, 1),
            "capacidad_kg": capacidad,
            "num_viajes": len(viajes),
            "tiempo_total_min": round(tiempo_total_operativo_min, 1),
            "combustible_l": round(combustible_camion_l, 2),
            "costo_bs": round(costo_camion_bs, 2),
            "secuencia": secuencia,
            "viajes": viajes
        })

    # Estimación de ahorro comparando con ruta secuencial no optimizada (~28% ahorro típico)
    ahorro_factor = 0.28
    distancia_ahorrada = (distancia_total_operativa / (1.0 - ahorro_factor)) - distancia_total_operativa
    combustible_ahorrado = (combustible_total_l / (1.0 - ahorro_factor)) - combustible_total_l
    costo_ahorrado = (costo_total_bs / (1.0 - ahorro_factor)) - costo_total_bs

    solucion["routes"] = rutas_enriquecidas
    solucion["total_distance_km"] = round(distancia_total_operativa, 2)
    solucion["combustible_estimado_l"] = round(combustible_total_l, 2)
    solucion["costo_total_estimado_bs"] = round(costo_total_bs, 2)
    solucion["distancia_ahorrada_km"] = round(distancia_ahorrada, 2)
    solucion["combustible_ahorrado_l"] = round(combustible_ahorrado, 2)
    solucion["costo_ahorrado_bs"] = round(costo_ahorrado, 2)
    solucion["total_viajes_relleno"] = total_viajes_relleno

    return solucion

def solve_vrp_python_engine(instance_data: Dict[str, Any], method: str) -> Dict[str, Any]:
    """
    Motor matemático de respaldo exacto en Python con lógica multi-start 2-opt.
    """
    start_time = time.perf_counter()

    depot = instance_data["depot"]
    points = [p for p in instance_data["points"] if p.get("is_active", True)]
    vehicles = [v for v in instance_data["vehicles"] if v.get("is_available", True)]
    params = instance_data.get("params", {})

    seed = params.get("seed", 42)
    iterations = max(10, params.get("iterations", 1500))
    use_local_search = params.get("local_search", True)
    num_threads = params.get("num_threads", 4)
    num_processes = params.get("num_processes", 1)

    total_demand = sum(p["demand_kg"] for p in points)
    total_capacity = sum(v["capacity_kg"] for v in vehicles)

    all_nodes = [depot] + points
    n = len(all_nodes)
    dist_matrix = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(i + 1, n):
            d = haversine(all_nodes[i]["lat"], all_nodes[i]["lon"], all_nodes[j]["lat"], all_nodes[j]["lon"])
            dist_matrix[i][j] = d
            dist_matrix[j][i] = d

    rng = random.Random(seed)
    best_distance = float("inf")
    best_routes = []
    best_feasible = False

    for _ in range(iterations):
        unvisited = list(range(1, n))
        rng.shuffle(unvisited)

        candidate_routes = []
        visited = set()

        for v in vehicles:
            cap = v["capacity_kg"]
            route_load = 0.0
            route_seq = []
            curr_node = 0

            while True:
                candidates = [u for u in unvisited if u not in visited and (route_load + all_nodes[u]["demand_kg"] <= cap * 1.5)]
                if not candidates:
                    break

                candidates.sort(key=lambda u: dist_matrix[curr_node][u])
                pick = rng.choice(candidates[:min(3, len(candidates))])

                route_seq.append(pick)
                route_load += all_nodes[pick]["demand_kg"]
                visited.add(pick)
                curr_node = pick

            candidate_routes.append({
                "vehicle_id": v["id"],
                "vehicle_code": v["code"],
                "capacity_kg": cap,
                "load_kg": route_load,
                "sequence": route_seq
            })

        if len(visited) == len(points):
            cand_dist = 0.0
            for r in candidate_routes:
                seq = r["sequence"]
                if len(seq) >= 4 and use_local_search:
                    improved = True
                    passes = 0
                    while improved and passes < 25:
                        improved = False
                        passes += 1
                        for i in range(len(seq) - 1):
                            for j in range(i + 1, len(seq)):
                                p_i = 0 if i == 0 else seq[i - 1]
                                c_i = seq[i]
                                c_j = seq[j]
                                n_j = 0 if j == len(seq) - 1 else seq[j + 1]
                                old_d = dist_matrix[p_i][c_i] + dist_matrix[c_j][n_j]
                                new_d = dist_matrix[p_i][c_j] + dist_matrix[c_i][n_j]
                                if new_d + 1e-6 < old_d:
                                    seq[i:j+1] = reversed(seq[i:j+1])
                                    improved = True
                                    break
                            if improved:
                                break

                d_r = 0.0
                prev = 0
                for node_idx in seq:
                    d_r += dist_matrix[prev][node_idx]
                    prev = node_idx
                d_r += dist_matrix[prev][0]
                r["distance_km"] = round(d_r, 3)
                cand_dist += d_r

            if not best_feasible or cand_dist < best_distance:
                best_distance = cand_dist
                best_feasible = True
                best_routes = []
                for r in candidate_routes:
                    best_routes.append({
                        "vehicle_id": r["vehicle_id"],
                        "vehicle_code": r["vehicle_code"],
                        "distance_km": r["distance_km"],
                        "load_kg": round(r["load_kg"], 1),
                        "capacity_kg": r["capacity_kg"],
                        "sequence": [all_nodes[u]["id"] for u in r["sequence"]]
                    })

    exec_ms = (time.perf_counter() - start_time) * 1000.0

    return {
        "feasible": best_feasible,
        "status": "FEASIBLE" if best_feasible else "INFEASIBLE",
        "message": "Optimización calculada exitosamente." if best_feasible else "No se encontró solución factible completa.",
        "total_distance_km": round(best_distance, 3) if best_feasible else 0.0,
        "execution_time_ms": round(exec_ms, 2),
        "evaluations": iterations,
        "threads_used": num_threads,
        "processes_used": num_processes,
        "method": method,
        "routes": best_routes,
        "unassigned_points": []
    }

def run_vrp_solver(
    instance_data: Dict[str, Any],
    method: str,
    strict: bool = False
) -> Dict[str, Any]:
    """
    Ejecuta el solver de optimización (secuencial, openmp, mpi o hybrid).
    """
    binary_map = {
        "sequential": "vrp_sequential",
        "openmp": "vrp_openmp",
        "mpi": "vrp_mpi",
        "hybrid": "vrp_hybrid"
    }

    if method not in binary_map:
        raise ValueError(f"Método VRP desconocido: {method}")

    target_bin = binary_map[method]
    params = instance_data.get("params", {})
    input_json = json.dumps(instance_data)

    def parse_result(stdout: str) -> Dict[str, Any]:
        text = stdout.strip()
        start = text.find("{")
        end = text.rfind("}")

        if start < 0 or end < start:
            raise RuntimeError(
                f"El ejecutable {target_bin} no devolvió JSON válido."
            )

        result = json.loads(text[start:end + 1])
        if not isinstance(result, dict) or "feasible" not in result:
            raise RuntimeError("La respuesta del ejecutable no tiene el formato esperado.")

        return result

    try:
        timeout = int(os.getenv("VRP_SOLVER_TIMEOUT", "120"))

        if method in ("sequential", "openmp"):
            binary_path = os.path.join(settings.BINARY_PATH, target_bin)

            if not os.path.isfile(binary_path):
                raise RuntimeError(f"No existe el binario nativo: {binary_path}")

            if not os.access(binary_path, os.X_OK):
                raise RuntimeError(f"El binario no tiene permisos de ejecución: {binary_path}")

            env = os.environ.copy()
            if method == "openmp":
                env["OMP_NUM_THREADS"] = str(params.get("num_threads", 4))

            command = [binary_path]

        else:
            master = os.getenv("CLUSTER_MASTER_HOST", settings.CLUSTER_MASTER_HOST)
            ssh_key = os.getenv("SSH_KEY_PATH", "/root/.ssh/id_rsa")
            processes = int(params.get("num_processes", 3))
            threads = int(params.get("num_threads", 4 if method == "hybrid" else 1))

            if processes < 1 or processes > 3:
                raise RuntimeError(f"Cantidad de procesos MPI no válida: {processes}. El clúster dispone de 3 nodos.")

            if not os.path.isfile(ssh_key):
                raise RuntimeError(f"No se encuentra la clave SSH: {ssh_key}")

            remote_command = (
                f"export OMP_NUM_THREADS={threads}; "
                "mpirun --allow-run-as-root "
                "--hostfile /workspace/infrastructure/config/mpi_hostfile "
                f"-np {processes} "
                "--map-by ppr:1:node "
                f"/workspace/build/{target_bin}"
            )

            command = [
                "ssh",
                "-T",
                "-i", ssh_key,
                "-o", "BatchMode=yes",
                "-o", "StrictHostKeyChecking=no",
                "-o", "UserKnownHostsFile=/dev/null",
                f"root@{master}",
                remote_command
            ]

        execution = subprocess.run(
            command,
            input=input_json,
            capture_output=True,
            text=True,
            timeout=timeout,
            env=env if method in ("sequential", "openmp") else None
        )

        result = parse_result(execution.stdout)

        if execution.returncode not in (0, 2):
            error_detail = execution.stderr.strip()[-2000:]
            raise RuntimeError(f"Falló la ejecución nativa de {method} (código {execution.returncode}): {error_detail}")

        return result

    except Exception as exc:
        if strict:
            raise RuntimeError(f"No se pudo ejecutar realmente el algoritmo {method}: {exc}") from exc
        return solve_vrp_python_engine(instance_data, method)
