import { centerOfMass } from "@turf/turf";
import type { FeatureCollection, Point } from "geojson";
import type * as maplibregl from "maplibre-gl";
import {
  MAP_THEME_PALETTES,
  POI_TYPE_COLORS,
} from "@/features/map/config";
import type {
  ActiveGuidanceState,
  BuildingsFeatureCollection,
  CampusDataset,
  LayerVisibility,
  MapThemeMode,
  RouteResult,
  SelectedFeature,
  SpatialQueryHighlight,
} from "@/types/campus";

export const MAP_LAYER_IDS = {
  buildings3d: "edificios-3d",
  buildingsFootprint: "edificios-footprint",
  buildingsLabels: "edificios-labels",
  poisCircle: "puntos-circle",
  poisHighlight: "puntos-route-ring",
  pathsLine: "senderos-line",
  pathsCasing: "senderos-casing",
  areasFill: "areas-fill",
  areasOutline: "areas-outline",
  bufferFill: "spatial-buffer-fill",
  bufferLine: "spatial-buffer-line",
} as const;

const EMPTY_FC: FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

function createBuildingLabelsGeoJson(
  edificios: BuildingsFeatureCollection
): FeatureCollection<Point, { id: string; label: string; codigo: string }> {
  return {
    type: "FeatureCollection",
    features: edificios.features
      .filter((f) => !f.properties.sin_nombre_osm && f.properties.nombre)
      .map((f) => {
        const c = centerOfMass(f);
        return {
          type: "Feature",
          properties: {
            id: f.properties.id,
            label: f.properties.nombre,
            codigo: f.properties.codigo,
          },
          geometry: c.geometry,
        };
      }),
  };
}

