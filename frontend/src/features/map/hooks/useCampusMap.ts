"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import {
  HOME_VIEW,
  MAX_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
} from "@/features/map/config";
import { buildBaseMapStyle } from "@/features/map/lib/build-style";
import {
  attachCampusSourcesAndLayers,
  MAP_LAYER_IDS,
  syncMapDynamicState,
} from "@/features/map/lib/map-layers";
import type {
  ActiveGuidanceState,
  CampusDataset,
  LayerVisibility,
  MapPickTarget,
  MapThemeMode,
  RouteResult,
  SearchablePlace,
  SelectedFeature,
  SpatialQueryHighlight,
} from "@/types/campus";

export interface CameraTarget {
  coordinates: [number, number];
  zoom?: number;
  nonce: number;
}

export interface UseCampusMapParams {
  containerRef: React.RefObject<HTMLDivElement | null>;
  dataset: CampusDataset;
  theme: MapThemeMode;
  is3D: boolean;
  visibility: LayerVisibility;
  origin: SearchablePlace | null;
  destination: SearchablePlace | null;
  route: RouteResult | null;
  selectedFeature: SelectedFeature | null;
  spatialHighlight: SpatialQueryHighlight | null;
  guidance: ActiveGuidanceState;
  pickTarget: MapPickTarget;
  cameraTarget: CameraTarget | null;
  resetNonce: number;
  onSelectFeature: (feature: SelectedFeature) => void;
  onPickCoordinate: (coords: [number, number]) => void;
}

function createPinElement(label: string, bg: string): HTMLDivElement {
  const el = document.createElement("div");
  el.style.width = "26px";
  el.style.height = "26px";
  el.style.borderRadius = "9999px";
  el.style.background = bg;
  el.style.color = "#ffffff";
  el.style.border = "2.5px solid #ffffff";
  el.style.boxShadow = "0 4px 12px rgba(15, 23, 42, 0.28)";
  el.style.display = "flex";
  el.style.alignItems = "center";
  el.style.justifyContent = "center";
  el.style.fontSize = "11px";
  el.style.fontWeight = "700";
  el.style.fontFamily = "var(--font-jakarta), sans-serif";
  el.textContent = label;
  return el;
}

