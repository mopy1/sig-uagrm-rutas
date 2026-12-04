# 🗄️ `database/AGENTS.md` — Base de Datos Espacial y ETL GIS (Nivel 2)

> Documentación viva **Nivel 2** del paquete `database/` del proyecto **SIG UAGRM — Guía de Rutas y Seguridad (Punto 22)**. Contratos compartidos definidos en [`../SPEC_CONTRACTS.md`](../SPEC_CONTRACTS.md).

---

## 🌳 Árbol de Carpetas

```text
database/
├── AGENTS.md                        # (Este archivo) Guía técnica de esquema, funciones y ETL
├── init/                            # Scripts SQL montados en /docker-entrypoint-initdb.d
│   ├── 01_extensions.sql            # Habilita postgis, pgrouting y unaccent
│   ├── 02_schema.sql                # Tablas WGS 84, índices GiST, armar_red(), ruta(), buscar(), vista y RLS
│   └── 03_seed.sql                  # Carga inicial generada automáticamente + SELECT public.armar_red()
└── scripts/                         # Utilidades Python 3 estándar (sin dependencias externas)
    ├── clean_and_seed.py            # Limpia fuentes OSM -> 5 GeoJSON en frontend/public/data/ + 03_seed.sql
    ├── topology.py                  # Nodificación de la red de senderos (cruces y uniones en T)
    ├── renode_paths.py              # Re-nodifica senderos.geojson publicado y regenera 03_seed.sql (sin fuentes OSM)
    ├── test_topology.py             # Tests unittest de topology.py
    └── export_shapefiles.py         # Exporta los GeoJSON limpios a Shapefiles (.shp WGS 84 <= 10 chars) para ArcMap 10.8
```

---

## 🗺️ Esquema PostGIS + pgRouting (`EPSG:4326` / WGS 84)

### Tablas Base

| Tabla | Geometría (`SRID 4326`) | Columnas Clave / Generadas | Índice Espacial |
| :--- | :--- | :--- | :---: |
| `public.edificio` | `MultiPolygon` + `centro` (`Point`) | `id`, `codigo` (unique), `nombre`, `categoria`, `pisos`, `pisos_estimado`, `altura_m = round(pisos * 3.6, 1)`, `sin_nombre_osm`, `area_m2` (`st_area(geom::geography)`) | `GiST (geom)`, `GiST (centro)` |
| `public.sendero_nodo` | `Point` (unique) | `id` (`identity`), `geom` redondeado a grilla `0.00001°` (~1.1 m) | `GiST (geom)` |
| `public.sendero` | `LineString` | `id`, `gid` (integer unique para pgRouting), `codigo`, `nombre`, `tipo`, `superficie`, `accesible`, `longitud_m` (`st_length(geom::geography)`), `origen`, `destino` | `GiST (geom)` |
| `public.area` | `MultiPolygon` | `id`, `codigo`, `nombre`, `tipo` (`cancha` \| `parque` \| `explanada`), `deporte`, `area_m2` | `GiST (geom)` |
| `public.tipo_punto` | — (catálogo) | 9 tipos canónicos (`EXTINTOR`, `CENTRO_MEDICO`, `BOTIQUIN`, `ENTRADA`, `SALIDA_EMERGENCIA`, `PUNTO_ENCUENTRO`, `RAMPA`, `GRADAS`, `SERVICIO`) | — |
| `public.punto_interes` | `Point` | `id`, `codigo`, `tipo` (FK `tipo_punto`), `categoria`, `nombre`, `edificio_codigo`, `edificio_nombre`, `piso`, `accesible`, `horario`, `telefono`, `extintor_agente`, `extintor_kg`, `extintor_vence`, `foto_url` | `GiST (geom)` |

### Funciones Espaciales, Trigger y Vista

- **`public.armar_red()` + trigger `sendero_armar_red_trg` (`AFTER INSERT OR DELETE OR UPDATE OF geom ON sendero FOR EACH STATEMENT`):**
  Extrae los extremos únicos de `sendero` con `ST_SnapToGrid(..., 0.00001)` hacia `sendero_nodo` y enlaza `sendero.origen` y `sendero.destino`. No actualiza `geom`, evitando recursión del trigger.
- **`public.ruta(o_lon, o_lat, d_lon, d_lat, solo_accesible DEFAULT false, radio_m DEFAULT 30) RETURNS jsonb`:**
  Localiza los nodos más cercanos con operador KNN `<->`, ejecuta `pgr_dijkstra(..., directed => false)` (filtrando `accesible = true` cuando `solo_accesible` está activo), calcula `longitud_m` y `tiempo_min` (`1.25 m/s = 75 m/min`), serializa la ruta en GeoJSON y anexa en `seguridad` todos los puntos de `categoria IN ('seguridad', 'salud')` dentro de `radio_m` metros mediante `ST_DWithin(p.geom::geography, linea::geography, radio_m)`.
- **`public.buscar(q text)`:**
  Búsqueda alfanumérica tolerante a tildes (`unaccent(lower(...))`) unificada sobre `edificio` y `punto_interes`, devolviendo `lon`, `lat` y metadatos ordenados por relevancia.
