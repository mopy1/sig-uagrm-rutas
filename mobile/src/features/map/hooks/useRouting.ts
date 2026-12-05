import { useMemo } from "react";

import {
  buildWalkingGraph,
  calculateCampusRoute,
  poiToPlace,
  type LineStringGeometry,
  type LngLat,
  type PathsFeatureCollection,
  type PoiFeature,
  type PoisFeatureCollection,
  type RouteResult,
  type SearchablePlace,
} from "@sig-uagrm/core";

const ROUTE_SAFETY_RADIUS_M = 25;

function originPlace(coordinates: LngLat): SearchablePlace {
  return {
    id: "origin:current",
    kind: "coordinate",
    codigo: "ORIGEN",
    nombre: "Mi ubicación",
    subtitulo: "Punto de partida",
    categoria: "coordinate",
    coordinates,
  };
}

export interface UseRoutingParams {
  paths: PathsFeatureCollection;
  pois: PoisFeatureCollection;
  origin: LngLat;
  destination: PoiFeature | null;
}

/**
 * Calcula en memoria la ruta peatonal entre el origen actual (GPS o centro
 * del campus) y el POI destino usando el grafo de senderos.
 */
export function useRouting({
  paths,
  pois,
  origin,
  destination,
}: UseRoutingParams): {
  route: RouteResult | null;
  geometry: LineStringGeometry | null;
} {
  const graph = useMemo(() => buildWalkingGraph(paths, false), [paths]);

  const route = useMemo<RouteResult | null>(() => {
    if (!destination || graph.coords.length === 0) return null;

    return calculateCampusRoute({
      origin: originPlace(origin),
      destination: poiToPlace(destination),
      paths,
      pois,
      soloAccesible: false,
      safetyRadiusM: ROUTE_SAFETY_RADIUS_M,
    });
  }, [destination, graph, origin, paths, pois]);

  const geometry = useMemo<LineStringGeometry | null>(() => {
    if (!route?.found) return null;
    return route.routeGeoJson.features[0]?.geometry ?? null;
  }, [route]);

  return { route, geometry };
}
