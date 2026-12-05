/**
 * Configuración geográfica del Campus Universitario de la UAGRM.
 *
 * `MAX_BOUNDS` conserva el formato anidado `[[oeste, sur], [este, norte]]`
 * usado por el frontend web. Para MapLibre React Native v11 (que usa un
 * arreglo plano `[oeste, sur, este, norte]`) se exporta `MAX_BOUNDS_FLAT`.
 */

export type LngLat = [longitude: number, latitude: number];

export type LngLatBounds = [[number, number], [number, number]];

export type FlatBounds = [
  west: number,
  south: number,
  east: number,
  north: number,
];

/** Centro del campus (Ciudad Universitaria, Santa Cruz de la Sierra). */
export const CAMPUS_CENTER: LngLat = [-63.19453, -17.77629];

/** Límites del campus en formato anidado (compatible con el mapa web). */
export const MAX_BOUNDS: LngLatBounds = [
  [-63.2045, -17.7848],
  [-63.1846, -17.7678],
];

/** Límites del campus en formato plano para MapLibre React Native. */
export const MAX_BOUNDS_FLAT: FlatBounds = [
  MAX_BOUNDS[0][0],
  MAX_BOUNDS[0][1],
  MAX_BOUNDS[1][0],
  MAX_BOUNDS[1][1],
];

/** Vista inicial del mapa web, reutilizable por la app móvil. */
export const HOME_VIEW = {
  center: CAMPUS_CENTER,
  zoom: 16.05,
  pitch: 52,
  bearing: -18,
} as const;

export const MIN_ZOOM = 15.0;
export const MAX_ZOOM = 20;

/** Velocidad peatonal promedio usada para estimar tiempos de caminata. */
export const WALKING_SPEED_MPS = 1.25;