- **`public.v_resumen_infraestructura`:**
  Vista agregada con totales de edificios, `m²` construidos, senderos, metros lineales, áreas verdes/deportivas `m²` y conteo de puntos por categoría (`seguridad`, `salud`, `acceso`, `servicio`).

### Seguridad RLS (Compatible Docker Local y Supabase Cloud)

`02_schema.sql` envuelve la configuración de Row Level Security dentro de un bloque `DO $$ ... $$` que verifica si existen los roles `anon` y `authenticated`:
- **En Docker local (`siguagrm_postgis`):** omite RLS limpiamente sin errores de inicialización.
- **En Supabase Cloud:** activa RLS en las 6 tablas, permite `SELECT` público (`anon`, `authenticated`) y restringe `INSERT` / `UPDATE` / `DELETE` únicamente a `authenticated`.

---

## ⚙️ Scripts ETL y Exportación

### 1. `database/scripts/clean_and_seed.py`
Lee en modo solo lectura los 4 GeoJSON fuente en `/mnt/c/Users/lmc/Documents/proyecto de sig/` (`mapa-uagrm.geojson`, `senderos.geojson`, `areas_verdes.geojson`, `explanadas_peatonales.geojson`) y ejecuta:
1. **Filtrado de ruido externo:** excluye los 4 locales comerciales externos (`Crenland`, `Deny's`, `Farmacia Dayra`, `Mario`) dejando **179 edificios** universitarios (`102,310.57 m²` construidos).
2. **Normalización y clasificación:** asigna códigos únicos (`CAMPUS-RECT`, `FICCT`, `FCET`, `COLISEO`, `M-N`, `EDIF-NNN`), categorías, estimación de pisos y altura `pisos * 3.6 m` + área geodésica esférica sobre WGS 84.
3. **Nodificación topológica de senderos (`topology.node_network`):** descompone `MultiLineString` en `LineString`, inserta el vértice de intersección en los cruces geométricos sin vértice común, ajusta los extremos sueltos a menos de `1 m` de otro sendero (uniones en T) y divide cada camino en los vértices interiores compartidos. Repite hasta estabilizar (idempotente), logrando **746 segmentos** (`20,834.84 m`). Los huecos mayores a `1 m` **no** se cierran automáticamente: requieren revisión en QGIS o levantamiento en campo.
4. **Áreas verdes y explanadas:** unifica las 13 áreas deportivas/parques + 9 explanadas peatonales en **22 polígonos** (`38,185.78 m²`).
5. **Perímetro y máscara exterior:** calcula el casco convexo (Andrew's monotone chain) de los 179 edificios, lo expande radialmente `~35 m` y genera `campus_boundary` + `exterior_mask` con anillos de orientación opuesta para MapLibre.
6. **20 POIs semilla georreferenciados:** 4 entradas sobre bordes de senderos, 3 puntos de salud (SSU, DUBS, Salud Humana), 8 extintores en edificios clave, 3 salidas de emergencia y 2 puntos de encuentro/rampa sobre explanadas reales.
7. **Emisión dual:** escribe los 5 GeoJSON en `frontend/public/data/` y regenera `database/init/03_seed.sql`.

### 2. `database/scripts/renode_paths.py`
Aplica la misma nodificación de `topology.py` directamente sobre `frontend/public/data/senderos.geojson` (útil cuando no se dispone de las fuentes OSM originales), renumera los códigos `SEND-NNN` y regenera `database/init/03_seed.sql` sin alterar edificios, áreas ni POIs. Es idempotente.

```bash
python3 database/scripts/renode_paths.py
python3 -m unittest discover -s database/scripts -p "test_*.py"
```

### 3. `database/scripts/export_shapefiles.py`
Convierte las 5 capas limpias a ESRI Shapefile (`.shp`, `EPSG:4326`, UTF-8) usando `ogr2ogr` con alias SQLite `<= 10` caracteres para compatibilidad total con **ArcMap 10.8**. Si `ogr2ogr` no está instalado, imprime los comandos exactos y pasos alternativos en QGIS.

---

## 🚀 Cómo Ejecutar

### En Docker Local (Puerto `:5436`, `restart: "no"`)
```bash
# 1. Regenerar GeoJSON y 03_seed.sql si cambian las fuentes
python3 database/scripts/clean_and_seed.py

# 2. Encender Docker bajo demanda y levantar PostGIS + pgRouting
dockon
docker compose up -d postgis-db

# 3. Verificar carga y probar enrutamiento espacial
docker exec -it siguagrm_postgis psql -U siguagrm -d sig_uagrm_rutas -c "SELECT * FROM public.v_resumen_infraestructura;"
docker exec -it siguagrm_postgis psql -U siguagrm -d sig_uagrm_rutas -c "SELECT public.ruta(-63.19732, -17.77302, -63.19507, -17.77626, false, 30);"

# 4. Apagar Docker al terminar (regla de RAM WSL)
docker compose down && dockoff
```

### En Supabase Cloud (SQL Editor)
Ejecutar en orden exacto desde el **SQL Editor** de Supabase:
1. `database/init/01_extensions.sql`
2. `database/init/02_schema.sql`
3. `database/init/03_seed.sql`
