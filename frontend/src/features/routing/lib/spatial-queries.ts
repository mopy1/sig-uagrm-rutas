import {
  buffer,
  centerOfMass,
  distance,
  point,
} from "@turf/turf";
import type { FeatureCollection, Polygon } from "geojson";
import {
  BUILDING_CATEGORY_LABELS,
  POI_TYPE_LABELS,
  WALKING_SPEED_MPS,
} from "@/features/map/config";
import {
  calculateCampusRoute,
  createOriginDistanceResolver,
  haversineMeters,
} from "@/features/routing/lib/dijkstra";
import type {
  AreaFeature,
  BuildingCategory,
  BuildingFeature,
  BuildingsFeatureCollection,
  CampusDataset,
  PathsFeatureCollection,
  PoiFeature,
  PoisFeatureCollection,
  PoiType,
  RouteResult,
  SearchablePlace,
  SelectedFeature,
  SpatialQueryResult,
} from "@/types/campus";

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function getBuildingCenter(feature: BuildingFeature): [number, number] {
  const c = centerOfMass(feature);
  return [c.geometry.coordinates[0], c.geometry.coordinates[1]];
}

export function buildingToPlace(feature: BuildingFeature): SearchablePlace {
  const { id, codigo, nombre, categoria, pisos } = feature.properties;
  return {
    id: `building:${id}`,
    kind: "building",
    codigo,
    nombre,
    subtitulo: `${BUILDING_CATEGORY_LABELS[categoria]} · ${pisos} ${pisos === 1 ? "piso" : "pisos"}`,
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

export function areaToPlace(feature: AreaFeature): SearchablePlace {
  const c = centerOfMass(feature);
  const coords: [number, number] = [
    c.geometry.coordinates[0],
    c.geometry.coordinates[1],
  ];
  const { id, codigo, nombre, tipo } = feature.properties;
  return {
    id: `area:${id}`,
    kind: "coordinate",
    codigo,
    nombre: nombre ?? `Área ${tipo}`,
    subtitulo: `Área ${tipo}`,
    categoria: tipo,
    coordinates: coords,
  };
}

export type NearbyFilter = "todo" | "extintores" | "salud" | "edificios" | "entradas";

export interface NearbyPlaceItem {
  id: string;
  codigo: string;
  nombre: string;
  subtitulo: string;
  badge: string;
  distanceM: number;
  place: SearchablePlace;
  selectedFeature: SelectedFeature;
}

export interface RankedPoiItem {
  poi: PoiFeature;
  place: SearchablePlace;
  distanceM: number;
  durationMin: number;
}

export function rankPoisByWalkingDistance(params: {
  origin: SearchablePlace;
  pois: PoisFeatureCollection;
  paths: PathsFeatureCollection;
  types: PoiType[];
}): RankedPoiItem[] {
  const { origin, pois, paths, types } = params;
  const typeSet = new Set<PoiType>(types);
  const resolveDistance = createOriginDistanceResolver(paths, origin.coordinates);

  return pois.features
    .filter((f) => typeSet.has(f.properties.tipo))
    .map((poi) => {
      const place = poiToPlace(poi);
      const distanceM = resolveDistance(place.coordinates);
      const durationMin = Math.max(
        1,
        Math.round((distanceM / WALKING_SPEED_MPS / 60) * 10) / 10
      );
      return { poi, place, distanceM, durationMin };
    })
    .sort((a, b) => a.distanceM - b.distanceM);
}

export function getNearbyPlaces(params: {
  originCoords: [number, number];
  dataset: CampusDataset;
  filter: NearbyFilter;
  limit?: number;
}): NearbyPlaceItem[] {
  const { originCoords, dataset, filter, limit = 25 } = params;
  const resolveDistance = createOriginDistanceResolver(dataset.senderos, originCoords);
  const items: NearbyPlaceItem[] = [];

  if (
    filter === "todo" ||
    filter === "extintores" ||
    filter === "salud" ||
    filter === "entradas"
  ) {
    for (const poi of dataset.puntos.features) {
      const cat = poi.properties.categoria;
      const tipo = poi.properties.tipo;
      if (filter === "extintores" && tipo !== "EXTINTOR") continue;
      if (filter === "salud" && cat !== "salud") continue;
      if (filter === "entradas" && tipo !== "ENTRADA" && tipo !== "SALIDA_EMERGENCIA") {
        continue;
      }
      const place = poiToPlace(poi);
      const distanceM = resolveDistance(place.coordinates);
      items.push({
        id: place.id,
        codigo: poi.properties.codigo,
        nombre: poi.properties.nombre,
        subtitulo: place.subtitulo,
        badge: POI_TYPE_LABELS[tipo],
        distanceM,
        place,
        selectedFeature: { kind: "poi", feature: poi },
      });
    }
  }

  if (filter === "todo" || filter === "edificios") {
    for (const b of dataset.edificios.features) {
      if (b.properties.sin_nombre_osm) continue;
      const place = buildingToPlace(b);
      const distanceM = resolveDistance(place.coordinates);
      items.push({
        id: place.id,
        codigo: b.properties.codigo,
        nombre: b.properties.nombre,
        subtitulo: place.subtitulo,
        badge: BUILDING_CATEGORY_LABELS[b.properties.categoria],
        distanceM,
        place,
        selectedFeature: { kind: "building", feature: b },
      });
    }
  }

  return items.sort((a, b) => a.distanceM - b.distanceM).slice(0, limit);
}

const POPULAR_PLACE_KEYWORDS = [
  "computacion",
  "rectorado",
  "aula magna",
  "ciencias exactas",
  "seguro social",
  "coliseo",
  "modulo 212",
  "modulo 234",
];

function popularityRank(name: string): number {
  const n = normalizeText(name);
  const idx = POPULAR_PLACE_KEYWORDS.findIndex((kw) => n.includes(kw));
  return idx === -1 ? 99 : idx;
}

export function buildSearchablePlaces(
  edificios: BuildingsFeatureCollection,
  puntos: PoisFeatureCollection
): SearchablePlace[] {
  const namedBuildings = edificios.features
    .filter((f) => !f.properties.sin_nombre_osm)
    .map(buildingToPlace)
    .sort((a, b) => {
      const ra = popularityRank(a.nombre);
      const rb = popularityRank(b.nombre);
      if (ra !== rb) return ra - rb;
      return a.nombre.localeCompare(b.nombre, "es");
    });

  const pois = puntos.features.map(poiToPlace);
  return [...namedBuildings, ...pois];
}

export function findNearestPoiByType(params: {
  origin: SearchablePlace;
  pois: PoisFeatureCollection;
  paths: PathsFeatureCollection;
  types: PoiType[];
  soloAccesible: boolean;
  safetyRadiusM: number;
}): RouteResult | null {
  const { origin, pois, paths, types, soloAccesible, safetyRadiusM } = params;
  const typeSet = new Set<PoiType>(types);
  const candidates = pois.features
    .filter((f) => typeSet.has(f.properties.tipo))
    .map((poi) => ({
      poi,
      straightM: haversineMeters(origin.coordinates, [
        poi.geometry.coordinates[0],
        poi.geometry.coordinates[1],
      ]),
    }))
    .sort((a, b) => a.straightM - b.straightM)
    .slice(0, 10);

  let bestRoute: RouteResult | null = null;
  for (const candidate of candidates) {
    const dest = poiToPlace(candidate.poi);
    const result = calculateCampusRoute({
      origin,
      destination: dest,
      paths,
      pois,
      soloAccesible,
      safetyRadiusM,
    });
    if (
      result.found &&
      (!bestRoute || result.distanceM < bestRoute.distanceM)
    ) {
      bestRoute = result;
    }
  }

  return bestRoute;
}

export interface BuildingSafetyMatch {
  poi: PoiFeature;
  distanceM: number;
}

export function querySafetyNearBuilding(
  building: BuildingFeature,
  pois: PoisFeatureCollection,
  radiusM: number
): { matches: BuildingSafetyMatch[]; queryResult: SpatialQueryResult } {
  const center = getBuildingCenter(building);
  const centerPt = point(center);
  const rawBuffer = buffer(building, radiusM, { units: "meters" });

  const bufferPolygons: Polygon[] = [];
  if (rawBuffer) {
    if (rawBuffer.geometry.type === "Polygon") {
      bufferPolygons.push(rawBuffer.geometry);
    } else if (rawBuffer.geometry.type === "MultiPolygon") {
      for (const coords of rawBuffer.geometry.coordinates) {
        bufferPolygons.push({ type: "Polygon", coordinates: coords });
      }
    }
  }

  const bufferGeoJson: FeatureCollection<Polygon> = {
    type: "FeatureCollection",
    features: bufferPolygons.map((geometry) => ({
      type: "Feature",
      properties: { radiusM, buildingId: building.properties.id },
      geometry,
    })),
  };

  const matches: BuildingSafetyMatch[] = [];
  for (const poi of pois.features) {
    const cat = poi.properties.categoria;
    if (cat !== "seguridad" && cat !== "salud") continue;
    const poiPt = point(poi.geometry.coordinates);
    const distM = distance(centerPt, poiPt, { units: "meters" });
    if (distM <= radiusM) {
      matches.push({ poi, distanceM: Math.round(distM) });
    }
  }
  matches.sort((a, b) => a.distanceM - b.distanceM);

  return {
    matches,
    queryResult: {
      title: `Cobertura a ${radiusM} m de ${building.properties.nombre}`,
      summary: `${matches.length} puntos de seguridad y salud en radio de ${radiusM} m`,
      count: matches.length,
      highlight: {
        kind: "buffer",
        label: `Radio ${radiusM} m · ${building.properties.codigo}`,
        bufferGeoJson,
        buildingIds: [building.properties.id],
        poiIds: matches.map((m) => m.poi.properties.id),
        pathMode: null,
      },
    },
  };
}

export function queryBuildingsByFilter(
  edificios: BuildingsFeatureCollection,
  categoria: BuildingCategory | "todas",
  minAreaM2: number
): { buildings: BuildingFeature[]; queryResult: SpatialQueryResult } {
  const buildings = edificios.features
    .filter((f) => {
      if (categoria !== "todas" && f.properties.categoria !== categoria) {
        return false;
      }
      return f.properties.area_m2 >= minAreaM2;
    })
    .sort((a, b) => b.properties.area_m2 - a.properties.area_m2);

  const catLabel =
    categoria === "todas"
      ? "todas las categorías"
      : BUILDING_CATEGORY_LABELS[categoria];

  return {
    buildings,
    queryResult: {
      title: `Edificios (${catLabel}) >= ${minAreaM2} m²`,
      summary: `${buildings.length} edificaciones cumplen el criterio alfanumérico`,
      count: buildings.length,
      highlight: {
        kind: "buildings",
        label: `${buildings.length} edificios · >= ${minAreaM2} m²`,
        bufferGeoJson: null,
        buildingIds: buildings.map((b) => b.properties.id),
        poiIds: [],
        pathMode: null,
      },
    },
  };
}

export interface PathAccessibilityStats {
  totalSegments: number;
  accessibleSegments: number;
  stairsSegments: number;
  totalLengthM: number;
  accessibleLengthM: number;
  stairsLengthM: number;
  accessiblePercent: number;
}

export function computePathAccessibilityStats(
  senderos: PathsFeatureCollection
): PathAccessibilityStats {
  let accessibleSegments = 0;
  let stairsSegments = 0;
  let accessibleLengthM = 0;
  let stairsLengthM = 0;

  for (const f of senderos.features) {
    const len = f.properties.longitud_m || 0;
    if (f.properties.accesible === false) {
      stairsSegments += 1;
      stairsLengthM += len;
    } else {
      accessibleSegments += 1;
      accessibleLengthM += len;
    }
  }

  const totalLengthM = Math.round(accessibleLengthM + stairsLengthM);
  const accessiblePercent =
    totalLengthM > 0 ? Math.round((accessibleLengthM / totalLengthM) * 100) : 100;

  return {
    totalSegments: senderos.features.length,
    accessibleSegments,
    stairsSegments,
    totalLengthM,
    accessibleLengthM: Math.round(accessibleLengthM),
    stairsLengthM: Math.round(stairsLengthM),
    accessiblePercent,
  };
}

export interface InfrastructureKpis {
  buildingsCount: number;
  builtAreaM2: number;
  pathsLengthM: number;
  greenAreaM2: number;
  safetyPointsCount: number;
}

export function computeInfrastructureKpis(
  dataset: CampusDataset
): InfrastructureKpis {
  const builtAreaM2 = Math.round(
    dataset.edificios.features.reduce(
      (sum, f) => sum + (f.properties.area_m2 || 0),
      0
    )
  );
  const pathsLengthM = Math.round(
    dataset.senderos.features.reduce(
      (sum, f) => sum + (f.properties.longitud_m || 0),
      0
    )
  );
  const greenAreaM2 = Math.round(
    dataset.areas.features.reduce(
      (sum, f) => sum + (f.properties.area_m2 || 0),
      0
    )
  );
  const safetyPointsCount = dataset.puntos.features.filter(
    (f) =>
      f.properties.categoria === "seguridad" ||
      f.properties.categoria === "salud"
  ).length;

  return {
    buildingsCount: dataset.edificios.features.length,
    builtAreaM2,
    pathsLengthM,
    greenAreaM2,
    safetyPointsCount,
  };
}

export function exportInfrastructureCsv(dataset: CampusDataset): void {
  const headers = [
    "Capa",
    "Codigo",
    "Nombre",
    "Categoria_Tipo",
    "Pisos",
    "Altura_m",
    "Superficie_m2",
    "Accesible",
    "Detalle",
  ];

  const escapeCsv = (val: string | number | boolean | null | undefined): string => {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows: string[] = [headers.join(",")];

  for (const b of dataset.edificios.features) {
    const p = b.properties;
    rows.push(
      [
        "Edificio",
        p.codigo,
        p.nombre,
        BUILDING_CATEGORY_LABELS[p.categoria],
        p.pisos,
        p.altura_m,
        Math.round(p.area_m2),
        "Si",
        p.descripcion ?? "",
      ]
        .map(escapeCsv)
        .join(",")
    );
  }

  for (const a of dataset.areas.features) {
    const p = a.properties;
    rows.push(
      [
        "Area verde / deportiva",
        p.codigo,
        p.nombre ?? "Sin nombre",
        p.tipo,
        "",
        "",
        Math.round(p.area_m2),
        "Si",
        p.deporte ?? "",
      ]
        .map(escapeCsv)
        .join(",")
    );
  }

  for (const poi of dataset.puntos.features) {
    const p = poi.properties;
    rows.push(
      [
        "Punto de interes",
        p.codigo,
        p.nombre,
        POI_TYPE_LABELS[p.tipo],
        p.piso,
        "",
        "",
        p.accesible ? "Si" : "No",
        p.edificio_nombre ?? "",
      ]
        .map(escapeCsv)
        .join(",")
    );
  }

  const blob = new Blob(["\uFEFF" + rows.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "infraestructura-sig-uagrm.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