export function attachCampusSourcesAndLayers(
  map: maplibregl.Map,
  dataset: CampusDataset,
  theme: MapThemeMode,
  is3D: boolean
): void {
  const palette = MAP_THEME_PALETTES[theme];

  map.addSource("areas", { type: "geojson", data: dataset.areas });
  map.addSource("senderos", { type: "geojson", data: dataset.senderos });
  map.addSource("perimetro", { type: "geojson", data: dataset.perimetro });
  map.addSource("spatial-buffer", { type: "geojson", data: EMPTY_FC });
  map.addSource("edificios", { type: "geojson", data: dataset.edificios });
  map.addSource("edificios-labels-src", {
    type: "geojson",
    data: createBuildingLabelsGeoJson(dataset.edificios),
  });
  map.addSource("route-connectors", { type: "geojson", data: EMPTY_FC });
  map.addSource("route-main", { type: "geojson", data: EMPTY_FC });
  map.addSource("puntos", { type: "geojson", data: dataset.puntos });
  map.addSource("guidance-user", { type: "geojson", data: EMPTY_FC });

  // 1. Áreas verdes y deportivas
  map.addLayer({
    id: MAP_LAYER_IDS.areasFill,
    type: "fill",
    source: "areas",
    paint: {
      "fill-color": [
        "match",
        ["get", "tipo"],
        "parque",
        palette.areaParque,
        "cancha",
        palette.areaCancha,
        palette.areaExplanada,
      ],
      "fill-opacity": theme === "satellite" ? 0.3 : 0.42,
    },
  });

  map.addLayer({
    id: MAP_LAYER_IDS.areasOutline,
    type: "line",
    source: "areas",
    paint: {
      "line-color": "#059669",
      "line-width": 1,
      "line-opacity": 0.45,
    },
  });

  // 2. Red de senderos peatonales y gradas
  map.addLayer({
    id: MAP_LAYER_IDS.pathsCasing,
    type: "line",
    source: "senderos",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": theme === "light" ? "#ffffff" : "#0f172a",
      "line-width": ["interpolate", ["linear"], ["zoom"], 15, 2.2, 18, 4.5],
      "line-opacity": 0.65,
    },
  });

  map.addLayer({
    id: MAP_LAYER_IDS.pathsLine,
    type: "line",
    source: "senderos",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": [
        "case",
        ["==", ["get", "accesible"], false],
        palette.pathStairs,
        palette.pathAccessible,
      ],
      "line-width": ["interpolate", ["linear"], ["zoom"], 15, 1.3, 18, 2.8],
      "line-dasharray": [
        "case",
        ["==", ["get", "accesible"], false],
        ["literal", [1.5, 1.5]],
        ["literal", [1, 0]],
      ],
      "line-opacity": 0.85,
    },
  });

  // 3. Perímetro y máscara exterior
  map.addLayer({
    id: "perimetro-mask",
    type: "fill",
    source: "perimetro",
    filter: ["==", ["get", "kind"], "exterior_mask"],
    paint: {
      "fill-color": palette.maskFill,
      "fill-opacity": palette.maskOpacity,
    },
  });

  map.addLayer({
    id: "perimetro-line",
    type: "line",
    source: "perimetro",
    filter: ["==", ["get", "kind"], "campus_boundary"],
    paint: {
      "line-color": palette.boundaryLine,
      "line-width": 2.4,
      "line-dasharray": [4, 2.5],
      "line-opacity": 0.9,
    },
  });

  // 4. Buffer espacial (Consultas SIG)
  map.addLayer({
    id: MAP_LAYER_IDS.bufferFill,
    type: "fill",
    source: "spatial-buffer",
    paint: {
      "fill-color": "#0284c7",
      "fill-opacity": 0.16,
    },
  });

  map.addLayer({
    id: MAP_LAYER_IDS.bufferLine,
    type: "line",
    source: "spatial-buffer",
    paint: {
      "line-color": "#0284c7",
      "line-width": 2,
      "line-dasharray": [3, 2],
    },
  });

  // 5. Edificios (base 2D + extrusión 3D)
  map.addLayer({
    id: MAP_LAYER_IDS.buildingsFootprint,
    type: "line",
    source: "edificios",
    paint: {
      "line-color": theme === "light" ? "#1e3a8a" : "#93c5fd",
      "line-width": 1,
      "line-opacity": 0.35,
    },
  });

  map.addLayer({
    id: MAP_LAYER_IDS.buildings3d,
    type: "fill-extrusion",
    source: "edificios",
    paint: {
      "fill-extrusion-color": [
        "match",
        ["get", "categoria"],
        "facultad",
        palette.buildingByCategory.facultad,
        "modulo",
        palette.buildingByCategory.modulo,
        "administrativo",
        palette.buildingByCategory.administrativo,
        "deportivo",
        palette.buildingByCategory.deportivo,
        palette.buildingByCategory.servicio,
      ],
      "fill-extrusion-height": is3D ? ["coalesce", ["get", "altura_m"], 4] : 0.6,
      "fill-extrusion-base": 0,
      "fill-extrusion-opacity": palette.buildingOpacity,
      "fill-extrusion-vertical-gradient": true,
    },
  });

  // 6. Ruta activa y conectores
  map.addLayer({
    id: "route-connectors-line",
    type: "line",
    source: "route-connectors",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": "#1d4ed8",
      "line-width": 3,
      "line-dasharray": [1.5, 2],
      "line-opacity": 0.85,
    },
  });

  map.addLayer({
    id: "route-halo",
    type: "line",
    source: "route-main",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": "#ffffff",
      "line-width": ["interpolate", ["linear"], ["zoom"], 15, 7, 18, 11],
      "line-opacity": 0.92,
    },
  });

  map.addLayer({
    id: "route-line",
    type: "line",
    source: "route-main",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": "#1d4ed8",
      "line-width": ["interpolate", ["linear"], ["zoom"], 15, 4, 18, 6.5],
      "line-opacity": 0.98,
    },
  });

  // 7. Etiquetas limpias de edificios (zoom >= 16.3)
  map.addLayer({
    id: MAP_LAYER_IDS.buildingsLabels,
    type: "symbol",
    source: "edificios-labels-src",
    minzoom: 16.3,
    layout: {
      "text-field": ["get", "label"],
      "text-font": ["Noto Sans Regular"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 16.3, 10.5, 18.5, 13],
      "text-max-width": 9,
      "text-anchor": "center",
      "text-allow-overlap": false,
      "text-padding": 4,
    },
    paint: {
      "text-color": palette.labelText,
      "text-halo-color": palette.labelHalo,
      "text-halo-width": 1.6,
    },
  });

  // 8. Puntos de interés y seguridad
  map.addLayer({
    id: MAP_LAYER_IDS.poisHighlight,
    type: "circle",
    source: "puntos",
    filter: ["in", ["get", "id"], ["literal", []]],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 15, 11, 18, 16],
      "circle-color": "#1d4ed8",
      "circle-opacity": 0.24,
      "circle-stroke-color": "#1d4ed8",
      "circle-stroke-width": 2,
    },
  });

  map.addLayer({
    id: MAP_LAYER_IDS.poisCircle,
    type: "circle",
    source: "puntos",
    paint: {
      "circle-radius": [
        "interpolate",
        ["linear"],
        ["zoom"],
        15,
        ["match", ["get", "tipo"], ["EXTINTOR", "CENTRO_MEDICO"], 6.2, 5],
        18,
        ["match", ["get", "tipo"], ["EXTINTOR", "CENTRO_MEDICO"], 9.5, 7.5],
      ],
      "circle-color": [
        "match",
        ["get", "tipo"],
        "EXTINTOR",
        POI_TYPE_COLORS.EXTINTOR,
        "CENTRO_MEDICO",
        POI_TYPE_COLORS.CENTRO_MEDICO,
        "BOTIQUIN",
        POI_TYPE_COLORS.BOTIQUIN,
        "ENTRADA",
        POI_TYPE_COLORS.ENTRADA,
        "SALIDA_EMERGENCIA",
        POI_TYPE_COLORS.SALIDA_EMERGENCIA,
        "#1d4ed8",
      ],
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": 2,
      "circle-opacity": 0.96,
    },
  });

  // 9. Posición GPS / Guía en vivo
  map.addLayer({
    id: "guidance-user-halo",
    type: "circle",
    source: "guidance-user",
    paint: {
      "circle-radius": 15,
      "circle-color": [
        "case",
        ["==", ["get", "deviated"], true],
        "#dc2626",
        "#1d4ed8",
      ],
      "circle-opacity": 0.26,
    },
  });

  map.addLayer({
    id: "guidance-user-dot",
    type: "circle",
    source: "guidance-user",
    paint: {
      "circle-radius": 7,
      "circle-color": [
        "case",
        ["==", ["get", "deviated"], true],
        "#dc2626",
        "#1d4ed8",
      ],
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": 2.5,
    },
  });
}

