import { useCallback, useState } from "react";

import type {
  CampoCreatePoiPayload,
  PoisFeatureCollection,
  PoiFeature,
  PoiType,
  LngLat,
} from "@sig-uagrm/core";

import { createPoi, deletePoi, updatePoi } from "../../../lib/campo-client";

interface UsePoiAdminParams {
  pin: string | null;
  onChanged: (puntos: PoisFeatureCollection) => void;
}

export interface PoiAdminPatch {
  tipo?: PoiType;
  nombre?: string;
  coordinates?: LngLat;
  accesible?: boolean;
  foto_url?: string | null;
}

/**
 * Mutaciones administrativas de POIs. Tras cada operación exitosa propaga la
 * colección devuelta por el servidor para refrescar el mapa al instante.
 */
export function usePoiAdmin({ pin, onChanged }: UsePoiAdminParams) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const requirePin = useCallback((): string | null => {
    if (!pin) {
      setError("Inicia sesión como administrador para continuar.");
      return null;
    }
    return pin;
  }, [pin]);

  const create = useCallback(
    async (payload: CampoCreatePoiPayload): Promise<PoiFeature | null> => {
      const activePin = requirePin();
      if (!activePin) return null;
      setSaving(true);
      setError(null);
      try {
        const result = await createPoi(activePin, payload);
        onChanged(result.puntos);
        return result.feature;
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "No se pudo crear el punto.",
        );
        return null;
      } finally {
        setSaving(false);
      }
    },
    [requirePin, onChanged],
  );

  const update = useCallback(
    async (id: string, patch: PoiAdminPatch): Promise<PoiFeature | null> => {
      const activePin = requirePin();
      if (!activePin) return null;
      setSaving(true);
      setError(null);
      try {
        const result = await updatePoi(activePin, id, patch);
        onChanged(result.puntos);
        return result.feature;
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "No se pudo actualizar el punto.",
        );
        return null;
      } finally {
        setSaving(false);
      }
    },
    [requirePin, onChanged],
  );

  const remove = useCallback(
    async (id: string): Promise<boolean> => {
      const activePin = requirePin();
      if (!activePin) return false;
      setSaving(true);
      setError(null);
      try {
        const result = await deletePoi(activePin, id);
        onChanged(result.puntos);
        return true;
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "No se pudo eliminar el punto.",
        );
        return false;
      } finally {
        setSaving(false);
      }
    },
    [requirePin, onChanged],
  );

  return { create, update, remove, saving, error, clearError };
}
