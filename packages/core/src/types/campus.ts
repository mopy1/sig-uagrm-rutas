import type { LngLat } from "../config/campus";

// ============================================================================
// Contratos Geoespaciales compartidos (subconjunto usado por la app móvil)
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

export interface MultiPolygonGeometry {
  type: "MultiPolygon";
  coordinates: number[][][][];
}

export interface BuildingFeature {
  type: "Feature";
  properties: BuildingProperties;
  geometry: MultiPolygonGeometry;
  id?: string | number;
}

export interface BuildingsFeatureCollection {
  type: "FeatureCollection";
  features: BuildingFeature[];
}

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

export interface PointGeometry {
  type: "Point";
  coordinates: LngLat;
}

export interface PoiFeature {
  type: "Feature";
  properties: PoiProperties;
  geometry: PointGeometry;
  id?: string | number;
}

export interface PoisFeatureCollection {
  type: "FeatureCollection";
  features: PoiFeature[];
}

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

export interface LineStringGeometry {
  type: "LineString";
  coordinates: LngLat[];
}

export interface PathFeature {
  type: "Feature";
  properties: PathProperties;
  geometry: LineStringGeometry;
  id?: string | number;
}

export interface PathsFeatureCollection {
  type: "FeatureCollection";
  features: PathFeature[];
}

// ============================================================================
// Búsqueda y selección
// ============================================================================

export type PlaceKind = "building" | "poi" | "coordinate";

export interface SearchablePlace {
  id: string;
  kind: PlaceKind;
  codigo: string;
  nombre: string;
  subtitulo: string;
  categoria: string;
  coordinates: LngLat;
  buildingFeature?: BuildingFeature;
  poiFeature?: PoiFeature;
}

export type SelectedFeature =
  | { kind: "building"; feature: BuildingFeature }
  | { kind: "poi"; feature: PoiFeature };

// ============================================================================
// Motor de rutas
// ============================================================================

export interface LineStringFeature {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: LineStringGeometry;
  id?: string | number;
}

export interface LineStringFeatureCollection {
  type: "FeatureCollection";
  features: LineStringFeature[];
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
  routeCoordinates: LngLat[];
  routeGeoJson: LineStringFeatureCollection;
  connectorGeoJson: LineStringFeatureCollection;
  safetyPoints: NearbySafetyPoint[];
}

// ============================================================================
// Etiquetas legibles
// ============================================================================

export const BUILDING_CATEGORY_LABELS: Record<BuildingCategory, string> = {
  facultad: "Facultad",
  modulo: "Módulo académico",
  administrativo: "Administrativo",
  deportivo: "Deportivo",
  servicio: "Infraestructura",
};

export const POI_TYPE_LABELS: Record<PoiType, string> = {
  EXTINTOR: "Extinguidor",
  CENTRO_MEDICO: "Centro médico",
  BOTIQUIN: "Botiquín",
  ENTRADA: "Entrada",
  SALIDA_EMERGENCIA: "Salida de emergencia",
};

/** Orden canónico de tipos para selectores de UI. */
export const POI_TYPE_ORDER: PoiType[] = [
  "EXTINTOR",
  "CENTRO_MEDICO",
  "BOTIQUIN",
  "ENTRADA",
  "SALIDA_EMERGENCIA",
];

// ============================================================================
// Contratos de la API /api/campo (auth por PIN administrativo)
// ============================================================================

export interface CampoGetResponse {
  ok: true;
  puntos: PoisFeatureCollection;
}

export interface CampoCreatePoiPayload {
  tipo: PoiType;
  nombre?: string;
  coordinates: LngLat;
  /**
   * El backend actual fuerza `accesible = true`; se envía igualmente para
   * dejar preparada la futura persistencia de este campo.
   */
  accesible?: boolean;
  /** URI local de la foto. TODO: subir a Supabase Storage/S3 y guardar URL. */
  foto_url?: string | null;
}

export type CampoPostRequest =
  | { action: "verify_pin" }
  | { action: "create_poi"; poi: CampoCreatePoiPayload };

export interface CampoPoiMutationResponse {
  ok: true;
  feature: PoiFeature;
  puntos: PoisFeatureCollection;
}

export interface CampoPatchRequest {
  action: "update_poi";
  id: string;
  patch: {
    tipo?: PoiType;
    nombre?: string;
    coordinates?: LngLat;
    accesible?: boolean;
    foto_url?: string | null;
  };
}

export interface CampoDeleteResponse {
  ok: true;
  deletedId: string;
  puntos: PoisFeatureCollection;
}

export interface CampoErrorResponse {
  ok: false;
  error: string;
}
