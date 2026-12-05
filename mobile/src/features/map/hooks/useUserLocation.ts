import * as Location from "expo-location";
import { useCallback, useState } from "react";

import type { LngLat } from "@sig-uagrm/core";

export interface UserLocationState {
  position: LngLat | null;
  error: string | null;
  loading: boolean;
  locate: () => Promise<LngLat | null>;
}

/** Pide permisos de ubicación y obtiene la posición actual del usuario. */
export function useUserLocation(): UserLocationState {
  const [position, setPosition] = useState<LngLat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const locate = useCallback(async (): Promise<LngLat | null> => {
    setLoading(true);
    setError(null);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setError("Permiso de ubicación denegado.");
        return null;
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coordinates: LngLat = [
        current.coords.longitude,
        current.coords.latitude,
      ];
      setPosition(coordinates);
      return coordinates;
    } catch (cause) {
      console.warn("[gps] No se pudo obtener la ubicación", cause);
      setError("No se pudo obtener tu ubicación.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { position, error, loading, locate };
}
