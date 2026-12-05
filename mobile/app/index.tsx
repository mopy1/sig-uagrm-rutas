import { Camera, GeoJSONSource, Layer, Map } from "@maplibre/maplibre-react-native";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";

import {
  CAMPUS_CENTER,
  HOME_VIEW,
  MAX_BOUNDS_FLAT,
  MAX_ZOOM,
  MIN_ZOOM,
} from "@sig-uagrm/core";

import { areas, edificios, puntosInteres, senderos } from "../assets/data";
import { FeatureDetailSheet } from "../src/features/map/components/FeatureDetailSheet";
import { MapTopPanel } from "../src/features/map/components/MapTopPanel";
import { useCampusMapSelection } from "../src/features/map/hooks/useCampusMapSelection";
import { MAP_STYLE } from "../src/features/map/lib/map-style";

export default function IndexScreen() {
  const map = useCampusMapSelection(puntosInteres);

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

        <GeoJSONSource id="areas" data={areas}>
          <Layer
            id="areas-fill"
            type="fill"
            paint={{ "fill-color": "#22c55e", "fill-opacity": 0.3 }}
          />
        </GeoJSONSource>

        <GeoJSONSource
          id="edificios"
          data={edificios}
          onPress={map.handleBuildingPress}
        >
          <Layer
            id="edificios-fill"
            type="fill"
            paint={{ "fill-color": "#cbd5e1", "fill-opacity": 0.9 }}
          />
        </GeoJSONSource>

        <GeoJSONSource id="senderos" data={senderos}>
          <Layer
            id="senderos-line"
            type="line"
            paint={{ "line-color": "#ffffff", "line-width": 2 }}
          />
        </GeoJSONSource>

        <GeoJSONSource
          id="puntos-interes"
          data={puntosInteres}
          onPress={map.handlePoiPress}
        >
          <Layer
            id="puntos-interes-circle"
            type="circle"
            paint={{
              "circle-color": "#38bdf8",
              "circle-radius": 5,
              "circle-stroke-color": "#0f172a",
              "circle-stroke-width": 1,
            }}
          />
        </GeoJSONSource>
      </Map>

      <MapTopPanel
        query={map.query}
        onChangeQuery={map.setQuery}
        results={map.results}
        onSubmit={map.handleSubmit}
        onSelect={map.handleSelectPlace}
      />

      <FeatureDetailSheet selected={map.selected} onClose={map.handleClose} />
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
