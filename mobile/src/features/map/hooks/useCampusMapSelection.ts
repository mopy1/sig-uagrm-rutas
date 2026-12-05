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

const DETAIL_ZOOM = 17.6;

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

  const flyTo = useCallback((center: LngLat) => {
    cameraRef.current?.flyTo({ center, zoom: DETAIL_ZOOM, duration: 900 });
  }, []);

  const handleSelectPlace = useCallback(
    (place: SearchablePlace) => {
      const selection = placeToSelectedFeature(place);
      if (!selection) return;
      setSelected(selection);
      flyTo(place.coordinates);
    },
    [flyTo],
  );

  const handleSubmit = useCallback(() => {
    if (results.length > 0) handleSelectPlace(results[0]);
  }, [results, handleSelectPlace]);

  const handlePoiPress = useCallback(
    (event: NativeSyntheticEvent<PressEventWithFeatures>) => {
      event.stopPropagation();
      const feature = event.nativeEvent.features[0] as PoiFeature | undefined;
      if (!feature?.properties?.id) return;
      setSelected({ kind: "poi", feature });
      flyTo(poiToPlace(feature).coordinates);
    },
    [flyTo],
  );

  const handleBuildingPress = useCallback(
    (event: NativeSyntheticEvent<PressEventWithFeatures>) => {
      event.stopPropagation();
      const feature = event.nativeEvent.features[0] as
        | BuildingFeature
        | undefined;
      if (!feature?.properties?.id) return;
      setSelected({ kind: "building", feature });
      flyTo(getBuildingCenter(feature));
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
    handleSelectPlace,
    handleSubmit,
    handlePoiPress,
    handleBuildingPress,
    handleMapPress,
    handleClose,
  };
}
