#!/usr/bin/env python3
"""
SIG UAGRM — Guía de Rutas y Seguridad (Punto 22)
ETL de limpieza OSM (solo Python 3 estándar, sin dependencias externas).

Lee SIN modificar los 4 archivos fuente en `/mnt/c/Users/lmc/Documents/proyecto de sig/`:
  - mapa-uagrm.geojson
  - senderos.geojson
  - areas_verdes.geojson
  - explanadas_peatonales.geojson

Genera:
  - frontend/public/data/edificios.geojson
  - frontend/public/data/senderos.geojson
  - frontend/public/data/areas_verdes.geojson
  - frontend/public/data/perimetro_campus.geojson
  - frontend/public/data/puntos_interes.geojson
  - database/init/03_seed.sql
"""

from __future__ import annotations

import json
import math
import re
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

# --- Rutas del proyecto ---
SCRIPT_DIR = Path(__file__).resolve().parent
DATABASE_DIR = SCRIPT_DIR.parent
PROJECT_ROOT = DATABASE_DIR.parent
SOURCE_DIR = Path("/mnt/c/Users/lmc/Documents/proyecto de sig")
OUTPUT_DATA_DIR = PROJECT_ROOT / "frontend" / "public" / "data"
OUTPUT_SEED_SQL = DATABASE_DIR / "init" / "03_seed.sql"

# --- Constantes geodésicas WGS 84 ---
EARTH_RADIUS_M = 6_371_008.8  # Radio autálico medio WGS 84 (m)
FLOOR_HEIGHT_M = 3.6
PERIMETER_BUFFER_M = 35.0
SNAP_DECIMALS = 5  # Equivale a grilla 0.00001° (~1.1 m) de armar_red()

# Comercios externos fuera del campus universitario a excluir (case-insensitive)
EXCLUDED_EXTERNAL_NAMES = {
    "crenland",
    "deny's",
    "farmacia dayra",
    "mario",
}

# Límites válidos del campus (SPEC_CONTRACTS.md)
MAX_BOUNDS = ((-63.2045, -17.7848), (-63.1846, -17.7678))


# ============================================================================
# Utilidades Geodésicas (WGS 84 / EPSG:4326)
# ============================================================================


def haversine_m(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    """Distancia geodésica en metros entre dos coordenadas WGS 84."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (
        math.sin(dphi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    )
    return 2.0 * EARTH_RADIUS_M * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def linestring_length_m(coords: list[list[float]]) -> float:
    """Longitud total de un LineString en metros (Haversine)."""
    total = 0.0
    for i in range(len(coords) - 1):
        total += haversine_m(
            coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1]
        )
    return total


def ring_area_m2(ring: list[list[float]]) -> float:
    """Área geodésica esférica de un anillo cerrado sobre WGS 84 (fórmula Chamberlain-Duquette)."""
    if len(ring) < 3:
        return 0.0
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    n = len(pts)
    if n < 3:
        return 0.0

    total = 0.0
    for i in range(n):
        lon_prev = math.radians(pts[(i - 1) % n][0])
        lat_curr = math.radians(pts[i][1])
        lon_next = math.radians(pts[(i + 1) % n][0])
        total += (lon_next - lon_prev) * math.sin(lat_curr)

    return abs(total) * (EARTH_RADIUS_M**2) / 2.0


def polygon_area_m2(rings: list[list[list[float]]]) -> float:
    """Área de un polígono (anillo exterior menos huecos interiores) en m²."""
    if not rings:
        return 0.0
    area = ring_area_m2(rings[0])
    for hole in rings[1:]:
        area -= ring_area_m2(hole)
    return max(0.0, area)


def multipolygon_area_m2(coords: list[list[list[list[float]]]]) -> float:
    """Área total de un MultiPolygon en m²."""
    return sum(polygon_area_m2(poly) for poly in coords)


def ensure_closed_ring(ring: list[list[float]]) -> list[list[float]]:
    """Garantiza coordenadas 2D [lon, lat] y anillo cerrado."""
    cleaned = [[round(float(p[0]), 7), round(float(p[1]), 7)] for p in ring if len(p) >= 2]
    if len(cleaned) >= 3 and cleaned[0] != cleaned[-1]:
        cleaned.append(cleaned[0])
    return cleaned


def normalize_multipolygon(geom: dict[str, Any]) -> dict[str, Any]:
    """Convierte Polygon o MultiPolygon a MultiPolygon limpio con anillos cerrados."""
    gtype = geom.get("type")
    raw = geom.get("coordinates", [])
    polys = [raw] if gtype == "Polygon" else raw
    norm_polys: list[list[list[list[float]]]] = []
    for poly in polys:
        norm_rings = [ensure_closed_ring(ring) for ring in poly]
        norm_rings = [r for r in norm_rings if len(r) >= 4]
        if norm_rings:
            norm_polys.append(norm_rings)
    return {"type": "MultiPolygon", "coordinates": norm_polys}


def ring_centroid(ring: list[list[float]]) -> tuple[float, float]:
    """Centroide ponderado por área planar de un anillo cerrado."""
    pts = ring[:-1] if len(ring) > 1 and ring[0] == ring[-1] else ring
    n = len(pts)
    if n == 0:
        return (0.0, 0.0)
    if n < 3:
        return (
            sum(p[0] for p in pts) / n,
            sum(p[1] for p in pts) / n,
        )

    a2 = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(n):
        x0, y0 = pts[i][0], pts[i][1]
        x1, y1 = pts[(i + 1) % n][0], pts[(i + 1) % n][1]
        cross = x0 * y1 - x1 * y0
        a2 += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross

    if abs(a2) < 1e-15:
        return (
            sum(p[0] for p in pts) / n,
            sum(p[1] for p in pts) / n,
        )
    return (cx / (3.0 * a2), cy / (3.0 * a2))


def multipolygon_centroid(geom: dict[str, Any]) -> tuple[float, float]:
    """Centroide del polígono de mayor área dentro del MultiPolygon."""
    polys = geom.get("coordinates", [])
    best_ring: list[list[float]] = []
    best_area = -1.0
    for poly in polys:
        if not poly:
            continue
        area = ring_area_m2(poly[0])
        if area > best_area:
            best_area = area
            best_ring = poly[0]
    return ring_centroid(best_ring)


def multipolygon_vertices(geom: dict[str, Any]) -> list[tuple[float, float]]:
    """Extrae todos los vértices exteriores de un MultiPolygon."""
    pts: list[tuple[float, float]] = []
    for poly in geom.get("coordinates", []):
        if poly:
            for p in poly[0]:
                pts.append((float(p[0]), float(p[1])))
    return pts


def signed_ring_area(ring: list[list[float]]) -> float:
    """Área firmada (positiva = antihoraria CCW, negativa = horaria CW)."""
    pts = ring[:-1] if len(ring) > 1 and ring[0] == ring[-1] else ring
    n = len(pts)
    total = 0.0
    for i in range(n):
        x0, y0 = pts[i][0], pts[i][1]
        x1, y1 = pts[(i + 1) % n][0], pts[(i + 1) % n][1]
        total += x0 * y1 - x1 * y0
    return total / 2.0


def convex_hull_ccw(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """Casco convexo en sentido antihorario (Andrew's monotone chain)."""
    unique = sorted(set(points))
    if len(unique) <= 2:
        return unique

    def cross(o: tuple[float, float], a: tuple[float, float], b: tuple[float, float]) -> float:
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower: list[tuple[float, float]] = []
    for p in unique:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)

    upper: list[tuple[float, float]] = []
    for p in reversed(unique):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)

    return lower[:-1] + upper[:-1]