export function useCampusMap(params: UseCampusMapParams) {
  const {
    containerRef,
    dataset,
    theme,
    is3D,
    visibility,
    origin,
    destination,
    route,
    selectedFeature,
    spatialHighlight,
    guidance,
    pickTarget,
    cameraTarget,
    resetNonce,
    onSelectFeature,
    onPickCoordinate,
  } = params;

  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleReadyRef = useRef(false);
  const loadedThemeRef = useRef<MapThemeMode>(theme);
  const originMarkerRef = useRef<maplibregl.Marker | null>(null);
  const destMarkerRef = useRef<maplibregl.Marker | null>(null);

  const latestRef = useRef({
    dataset,
    theme,
    is3D,
    visibility,
    route,
    selectedFeature,
    spatialHighlight,
    guidance,
    pickTarget,
    onSelectFeature,
    onPickCoordinate,
  });

  latestRef.current = {
    dataset,
    theme,
    is3D,
    visibility,
    route,
    selectedFeature,
    spatialHighlight,
    guidance,
    pickTarget,
    onSelectFeature,
    onPickCoordinate,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    maplibregl.setWorkerUrl("/maplibre-gl-worker.js");

    const map = new maplibregl.Map({
      container,
      style: buildBaseMapStyle(latestRef.current.theme),
      center: HOME_VIEW.center,
      zoom: HOME_VIEW.zoom,
      pitch: HOME_VIEW.pitch,
      bearing: HOME_VIEW.bearing,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      maxBounds: MAX_BOUNDS,
      attributionControl: { compact: true },
    });

    mapRef.current = map;

    const mountCampusLayers = () => {
      if (map.getSource("edificios") || map.getSource("areas")) return;
      const cur = latestRef.current;
      attachCampusSourcesAndLayers(map, cur.dataset, cur.theme, cur.is3D);
      syncMapDynamicState(map, cur);
      styleReadyRef.current = true;
    };

    map.on("load", mountCampusLayers);
    map.on("style.load", mountCampusLayers);

    map.on("click", (ev) => {
      const cur = latestRef.current;
      if (cur.pickTarget) {
        cur.onPickCoordinate([ev.lngLat.lng, ev.lngLat.lat]);
        return;
      }

      const poiHits = map.queryRenderedFeatures(ev.point, {
        layers: [MAP_LAYER_IDS.poisCircle].filter((l) => map.getLayer(l)),
      });
      if (poiHits.length > 0) {
        const hitId = String(poiHits[0].properties?.id ?? "");
        const poi = cur.dataset.puntos.features.find(
          (f) => f.properties.id === hitId
        );
        if (poi) {
          cur.onSelectFeature({ kind: "poi", feature: poi });
          return;
        }
      }

      const bldHits = map.queryRenderedFeatures(ev.point, {
        layers: [MAP_LAYER_IDS.buildings3d].filter((l) => map.getLayer(l)),
      });
      if (bldHits.length > 0) {
        const hitId = String(bldHits[0].properties?.id ?? "");
        const bld = cur.dataset.edificios.features.find(
          (f) => f.properties.id === hitId
        );
        if (bld) {
          cur.onSelectFeature({ kind: "building", feature: bld });
        }
      }
    });

    map.on("mousemove", (ev) => {
      const cur = latestRef.current;
      if (cur.pickTarget) {
        map.getCanvas().style.cursor = "crosshair";
        return;
      }
      const interactiveLayers = [
        MAP_LAYER_IDS.poisCircle,
        MAP_LAYER_IDS.buildings3d,
      ].filter((l) => map.getLayer(l));
      const hits = map.queryRenderedFeatures(ev.point, {
        layers: interactiveLayers,
      });
      map.getCanvas().style.cursor = hits.length > 0 ? "pointer" : "";
    });

    return () => {
      originMarkerRef.current?.remove();
      destMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
      styleReadyRef.current = false;
    };
  }, [containerRef]);

  // Cambio de estilo de mapa (Mapa 3D / Satélite / Oscuro)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || loadedThemeRef.current === theme) return;
    loadedThemeRef.current = theme;
    styleReadyRef.current = false;
    map.setStyle(buildBaseMapStyle(theme));
  }, [theme]);

  // Sincronización de fuentes, capas, visibilidad, ruta y resaltados
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current || !map.getSource("edificios")) return;
    syncMapDynamicState(map, {
      dataset,
      theme,
      is3D,
      visibility,
      route,
      selectedFeature,
      spatialHighlight,
      guidance,
    });
  }, [
    dataset,
    theme,
    is3D,
    visibility,
    route,
    selectedFeature,
    spatialHighlight,
    guidance,
  ]);

  // Transición suave 2D / 3D
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      pitch: is3D ? HOME_VIEW.pitch : 0,
      bearing: is3D ? HOME_VIEW.bearing : 0,
      duration: 450,
    });
  }, [is3D]);

  // Marcadores A / B de Origen y Destino
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    originMarkerRef.current?.remove();
    originMarkerRef.current = null;
    if (origin) {
      originMarkerRef.current = new maplibregl.Marker({
        element: createPinElement("A", "#059669"),
      })
        .setLngLat(origin.coordinates)
        .addTo(map);
    }

    destMarkerRef.current?.remove();
    destMarkerRef.current = null;
    if (destination) {
      destMarkerRef.current = new maplibregl.Marker({
        element: createPinElement("B", "#1d4ed8"),
      })
        .setLngLat(destination.coordinates)
        .addTo(map);
    }
  }, [origin, destination]);

  // Encuadre automático al calcular una ruta
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !route?.found || route.routeCoordinates.length < 2) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const coord of route.routeCoordinates) {
      bounds.extend(coord);
    }
    map.fitBounds(bounds, {
      padding: { top: 80, bottom: 90, left: 410, right: 80 },
      maxZoom: 18,
      duration: 650,
    });
  }, [route]);

  // Vuelo puntual a un edificio o POI
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraTarget) return;
    map.flyTo({
      center: cameraTarget.coordinates,
      zoom: cameraTarget.zoom ?? 18,
      duration: 600,
    });
  }, [cameraTarget]);

  // Restablecer vista del campus
  useEffect(() => {
    const map = mapRef.current;
    if (!map || resetNonce === 0) return;
    map.flyTo({
      center: HOME_VIEW.center,
      zoom: HOME_VIEW.zoom,
      pitch: is3D ? HOME_VIEW.pitch : 0,
      bearing: is3D ? HOME_VIEW.bearing : 0,
      duration: 650,
    });
  }, [resetNonce, is3D]);
}
