import type { CameraRef, ViewPadding } from "@maplibre/maplibre-react-native";

import type { LngLat } from "@sig-uagrm/core";

export const DETAIL_ZOOM = 17.6;

/** Deja libres los paneles superior e inferior al centrar la cámara. */
export const CAMERA_PADDING: ViewPadding = {
  top: 250,
  bottom: 250,
  left: 40,
  right: 40,
};

/** Mueve la cámara de forma segura; un crash nativo no debe tumbar la app. */
export function safeFlyTo(
  camera: CameraRef | null,
  center: LngLat,
  zoom = DETAIL_ZOOM,
): void {
  try {
    camera?.flyTo({
      center,
      zoom,
      duration: 900,
      padding: CAMERA_PADDING,
    });
  } catch (error) {
    console.warn("[map] No se pudo mover la cámara", error);
  }
}