def expand_hull_radially(
    hull_pts: list[tuple[float, float]], buffer_m: float
) -> list[list[float]]:
    """Expande cada vértice del casco convexo radialmente desde su centroide ~buffer_m."""
    ring_input = [[p[0], p[1]] for p in hull_pts] + [[hull_pts[0][0], hull_pts[0][1]]]
    cx, cy = ring_centroid(ring_input)

    # Conversión exacta metros -> grados a la latitud del campus (-17.776°)
    meters_per_deg_lat = 111_320.0
    meters_per_deg_lon = 111_320.0 * math.cos(math.radians(cy))

    expanded: list[list[float]] = []
    for lon, lat in hull_pts:
        dx_m = (lon - cx) * meters_per_deg_lon
        dy_m = (lat - cy) * meters_per_deg_lat
        dist_m = math.hypot(dx_m, dy_m)
        if dist_m < 1e-6:
            new_lon, new_lat = lon, lat
        else:
            ux = dx_m / dist_m
            uy = dy_m / dist_m
            new_lon = lon + (ux * buffer_m) / meters_per_deg_lon
            new_lat = lat + (uy * buffer_m) / meters_per_deg_lat
        expanded.append([round(new_lon, 6), round(new_lat, 6)])

    expanded.append(expanded[0])
    # Asegurar sentido antihorario (CCW) para campus_boundary
    if signed_ring_area(expanded) < 0:
        expanded = list(reversed(expanded))
    return expanded


# ============================================================================
# 1. Limpieza y clasificación de Edificios
# ============================================================================


def classify_building(
    name: str | None, props: dict[str, Any], area_m2: float
) -> str:
    """Clasifica un edificio en: facultad | modulo | administrativo | deportivo | servicio."""
    n = (name or "").lower().strip()
    building_tag = str(props.get("building") or "").lower()
    amenity = str(props.get("amenity") or "").lower()
    leisure = str(props.get("leisure") or "").lower()
    office = str(props.get("office") or "").lower()
    sport = str(props.get("sport") or "").lower()

    # 1. Deportivo
    if (
        leisure in ("sports_centre", "sports_hall", "pitch")
        or bool(sport)
        or building_tag == "grandstand"
        or any(k in n for k in ("coliseo", "cancha", "estadio", "tribuna"))
    ):
        return "deportivo"

    # 2. Servicio explícito (evaluar antes que módulo por "Módulo de Servicio")
    if (
        amenity in ("toilets", "parking")
        or building_tag in ("roof", "commercial")
        or any(
            k in n
            for k in (
                "baño",
                "bano",
                "módulo de servicio",
                "modulo de servicio",
                "seguro social",
                "guardería",
                "guarderia",
            )
        )
    ):
        return "servicio"

    # 3. Administrativo
    if (
        any(
            k in n
            for k in (
                "rectorado",
                "vicerectorado",
                "vicerrectorado",
                "aula magna",
                "planificación",
                "planificacion",
                "admisión",
                "admision",
                "inscripciones",
                "registros",
                "federación",
                "federacion",
                "bienestar social",
                "cpd",
                "dpto.",
            )
        )
        or building_tag == "office"
    ):
        return "administrativo"

    # 4. Facultad / Postgrado / Laboratorios / Biblioteca / Auditorio
    if any(
        k in n
        for k in (
            "facultad",
            "postgrado",
            "post grado",
            "inegas",
            "utalab",
            "laboratorio",
            "biblioteca",
            "auditorio",
        )
    ):
        return "facultad"

    # 5. Módulos académicos numerados
    if re.search(r"m[oó]dulo\s+\d+", n):
        return "modulo"

    # 6. Bloques sin nombre o genéricos
    if office == "university":
        return "administrativo"
    if building_tag == "university" and area_m2 >= 180.0:
        return "modulo"
    return "servicio"


