#!/usr/bin/env python3
"""
Generación de gráficos SIGREC a partir de resultados experimentales reales.
No contiene datos sintéticos ni valores de referencia inventados.
"""

import json
import math
import os
import sys

import matplotlib.pyplot as plt


def generate_charts():
    json_path = "resultados/benchmark.json"
    out_dir = "resultados/graficos"

    if not os.path.isfile(json_path):
        raise RuntimeError(
            f"No existe {json_path}. Ejecute primero scripts/benchmark.sh."
        )

    with open(json_path, "r", encoding="utf-8") as archivo:
        data = json.load(archivo)

    filas = data.get("filas") if isinstance(data, dict) else None

    if not isinstance(filas, list) or not filas:
        raise RuntimeError("El JSON no contiene mediciones experimentales.")

    requeridos = (
        "configuracion", "unidades_p", "tiempo_ms",
        "speedup", "eficiencia", "distancia_km"
    )

    for indice, fila in enumerate(filas, start=1):
        faltantes = [campo for campo in requeridos if campo not in fila]
        if faltantes:
            raise RuntimeError(
                f"Fila {indice}: faltan campos {faltantes}."
            )

        for campo in ("unidades_p", "tiempo_ms", "speedup",
                      "eficiencia", "distancia_km"):
            valor = fila[campo]
            if not isinstance(valor, (int, float)) or not math.isfinite(valor):
                raise RuntimeError(
                    f"Fila {indice}: valor inválido en {campo}."
                )

        if fila["tiempo_ms"] <= 0 or fila["unidades_p"] < 1:
            raise RuntimeError(f"Fila {indice}: medición no válida.")

    os.makedirs(out_dir, exist_ok=True)

    etiquetas = [fila["configuracion"] for fila in filas]
    tiempos = [fila["tiempo_ms"] for fila in filas]
    speedups = [fila["speedup"] for fila in filas]
    eficiencias = [fila["eficiencia"] for fila in filas]
    unidades = [fila["unidades_p"] for fila in filas]

    # 1. Tiempos de ejecución.
    plt.figure(figsize=(11, 6))
    plt.bar(etiquetas, tiempos)
    plt.ylabel("Tiempo de ejecución (ms)")
    plt.xlabel("Configuración")
    plt.title("SIGREC - Comparación de tiempos de ejecución")
    plt.xticks(rotation=30, ha="right")
    plt.grid(axis="y", linestyle="--", alpha=0.5)
    plt.tight_layout()
    plt.savefig(os.path.join(out_dir, "tiempo_ejecucion.png"), dpi=300)
    plt.close()

    # 2. Speedup medido frente al ideal.
    plt.figure(figsize=(9, 6))
    plt.plot(unidades, speedups, "o-", label="Speedup medido")
    plt.plot(
        unidades,
        unidades,
        "--",
        label="Speedup lineal ideal"
    )
    plt.xlabel("Unidades de procesamiento")
    plt.ylabel("Speedup")
    plt.title("SIGREC - Speedup experimental")
    plt.legend()
    plt.grid(True, linestyle="--", alpha=0.5)
    plt.tight_layout()
    plt.savefig(os.path.join(out_dir, "speedup_comparativo.png"), dpi=300)
    plt.close()

    # 3. Eficiencia paralela.
    plt.figure(figsize=(11, 6))
    plt.bar(etiquetas, eficiencias)
    plt.axhline(1.0, linestyle="--", label="Eficiencia ideal")
    plt.ylabel("Eficiencia")
    plt.xlabel("Configuración")
    plt.title("SIGREC - Eficiencia paralela experimental")
    plt.xticks(rotation=30, ha="right")
    plt.legend()
    plt.grid(axis="y", linestyle="--", alpha=0.5)
    plt.tight_layout()
    plt.savefig(os.path.join(out_dir, "eficiencia_paralela.png"), dpi=300)
    plt.close()

    print(f"Gráficos generados desde {len(filas)} mediciones reales:")
    print(f"Directorio: {out_dir}")


if __name__ == "__main__":
    try:
        generate_charts()
    except Exception as exc:
        print(f"ERROR al generar gráficos: {exc}", file=sys.stderr)
        sys.exit(1)
