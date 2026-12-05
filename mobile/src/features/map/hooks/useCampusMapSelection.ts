import type {
  CameraRef,
  PressEventWithFeatures,
} from "@maplibre/maplibre-react-native";
import { useCallback, useMemo, useRef, useState } from "react";
import type { NativeSyntheticEvent } from "react-native";

import {
  getBuildingCenter,
  placeToSelectedFeature,
  poiToPlace,
  searchPoiPlaces,
  type BuildingFeature,
  type LngLat,
  type PoiFeature,
  type PoisFeatureCollection,
  type SearchablePlace,
  type SelectedFeature,
} from "@sig-uagrm/core";

import { DETAIL_ZOOM, safeFlyTo } from "../lib/camera";

/**
 * Estado e interacción del mapa móvil: búsqueda de POIs, selección de
 * features por toque y desplazamiento de la cámara con `flyTo`.
 */
export function useCampusMapSelection(puntos: PoisFeatureCollection) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SelectedFeature | null>(null);
  const cameraRef = useRef<CameraRef | null>(null);

  const results = useMemo(
    () => searchPoiPlaces(puntos, query, 5),
    [puntos, query],
  );

  const flyTo = useCallback((center: LngLat, zoom = DETAIL_ZOOM) => {
    safeFlyTo(cameraRef.current, center, zoom);
  }, []);

  const handleSelectPlace = useCallback(
    (place: SearchablePlace) => {
      try {
        const selection = placeToSelectedFeature(place);
        if (!selection) return;
        setSelected(selection);
        flyTo(place.coordinates);
      } catch (error) {
        console.warn("[map] Error al seleccionar un lugar", error);
      }
    },
    [flyTo],
  );

  const handleSubmit = useCallback(() => {
    if (results.length > 0) handleSelectPlace(results[0]);
  }, [results, handleSelectPlace]);

  const handlePoiPress = useCallback(
    (event: NativeSyntheticEvent<PressEventWithFeatures>) => {
      try {
        event.stopPropagation();
        const feature = event.nativeEvent.features[0] as PoiFeature | undefined;
        if (!feature?.properties?.id) return;
        setSelected({ kind: "poi", feature });
        flyTo(poiToPlace(feature).coordinates);
      } catch (error) {
        console.warn("[map] Error al tocar un punto de interés", error);
      }
    },
    [flyTo],
  );

  const handleBuildingPress = useCallback(
    (event: NativeSyntheticEvent<PressEventWithFeatures>) => {
      try {
        event.stopPropagation();
        const feature = event.nativeEvent.features[0] as
          | BuildingFeature
          | undefined;
        if (!feature?.properties?.id) return;
        setSelected({ kind: "building", feature });
        flyTo(getBuildingCenter(feature));
      } catch (error) {
        console.warn("[map] Error al tocar un edificio", error);
      }
    },
    [flyTo],
  );

  const handleMapPress = useCallback(() => setSelected(null), []);
  const handleClose = useCallback(() => setSelected(null), []);

  return {
    query,
    setQuery,
    selected,
    results,
    cameraRef,
    flyTo,
    handleSelectPlace,
    handleSubmit,
    handlePoiPress,
    handleBuildingPress,
    handleMapPress,
    handleClose,
  };
}
