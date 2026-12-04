# 📐 SPEC_CONTRACTS.md — Contratos Técnicos SIG UAGRM (Punto 22)

> **Fuente única de verdad** para **Subagente 2 (Base de Datos / ETL)** y **Subagente 3 (Frontend / API)**. Cualquier cambio en propiedades GeoJSON, columnas PostGIS o payloads de `/api/campo` debe reflejarse aquí primero.

---

## 1. Límites Geográficos y Vista Inicial (WGS84 / EPSG:4326)

Todas las coordenadas siguen el estándar GeoJSON **`[longitud, latitud]`** (`SRID 4326`).

```ts
export const CAMPUS_CENTER: [number, number] = [-63.19453, -17.77629];

export const HOME_VIEW = {
  center: [-63.19453, -17.77629] as [number, number],
  zoom: 16.05,
  pitch: 52,
  bearing: -18,
} as const;

export const MAX_BOUNDS: [[number, number], [number, number]] = [
  [-63.2045, -17.7848],
  [-63.1846, -17.7678],
];

export const MIN_ZOOM = 15.0;
export const MAX_ZOOM = 20;
```

### Constantes Operativas Recomendadas

```ts
/** Umbral en metros para disparar la alerta de desvío de ruta en guía GPS */
export const GPS_DEVIATION_THRESHOLD_M = 15;

/** Altura estimada por piso para extrusión 3D de edificios (metros) */
export const DEFAULT_FLOOR_HEIGHT_M = 3.5;

/** Velocidad peatonal promedio en campus para estimación de ETA (m/s) */
export const WALKING_SPEED_MPS = 1.25;
```

---

## 2. Contratos TypeScript de Capas Geoespaciales

```ts
import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiPolygon,
  Point,
  Polygon,
} from 'geojson';

// --- 2.1 Edificios (Extrusión 3D) ---
export type BuildingCategory =
  | 'facultad'
  | 'modulo'
  | 'administrativo'
  | 'deportivo'
  | 'servicio';

export interface BuildingProperties {
  id: string;
  codigo: string;
  nombre: string;
  categoria: BuildingCategory;
  pisos: number;
  pisos_estimado: boolean;
  altura_m: number;
  area_m2: number;
  sin_nombre_osm: boolean;
  descripcion?: string;
}

export type BuildingFeature = Feature<MultiPolygon, BuildingProperties>;
export type BuildingsFeatureCollection = FeatureCollection<
  MultiPolygon,
  BuildingProperties
>;

// --- 2.2 Red de Caminos y Senderos (Grafo de Enrutamiento) ---
export type PathType = 'peatonal' | 'interno' | 'calle';

export interface PathProperties {
  id: string;
  codigo: string;
  nombre: string | null;
  tipo: PathType;
  superficie: string | null;
  accesible: boolean;
  longitud_m: number;
}

export type PathFeature = Feature<LineString, PathProperties>;
export type PathsFeatureCollection = FeatureCollection<
  LineString,
  PathProperties
>;

// --- 2.3 Áreas Deportivas, Parques y Explanadas ---
export type AreaType = 'cancha' | 'parque' | 'explanada';

export interface AreaProperties {
  id: string;
  codigo: string;
  nombre: string | null;
  tipo: AreaType;
  deporte: string | null;
  area_m2: number;
}

export type AreaFeature = Feature<Polygon | MultiPolygon, AreaProperties>;
export type AreasFeatureCollection = FeatureCollection<
  Polygon | MultiPolygon,
  AreaProperties
>;

// --- 2.4 Puntos de Interés y Seguridad (POIs) ---
export type PoiType =
  | 'EXTINTOR'
  | 'CENTRO_MEDICO'
  | 'BOTIQUIN'
  | 'ENTRADA'
  | 'SALIDA_EMERGENCIA';

export type PoiCategory = 'seguridad' | 'salud' | 'acceso';

export interface PoiProperties {
  id: string;
  codigo: string;
  tipo: PoiType;
  categoria: PoiCategory;
  nombre: string;
  edificio_codigo?: string | null;
  edificio_nombre?: string | null;
  piso: number;
  accesible: boolean;
  nota?: string | null;
  horario?: string | null;
  telefono?: string | null;
  extintor_agente?: string | null;
  extintor_kg?: number | null;
  extintor_vence?: string | null;
  foto_url?: string | null;
  creado_en?: string;
}

export type PoiFeature = Feature<Point, PoiProperties>;
export type PoisFeatureCollection = FeatureCollection<Point, PoiProperties>;

// --- 2.5 Perímetro y Máscara Exterior del Campus ---
export interface PerimeterFeatureProperties {
  kind: 'campus_boundary' | 'exterior_mask';
  nombre: string;
}

export type PerimeterFeature = Feature<
  Polygon | MultiPolygon,
  PerimeterFeatureProperties
>;
export type PerimeterFeatureCollection = FeatureCollection<
  Polygon | MultiPolygon,
  PerimeterFeatureProperties
>;
```

