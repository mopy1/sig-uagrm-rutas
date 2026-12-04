#!/usr/bin/env python3
"""
SIG UAGRM — Guía de Rutas y Seguridad (Punto 22)
Exportador de capas GeoJSON limpias a ESRI Shapefile (.shp) para ArcMap 10.8 / QGIS.

- Proyección: WGS 84 (EPSG:4326)
- Codificación: UTF-8 (.cpg)
- Atributos: nombres normalizados <= 10 caracteres (restricción DBF de Shapefile)

Uso:
  python3 database/scripts/export_shapefiles.py
  python3 database/scripts/export_shapefiles.py --output database/exports/shapefiles
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
DATABASE_DIR = SCRIPT_DIR.parent
PROJECT_ROOT = DATABASE_DIR.parent
DATA_DIR = PROJECT_ROOT / "frontend" / "public" / "data"
DEFAULT_OUT_DIR = DATABASE_DIR / "exports" / "shapefiles"

# Especificación de capas y alias SQLite <= 10 caracteres (límite formato DBF en ArcMap 10.8)
LAYERS: list[dict[str, str]] = [
    {
        "source": "edificios.geojson",
        "target": "edificios.shp",
        "layer_name": "edificios",
        "sql": (
            "SELECT "
            "id, codigo, nombre, categoria, pisos, "
            "pisos_estimado AS pisos_est, altura_m, area_m2, "
            "sin_nombre_osm AS sin_nom "
            "FROM edificios"
        ),
    },
    {
        "source": "senderos.geojson",
        "target": "senderos.shp",
        "layer_name": "senderos",
        "sql": (
            "SELECT "
            "id, codigo, nombre, tipo, superficie, accesible, longitud_m "
            "FROM senderos"
        ),
    },
    {
        "source": "areas_verdes.geojson",
        "target": "areas_verdes.shp",
        "layer_name": "areas_verdes",
        "sql": (
            "SELECT id, codigo, nombre, tipo, deporte, area_m2 "
            "FROM areas_verdes"
        ),
    },
    {
        "source": "puntos_interes.geojson",
        "target": "puntos_interes.shp",
        "layer_name": "puntos_interes",
        "sql": (
            "SELECT "
            "id, codigo, tipo, categoria, nombre, "
            "edificio_codigo AS edif_cod, edificio_nombre AS edif_nom, "
            "piso, accesible, horario, telefono, "
            "extintor_agente AS ext_agent, extintor_kg AS ext_kg, "
            "extintor_vence AS ext_vence, nota "
            "FROM puntos_interes"
        ),
    },
    {
        "source": "perimetro_campus.geojson",
        "target": "perimetro_campus.shp",
        "layer_name": "perimetro_campus",
        "sql": (
            "SELECT kind, nombre "
            "FROM perimetro_campus "
            "WHERE kind = 'campus_boundary'"
        ),
    },
]


def print_manual_instructions(out_dir: Path) -> None:
    print("=" * 74)
    print("AVISO: `ogr2ogr` (GDAL) no está instalado en este sistema.")
    print("=" * 74)
    print("\nOpción 1 — Instalar GDAL en WSL/Ubuntu y volver a ejecutar este script:")
    print("  sudo apt update && sudo apt install -y gdal-bin")
    print(f"  python3 {Path(__file__).relative_to(PROJECT_ROOT)}")
    print("\nOpción 2 — Comandos manuales `ogr2ogr` (WGS 84 / columnas <= 10 chars):")
    for layer in LAYERS:
        src = DATA_DIR / layer["source"]
        dst = out_dir / layer["target"]
        print(
            f'  ogr2ogr -f "ESRI Shapefile" -t_srs EPSG:4326 -lco ENCODING=UTF-8 '
            f'-dialect SQLite -sql "{layer["sql"]}" "{dst}" "{src}"'
        )
    print("\nOpción 3 — Exportación directa en QGIS / ArcMap 10.8:")
    print(f"  1. Abrir en QGIS los GeoJSON de: {DATA_DIR}")
    print("  2. Clic derecho en cada capa -> Exportar -> Guardar objetos como...")
    print("  3. Formato: Archivo ESRI Shapefile | SRC: EPSG:4326 - WGS 84 | UTF-8")
    print("  4. Cargar los .shp resultantes directamente en ArcMap 10.8.")
    print("=" * 74)


def export_all(out_dir: Path) -> int:
    ogr2ogr = shutil.which("ogr2ogr")
    if not ogr2ogr:
        print_manual_instructions(out_dir)
        return 0

    out_dir.mkdir(parents=True, exist_ok=True)
    exported = 0

    for layer in LAYERS:
        src = DATA_DIR / layer["source"]
        dst = out_dir / layer["target"]
        if not src.exists():
            print(f"[ERROR] No existe archivo fuente: {src}", file=sys.stderr)
            return 1

        cmd = [
            ogr2ogr,
            "-overwrite",
            "-f",
            "ESRI Shapefile",
            "-t_srs",
            "EPSG:4326",
            "-lco",
            "ENCODING=UTF-8",
            "-dialect",
            "SQLite",
            "-sql",
            layer["sql"],
            str(dst),
            str(src),
        ]
        print(f"Exportando {layer['source']} -> {dst} ...")
        res = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if res.returncode != 0:
            print(f"[ERROR] Falló ogr2ogr para {layer['source']}:\n{res.stderr}", file=sys.stderr)
            return res.returncode
        exported += 1

    print(f"\nExportación completada: {exported} Shapefiles WGS 84 en {out_dir}")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Exporta capas GeoJSON limpias del campus UAGRM a Shapefiles (.shp) para ArcMap 10.8."
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUT_DIR,
        help="Directorio de salida para los archivos .shp (default: database/exports/shapefiles)",
    )
    args = parser.parse_args()
    raise SystemExit(export_all(args.output))


if __name__ == "__main__":
    main()
