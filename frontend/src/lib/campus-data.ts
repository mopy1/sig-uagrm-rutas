import { isSupabaseConfigured } from "@/lib/supabase";
import type {
  AreasFeatureCollection,
  BuildingsFeatureCollection,
  CampoCreatePoiPayload,
  CampoErrorResponse,
  CampoGetResponse,
  CampoPatchRequest,
  CampoPostRequest,
  CampoUpdatePoiPayload,
  CampusDataset,
  PathsFeatureCollection,
  PerimeterFeatureCollection,
  PoiFeature,
  PoisFeatureCollection,
} from "@/types/campus";

async function fetchJsonWithFallback<T>(paths: string[]): Promise<T> {
  let lastError: Error | null = null;
  for (const url of paths) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        return (await res.json()) as T;
      }
      lastError = new Error(`HTTP ${res.status} al cargar ${url}`);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError ?? new Error(`No se pudo cargar ${paths.join(", ")}`);
}

function emptyFeatureCollection<T extends { features: unknown[] }>(): T {
  return { type: "FeatureCollection", features: [] } as unknown as T;
}

export function isSupabaseClientEnvReady(): boolean {
  return isSupabaseConfigured();
}

export async function loadCampusDataset(): Promise<CampusDataset> {
  const [edificiosStatic, senderos, areas, puntosStatic, perimetro] =
    await Promise.all([
      fetchJsonWithFallback<BuildingsFeatureCollection>([
        "/data/edificios.geojson",
      ]).catch(() => emptyFeatureCollection<BuildingsFeatureCollection>()),
      fetchJsonWithFallback<PathsFeatureCollection>([
        "/data/senderos.geojson",
        "/data/caminos.geojson",
      ]).catch(() => emptyFeatureCollection<PathsFeatureCollection>()),
      fetchJsonWithFallback<AreasFeatureCollection>([
        "/data/areas_verdes.geojson",
        "/data/areas.geojson",
      ]).catch(() => emptyFeatureCollection<AreasFeatureCollection>()),
      fetchJsonWithFallback<PoisFeatureCollection>([
        "/data/puntos_interes.geojson",
        "/data/puntos.geojson",
      ]).catch(() => emptyFeatureCollection<PoisFeatureCollection>()),
      fetchJsonWithFallback<PerimeterFeatureCollection>([
        "/data/perimetro_campus.geojson",
        "/data/perimetro.geojson",
      ]).catch(() => emptyFeatureCollection<PerimeterFeatureCollection>()),
    ]);

  const edificios = edificiosStatic;
  let puntos = puntosStatic;

  // Sincroniza estado vivo de POIs desde /api/campo (local o Supabase)
  try {
    const res = await fetch("/api/campo", { cache: "no-store" });
    if (res.ok) {
      const live = (await res.json()) as CampoGetResponse;
      if (live.ok && live.puntos?.features) {
        puntos = live.puntos;
      }
    }
  } catch {
    // Fallback silencioso a los archivos estáticos de /public/data/
  }

  return {
    edificios,
    senderos,
    areas,
    puntos,
    perimetro,
    source: isSupabaseClientEnvReady() ? "supabase" : "local",
  };
}

async function parseApiResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({
    ok: false,
    error: `Error HTTP ${res.status}`,
  }))) as T | CampoErrorResponse;

  if (!res.ok) {
    const errMsg =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `Error HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}

export async function verifyCampoPin(pin: string): Promise<boolean> {
  const body: CampoPostRequest = { action: "verify_pin" };
  const res = await fetch("/api/campo", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-pin": pin,
    },
    body: JSON.stringify(body),
  });
  if (res.status === 401) return false;
  const data = await parseApiResponse<{ ok: true; valid: boolean }>(res);
  return Boolean(data.valid);
}

export async function createCampoPoi(
  pin: string,
  payload: CampoCreatePoiPayload
): Promise<{ feature: PoiFeature; puntos: PoisFeatureCollection }> {
  const body: CampoPostRequest = {
    action: "create_poi",
    poi: payload,
  };
  const res = await fetch("/api/campo", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-pin": pin,
    },
    body: JSON.stringify(body),
  });
  const data = await parseApiResponse<{
    ok: true;
    feature: PoiFeature;
    puntos: PoisFeatureCollection;
  }>(res);
  return { feature: data.feature, puntos: data.puntos };
}

export async function updateCampoPoi(
  pin: string,
  payload: CampoUpdatePoiPayload
): Promise<{ feature: PoiFeature; puntos: PoisFeatureCollection }> {
  const body: CampoPatchRequest = {
    action: "update_poi",
    id: payload.id,
    patch: {
      tipo: payload.tipo,
      nombre: payload.nombre,
      coordinates: payload.coordinates,
    },
  };
  const res = await fetch("/api/campo", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-admin-pin": pin,
    },
    body: JSON.stringify(body),
  });
  const data = await parseApiResponse<{
    ok: true;
    feature: PoiFeature;
    puntos: PoisFeatureCollection;
  }>(res);
  return { feature: data.feature, puntos: data.puntos };
}

export async function deleteCampoPoi(
  pin: string,
  id: string
): Promise<{ deletedId: string; puntos: PoisFeatureCollection }> {
  const res = await fetch(`/api/campo?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: {
      "x-admin-pin": pin,
    },
  });
  const data = await parseApiResponse<{
    ok: true;
    deletedId: string;
    puntos: PoisFeatureCollection;
  }>(res);
  return { deletedId: data.deletedId, puntos: data.puntos };
}