### Mapeo Canónico `PoiType -> PoiCategory` (5 tipos válidos · 18 POIs semilla)

| `PoiType` | Etiqueta UI | `PoiCategory` | Prefijo | POIs semilla |
| :--- | :--- | :--- | :--- | :---: |
| `EXTINTOR` | `Extinguidor` | `seguridad` | `EXT` | 8 (`EXT-001`..`EXT-008`, `nombre: "Extinguidor"`) |
| `SALIDA_EMERGENCIA` | `Salida de Emergencia` | `seguridad` | `SAL` | 3 (`SAL-001`..`SAL-003`) |
| `CENTRO_MEDICO` | `Centro Médico` | `salud` | `MED` | 2 (`MED-001`..`MED-002`) |
| `BOTIQUIN` | `Botiquín` | `salud` | `BOT` | 1 (`BOT-001`) |
| `ENTRADA` | `Entrada del Campus` | `acceso` | `ENT` | 4 (`ENT-001`..`ENT-004`) |

> Total semilla generado por `database/scripts/clean_and_seed.py`: **18 POIs** (`seguridad`: 11, `salud`: 3, `acceso`: 4), todos con `piso = 0`, `accesible = true` y campos opcionales (`nota`, `horario`, `telefono`, `extintor_*`, `foto_url`) en `null`. Los tipos `PUNTO_ENCUENTRO`, `RAMPA`, `GRADAS` y `SERVICIO` (y la categoría `servicio`) no forman parte del catálogo de POIs.

---

## 3. Contratos de la API `/api/campo`

Endpoint Next.js App Router (`frontend/src/app/api/campo/route.ts`) usado por la herramienta de captura móvil `/campo` (y por el modo híbrido local cuando Supabase no está configurado). Gestiona exclusivamente `frontend/public/data/puntos_interes.geojson`.

### Autenticación por PIN

- Todas las operaciones de escritura o verificación (`POST`, `PATCH`, `DELETE`) exigen el header HTTP:
  - `x-admin-pin: <CAMPUS_ADMIN_PIN>` (valor por defecto en `.env.example`: `uagrm2026`).
- Si falta el header o no coincide, devolver **`401 Unauthorized`**:
  ```json
  { "ok": false, "error": "PIN de administrador inválido" }
  ```

### 3.1 `GET /api/campo`

Retorna el estado actual de los puntos de interés del campus (`puntos_interes.geojson`).

- **Auth:** Lectura pública (no requiere `x-admin-pin`).
- **Response `200 OK`:**

```ts
export interface CampoGetResponse {
  ok: true;
  puntos: FeatureCollection<Point, PoiProperties>;
}
```

### 3.2 `POST /api/campo`

Verifica el PIN administrativo o crea un nuevo punto de interés (POI).

- **Headers obligatorios:** `Content-Type: application/json`, `x-admin-pin: <PIN>`
- **Request Body:**

```ts
export interface CampoCreatePoiPayload {
  tipo: PoiType;
  nombre?: string;
  coordinates: [number, number]; // [lng, lat] dentro de MAX_BOUNDS
}

export type CampoPostRequest =
  | {
      action: 'verify_pin';
    }
  | {
      action: 'create_poi';
      poi: CampoCreatePoiPayload;
    };
```

- **Responses:**
  - Para `action: 'verify_pin'` → `200 OK`:
    ```ts
    { ok: true; valid: true }
    ```
  - Para `action: 'create_poi'` → `201 Created`:
    ```ts
    {
      ok: true;
      feature: Feature<Point, PoiProperties>;
      puntos: FeatureCollection<Point, PoiProperties>;
    }
    ```
  - **Reglas de generación y validación en servidor:**
    - Valida `tipo` contra los 5 `PoiType` válidos y que `coordinates` (`[lng, lat]`) esté dentro de `MAX_BOUNDS`.
    - Si `tipo === 'EXTINTOR'`, asigna automáticamente `nombre = 'Extinguidor'` aunque venga vacío u omitido.
    - Para los demás tipos, exige `nombre` string no vacío (si no, `400 Bad Request`).
    - Genera `id` único (`poi-<uuid8>`) y `codigo` correlativo por tipo (`EXT-XXX`, `MED-XXX`, `BOT-XXX`, `ENT-XXX`, `SAL-XXX`).
    - Guarda `piso = 0`, `accesible = true`, `creado_en` en formato ISO 8601 y todos los campos opcionales (`edificio_codigo`, `edificio_nombre`, `nota`, `horario`, `telefono`, `extintor_agente`, `extintor_kg`, `extintor_vence`, `foto_url`) en `null`.

