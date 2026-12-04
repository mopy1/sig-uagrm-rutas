"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CAMPUS_CENTER, isWithinCampusBounds } from "@/features/map/config";
import { loadCampusDataset } from "@/lib/campus-data";
import type {
  CampusDataset,
  PoiFeature,
  PoisFeatureCollection,
} from "@/types/campus";

export type FieldTab = "nuevo" | "editar" | "lista";

export function useFieldCaptureState() {
  const [dataset, setDataset] = useState<CampusDataset | null>(null);
  const [coordinates, setCoordinates] =
    useState<[number, number]>(CAMPUS_CENTER);
  const [activeTab, setActiveTab] = useState<FieldTab>("nuevo");
  const [selectedPoiId, setSelectedPoiId] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    void loadCampusDataset().then(setDataset);
  }, []);

  const selectedPoi = useMemo<PoiFeature | null>(() => {
    if (!dataset || !selectedPoiId) return null;
    return (
      dataset.puntos.features.find((f) => f.properties.id === selectedPoiId) ??
      null
    );
  }, [dataset, selectedPoiId]);

  const captureGps = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Este dispositivo no soporta geolocalización.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const next: [number, number] = [
          Number(pos.coords.longitude.toFixed(6)),
          Number(pos.coords.latitude.toFixed(6)),
        ];
        if (!isWithinCampusBounds(next)) {
          toast.warning(
            "La lectura GPS cae fuera del perímetro UAGRM. Ajusta el pin tocando el mapa."
          );
          return;
        }
        setCoordinates(next);
        toast.success(`GPS capturado (±${Math.round(pos.coords.accuracy)} m).`);
      },
      () => {
        setLocating(false);
        toast.error("No se pudo leer el GPS. Arrastra el pin en el mapa.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  const replacePois = useCallback((puntos: PoisFeatureCollection) => {
    setDataset((prev) => (prev ? { ...prev, puntos } : prev));
  }, []);

  const selectPoiForEdit = useCallback((poi: PoiFeature) => {
    setSelectedPoiId(poi.properties.id);
    setCoordinates([poi.geometry.coordinates[0], poi.geometry.coordinates[1]]);
    setActiveTab("editar");
  }, []);

  const handlePoiUpdated = useCallback(
    (puntos: PoisFeatureCollection, updated: PoiFeature) => {
      setDataset((prev) => (prev ? { ...prev, puntos } : prev));
      setSelectedPoiId(updated.properties.id);
      setCoordinates([
        updated.geometry.coordinates[0],
        updated.geometry.coordinates[1],
      ]);
    },
    []
  );

  const handlePoiDeleted = useCallback(
    (puntos: PoisFeatureCollection, deletedId: string) => {
      setDataset((prev) => (prev ? { ...prev, puntos } : prev));
      setSelectedPoiId((prev) => (prev === deletedId ? null : prev));
    },
    []
  );

  return {
    dataset,
    coordinates,
    setCoordinates,
    activeTab,
    setActiveTab,
    selectedPoiId,
    selectedPoi,
    locating,
    captureGps,
    replacePois,
    selectPoiForEdit,
    handlePoiUpdated,
    handlePoiDeleted,
  };
}