def estimate_floors(
    name: str | None,
    props: dict[str, Any],
    categoria: str,
    area_m2: float,
) -> tuple[int, bool]:
    """Devuelve (pisos, pisos_estimado)."""
    raw_levels = props.get("building:levels")
    if raw_levels is not None:
        match = re.search(r"\d+", str(raw_levels))
        if match:
            val = int(match.group(0))
            if 1 <= val <= 30:
                return (val, False)

    n = (name or "").lower().strip()
    amenity = str(props.get("amenity") or "").lower()
    building_tag = str(props.get("building") or "").lower()

    # 1 piso: baños, casetas, techos, estacionamientos, módulos de servicio, pequeños auxiliares
    if (
        amenity in ("toilets", "parking")
        or building_tag in ("roof", "commercial")
        or any(
            k in n
            for k in ("baño", "bano", "módulo de servicio", "modulo de servicio", "caseta")
        )
        or area_m2 < 140.0
    ):
        return (1, True)

    # 3 pisos: módulos académicos, facultades, rectorado, vicerrectorado, postgrado, seguro social
    if (
        categoria in ("facultad", "modulo")
        and not any(k in n for k in ("laboratorio", "auditorio", "biblioteca", "utalab"))
    ) or any(
        k in n
        for k in (
            "rectorado",
            "vicerectorado",
            "vicerrectorado",
            "postgrado",
            "seguro social",
            "bienestar social",
        )
    ):
        return (3, True)

    # 2 pisos: auditorios, coliseo, laboratorios, biblioteca, oficinas administrativas medianas
    if (
        categoria in ("deportivo", "administrativo")
        or any(k in n for k in ("auditorio", "coliseo", "laboratorio", "biblioteca", "utalab", "guardería"))
        or area_m2 >= 200.0
    ):
        return (2, True)

    return (1, True)


def build_unique_building_code(
    name: str | None, seq_idx: int, used_codes: set[str]
) -> str:
    """Genera un código único legible para cada edificio."""
    n_clean = (name or "").strip()
    n_lower = n_clean.lower()

    base: str | None = None
    if "rectorado" in n_lower and "vice" not in n_lower:
        base = "CAMPUS-RECT"
    elif "computación y telecomunicaciones" in n_lower or "computacion y telecomunicaciones" in n_lower:
        base = "FICCT"
    elif n_lower == "facultad de ciencias exactas y tecnología":
        base = "FCET"
    elif n_lower == "coliseo":
        base = "COLISEO"
    else:
        mod_match = re.search(r"m[oó]dulo\s+(\d+)", n_lower)
        if mod_match:
            base = f"M-{mod_match.group(1)}"

    if not base:
        base = f"EDIF-{seq_idx:03d}"

    code = base
    suffix_idx = 2
    while code in used_codes:
        code = f"{base}-{suffix_idx}"
        suffix_idx += 1
    used_codes.add(code)
    return code


def process_buildings() -> tuple[list[dict[str, Any]], int]:
    """Limpia mapa-uagrm.geojson y genera features conformes a BuildingProperties."""
    raw = json.loads((SOURCE_DIR / "mapa-uagrm.geojson").read_text(encoding="utf-8"))
    features_out: list[dict[str, Any]] = []
    used_codes: set[str] = set()
    excluded_count = 0
    unnamed_counter = 0

    for feat in raw.get("features", []):
        props = feat.get("properties") or {}
        raw_name = props.get("name")
        clean_name = str(raw_name).strip() if raw_name is not None else ""

        if clean_name.lower() in EXCLUDED_EXTERNAL_NAMES:
            excluded_count += 1
            continue

        geom = normalize_multipolygon(feat.get("geometry") or {})
        if not geom["coordinates"]:
            continue

        seq_idx = len(features_out) + 1
        area_m2 = round(multipolygon_area_m2(geom["coordinates"]), 2)
        sin_nombre_osm = len(clean_name) == 0
        if sin_nombre_osm:
            unnamed_counter += 1
            display_name = f"Bloque Universitario #{unnamed_counter}"
        else:
            display_name = clean_name

        categoria = classify_building(clean_name if not sin_nombre_osm else None, props, area_m2)
        pisos, pisos_estimado = estimate_floors(
            clean_name if not sin_nombre_osm else None, props, categoria, area_m2
        )
        altura_m = round(pisos * FLOOR_HEIGHT_M, 1)
        codigo = build_unique_building_code(
            clean_name if not sin_nombre_osm else None, seq_idx, used_codes
        )

        out_props: dict[str, Any] = {
            "id": f"edif-{seq_idx:03d}",
            "codigo": codigo,
            "nombre": display_name,
            "categoria": categoria,
            "pisos": pisos,
            "pisos_estimado": pisos_estimado,
            "altura_m": altura_m,
            "area_m2": area_m2,
            "sin_nombre_osm": sin_nombre_osm,
        }

        # Descripción opcional solo si aporta contexto útil (sin null para cumplir `descripcion?: string`)
        desc_parts: list[str] = []
        if props.get("official_name"):
            desc_parts.append(str(props["official_name"]).strip())
        elif props.get("alt_name"):
            desc_parts.append(f"También conocido como {str(props['alt_name']).strip()}")
        if props.get("sport"):
            desc_parts.append(f"Deportes: {str(props['sport']).replace(';', ', ')}")
        if props.get("wheelchair"):
            desc_parts.append(f"Accesibilidad silla de ruedas: {props['wheelchair']}")
        if desc_parts:
            out_props["descripcion"] = " · ".join(desc_parts)

        features_out.append(
            {
                "type": "Feature",
                "geometry": geom,
                "properties": out_props,
            }
        )

    return features_out, excluded_count


