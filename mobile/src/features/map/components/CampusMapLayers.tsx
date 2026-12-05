import {
  GeoJSONSource,
  Layer,
  type PressEventWithFeatures,
} from "@maplibre/maplibre-react-native";
import type { NativeSyntheticEvent } from "react-native";

import type {
  LineStringFeatureCollection,
  LngLat,
  PoisFeatureCollection,
} from "@sig-uagrm/core";

import { areas, edificios, senderos } from "../../../../assets/data";

const EMPTY_ROUTE: LineStringFeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

function buildUserFeature(location: LngLat | null): GeoJSON.FeatureCollection {
  if (!location) return { type: "FeatureCollection", features: [] };
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: { type: "Point", coordinates: location },
      },
    ],
  };
}

interface CampusMapLayersProps {
  onBuildingPress: (event: NativeSyntheticEvent<PressEventWithFeatures>) => void;
  onPoiPress: (event: NativeSyntheticEvent<PressEventWithFeatures>) => void;
  routeGeoJson: LineStringFeatureCollection | null;
  userLocation: LngLat | null;
  puntos: PoisFeatureCollection;
}

export function CampusMapLayers({
  onBuildingPress,
  onPoiPress,
  routeGeoJson,
  userLocation,
  puntos,
}: CampusMapLayersProps) {
  return (
    <>
      <GeoJSONSource id="areas" data={areas}>
        <Layer
          id="areas-fill"
          type="fill"
          paint={{ "fill-color": "#22c55e", "fill-opacity": 0.3 }}
        />
      </GeoJSONSource>

      <GeoJSONSource id="edificios" data={edificios} onPress={onBuildingPress}>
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

      <GeoJSONSource id="ruta" data={routeGeoJson ?? EMPTY_ROUTE}>
        <Layer
          id="ruta-line"
          type="line"
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": "#38bdf8", "line-width": 4 }}
        />
      </GeoJSONSource>

      <GeoJSONSource id="mi-ubicacion" data={buildUserFeature(userLocation)}>
        <Layer
          id="mi-ubicacion-circle"
          type="circle"
          paint={{
            "circle-color": "#3b82f6",
            "circle-radius": 8,
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
          }}
        />
      </GeoJSONSource>

      <GeoJSONSource id="puntos-interes" data={puntos} onPress={onPoiPress}>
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
    </>
  );
}