### 3.3 `PATCH /api/campo`

Actualiza tipo, nombre y/o coordenadas de un POI existente.

- **Headers obligatorios:** `Content-Type: application/json`, `x-admin-pin: <PIN>`
- **Request Body:**

```ts
export interface CampoUpdatePoiPayload {
  id: string;
  tipo: PoiType;
  nombre: string;
  coordinates: [number, number];
}

export interface CampoPatchRequest {
  action: 'update_poi';
  id: string;
  patch: {
    tipo?: PoiType;
    nombre?: string;
    coordinates?: [number, number];
  };
}
```

- **Reglas de negocio en `update_poi`:**
  - Si se envía `patch.coordinates`, valida que esté dentro de `MAX_BOUNDS` (si no, `400`) y actualiza `geometry.coordinates` redondeado a 6 decimales.
  - Si se envía `patch.tipo`, valida que sea uno de los 5 `PoiType` válidos; si cambia respecto al tipo actual, regenera `codigo` correlativo para el nuevo tipo y actualiza `categoria`.
  - Si el tipo resultante es `'EXTINTOR'`, fija `nombre = 'Extinguidor'`. En caso contrario, si se envía `patch.nombre`, exige texto no vacío.
- **Response (`200 OK`):**
  ```ts
  {
    ok: true;
    feature: Feature<Point, PoiProperties>;
    puntos: FeatureCollection<Point, PoiProperties>;
  }
  ```

### 3.4 `DELETE /api/campo?id=<poi_id>`

Elimina un punto de interés por su `id`.

- **Headers obligatorios:** `x-admin-pin: <PIN>`
- **Query Param obligatorio:** `id` (`string`, identificador del POI)
- **Response `200 OK`:**
  ```ts
  {
    ok: true;
    deletedId: string;
    puntos: FeatureCollection<Point, PoiProperties>;
  }
  ```

### 3.5 Respuesta de Error Estándar (`400`, `401`, `404`, `500`)

```ts
export interface CampoErrorResponse {
  ok: false;
  error: string;
}
```

---

## 4. Convención de Archivos GeoJSON y Alineación PostGIS

### 4.1 Capas en `frontend/public/data/` (Fallback Local)

| Archivo sugerido | Tipo GeoJSON | Propiedades |
| :--- | :--- | :--- |
| `edificios.geojson` | `FeatureCollection<MultiPolygon, BuildingProperties>` | Edificios del campus con `altura_m` para extrusión 3D |
| `caminos.geojson` | `FeatureCollection<LineString, PathProperties>` | Segmentos de la red peatonal y accesible |
| `areas.geojson` | `FeatureCollection<Polygon \| MultiPolygon, AreaProperties>` | Canchas, parques y explanadas |
| `puntos_interes.geojson` | `FeatureCollection<Point, PoiProperties>` | 18 POIs semilla (Extinguidores, centros médicos, botiquines, entradas y salidas de emergencia) |
| `perimetro.geojson` | `FeatureCollection<Polygon \| MultiPolygon, PerimeterFeatureProperties>` | Borde del campus y máscara exterior |

### 4.2 Alineación con PostGIS + pgRouting (`database/init/`)

- Todas las tablas espaciales usan `SRID 4326` con índice `GIST (geom)`:
  - `edificios` (`geometry(MultiPolygon, 4326)`) — columnas 1:1 con `BuildingProperties`.
  - `caminos` (`geometry(LineString, 4326)`) — columnas 1:1 con `PathProperties` más columnas de topología pgRouting (`source`, `target`, `cost`, `reverse_cost`).
  - `areas` (`geometry(MultiPolygon, 4326)`) — columnas 1:1 con `AreaProperties`.
  - `puntos_interes` (`geometry(Point, 4326)`) — columnas 1:1 con `PoiProperties`.
  - `perimetro` (`geometry(MultiPolygon, 4326)`) — columnas 1:1 con `PerimeterFeatureProperties`.
- En Supabase Cloud, habilitar lectura pública (`SELECT`) mediante RLS para el mapa y restringir escrituras (`INSERT`/`UPDATE`/`DELETE`) al flujo autorizado de campo.
