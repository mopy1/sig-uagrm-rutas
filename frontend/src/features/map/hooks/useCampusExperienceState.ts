"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { loadCampusDataset } from "@/lib/campus-data";
import {
  CAMPUS_CENTER,
  DEFAULT_LAYER_VISIBILITY,
  isWithinCampusBounds,
} from "@/features/map/config";
import type { CameraTarget } from "@/features/map/hooks/useCampusMap";
import type { EmergencyTargetKind } from "@/features/routing/components/EmergencyQuickBar";
import { useRouteGuidance } from "@/features/routing/hooks/useRouteGuidance";
import {
  calculateCampusRoute,
  formatDistance,
} from "@/features/routing/lib/dijkstra";
import {
  buildingToPlace,
  buildSearchablePlaces,
  getBuildingCenter,
  poiToPlace,
  rankPoisByWalkingDistance,
  type RankedPoiItem,
} from "@/features/routing/lib/spatial-queries";
import type {
  CampusDataset,
  LayerKey,
  LayerVisibility,
  MapPickTarget,
  MapThemeMode,
  PoiFeature,
  PoiType,
  SearchablePlace,
  SelectedFeature,
  SpatialQueryHighlight,
  SpatialQueryResult,
} from "@/types/campus";

const EMERGENCY_TYPES: Record<EmergencyTargetKind, { types: PoiType[]; label: string }> = {
  extintor: { types: ["EXTINTOR"], label: "Extinguidor cercano" },
  medico: { types: ["CENTRO_MEDICO", "BOTIQUIN"], label: "Centro médico cercano" },
  salida: { types: ["SALIDA_EMERGENCIA", "ENTRADA"], label: "Salida cercana" },
};

