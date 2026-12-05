import {
  isWithinCampusBounds,
  type LngLat,
  type PoiFeature,
  type PoiType,
} from "@sig-uagrm/core";
import { useCallback, useEffect, useState } from "react";

import type { PoiDraft, PoiFormMode } from "../types";
import { usePhotoCapture } from "./usePhotoCapture";

interface UsePoiDraftParams {
  visible: boolean;
  mode: PoiFormMode;
  initialPoi: PoiFeature | null;
  defaultCoordinates: LngLat;
  captureGps: () => Promise<LngLat | null>;
}

/**
 * Estado y validación del formulario de POI (alta y edición). Al abrirse se
 * precarga con el POI existente o con la ubicación GPS por defecto.
 */
export function usePoiDraft({
  visible,
  mode,
  initialPoi,
  defaultCoordinates,
  captureGps,
}: UsePoiDraftParams) {
  const [tipo, setTipo] = useState<PoiType>("EXTINTOR");
  const [nombre, setNombre] = useState("");
  const [accesible, setAccesible] = useState(true);
  const [coordinates, setCoordinates] = useState<LngLat>(defaultCoordinates);
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const photo = usePhotoCapture();
  const { clearError: clearPhotoError } = photo;

  useEffect(() => {
    if (!visible) return;
    clearPhotoError();

    if (mode === "edit" && initialPoi) {
      const { properties } = initialPoi;
      setTipo(properties.tipo);
      setNombre(properties.nombre);
      setAccesible(properties.accesible);
      setCoordinates([
        initialPoi.geometry.coordinates[0],
        initialPoi.geometry.coordinates[1],
      ]);
      setFotoUri(properties.foto_url ?? null);
      return;
    }

    setTipo("EXTINTOR");
    setNombre("");
    setAccesible(true);
    setCoordinates(defaultCoordinates);
    setFotoUri(null);
    // Solo se reinicia al abrirse o cambiar de POI, no en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mode, initialPoi]);

  const refreshGps = useCallback(async () => {
    setLocating(true);
    try {
      const next = await captureGps();
      if (next) setCoordinates(next);
    } finally {
      setLocating(false);
    }
  }, [captureGps]);

  const capturePhoto = useCallback(async () => {
    const uri = await photo.capture();
    if (uri) setFotoUri(uri);
  }, [photo]);

  const removePhoto = useCallback(() => setFotoUri(null), []);

  const validationError = !isWithinCampusBounds(coordinates)
    ? "Las coordenadas están fuera del campus."
    : tipo !== "EXTINTOR" && nombre.trim().length === 0
      ? "El nombre es obligatorio para este tipo de punto."
      : null;

  const buildDraft = useCallback(
    (): PoiDraft => ({
      tipo,
      nombre: nombre.trim(),
      accesible,
      coordinates,
      fotoUri,
    }),
    [tipo, nombre, accesible, coordinates, fotoUri],
  );

  return {
    tipo,
    setTipo,
    nombre,
    setNombre,
    accesible,
    setAccesible,
    coordinates,
    refreshGps,
    locating,
    fotoUri,
    capturePhoto,
    removePhoto,
    capturingPhoto: photo.capturing,
    photoError: photo.error,
    validationError,
    canSave: validationError === null && !locating,
    buildDraft,
  };
}
