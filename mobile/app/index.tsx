import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
} from "@maplibre/maplibre-react-native";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";

import {
  CAMPUS_CENTER,
  HOME_VIEW,
  MAX_BOUNDS_FLAT,
  MAX_ZOOM,
  MIN_ZOOM,
} from "@sig-uagrm/core";

import { areas, edificios, puntosInteres, senderos } from "../assets/data";

const MAP_STYLE = "https://demotiles.maplibre.org/style.json";

export default function IndexScreen() {
  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <Map mapStyle={MAP_STYLE} style={styles.map} logo={false}>
        <Camera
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

        <GeoJSONSource id="edificios" data={edificios}>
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

        <GeoJSONSource id="puntos-interes" data={puntosInteres}>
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

      <View style={styles.header} pointerEvents="none">
        <Text style={styles.eyebrow}>UAGRM · Punto 22</Text>
        <Text style={styles.title}>SIG UAGRM Rutas</Text>
        <Text style={styles.subtitle}>Campus universitario · Santa Cruz</Text>
      </View>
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
  header: {
    position: "absolute",
    top: 56,
    left: 16,
    right: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    backgroundColor: "rgba(15, 23, 42, 0.82)",
  },
  eyebrow: {
    color: "#38bdf8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: {
    color: "#f8fafc",
    fontSize: 24,
    fontWeight: "700",
  },
  subtitle: {
    color: "#94a3b8",
    fontSize: 13,
    marginTop: 2,
  },
});
