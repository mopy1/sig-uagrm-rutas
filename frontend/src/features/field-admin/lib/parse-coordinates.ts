import { isWithinCampusBounds } from "@/features/map/config";

export type CoordinateParseResult =
  | { ok: true; coords: [number, number] }
  | { ok: false; error: string };

const GOOGLE_PIN_REGEX = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/;
const GOOGLE_QUERY_REGEX = /[?&]q=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i;
const GOOGLE_AT_REGEX = /@(-?\d+\.\d+),(-?\d+\.\d+)/;
const DMS_PART_REGEX =
  /(\d{1,3})\s*°\s*(\d{1,2})\s*['′’]\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:["″”]|''|′′)?\s*([NSEWO])/gi;
const DECIMAL_PAIR_REGEX =
  /^\(?\s*([+-]?\d+(?:\.\d+)?)\s*(?:[,;]|\s+)\s*([+-]?\d+(?:\.\d+)?)\s*\)?$/;
const STRICT_NUMBER_REGEX = /^[+-]?\d+(?:\.\d+)?$/;

function round6(value: number): number {
  return Number(value.toFixed(6));
}

function finalizeLatLng(latRaw: number, lngRaw: number): CoordinateParseResult {
  if (!Number.isFinite(latRaw) || !Number.isFinite(lngRaw)) {
    return { ok: false, error: "Las coordenadas ingresadas no son numéricas." };
  }
  const lat = round6(latRaw);
  const lng = round6(lngRaw);
  if (!isWithinCampusBounds([lng, lat])) {
    return {
      ok: false,
      error: `Las coordenadas (${lat.toFixed(5)}, ${lng.toFixed(5)}) están fuera del campus UAGRM.`,
    };
  }
  return { ok: true, coords: [lng, lat] };
}

function isSantaCruzLat(value: number): boolean {
  return value >= -25 && value <= -10;
}

function isSantaCruzLng(value: number): boolean {
  return value >= -70 && value <= -55;
}

function orderAndFinalize(a: number, b: number): CoordinateParseResult {
  if (isSantaCruzLat(a) && isSantaCruzLng(b)) {
    return finalizeLatLng(a, b);
  }
  if (isSantaCruzLat(b) && isSantaCruzLng(a)) {
    return finalizeLatLng(b, a);
  }
  return finalizeLatLng(a, b);
}

export function formatGoogleLatLng(coords: [number, number]): string {
  return `${coords[1].toFixed(6)}, ${coords[0].toFixed(6)}`;
}

export function parseGoogleMapsCoordinates(raw: string): CoordinateParseResult {
  const text = raw.trim();
  if (!text) {
    return { ok: false, error: "Pega coordenadas o un enlace de Google Maps." };
  }

  const urlMatch =
    text.match(GOOGLE_PIN_REGEX) ??
    text.match(GOOGLE_QUERY_REGEX) ??
    text.match(GOOGLE_AT_REGEX);
  if (urlMatch) {
    return orderAndFinalize(Number(urlMatch[1]), Number(urlMatch[2]));
  }

  const dmsMatches = Array.from(text.matchAll(DMS_PART_REGEX));
  if (dmsMatches.length === 2) {
    let lat: number | null = null;
    let lng: number | null = null;
    for (const match of dmsMatches) {
      const deg = Number(match[1]);
      const min = Number(match[2]);
      const sec = Number(match[3].replace(",", "."));
      const hemi = match[4].toUpperCase();
      const sign = hemi === "S" || hemi === "W" || hemi === "O" ? -1 : 1;
      const decimal = sign * (deg + min / 60 + sec / 3600);
      if (hemi === "N" || hemi === "S") {
        lat = decimal;
      } else {
        lng = decimal;
      }
    }
    if (lat !== null && lng !== null) {
      return finalizeLatLng(lat, lng);
    }
  }

  const pairMatch = text.match(DECIMAL_PAIR_REGEX);
  if (pairMatch) {
    return orderAndFinalize(Number(pairMatch[1]), Number(pairMatch[2]));
  }

  return {
    ok: false,
    error: "Formato no reconocido. Ejemplo: -17.77629, -63.19453",
  };
}

export function parseLatLngPair(
  latStr: string,
  lngStr: string
): CoordinateParseResult {
  const latClean = latStr.trim().replace(",", ".");
  const lngClean = lngStr.trim().replace(",", ".");
  if (
    !STRICT_NUMBER_REGEX.test(latClean) ||
    !STRICT_NUMBER_REGEX.test(lngClean)
  ) {
    return {
      ok: false,
      error: "Ingresa valores decimales válidos para Latitud y Longitud.",
    };
  }
  return finalizeLatLng(Number(latClean), Number(lngClean));
}
