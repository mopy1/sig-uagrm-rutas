import type { LngLat } from "../config/campus";

export const EARTH_RADIUS_M = 6_371_000;

/** Distancia en metros entre dos coordenadas usando la fórmula de Haversine. */
export function haversineMeters(a: LngLat, b: LngLat): number {
  const toRad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toRad;
  const dLng = (b[0] - a[0]) * toRad;
  const lat1 = a[1] * toRad;
  const lat2 = b[1] * toRad;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Proyección local equirectangular a metros. Es suficientemente precisa para
 * distancias cortas (campus universitario) y evita depender de Turf.
 */
function toLocalMeters(point: LngLat, lat0: number): [number, number] {
  const metersPerDegLng = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  const metersPerDegLat = 110_540;
  return [point[0] * metersPerDegLng, point[1] * metersPerDegLat];
}

function projectOnSegment(
  target: LngLat,
  a: LngLat,
  b: LngLat,
): { distanceM: number; ratio: number } {
  const lat0 = (a[1] + b[1]) / 2;
  const [px, py] = toLocalMeters(target, lat0);
  const [ax, ay] = toLocalMeters(a, lat0);
  const [bx, by] = toLocalMeters(b, lat0);

  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) {
    return { distanceM: haversineMeters(target, a), ratio: 0 };
  }

  const rawRatio = ((px - ax) * dx + (py - ay) * dy) / lengthSq;
  const ratio = Math.max(0, Math.min(1, rawRatio));
  const cx = ax + ratio * dx;
  const cy = ay + ratio * dy;
  return { distanceM: Math.hypot(px - cx, py - cy), ratio };
}

export interface RouteProjection {
  /** Distancia perpendicular del punto a la polilínea, en metros. */
  distanceToRouteM: number;
  /** Distancia recorrida sobre la ruta hasta el punto más cercano, en metros. */
  alongRouteM: number;
  closest: LngLat;
}

/** Proyecta un punto sobre una polilínea y devuelve distancia y avance. */
export function projectPointOnRoute(
  route: LngLat[],
  target: LngLat,
): RouteProjection {
  if (route.length === 0) {
    return { distanceToRouteM: Infinity, alongRouteM: 0, closest: target };
  }
  if (route.length === 1) {
    return {
      distanceToRouteM: haversineMeters(target, route[0]),
      alongRouteM: 0,
      closest: route[0],
    };
  }

  let accumulated = 0;
  let best: RouteProjection = {
    distanceToRouteM: Infinity,
    alongRouteM: 0,
    closest: route[0],
  };

  for (let i = 0; i < route.length - 1; i += 1) {
    const a = route[i];
    const b = route[i + 1];
    const segmentLength = haversineMeters(a, b);
    const projection = projectOnSegment(target, a, b);

    if (projection.distanceM < best.distanceToRouteM) {
      const closest: LngLat = [
        a[0] + (b[0] - a[0]) * projection.ratio,
        a[1] + (b[1] - a[1]) * projection.ratio,
      ];
      best = {
        distanceToRouteM: projection.distanceM,
        alongRouteM: accumulated + segmentLength * projection.ratio,
        closest,
      };
    }

    accumulated += segmentLength;
  }

  return best;
}

/** Formatea metros como texto legible (m o km). */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0.5) return "En tu posición";
  if (meters >= 1000) {
    const km = (meters / 1000).toFixed(2).replace(/\.?0+$/, "");
    return `${km} km`;
  }
  return `${Math.max(1, Math.round(meters))} m`;
}
