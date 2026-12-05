import type { LngLat } from "../config/campus";
import {
  BUILDING_CATEGORY_LABELS,
  POI_TYPE_LABELS,
  type BuildingFeature,
  type BuildingsFeatureCollection,
  type PoiFeature,
  type PoisFeatureCollection,
  type SearchablePlace,
  type SelectedFeature,
} from "../types/campus";

// ============================================================================
// Normalización y centros geométricos
// ============================================================================

/** Quita tildes, mayúsculas y espacios sobrantes para buscar. */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function ringArea(ring: number[][]): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

function ringCentroid(ring: number[][]): LngLat {
  if (ring.length === 0) return [0, 0];

  let twiceArea = 0;
  let x = 0;
  let y = 0;

  for (let i = 0; i < ring.length - 1; i += 1) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    const cross = x1 * y2 - x2 * y1;
    twiceArea += cross;
    x += (x1 + x2) * cross;
    y += (y1 + y2) * cross;
  }

  if (twiceArea === 0) {
    const sum = ring.reduce(
      (acc, [lng, lat]) => [acc[0] + lng, acc[1] + lat],
      [0, 0],
    );
    return [sum[0] / ring.length, sum[1] / ring.length];
  }

  return [x / (3 * twiceArea), y / (3 * twiceArea)];
}

/** Centro aproximado del polígono de mayor superficie de un edificio. */
export function getBuildingCenter(feature: BuildingFeature): LngLat {
  let bestRing: number[][] | null = null;
  let bestArea = -1;

  for (const polygon of feature.geometry.coordinates) {
    const ring = polygon[0];
    if (!ring) continue;
    const area = Math.abs(ringArea(ring));
    if (area > bestArea) {
      bestArea = area;
      bestRing = ring;
    }
  }

  return bestRing ? ringCentroid(bestRing) : [0, 0];
}

// ============================================================================
// Conversión de features a lugares buscables
// ============================================================================

export function buildingToPlace(feature: BuildingFeature): SearchablePlace {
  const { id, codigo, nombre, categoria, pisos } = feature.properties;
  return {
    id: `building:${id}`,
    kind: "building",
    codigo,
    nombre,
    subtitulo: `${BUILDING_CATEGORY_LABELS[categoria]} · ${pisos} ${
      pisos === 1 ? "piso" : "pisos"
    }`,
    categoria,
    coordinates: getBuildingCenter(feature),
    buildingFeature: feature,
  };
}

export function poiToPlace(feature: PoiFeature): SearchablePlace {
  const { id, codigo, nombre, tipo, edificio_nombre } = feature.properties;
  const locationText = edificio_nombre
    ? `${edificio_nombre} · ${codigo}`
    : `${POI_TYPE_LABELS[tipo]} · ${codigo}`;
  return {
    id: `poi:${id}`,
    kind: "poi",
    codigo,
    nombre,
    subtitulo: locationText,
    categoria: tipo,
    coordinates: [
      feature.geometry.coordinates[0],
      feature.geometry.coordinates[1],
    ],
    poiFeature: feature,
  };
}

export function buildSearchablePlaces(
  edificios: BuildingsFeatureCollection,
  puntos: PoisFeatureCollection,
): SearchablePlace[] {
  const namedBuildings = edificios.features
    .filter((f) => !f.properties.sin_nombre_osm)
    .map(buildingToPlace);

  const pois = puntos.features.map(poiToPlace);
  return [...namedBuildings, ...pois];
}

// ============================================================================
// Búsqueda por texto
// ============================================================================

/** Filtra lugares por código, nombre o subtítulo (sin tildes ni mayúsculas). */
export function searchPlaces(
  places: SearchablePlace[],
  query: string,
  limit = 6,
): SearchablePlace[] {
  const q = normalizeText(query);
  if (!q) return [];

  return places
    .filter((place) =>
      normalizeText(`${place.codigo} ${place.nombre} ${place.subtitulo}`).includes(
        q,
      ),
    )
    .slice(0, limit);
}

/** Atajo para buscar únicamente en la capa de puntos de interés. */
export function searchPoiPlaces(
  puntos: PoisFeatureCollection,
  query: string,
  limit = 6,
): SearchablePlace[] {
  return searchPlaces(puntos.features.map(poiToPlace), query, limit);
}

/** Convierte un lugar buscable en la selección que consume el panel de detalles. */
export function placeToSelectedFeature(
  place: SearchablePlace,
): SelectedFeature | null {
  if (place.kind === "building" && place.buildingFeature) {
    return { kind: "building", feature: place.buildingFeature };
  }
  if (place.kind === "poi" && place.poiFeature) {
    return { kind: "poi", feature: place.poiFeature };
  }
  return null;
}