# ============================================================================
# 2. Limpieza y nodificación topológica de Senderos
# ============================================================================


def snap_key(pt: list[float]) -> tuple[float, float]:
    return (round(float(pt[0]), SNAP_DECIMALS), round(float(pt[1]), SNAP_DECIMALS))


def process_paths() -> list[dict[str, Any]]:
    """
    Descompone MultiLineString -> LineString y divide cada segmento en vértices
    compartidos (cruces en T/X de OSM) para garantizar conectividad topológica
    real tanto en pgRouting (`armar_red()`) como en el grafo del cliente.
    """
    raw = json.loads((SOURCE_DIR / "senderos.geojson").read_text(encoding="utf-8"))

    # Paso 1: Descomponer MultiLineString en LineStrings válidos
    raw_lines: list[tuple[list[list[float]], dict[str, Any]]] = []
    for feat in raw.get("features", []):
        geom = feat.get("geometry") or {}
        props = feat.get("properties") or {}
        gtype = geom.get("type")
        parts = [geom.get("coordinates", [])] if gtype == "LineString" else geom.get("coordinates", [])
        for part in parts:
            cleaned = [
                [round(float(p[0]), 7), round(float(p[1]), 7)]
                for p in part
                if len(p) >= 2
            ]
            # Remover puntos duplicados consecutivos
            dedup: list[list[float]] = []
            for pt in cleaned:
                if not dedup or dedup[-1] != pt:
                    dedup.append(pt)
            if len(dedup) >= 2:
                raw_lines.append((dedup, props))

    # Paso 2: Detectar vértices compartidos entre >= 2 líneas (intersecciones OSM)
    vertex_line_count: dict[tuple[float, float], int] = defaultdict(int)
    for line_pts, _ in raw_lines:
        for k in set(snap_key(pt) for pt in line_pts):
            vertex_line_count[k] += 1

    # Paso 3: Dividir en vértices interiores compartidos
    split_segments: list[tuple[list[list[float]], dict[str, Any]]] = []
    for line_pts, props in raw_lines:
        current: list[list[float]] = [line_pts[0]]
        for pt in line_pts[1:-1]:
            current.append(pt)
            if vertex_line_count[snap_key(pt)] > 1:
                if len(current) >= 2:
                    split_segments.append((current, props))
                current = [pt]
        current.append(line_pts[-1])
        if len(current) >= 2:
            split_segments.append((current, props))

    # Paso 4: Construir features conformes a PathProperties
    features_out: list[dict[str, Any]] = []
    for seg_pts, props in split_segments:
        length_m = round(linestring_length_m(seg_pts), 2)
        if length_m < 0.2:
            continue

        seq_idx = len(features_out) + 1
        highway = str(props.get("highway") or "").lower()
        if highway in ("footway", "path", "pedestrian", "steps", "cycleway"):
            tipo = "peatonal"
        elif highway == "service":
            tipo = "interno"
        else:
            tipo = "calle"

        raw_name = props.get("name")
        nombre = str(raw_name).strip() if raw_name and str(raw_name).strip() else None
        raw_surface = props.get("surface")
        superficie = (
            str(raw_surface).strip() if raw_surface and str(raw_surface).strip() else None
        )
        accesible = highway != "steps"

        features_out.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": seg_pts,
                },
                "properties": {
                    "id": f"send-{seq_idx:03d}",
                    "codigo": f"SEND-{seq_idx:03d}",
                    "nombre": nombre,
                    "tipo": tipo,
                    "superficie": superficie,
                    "accesible": accesible,
                    "longitud_m": length_m,
                },
            }
        )

    return features_out


# ============================================================================
# 3. Combinación de Áreas Verdes, Deportivas y Explanadas
# ============================================================================


def process_areas() -> list[dict[str, Any]]:
    """Combina areas_verdes.geojson y explanadas_peatonales.geojson en AreaProperties."""
    av_raw = json.loads((SOURCE_DIR / "areas_verdes.geojson").read_text(encoding="utf-8"))
    ex_raw = json.loads(
        (SOURCE_DIR / "explanadas_peatonales.geojson").read_text(encoding="utf-8")
    )

    features_out: list[dict[str, Any]] = []
    cancha_idx = 0
    parque_idx = 0
    explanada_idx = 0

    for feat in av_raw.get("features", []):
        props = feat.get("properties") or {}
        geom = normalize_multipolygon(feat.get("geometry") or {})
        if not geom["coordinates"]:
            continue

        seq_idx = len(features_out) + 1
        leisure = str(props.get("leisure") or "").lower()
        sport_raw = props.get("sport")
        deporte = str(sport_raw).strip() if sport_raw and str(sport_raw).strip() else None

        if leisure in ("pitch", "sports_centre", "sports_hall"):
            tipo = "cancha"
            cancha_idx += 1
        elif leisure == "park":
            tipo = "parque"
            parque_idx += 1
        else:
            tipo = "parque"
            parque_idx += 1

        raw_name = props.get("name")
        if raw_name and str(raw_name).strip():
            nombre: str | None = str(raw_name).strip()
        elif tipo == "cancha":
            sport_label = {
                "soccer": "Fútbol",
                "basketball": "Básquetbol",
                "soccer;basketball": "Polideportiva",
            }.get(deporte or "", "Deportiva")
            nombre = f"Cancha {sport_label} #{cancha_idx}"
        else:
            nombre = f"Área Verde Universitaria #{parque_idx}"

        area_m2 = round(multipolygon_area_m2(geom["coordinates"]), 2)
        features_out.append(
            {
                "type": "Feature",
                "geometry": geom,
                "properties": {
                    "id": f"area-{seq_idx:03d}",
                    "codigo": f"AREA-{seq_idx:03d}",
                    "nombre": nombre,
                    "tipo": tipo,
                    "deporte": deporte,
                    "area_m2": area_m2,
                },
            }
        )

    for feat in ex_raw.get("features", []):
        geom = normalize_multipolygon(feat.get("geometry") or {})
        if not geom["coordinates"]:
            continue

        seq_idx = len(features_out) + 1
        explanada_idx += 1
        area_m2 = round(multipolygon_area_m2(geom["coordinates"]), 2)
        features_out.append(
            {
                "type": "Feature",
                "geometry": geom,
                "properties": {
                    "id": f"area-{seq_idx:03d}",
                    "codigo": f"AREA-{seq_idx:03d}",
                    "nombre": f"Explanada Peatonal #{explanada_idx}",
                    "tipo": "explanada",
                    "deporte": None,
                    "area_m2": area_m2,
                },
            }
        )

    return features_out


