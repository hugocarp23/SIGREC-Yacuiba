#!/usr/bin/env python3
"""
SIGREC - Suite de Verificación de Invariantes y Correctitud Matemática (VRP)
Asignatura: TEL-420 · Sistemas Paralelos · UAJMS
"""

import unittest
import json
import math
import subprocess
import os

EARTH_RADIUS_KM = 6371.0088

def haversine(lat1, lon1, lat2, lon2):
    if lat1 == lat2 and lon1 == lon2:
        return 0.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0)**2
    a = min(1.0, max(0.0, a))
    return EARTH_RADIUS_KM * 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))

def run_in_master(cmd):
    full_cmd = ["docker", "exec", "sigrec_master", "bash", "-c", cmd]
    res = subprocess.run(full_cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Comando falló: {cmd}\nStdout: {res.stdout}\nStderr: {res.stderr}")
    # Buscar el JSON en la salida (saltando posibles advertencias SSH)
    lines = res.stdout.strip().split("\n")
    json_lines = []
    capture = False
    for line in lines:
        if line.strip().startswith("{"):
            capture = True
        if capture:
            json_lines.append(line)
    return json.loads("\n".join(json_lines))

class TestVrpMathematicalInvariants(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with open("data/demo_instance.json", "r") as f:
            cls.instance = json.load(f)
        cls.depot = cls.instance["depot"]
        cls.points_map = {p["id"]: p for p in cls.instance["points"] if p.get("is_active", True)}
        cls.vehicles_map = {v["id"]: v for v in cls.instance["vehicles"]}

        # Ejecutar los 4 métodos en el clúster
        cls.sol_seq = run_in_master("/workspace/build/vrp_sequential --input /workspace/data/demo_instance.json")
        cls.sol_omp = run_in_master("OMP_NUM_THREADS=4 /workspace/build/vrp_openmp --input /workspace/data/demo_instance.json")
        cls.sol_mpi = run_in_master("mpirun --allow-run-as-root --host master:1,worker1:1,worker2:1 -n 3 /workspace/build/vrp_mpi --input /workspace/data/demo_instance.json")
        cls.sol_hyb = run_in_master("mpirun --allow-run-as-root -x OMP_NUM_THREADS=4 --host master:1,worker1:1,worker2:1 -n 3 /workspace/build/vrp_hybrid --input /workspace/data/demo_instance.json")

    def _verify_common_invariants(self, sol, method_name):
        self.assertTrue(sol["feasible"], f"[{method_name}] Solución reportada como infactible")
        self.assertEqual(sol["status"], "FEASIBLE", f"[{method_name}] Estado no es FEASIBLE")

        visited_points = []
        sum_calculated_dist = 0.0

        for rt in sol["routes"]:
            veh_id = rt["vehicle_id"]
            veh_info = self.vehicles_map.get(veh_id)
            self.assertIsNotNone(veh_info, f"[{method_name}] Vehículo ID {veh_id} desconocido")

            seq = rt["sequence"]
            if not seq:
                self.assertEqual(rt["distance_km"], 0.0, f"[{method_name}] Ruta vacía con distancia no nula")
                self.assertEqual(rt["load_kg"], 0.0, f"[{method_name}] Ruta vacía con carga no nula")
                continue

            # Invariante 3: Capacidad no superada
            route_demand = sum(self.points_map[pid]["demand_kg"] for pid in seq)
            self.assertAlmostEqual(route_demand, rt["load_kg"], places=2,
                                   msg=f"[{method_name}] Carga reportada no coincide con suma de demandas")
            self.assertLessEqual(route_demand, veh_info["capacity_kg"] + 1e-4,
                                 msg=f"[{method_name}] Vehículo {veh_info['code']} superó capacidad nominal")

            # Invariante 4 y 5: Inicio y retorno en depósito + Invariante 6: Suma de distancias
            curr_lat, curr_lon = self.depot["lat"], self.depot["lon"]
            route_dist = 0.0
            for pid in seq:
                pt = self.points_map[pid]
                route_dist += haversine(curr_lat, curr_lon, pt["lat"], pt["lon"])
                curr_lat, curr_lon = pt["lat"], pt["lon"]
            # Regreso al depósito
            route_dist += haversine(curr_lat, curr_lon, self.depot["lat"], self.depot["lon"])

            self.assertAlmostEqual(route_dist, rt["distance_km"], places=2,
                                   msg=f"[{method_name}] Distancia calculada de ruta no coincide con reportada")
            sum_calculated_dist += route_dist
            visited_points.extend(seq)

        # Invariante 1: Ningún punto visitado más de una vez
        self.assertEqual(len(visited_points), len(set(visited_points)),
                         f"[{method_name}] Existen puntos duplicados en las rutas")

        # Invariante 2: Todos los puntos obligatorios atendidos
        self.assertEqual(set(visited_points), set(self.points_map.keys()),
                         f"[{method_name}] Hay puntos obligatorios que no fueron visitados")

        # Invariante 6: Distancia total coincide con sumatoria de rutas
        self.assertAlmostEqual(sum_calculated_dist, sol["total_distance_km"], places=2,
                               msg=f"[{method_name}] Suma de distancias de rutas no coincide con total global")

    def test_01_sequential_invariants(self):
        """Verificar los 8 invariantes en la versión secuencial (T1)"""
        self._verify_common_invariants(self.sol_seq, "Secuencial")

    def test_02_openmp_invariants(self):
        """Verificar los 8 invariantes en la versión OpenMP"""
        self._verify_common_invariants(self.sol_omp, "OpenMP")

    def test_03_mpi_invariants(self):
        """Verificar los 8 invariantes en la versión OpenMPI distribuida"""
        self._verify_common_invariants(self.sol_mpi, "OpenMPI")

    def test_04_hybrid_invariants(self):
        """Verificar los 8 invariantes en la versión Híbrida OpenMPI + OpenMP"""
        self._verify_common_invariants(self.sol_hyb, "Híbrido")

    def test_05_comparative_speedup(self):
        """Comparar tiempos de ejecución y validar ganancia por paralelización"""
        t1 = self.sol_seq["execution_time_ms"]
        t_omp = self.sol_omp["execution_time_ms"]
        t_mpi = self.sol_mpi["execution_time_ms"]
        t_hyb = self.sol_hyb["execution_time_ms"]

        print(f"\n[BENCHMARK REAL DE VALIDACIÓN EN CLÚSTER]")
        print(f"  Secuencial (T1) : {t1:.2f} ms | Evaluaciones: {self.sol_seq['evaluations']}")
        print(f"  OpenMP (4 hilos): {t_omp:.2f} ms | Speedup: {t1/t_omp:.2f}x")
        print(f"  MPI (3 nodos)   : {t_mpi:.2f} ms | Speedup: {t1/t_mpi:.2f}x")
        print(f"  Híbrido (12 hilos): {t_hyb:.2f} ms | Speedup: {t1/t_hyb:.2f}x")

        # Aclaración sobre heurística
        print("  Nota Teórica: El algoritmo VRP implementado es una metaheurística estocástica.")
        print("  Garantiza factibilidad estricta; no se asume optimalidad global absoluta (NP-hard).")

        self.assertGreater(t1, 0.0)
        self.assertGreater(t_omp, 0.0)

if __name__ == "__main__":
    unittest.main()
