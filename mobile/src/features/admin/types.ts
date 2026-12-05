import type { LngLat, PoiType } from "@sig-uagrm/core";

export type PoiFormMode = "create" | "edit";

export interface PoiDraft {
  tipo: PoiType;
  nombre: string;
  accesible: boolean;
  coordinates: LngLat;
  /** URI local de la foto; TODO: reemplazar por URL remota de Storage. */
  fotoUri: string | null;
}
