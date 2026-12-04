import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiPolygon,
  Point,
  Polygon,
} from "geojson";

// ============================================================================
// 1. Contratos Geoespaciales (SPEC_CONTRACTS.md)
// ============================================================================

export type BuildingCategory =
  | "facultad"
  | "modulo"
  | "administrativo"
  | "deportivo"
  | "servicio";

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

export type PathType = "peatonal" | "interno" | "calle";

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

export type AreaType = "cancha" | "parque" | "explanada";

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

export type PoiType =
  | "EXTINTOR"
  | "CENTRO_MEDICO"
  | "BOTIQUIN"
  | "ENTRADA"
  | "SALIDA_EMERGENCIA";

export type PoiCategory = "seguridad" | "salud" | "acceso";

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

export interface PerimeterFeatureProperties {
  kind: "campus_boundary" | "exterior_mask";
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

// ============================================================================
// 2. Contratos API /api/campo
// ============================================================================

export interface CampoGetResponse {
  ok: true;
  puntos: PoisFeatureCollection;
}

export interface CampoCreatePoiPayload {
  tipo: PoiType;
  nombre?: string;
  coordinates: [number, number];
}

export type CampoPostRequest =
  | {
      action: "verify_pin";
    }
  | {
      action: "create_poi";
      poi: CampoCreatePoiPayload;
    };

export interface CampoUpdatePoiPayload {
  id: string;
  tipo: PoiType;
  nombre: string;
  coordinates: [number, number];
}

export interface CampoPatchRequest {
  action: "update_poi";
  id: string;
  patch: {
    tipo?: PoiType;
    nombre?: string;
    coordinates?: [number, number];
  };
}

export interface CampoErrorResponse {
  ok: false;
  error: string;
}

// ============================================================================
// 3. Tipos de Estado Frontend, Mapa, Rutas y Consultas SIG
// ============================================================================

export type MapThemeMode = "light" | "satellite" | "dark";

export type LayerKey =
  | "edificios"
  | "senderos"
  | "areas"
  | "seguridad"
  | "salud"
  | "acceso";

export type LayerVisibility = Record<LayerKey, boolean>;

export interface CampusDataset {
  edificios: BuildingsFeatureCollection;
  senderos: PathsFeatureCollection;
  areas: AreasFeatureCollection;
  puntos: PoisFeatureCollection;
  perimetro: PerimeterFeatureCollection;
  source: "supabase" | "local";
}

export type PlaceKind = "building" | "poi" | "coordinate";

export interface SearchablePlace {
  id: string;
  kind: PlaceKind;
  codigo: string;
  nombre: string;
  subtitulo: string;
  categoria: string;
  coordinates: [number, number];
  buildingFeature?: BuildingFeature;
  poiFeature?: PoiFeature;
}

export interface NearbySafetyPoint {
  poi: PoiFeature;
  distanceToRouteM: number;
  alongRouteM: number;
}

export interface RouteResult {
  found: boolean;
  reason?: string;
  origin: SearchablePlace;
  destination: SearchablePlace;
  soloAccesible: boolean;
  safetyRadiusM: number;
  distanceM: number;
  durationMin: number;
  routeCoordinates: [number, number][];
  routeGeoJson: FeatureCollection<LineString>;
  connectorGeoJson: FeatureCollection<LineString>;
  safetyPoints: NearbySafetyPoint[];
}

export type GuidanceStatus = "idle" | "gps" | "simulated";

export interface ActiveGuidanceState {
  status: GuidanceStatus;
  userPosition: [number, number] | null;
  accuracyM: number | null;
  distanceToRouteM: number;
  remainingDistanceM: number;
  progressRatio: number;
  isDeviated: boolean;
  deviationSimulated: boolean;
  error: string | null;
}

export type SelectedFeature =
  | { kind: "building"; feature: BuildingFeature }
  | { kind: "poi"; feature: PoiFeature };

export type MapPickTarget = "origin" | "destination" | null;

export interface SpatialQueryHighlight {
  kind: "none" | "buffer" | "buildings" | "paths";
  label: string;
  bufferGeoJson: FeatureCollection<Polygon> | null;
  buildingIds: string[];
  poiIds: string[];
  pathMode: "accessible" | "stairs" | "all" | null;
}

export interface SpatialQueryResult {
  title: string;
  summary: string;
  count: number;
  highlight: SpatialQueryHighlight;
}
