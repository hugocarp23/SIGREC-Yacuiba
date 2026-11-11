#!/usr/bin/env bash
set -Eeuo pipefail

cd "$(dirname "$0")/.."

echo "=========================================================="
echo " SIGREC - Benchmark experimental"
echo " TEL-420 - Sistemas Paralelos - UAJMS"
echo "=========================================================="

mkdir -p resultados/graficos

PYTHON_BIN="$(command -v python3 || command -v python)"

if [[ -z "${PYTHON_BIN:-}" ]]; then
    echo "ERROR: No se encontró Python."
    exit 1
fi

echo "[1/3] Comprobando disponibilidad del backend..."

if ! curl -fsS http://127.0.0.1:8001/api/cluster/status >/dev/null; then
    echo "ERROR: El backend no responde en http://127.0.0.1:8001."
    echo "No se generarán resultados ni gráficos."
    exit 1
fi

echo "[2/3] Ejecutando benchmark real mediante la API..."

"$PYTHON_BIN" - <<'PY'
import csv
import json
import math
import os
import sys
import urllib.request
import urllib.error
from datetime import datetime, timezone

url = "http://127.0.0.1:8001/api/benchmark"

payload = {
    "tamano": "pequeno",
    "iteraciones": 1500,
    "repeticiones": 3,
    "semilla": 42,
    "hilos_openmp": [1, 2, 4],
    "procesos_mpi": [1, 2, 3]
}

try:
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    with urllib.request.urlopen(request, timeout=900) as response:
        data = json.loads(response.read().decode("utf-8"))

except urllib.error.HTTPError as exc:
    detail = exc.read().decode("utf-8", errors="replace")
    print(f"ERROR HTTP {exc.code}: {detail}", file=sys.stderr)
    sys.exit(1)
except Exception as exc:
    print(f"ERROR: No se pudo ejecutar el benchmark: {exc}", file=sys.stderr)
    sys.exit(1)

if not isinstance(data, dict) or not isinstance(data.get("filas"), list):
    print("ERROR: La API devolvió una respuesta sin filas válidas.", file=sys.stderr)
    sys.exit(1)

filas = data["filas"]

if not filas:
    print("ERROR: El benchmark no devolvió mediciones.", file=sys.stderr)
    sys.exit(1)

campos = [
    "configuracion", "metodo", "unidades_p", "hilos", "procesos",
    "tiempo_ms", "distancia_km", "speedup", "eficiencia", "evaluaciones"
]

for numero, fila in enumerate(filas, start=1):
    faltantes = [campo for campo in campos if campo not in fila]
    if faltantes:
        print(f"ERROR: Fila {numero} sin campos: {faltantes}", file=sys.stderr)
        sys.exit(1)

    for campo in ("tiempo_ms", "distancia_km", "speedup", "eficiencia"):
        valor = fila[campo]
        if not isinstance(valor, (int, float)) or not math.isfinite(valor):
            print(f"ERROR: Valor inválido en fila {numero}, campo {campo}.", file=sys.stderr)
            sys.exit(1)

    if fila["tiempo_ms"] <= 0 or fila["distancia_km"] < 0:
        print(f"ERROR: Medición inválida en fila {numero}.", file=sys.stderr)
        sys.exit(1)

os.makedirs("resultados", exist_ok=True)

with open("resultados/benchmark.json", "w", encoding="utf-8") as archivo:
    json.dump(data, archivo, indent=2, ensure_ascii=False)

columnas = [
    "timestamp", "tamano", "puntos_totales", "vehiculos_totales",
    "referencia_t1_ms"
] + campos

timestamp = datetime.now(timezone.utc).isoformat()

with open("resultados/benchmark.csv", "w", newline="", encoding="utf-8") as archivo:
    writer = csv.DictWriter(archivo, fieldnames=columnas)
    writer.writeheader()

    for fila in filas:
        registro = {
            "timestamp": timestamp,
            "tamano": data.get("tamano"),
            "puntos_totales": data.get("puntos_totales"),
            "vehiculos_totales": data.get("vehiculos_totales"),
            "referencia_t1_ms": data.get("referencia_t1_ms"),
            **fila
        }
        writer.writerow(registro)

print(f"Benchmark real recibido: {len(filas)} configuraciones.")
print(f"Puntos: {data.get('puntos_totales')}")
print(f"Vehículos: {data.get('vehiculos_totales')}")
print("Archivos guardados: resultados/benchmark.json y resultados/benchmark.csv")
PY

echo "[3/3] Generando gráficos desde las mediciones reales..."

"$PYTHON_BIN" scripts/analyze_benchmarks.py

echo "=========================================================="
echo " Benchmark completado correctamente."
echo "=========================================================="