export function syncMapDynamicState(
  map: maplibregl.Map,
  params: {
    dataset: CampusDataset;
    theme: MapThemeMode;
    is3D: boolean;
    visibility: LayerVisibility;
    route: RouteResult | null;
    selectedFeature: SelectedFeature | null;
    spatialHighlight: SpatialQueryHighlight | null;
    guidance: ActiveGuidanceState;
  }
): void {
  const {
    dataset,
    theme,
    is3D,
    visibility,
    route,
    selectedFeature,
    spatialHighlight,
    guidance,
  } = params;

  const palette = MAP_THEME_PALETTES[theme];

  const setGeoSource = (id: string, data: GeoJSON.GeoJSON) => {
    const src = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(data);
  };

  setGeoSource("edificios", dataset.edificios);
  setGeoSource(
    "edificios-labels-src",
    createBuildingLabelsGeoJson(dataset.edificios)
  );
  setGeoSource("puntos", dataset.puntos);
  setGeoSource("route-main", route?.found ? route.routeGeoJson : EMPTY_FC);
  setGeoSource(
    "route-connectors",
    route?.found ? route.connectorGeoJson : EMPTY_FC
  );
  setGeoSource(
    "spatial-buffer",
    spatialHighlight?.bufferGeoJson ?? EMPTY_FC
  );

  const userGeoJson: FeatureCollection<Point> = guidance.userPosition
    ? {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { deviated: guidance.isDeviated },
            geometry: {
              type: "Point",
              coordinates: guidance.userPosition,
            },
          },
        ],
      }
    : { type: "FeatureCollection", features: [] };
  setGeoSource("guidance-user", userGeoJson);

  // Visibilidad por capa
  const toggleLayer = (id: string, visible: boolean) => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
    }
  };

  toggleLayer(MAP_LAYER_IDS.buildings3d, visibility.edificios);
  toggleLayer(MAP_LAYER_IDS.buildingsFootprint, visibility.edificios);
  toggleLayer(MAP_LAYER_IDS.buildingsLabels, visibility.edificios);
  toggleLayer(MAP_LAYER_IDS.pathsLine, visibility.senderos);
  toggleLayer(MAP_LAYER_IDS.pathsCasing, visibility.senderos);
  toggleLayer(MAP_LAYER_IDS.areasFill, visibility.areas);
  toggleLayer(MAP_LAYER_IDS.areasOutline, visibility.areas);

  // Filtro de categorías visibles de POIs
  const activePoiCats: string[] = [];
  if (visibility.seguridad) activePoiCats.push("seguridad");
  if (visibility.salud) activePoiCats.push("salud");
  if (visibility.acceso) activePoiCats.push("acceso");

  if (map.getLayer(MAP_LAYER_IDS.poisCircle)) {
    map.setFilter(MAP_LAYER_IDS.poisCircle, [
      "in",
      ["get", "categoria"],
      ["literal", activePoiCats],
    ]);
  }

  // POIs resaltados (sobre ruta activa, consulta espacial o POI seleccionado)
  const highlightedPoiIds = new Set<string>();
  if (route?.found) {
    for (const sp of route.safetyPoints) highlightedPoiIds.add(sp.poi.properties.id);
  }
  if (spatialHighlight?.poiIds.length) {
    for (const id of spatialHighlight.poiIds) highlightedPoiIds.add(id);
  }
  if (selectedFeature?.kind === "poi") {
    highlightedPoiIds.add(selectedFeature.feature.properties.id);
  }

  if (map.getLayer(MAP_LAYER_IDS.poisHighlight)) {
    map.setFilter(MAP_LAYER_IDS.poisHighlight, [
      "all",
      ["in", ["get", "categoria"], ["literal", activePoiCats]],
      ["in", ["get", "id"], ["literal", Array.from(highlightedPoiIds)]],
    ]);
  }

  // Altura 3D vs 2D + resaltado de edificio seleccionado o de consulta espacial
  if (map.getLayer(MAP_LAYER_IDS.buildings3d)) {
    map.setPaintProperty(
      MAP_LAYER_IDS.buildings3d,
      "fill-extrusion-height",
      is3D ? ["coalesce", ["get", "altura_m"], 4] : 0.6
    );

    const selectedBuildingId =
      selectedFeature?.kind === "building"
        ? selectedFeature.feature.properties.id
        : "";
    const queryBuildingIds = spatialHighlight?.buildingIds ?? [];

    map.setPaintProperty(MAP_LAYER_IDS.buildings3d, "fill-extrusion-color", [
      "case",
      ["==", ["get", "id"], selectedBuildingId],
      palette.buildingSelected,
      ["in", ["get", "id"], ["literal", queryBuildingIds]],
      palette.buildingHighlight,
      [
        "match",
        ["get", "categoria"],
        "facultad",
        palette.buildingByCategory.facultad,
        "modulo",
        palette.buildingByCategory.modulo,
        "administrativo",
        palette.buildingByCategory.administrativo,
        "deportivo",
        palette.buildingByCategory.deportivo,
        palette.buildingByCategory.servicio,
      ],
    ]);
  }

  // Resaltado de consulta de accesibilidad en senderos
  if (map.getLayer(MAP_LAYER_IDS.pathsLine)) {
    const mode = spatialHighlight?.pathMode;
    if (mode === "stairs") {
      map.setPaintProperty(MAP_LAYER_IDS.pathsLine, "line-opacity", [
        "case",
        ["==", ["get", "accesible"], false],
        1,
        0.18,
      ]);
      map.setPaintProperty(MAP_LAYER_IDS.pathsLine, "line-width", [
        "case",
        ["==", ["get", "accesible"], false],
        4.2,
        1.5,
      ]);
    } else if (mode === "accessible") {
      map.setPaintProperty(MAP_LAYER_IDS.pathsLine, "line-opacity", [
        "case",
        ["==", ["get", "accesible"], false],
        0.15,
        0.95,
      ]);
      map.setPaintProperty(MAP_LAYER_IDS.pathsLine, "line-width", [
        "case",
        ["==", ["get", "accesible"], false],
        1.4,
        3.2,
      ]);
    } else {
      map.setPaintProperty(MAP_LAYER_IDS.pathsLine, "line-opacity", 0.85);
      map.setPaintProperty(MAP_LAYER_IDS.pathsLine, "line-width", [
        "interpolate",
        ["linear"],
        ["zoom"],
        15,
        1.3,
        18,
        2.8,
      ]);
    }
  }
}
