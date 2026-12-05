import { useCallback, useEffect, useRef, useState } from "react";

import type { PoisFeatureCollection } from "@sig-uagrm/core";

import { fetchPois } from "../../../lib/campo-client";

export interface CampusPoisState {
  puntos: PoisFeatureCollection;
  setPuntos: (puntos: PoisFeatureCollection) => void;
  refresh: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

/**
 * Mantiene los POIs de la app sincronizados con `/api/campo`. Arranca con la
 * semilla GeoJSON local para que el mapa funcione sin backend y, si la API
 * responde, reemplaza la colección por la versión más reciente del servidor.
 */
export function useCampusPois(
  seed: PoisFeatureCollection,
): CampusPoisState {
  const [puntos, setPuntos] = useState<PoisFeatureCollection>(seed);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await fetchPois();
      if (mounted.current) setPuntos(next);
    } catch (cause) {
      if (mounted.current) {
        setError(
          cause instanceof Error
            ? cause.message
            : "No se pudieron cargar los puntos de interés.",
        );
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { puntos, setPuntos, refresh, loading, error };
}