# ============================================================================
# 4. Perímetro y Máscara Exterior del Campus
# ============================================================================


def build_perimeter(buildings: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Calcula el casco convexo expandido ~35 m y genera campus_boundary + exterior_mask."""
    all_pts: list[tuple[float, float]] = []
    for feat in buildings:
        all_pts.extend(multipolygon_vertices(feat["geometry"]))

    hull = convex_hull_ccw(all_pts)
    boundary_ccw = expand_hull_radially(hull, PERIMETER_BUFFER_M)

    # Anillo exterior en sentido horario (CW) desde [-64.0, -18.5] a [-62.5, -17.0]
    outer_cw = [
        [-64.0, -18.5],
        [-64.0, -17.0],
        [-62.5, -17.0],
        [-62.5, -18.5],
        [-64.0, -18.5],
    ]
    assert signed_ring_area(outer_cw) < 0, "Anillo exterior debe estar en sentido horario"
    assert signed_ring_area(boundary_ccw) > 0, "Hueco interior debe estar en sentido opuesto"

    return [
        {
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [boundary_ccw],
            },
            "properties": {
                "kind": "campus_boundary",
                "nombre": "Perímetro Campus Universitario UAGRM",
            },
        },
        {
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [outer_cw, boundary_ccw],
            },
            "properties": {
                "kind": "exterior_mask",
                "nombre": "Máscara Exterior Ciudad Universitaria UAGRM",
            },
        },
    ]


# ============================================================================
# 5. Puntos de Interés y Seguridad Semilla (18 POIs reales georreferenciados)
# ============================================================================


def get_main_network_nodes(paths: list[dict[str, Any]]) -> list[tuple[float, float]]:
    """Obtiene los nodos del componente conexo principal de senderos."""
    adj: dict[tuple[float, float], set[tuple[float, float]]] = defaultdict(set)
    for feat in paths:
        coords = feat["geometry"]["coordinates"]
        u = snap_key(coords[0])
        v = snap_key(coords[-1])
        adj[u].add(v)
        adj[v].add(u)

    visited: set[tuple[float, float]] = set()
    best_comp: list[tuple[float, float]] = []
    for node in adj:
        if node in visited:
            continue
        comp: list[tuple[float, float]] = []
        queue = deque([node])
        visited.add(node)
        while queue:
            cur = queue.popleft()
            comp.append(cur)
            for nxt in adj[cur]:
                if nxt not in visited:
                    visited.add(nxt)
                    queue.append(nxt)
        if len(comp) > len(best_comp):
            best_comp = comp
    return best_comp


def nearest_node(
    target: tuple[float, float], nodes: list[tuple[float, float]]
) -> tuple[float, float]:
    return min(nodes, key=lambda n: haversine_m(target[0], target[1], n[0], n[1]))


def building_interior_access(
    building: dict[str, Any], nodes: list[tuple[float, float]]
) -> tuple[float, float]:
    """Ubica un POI interior (ej. extintor) dentro del hall de ingreso del edificio."""
    verts = multipolygon_vertices(building["geometry"])
    cx, cy = multipolygon_centroid(building["geometry"])
    near_n = nearest_node((cx, cy), nodes)
    best_v = min(verts, key=lambda v: haversine_m(v[0], v[1], near_n[0], near_n[1]))
    # Interpolar 45% desde el centroide hacia el acceso frontal (queda dentro del hall)
    lon = round(cx + (best_v[0] - cx) * 0.45, 6)
    lat = round(cy + (best_v[1] - cy) * 0.45, 6)
    return (lon, lat)


def building_emergency_exit(
    building: dict[str, Any],
    nodes: list[tuple[float, float]],
    avoid_pt: tuple[float, float],
    min_sep_m: float = 20.0,
) -> tuple[float, float]:
    """Ubica una salida de emergencia sobre un sendero real cercano pero separado del extintor."""
    cx, cy = multipolygon_centroid(building["geometry"])
    candidates = sorted(nodes, key=lambda n: haversine_m(cx, cy, n[0], n[1]))
    for node in candidates:
        if haversine_m(node[0], node[1], avoid_pt[0], avoid_pt[1]) >= min_sep_m:
            return (round(node[0], 6), round(node[1], 6))
    return (round(candidates[0][0], 6), round(candidates[0][1], 6))


def find_building(buildings: list[dict[str, Any]], query: str) -> dict[str, Any]:
    q = query.lower().strip()
    for b in buildings:
        if b["properties"]["nombre"].lower().strip() == q:
            return b
    for b in buildings:
        if q in b["properties"]["nombre"].lower():
            return b
    raise ValueError(f"No se encontró el edificio de referencia: {query!r}")


def build_seed_pois(
    buildings: list[dict[str, Any]],
    paths: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Genera 18 POIs semilla anclados a edificios y senderos reales."""
    main_nodes = get_main_network_nodes(paths)
    created_iso = datetime(2026, 3, 15, 12, 0, 0, tzinfo=timezone.utc).isoformat()

    # Referencias reales de edificios clave
    b_rectorado = find_building(buildings, "EDIFICIO RECTORADO")
    b_vicerrect = find_building(buildings, "Aula Magna - DEA - DICAA - VICERECTORADO")
    b_ficct = find_building(
        buildings, "Facultad de Ingeniería en Ciencias de la Computación y Telecomunicaciones"
    )
    b_fcet = find_building(buildings, "Facultad de Ciencias Exactas y Tecnología")
    b_m212 = find_building(buildings, "Módulo 212")
    b_m248 = find_building(buildings, "Módulo 248")
    b_m265 = find_building(buildings, "Módulo 265")
    b_coliseo = find_building(buildings, "Coliseo")
    b_ssu = find_building(buildings, "Seguro Social Universitario")
    b_dubs = find_building(buildings, "Dirección Universitaria de Bienestar Social")
    b_salud = find_building(buildings, "Facultad de Ciencias de la Salud Humana")

    # Coordenadas de las 4 entradas sobre senderos reales cercanos a cada borde del campus
    ent_norte = max(main_nodes, key=lambda n: n[1])  # Más al norte (Av. Busch)
    ent_sur = min(
        [n for n in main_nodes if n[0] > -63.1945], key=lambda n: n[1]
    )  # Borde sur Campus / 2do Anillo / Vicerrectorado
    ent_este = max(main_nodes, key=lambda n: n[0])  # Borde este Av. Centenario / Campus
    ent_oeste = min(main_nodes, key=lambda n: n[0])  # Borde oeste Módulos / FICCT / DUBS

    def mk_poi(
        idx: int,
        codigo: str,
        tipo: str,
        categoria: str,
        nombre: str,
        coords: tuple[float, float],
        *,
        edificio: dict[str, Any] | None = None,
        piso: int = 0,
        accesible: bool = True,
        nota: str | None = None,
        horario: str | None = None,
        telefono: str | None = None,
        extintor_agente: str | None = None,
        extintor_kg: float | None = None,
        extintor_vence: str | None = None,
    ) -> dict[str, Any]:
        lon, lat = round(coords[0], 6), round(coords[1], 6)
        assert MAX_BOUNDS[0][0] <= lon <= MAX_BOUNDS[1][0], f"Lon fuera de rango: {lon}"
        assert MAX_BOUNDS[0][1] <= lat <= MAX_BOUNDS[1][1], f"Lat fuera de rango: {lat}"
        return {
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [lon, lat],
            },
            "properties": {
                "id": f"poi-{idx:03d}",
                "codigo": codigo,
                "tipo": tipo,
                "categoria": categoria,
                "nombre": nombre,
                "edificio_codigo": edificio["properties"]["codigo"] if edificio else None,
                "edificio_nombre": edificio["properties"]["nombre"] if edificio else None,
                "piso": piso,
                "accesible": accesible,
                "nota": nota,
                "horario": horario,
                "telefono": telefono,
                "extintor_agente": extintor_agente,
                "extintor_kg": extintor_kg,
                "extintor_vence": extintor_vence,
                "foto_url": None,
                "creado_en": created_iso,
            },
        }

    # --- 4 Entradas (ENTRADA, acceso) ---
    pois: list[dict[str, Any]] = [
        mk_poi(
            1,
            "ENT-001",
            "ENTRADA",
            "acceso",
            "Entrada Principal Av. Busch (Norte)",
            ent_norte,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            2,
            "ENT-002",
            "ENTRADA",
            "acceso",
            "Entrada 2do Anillo / Vicerrectorado (Sur)",
            ent_sur,
            edificio=b_vicerrect,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            3,
            "ENT-003",
            "ENTRADA",
            "acceso",
            "Entrada Av. Centenario / Campus (Este)",
            ent_este,
            edificio=b_salud,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            4,
            "ENT-004",
            "ENTRADA",
            "acceso",
            "Acceso Peatonal Módulos / FICCT (Oeste)",
            ent_oeste,
            edificio=b_dubs,
            piso=0,
            accesible=True,
        ),
        # --- 3 Centros Médicos / Salud (CENTRO_MEDICO / BOTIQUIN, salud) ---
        mk_poi(
            5,
            "MED-001",
            "CENTRO_MEDICO",
            "salud",
            "Seguro Social Universitario (SSU)",
            multipolygon_centroid(b_ssu["geometry"]),
            edificio=b_ssu,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            6,
            "MED-002",
            "CENTRO_MEDICO",
            "salud",
            "Enfermería Bienestar Social (DUBS)",
            multipolygon_centroid(b_dubs["geometry"]),
            edificio=b_dubs,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            7,
            "BOT-001",
            "BOTIQUIN",
            "salud",
            "Botiquín Facultad de Ciencias de la Salud Humana",
            multipolygon_centroid(b_salud["geometry"]),
            edificio=b_salud,
            piso=0,
            accesible=True,
        ),
        # --- 8 Extinguidores (EXTINTOR, seguridad) ---
        mk_poi(
            8,
            "EXT-001",
            "EXTINTOR",
            "seguridad",
            "Extinguidor",
            ext_rect_pt := building_interior_access(b_rectorado, main_nodes),
            edificio=b_rectorado,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            9,
            "EXT-002",
            "EXTINTOR",
            "seguridad",
            "Extinguidor",
            building_interior_access(b_vicerrect, main_nodes),
            edificio=b_vicerrect,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            10,
            "EXT-003",
            "EXTINTOR",
            "seguridad",
            "Extinguidor",
            ext_ficct_pt := building_interior_access(b_ficct, main_nodes),
            edificio=b_ficct,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            11,
            "EXT-004",
            "EXTINTOR",
            "seguridad",
            "Extinguidor",
            building_interior_access(b_fcet, main_nodes),
            edificio=b_fcet,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            12,
            "EXT-005",
            "EXTINTOR",
            "seguridad",
            "Extinguidor",
            building_interior_access(b_m212, main_nodes),
            edificio=b_m212,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            13,
            "EXT-006",
            "EXTINTOR",
            "seguridad",
            "Extinguidor",
            building_interior_access(b_m248, main_nodes),
            edificio=b_m248,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            14,
            "EXT-007",
            "EXTINTOR",
            "seguridad",
            "Extinguidor",
            building_interior_access(b_m265, main_nodes),
            edificio=b_m265,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            15,
            "EXT-008",
            "EXTINTOR",
            "seguridad",
            "Extinguidor",
            ext_coliseo_pt := building_interior_access(b_coliseo, main_nodes),
            edificio=b_coliseo,
            piso=0,
            accesible=True,
        ),
        # --- 3 Salidas de Emergencia (SALIDA_EMERGENCIA, seguridad) ---
        mk_poi(
            16,
            "SAL-001",
            "SALIDA_EMERGENCIA",
            "seguridad",
            "Salida de Emergencia Coliseo / Vicerrectorado",
            building_emergency_exit(b_coliseo, main_nodes, ext_coliseo_pt, 25.0),
            edificio=b_coliseo,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            17,
            "SAL-002",
            "SALIDA_EMERGENCIA",
            "seguridad",
            "Salida de Emergencia FICCT / Módulos",
            building_emergency_exit(b_ficct, main_nodes, ext_ficct_pt, 25.0),
            edificio=b_ficct,
            piso=0,
            accesible=True,
        ),
        mk_poi(
            18,
            "SAL-003",
            "SALIDA_EMERGENCIA",
            "seguridad",
            "Salida de Emergencia Rectorado",
            building_emergency_exit(b_rectorado, main_nodes, ext_rect_pt, 25.0),
            edificio=b_rectorado,
            piso=0,
            accesible=True,
        ),
    ]

    return pois


