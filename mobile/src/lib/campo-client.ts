import type {
  CampoCreatePoiPayload,
  CampoDeleteResponse,
  CampoErrorResponse,
  CampoGetResponse,
  CampoPatchRequest,
  CampoPoiMutationResponse,
  CampoPostRequest,
  PoisFeatureCollection,
  PoiFeature,
  PoiType,
  LngLat,
} from "@sig-uagrm/core";

import { API_CAMPO_URL } from "./env";

type FetchResponse = Awaited<ReturnType<typeof fetch>>;

async function readJson<T>(response: FetchResponse): Promise<T> {
  const data = (await response.json()) as T | CampoErrorResponse;

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `Error HTTP ${response.status}`;
    throw new Error(message);
  }

  return data as T;
}

/** Lee la colección actual de POIs (lectura pública). */
export async function fetchPois(): Promise<PoisFeatureCollection> {
  const response = await fetch(API_CAMPO_URL, {
    headers: { Accept: "application/json" },
  });
  const data = await readJson<CampoGetResponse>(response);
  return data.puntos;
}

/** Valida el PIN administrativo contra `/api/campo`. */
export async function verifyAdminPin(pin: string): Promise<boolean> {
  const body: CampoPostRequest = { action: "verify_pin" };
  const response = await fetch(API_CAMPO_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-pin": pin,
    },
    body: JSON.stringify(body),
  });

  if (response.status === 401) return false;

  const data = await readJson<{ ok: true; valid: boolean }>(response);
  return Boolean(data.valid);
}

/** Crea un POI y devuelve la colección actualizada por el servidor. */
export async function createPoi(
  pin: string,
  poi: CampoCreatePoiPayload,
): Promise<CampoPoiMutationResponse> {
  const body: CampoPostRequest = { action: "create_poi", poi };
  const response = await fetch(API_CAMPO_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-pin": pin,
    },
    body: JSON.stringify(body),
  });
  return readJson<CampoPoiMutationResponse>(response);
}

/** Actualiza tipo, nombre y/o coordenadas de un POI existente. */
export async function updatePoi(
  pin: string,
  id: string,
  patch: {
    tipo?: PoiType;
    nombre?: string;
    coordinates?: LngLat;
    accesible?: boolean;
    foto_url?: string | null;
  },
): Promise<CampoPoiMutationResponse> {
  const body: CampoPatchRequest = { action: "update_poi", id, patch };
  const response = await fetch(API_CAMPO_URL, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-admin-pin": pin,
    },
    body: JSON.stringify(body),
  });
  return readJson<CampoPoiMutationResponse>(response);
}

/** Elimina un POI por `id` y devuelve la colección actualizada. */
export async function deletePoi(
  pin: string,
  id: string,
): Promise<CampoDeleteResponse> {
  const response = await fetch(
    `${API_CAMPO_URL}?id=${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: { "x-admin-pin": pin },
    },
  );
  return readJson<CampoDeleteResponse>(response);
}

export type { PoiFeature };
