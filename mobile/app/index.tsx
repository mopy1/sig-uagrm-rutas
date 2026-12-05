import { Camera, Map } from "@maplibre/maplibre-react-native";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import {
  CAMPUS_CENTER,
  HOME_VIEW,
  MAX_BOUNDS_FLAT,
  MAX_ZOOM,
  MIN_ZOOM,
  type PoiFeature,
} from "@sig-uagrm/core";

import { puntosInteres, senderos } from "../assets/data";
import { CampusMapLayers } from "../src/features/map/components/CampusMapLayers";
import { FeatureDetailSheet } from "../src/features/map/components/FeatureDetailSheet";
import { LocationButton } from "../src/features/map/components/LocationButton";
import { MapTopPanel } from "../src/features/map/components/MapTopPanel";
import { RouteSummaryPanel } from "../src/features/map/components/RouteSummaryPanel";
import { useCampusMapSelection } from "../src/features/map/hooks/useCampusMapSelection";
import { useRouting } from "../src/features/map/hooks/useRouting";
import { useUserLocation } from "../src/features/map/hooks/useUserLocation";
import { MAP_STYLE } from "../src/features/map/lib/map-style";

export default function IndexScreen() {
  const map = useCampusMapSelection(puntosInteres);
  const user = useUserLocation();
  const [destination, setDestination] = useState<PoiFeature | null>(null);

  const origin = user.position ?? CAMPUS_CENTER;
  const { route } = useRouting({
    paths: senderos,
    pois: puntosInteres,
    origin,
    destination,
  });

  const { flyTo, handleClose } = map;
  const { loading, locate } = user;

  const handleTraceRoute = useCallback(
    (poi: PoiFeature) => {
      setDestination(poi);
      handleClose();
    },
    [handleClose],
  );

  const handleClearRoute = useCallback(() => setDestination(null), []);

  const handleLocate = useCallback(async () => {
    const coordinates = await locate();
    if (coordinates) flyTo(coordinates, 17.5);
  }, [flyTo, locate]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <Map
        mapStyle={MAP_STYLE}
        style={styles.map}
        logo={false}
        onPress={map.handleMapPress}
      >
        <Camera
          ref={map.cameraRef}
          initialViewState={{
            center: CAMPUS_CENTER,
            zoom: HOME_VIEW.zoom,
            pitch: 0,
            bearing: 0,
          }}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          maxBounds={MAX_BOUNDS_FLAT}
        />

        <CampusMapLayers
          onBuildingPress={map.handleBuildingPress}
          onPoiPress={map.handlePoiPress}
          routeGeoJson={route?.found ? route.routeGeoJson : null}
          userLocation={user.position}
        />
      </Map>

      <MapTopPanel
        query={map.query}
        onChangeQuery={map.setQuery}
        results={map.results}
        onSubmit={map.handleSubmit}
        onSelect={map.handleSelectPlace}
      />

      {map.selected ? (
        <FeatureDetailSheet
          selected={map.selected}
          onClose={map.handleClose}
          onTraceRoute={handleTraceRoute}
        />
      ) : route ? (
        <RouteSummaryPanel route={route} onClear={handleClearRoute} />
      ) : null}

      <LocationButton onPress={handleLocate} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  map: {
    flex: 1,
  },
});