# ============================================================================
# 6. Generación de SQL Seed (database/init/03_seed.sql)
# ============================================================================


def sql_str(value: str | None) -> str:
    if value is None:
        return "NULL"
    escaped = value.replace("'", "''")
    return f"'{escaped}'"


def sql_bool(value: bool) -> str:
    return "true" if value else "false"


def sql_num(value: int | float | None) -> str:
    if value is None:
        return "NULL"
    return str(value)


def sql_geom(geom: dict[str, Any]) -> str:
    compact = json.dumps(geom, separators=(",", ":"), ensure_ascii=False)
    escaped = compact.replace("'", "''")
    return f"ST_SetSRID(ST_GeomFromGeoJSON('{escaped}'), 4326)"


def write_seed_sql(
    buildings: list[dict[str, Any]],
    paths: list[dict[str, Any]],
    areas: list[dict[str, Any]],
    pois: list[dict[str, Any]],
) -> None:
    lines: list[str] = [
        "-- ============================================================================",
        "-- SIG UAGRM — Guía de Rutas y Seguridad (Punto 22)",
        "-- 03_seed.sql — Carga inicial generada automáticamente por clean_and_seed.py",
        "-- ============================================================================",
        "",
        "BEGIN;",
        "",
        "-- 1. Edificios del Campus Universitario",
        "INSERT INTO public.edificio (id, codigo, nombre, categoria, pisos, pisos_estimado, sin_nombre_osm, descripcion, geom) VALUES",
    ]

    edif_rows: list[str] = []
    for f in buildings:
        p = f["properties"]
        edif_rows.append(
            f"  ({sql_str(p['id'])}, {sql_str(p['codigo'])}, {sql_str(p['nombre'])}, "
            f"{sql_str(p['categoria'])}, {sql_num(p['pisos'])}, {sql_bool(p['pisos_estimado'])}, "
            f"{sql_bool(p['sin_nombre_osm'])}, {sql_str(p.get('descripcion'))}, {sql_geom(f['geometry'])})"
        )
    lines.append(",\n".join(edif_rows))
    lines.append("ON CONFLICT (id) DO NOTHING;")
    lines.append("")

    lines.append("-- 2. Red de Senderos Peatonales y Accesibles")
    lines.append(
        "INSERT INTO public.sendero (id, codigo, nombre, tipo, superficie, accesible, geom) VALUES"
    )
    path_rows: list[str] = []
    for f in paths:
        p = f["properties"]
        path_rows.append(
            f"  ({sql_str(p['id'])}, {sql_str(p['codigo'])}, {sql_str(p['nombre'])}, "
            f"{sql_str(p['tipo'])}, {sql_str(p['superficie'])}, {sql_bool(p['accesible'])}, "
            f"{sql_geom(f['geometry'])})"
        )
    lines.append(",\n".join(path_rows))
    lines.append("ON CONFLICT (id) DO NOTHING;")
    lines.append("")

    lines.append("-- 3. Áreas Verdes, Deportivas y Explanadas")
    lines.append(
        "INSERT INTO public.area (id, codigo, nombre, tipo, deporte, geom) VALUES"
    )
    area_rows: list[str] = []
    for f in areas:
        p = f["properties"]
        area_rows.append(
            f"  ({sql_str(p['id'])}, {sql_str(p['codigo'])}, {sql_str(p['nombre'])}, "
            f"{sql_str(p['tipo'])}, {sql_str(p['deporte'])}, {sql_geom(f['geometry'])})"
        )
    lines.append(",\n".join(area_rows))
    lines.append("ON CONFLICT (id) DO NOTHING;")
    lines.append("")

    lines.append("-- 4. Puntos de Interés, Seguridad y Salud")
    lines.append(
        "INSERT INTO public.punto_interes ("
        "id, codigo, tipo, categoria, nombre, edificio_codigo, edificio_nombre, "
        "piso, accesible, nota, horario, telefono, extintor_agente, extintor_kg, "
        "extintor_vence, foto_url, geom, creado_en"
        ") VALUES"
    )
    poi_rows: list[str] = []
    for f in pois:
        p = f["properties"]
        vence_sql = f"{sql_str(p['extintor_vence'])}::date" if p.get("extintor_vence") else "NULL"
        creado_sql = f"{sql_str(p['creado_en'])}::timestamptz" if p.get("creado_en") else "now()"
        poi_rows.append(
            f"  ({sql_str(p['id'])}, {sql_str(p['codigo'])}, {sql_str(p['tipo'])}, "
            f"{sql_str(p['categoria'])}, {sql_str(p['nombre'])}, {sql_str(p.get('edificio_codigo'))}, "
            f"{sql_str(p.get('edificio_nombre'))}, {sql_num(p['piso'])}, {sql_bool(p['accesible'])}, "
            f"{sql_str(p.get('nota'))}, {sql_str(p.get('horario'))}, {sql_str(p.get('telefono'))}, "
            f"{sql_str(p.get('extintor_agente'))}, {sql_num(p.get('extintor_kg'))}, {vence_sql}, "
            f"{sql_str(p.get('foto_url'))}, {sql_geom(f['geometry'])}, {creado_sql})"
        )
    lines.append(",\n".join(poi_rows))
    lines.append("ON CONFLICT (id) DO NOTHING;")
    lines.append("")

    lines.append("-- 5. Construir topología pgRouting de la red peatonal")
    lines.append("SELECT public.armar_red();")
    lines.append("")
    lines.append("COMMIT;")
    lines.append("")
    lines.append("ANALYZE;")
    lines.append("")

    OUTPUT_SEED_SQL.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_SEED_SQL.write_text("\n".join(lines), encoding="utf-8")