export function useCampusExperienceState() {
  const [dataset, setDataset] = useState<CampusDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<MapThemeMode>("light");
  const [is3D, setIs3D] = useState(true);
  const [visibility, setVisibility] = useState<LayerVisibility>(
    DEFAULT_LAYER_VISIBILITY
  );
  const [legendOpen, setLegendOpen] = useState(false);
  const [infraOpen, setInfraOpen] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  const [origin, setOrigin] = useState<SearchablePlace | null>(null);
  const [destination, setDestination] = useState<SearchablePlace | null>(null);
  const [activeEmergencyKind, setActiveEmergencyKind] =
    useState<EmergencyTargetKind | null>(null);
  const soloAccesible = false;
  const safetyRadiusM = 35;
  const [pickTarget, setPickTarget] = useState<MapPickTarget>(null);
  const [selectedFeature, setSelectedFeature] =
    useState<SelectedFeature | null>(null);
  const [spatialHighlight, setSpatialHighlight] =
    useState<SpatialQueryHighlight | null>(null);
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  useEffect(() => {
    let active = true;
    loadCampusDataset()
      .then((data) => {
        if (!active) return;
        setDataset(data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
        toast.error("No se pudieron cargar las capas cartográficas del campus.");
      });
    return () => {
      active = false;
    };
  }, []);

  const places = useMemo(
    () =>
      dataset ? buildSearchablePlaces(dataset.edificios, dataset.puntos) : [],
    [dataset]
  );

  const defaultOrigin = useMemo<SearchablePlace>(() => {
    const mainEntrance = dataset?.puntos.features.find(
      (p) => p.properties.tipo === "ENTRADA"
    );
    if (mainEntrance) return poiToPlace(mainEntrance);
    return {
      id: "campus:center",
      kind: "coordinate",
      codigo: "UAGRM",
      nombre: "Centro del Campus UAGRM",
      subtitulo: "Punto de partida inicial",
      categoria: "campus",
      coordinates: CAMPUS_CENTER,
    };
  }, [dataset]);

  const effectiveOrigin = origin ?? defaultOrigin;

  const rankedEmergencyItems = useMemo<RankedPoiItem[]>(() => {
    if (!dataset || !activeEmergencyKind) return [];
    const cfg = EMERGENCY_TYPES[activeEmergencyKind];
    return rankPoisByWalkingDistance({
      origin: effectiveOrigin,
      pois: dataset.puntos,
      paths: dataset.senderos,
      types: cfg.types,
    }).filter((item) => item.place.id !== effectiveOrigin.id);
  }, [dataset, activeEmergencyKind, effectiveOrigin]);

  const route = useMemo(() => {
    if (!dataset || !destination) return null;
    return calculateCampusRoute({
      origin: effectiveOrigin,
      destination,
      paths: dataset.senderos,
      pois: dataset.puntos,
      soloAccesible,
      safetyRadiusM,
    });
  }, [dataset, effectiveOrigin, destination, soloAccesible, safetyRadiusM]);

  const {
    guidance,
    startGpsGuidance,
    startSimulatedGuidance,
    toggleSimulatedDeviation,
    stopGuidance,
  } = useRouteGuidance(route);

  const flyTo = useCallback((coordinates: [number, number], zoom = 18) => {
    setCameraTarget({ coordinates, zoom, nonce: Date.now() });
  }, []);

  const handleToggleLayer = useCallback((key: LayerKey, checked: boolean) => {
    setVisibility((prev) => ({ ...prev, [key]: checked }));
  }, []);

  const handleSelectFeature = useCallback(
    (feature: SelectedFeature) => {
      setSelectedFeature(feature);
      const coords =
        feature.kind === "building"
          ? getBuildingCenter(feature.feature)
          : ([
              feature.feature.geometry.coordinates[0],
              feature.feature.geometry.coordinates[1],
            ] as [number, number]);
      flyTo(coords, 18);
    },
    [flyTo]
  );

  const handlePickCoordinate = useCallback(
    (coords: [number, number]) => {
      if (!pickTarget) return;
      const customPlace: SearchablePlace = {
        id: `coord:${coords[0].toFixed(5)},${coords[1].toFixed(5)}`,
        kind: "coordinate",
        codigo: "MAPA",
        nombre: `Punto en mapa (${coords[1].toFixed(5)}, ${coords[0].toFixed(5)})`,
        subtitulo: "Coordenada seleccionada en Campus UAGRM",
        categoria: "punto",
        coordinates: coords,
      };
      if (pickTarget === "origin") setOrigin(customPlace);
      else setDestination(customPlace);
      setPickTarget(null);
      toast.success(
        pickTarget === "origin"
          ? "Origen fijado en el mapa"
          : "Destino fijado en el mapa"
      );
    },
    [pickTarget]
  );

  const handleFeatureAsOrigin = useCallback((sel: SelectedFeature) => {
    const place =
      sel.kind === "building"
        ? buildingToPlace(sel.feature)
        : poiToPlace(sel.feature);
    setOrigin(place);
    toast.success(`Origen: ${place.nombre}`);
  }, []);

  const handleFeatureAsDestination = useCallback(
    (sel: SelectedFeature) => {
      const place =
        sel.kind === "building"
          ? buildingToPlace(sel.feature)
          : poiToPlace(sel.feature);
      if (!origin) setOrigin(defaultOrigin);
      setDestination(place);
      toast.success(`Ruta hacia ${place.nombre}`);
    },
    [origin, defaultOrigin]
  );

  const handleDestinationChange = useCallback(
    (place: SearchablePlace | null) => {
      if (place && !origin) setOrigin(defaultOrigin);
      setActiveEmergencyKind(null);
      setDestination(place);
      if (place) flyTo(place.coordinates, 17.4);
    },
    [origin, defaultOrigin, flyTo]
  );

  const handleRouteToPlace = useCallback(
    (place: SearchablePlace, feature?: SelectedFeature) => {
      if (!origin) setOrigin(defaultOrigin);
      setActiveEmergencyKind(null);
      setDestination(place);
      if (feature) setSelectedFeature(feature);
      flyTo(place.coordinates, 17.4);
      toast.success(`Ruta trazada hacia ${place.nombre}`);
    },
    [origin, defaultOrigin, flyTo]
  );

  const handleSelectRankedPoi = useCallback(
    (item: RankedPoiItem) => {
      if (!origin) setOrigin(defaultOrigin);
      setDestination(item.place);
      setSelectedFeature({ kind: "poi", feature: item.poi });
      flyTo(item.place.coordinates, 17.6);
      toast.success(
        `${item.place.nombre} a ${formatDistance(item.distanceM)} (${item.durationMin} min)`
      );
    },
    [origin, defaultOrigin, flyTo]
  );

  const handleQuickEmergency = useCallback(
    (kind: EmergencyTargetKind) => {
      if (!dataset) return;
      if (!origin) setOrigin(defaultOrigin);
      setActiveEmergencyKind(kind);

      const cfg = EMERGENCY_TYPES[kind];
      const ranked = rankPoisByWalkingDistance({
        origin: effectiveOrigin,
        pois: dataset.puntos,
        paths: dataset.senderos,
        types: cfg.types,
      }).filter((item) => item.place.id !== effectiveOrigin.id);

      const nearest = ranked[0];
      if (!nearest) {
        toast.warning(`No se encontró un ${cfg.label.toLowerCase()} disponible.`);
        return;
      }

      setDestination(nearest.place);
      setSelectedFeature({ kind: "poi", feature: nearest.poi });
      flyTo(nearest.place.coordinates, 17.4);
      toast.success(
        `${nearest.place.nombre} a ${formatDistance(nearest.distanceM)} (${nearest.durationMin} min)`
      );
    },
    [dataset, origin, defaultOrigin, effectiveOrigin, flyTo]
  );

  const handleLocateUser = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Tu navegador no soporta geolocalización GPS.");
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const coords: [number, number] = [
          pos.coords.longitude,
          pos.coords.latitude,
        ];
        if (!isWithinCampusBounds(coords)) {
          toast.info(
            "Tu ubicación actual está fuera del Campus UAGRM. Puedes elegir un edificio como punto de partida."
          );
          setResetNonce((n) => n + 1);
          return;
        }
        const gpsOrigin: SearchablePlace = {
          id: "gps:current",
          kind: "coordinate",
          codigo: "GPS",
          nombre: "Mi ubicación actual",
          subtitulo: `Precisión ±${Math.round(pos.coords.accuracy)} m`,
          categoria: "gps",
          coordinates: coords,
        };
        setOrigin(gpsOrigin);
        flyTo(coords, 18.2);
        toast.success("Origen actualizado con tu ubicación GPS.");
      },
      () => {
        setLocatingGps(false);
        toast.error("No se pudo obtener tu posición GPS.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [flyTo]);

  const handleApplySpatialQuery = useCallback((result: SpatialQueryResult) => {
    setSpatialHighlight(result.highlight);
    toast.success(`${result.title}: ${result.summary}`);
  }, []);

  const handleSelectSafetyPoi = useCallback(
    (poi: PoiFeature) => {
      handleSelectFeature({ kind: "poi", feature: poi });
    },
    [handleSelectFeature]
  );

  return {
    dataset,
    loading,
    places,
    theme,
    setTheme,
    is3D,
    setIs3D,
    visibility,
    handleToggleLayer,
    legendOpen,
    setLegendOpen,
    infraOpen,
    setInfraOpen,
    locatingGps,
    origin,
    defaultOrigin,
    setOrigin,
    destination,
    setDestination,
    handleDestinationChange,
    activeEmergencyKind,
    setActiveEmergencyKind,
    rankedEmergencyItems,
    handleSelectRankedPoi,
    route,
    pickTarget,
    setPickTarget,
    selectedFeature,
    setSelectedFeature,
    spatialHighlight,
    setSpatialHighlight,
    cameraTarget,
    resetNonce,
    setResetNonce,
    guidance,
    startGpsGuidance,
    startSimulatedGuidance,
    toggleSimulatedDeviation,
    stopGuidance,
    handleSelectFeature,
    handlePickCoordinate,
    handleFeatureAsOrigin,
    handleFeatureAsDestination,
    handleRouteToPlace,
    handleQuickEmergency,
    handleLocateUser,
    handleApplySpatialQuery,
    handleSelectSafetyPoi,
  };
}
