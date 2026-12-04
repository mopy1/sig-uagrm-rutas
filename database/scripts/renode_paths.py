"""Re-node the published path network without the raw OSM sources.

`clean_and_seed.py` needs the original OSM exports, which only exist on the
machine that first ran it. This script applies the same noding step
(`topology.node_network`) to the already published
`frontend/public/data/senderos.geojson`, keeps each segment's attributes,
renumbers `SEND-NNN` codes, and regenerates `database/init/03_seed.sql` with
the other layers untouched.

Usage: python3 database/scripts/renode_paths.py
"""

from __future__ import annotations

import json
from typing import Any

import clean_and_seed as etl
from topology import MIN_SEGMENT_M, node_network


def load(name: str) -> list[dict[str, Any]]:
    path = etl.OUTPUT_DATA_DIR / f"{name}.geojson"
    return json.loads(path.read_text(encoding="utf-8"))["features"]


def renode(paths: list[dict[str, Any]]) -> list[dict[str, Any]]:
    lines = [f["geometry"]["coordinates"] for f in paths]
    out: list[dict[str, Any]] = []
    for idx, segment in node_network(lines):
        length_m = round(etl.linestring_length_m(segment), 2)
        if length_m < MIN_SEGMENT_M:
            continue
        seq = len(out) + 1
        props = paths[idx]["properties"]
        out.append(
            {
                "type": "Feature",
                "geometry": {"type": "LineString", "coordinates": segment},
                "properties": {
                    "id": f"send-{seq:03d}",
                    "codigo": f"SEND-{seq:03d}",
                    "nombre": props.get("nombre"),
                    "tipo": props.get("tipo"),
                    "superficie": props.get("superficie"),
                    "accesible": props.get("accesible"),
                    "longitud_m": length_m,
                },
            }
        )
    return out


def main() -> None:
    paths = load("senderos")
    noded = renode(paths)
    etl.write_geojson(etl.OUTPUT_DATA_DIR / "senderos.geojson", noded)
    etl.write_seed_sql(load("edificios"), noded, load("areas_verdes"), load("puntos_interes"))
    total = round(sum(f["properties"]["longitud_m"] for f in noded), 2)
    print(f"Senderos: {len(paths)} -> {len(noded)} segmentos ({total:,.2f} m)")
    print(f"SQL Seed regenerado: {etl.OUTPUT_SEED_SQL}")


if __name__ == "__main__":
    main()