# ============================================================================
# Ejecución Principal
# ============================================================================


def write_geojson(path: Path, features: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "type": "FeatureCollection",
        "features": features,
    }
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def main() -> None:
    if not SOURCE_DIR.exists():
        raise FileNotFoundError(f"No se encontró el directorio fuente: {SOURCE_DIR}")

    buildings, excluded_count = process_buildings()
    paths = process_paths()
    areas = process_areas()
    perimeter = build_perimeter(buildings)
    pois = build_seed_pois(buildings, paths)

    write_geojson(OUTPUT_DATA_DIR / "edificios.geojson", buildings)
    write_geojson(OUTPUT_DATA_DIR / "senderos.geojson", paths)
    write_geojson(OUTPUT_DATA_DIR / "areas_verdes.geojson", areas)
    write_geojson(OUTPUT_DATA_DIR / "perimetro_campus.geojson", perimeter)
    write_geojson(OUTPUT_DATA_DIR / "puntos_interes.geojson", pois)
    write_seed_sql(buildings, paths, areas, pois)

    # Resumen cuantitativo para auditoría y documentación
    total_bldg_area = round(sum(f["properties"]["area_m2"] for f in buildings), 2)
    total_path_len = round(sum(f["properties"]["longitud_m"] for f in paths), 2)
    total_area_m2 = round(sum(f["properties"]["area_m2"] for f in areas), 2)
    named_bldg = sum(1 for f in buildings if not f["properties"]["sin_nombre_osm"])
    unnamed_bldg = len(buildings) - named_bldg
    accessible_paths = sum(1 for f in paths if f["properties"]["accesible"])
    inaccessible_paths = len(paths) - accessible_paths

    bldg_by_cat: dict[str, int] = defaultdict(int)
    for f in buildings:
        bldg_by_cat[f["properties"]["categoria"]] += 1

    poi_by_cat: dict[str, int] = defaultdict(int)
    poi_by_type: dict[str, int] = defaultdict(int)
    for f in pois:
        poi_by_cat[f["properties"]["categoria"]] += 1
        poi_by_type[f["properties"]["tipo"]] += 1

    area_by_type: dict[str, int] = defaultdict(int)
    for f in areas:
        area_by_type[f["properties"]["tipo"]] += 1

    print("=" * 72)
    print("SIG UAGRM — ETL COMPLETADO EXITOSAMENTE")
    print("=" * 72)
    print(f"Edificios limpios     : {len(buildings)} (excluidos externos: {excluded_count})")
    print(f"  - Con nombre OSM    : {named_bldg} | Sin nombre OSM: {unnamed_bldg}")
    print(f"  - Por categoría     : {dict(sorted(bldg_by_cat.items()))}")
    print(f"  - Área construida   : {total_bldg_area:,.2f} m²")
    print(f"Senderos (LineString) : {len(paths)} (accesibles: {accessible_paths}, gradas: {inaccessible_paths})")
    print(f"  - Longitud total    : {total_path_len:,.2f} m")
    print(f"Áreas verdes/deport.  : {len(areas)} ({dict(sorted(area_by_type.items()))})")
    print(f"  - Superficie total  : {total_area_m2:,.2f} m²")
    print(f"Perímetro campus      : {len(perimeter)} features ({[f['properties']['kind'] for f in perimeter]})")
    print(f"Puntos de interés     : {len(pois)}")
    print(f"  - Por categoría     : {dict(sorted(poi_by_cat.items()))}")
    print(f"  - Por tipo          : {dict(sorted(poi_by_type.items()))}")
    print(f"SQL Seed generado     : {OUTPUT_SEED_SQL} ({OUTPUT_SEED_SQL.stat().st_size:,} bytes)")
    print("=" * 72)


if __name__ == "__main__":
    main()
