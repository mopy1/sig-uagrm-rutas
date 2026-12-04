"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import {
  HOME_VIEW,
  MAX_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
  POI_TYPE_COLORS,
} from "@/features/map/config";
import { buildBaseMapStyle } from "@/features/map/lib/build-style";
import type { CampusDataset, PoiFeature } from "@/types/campus";

interface UseFieldMiniMapParams {
  containerRef: React.RefObject<HTMLDivElement | null>;
  dataset: CampusDataset;
  coordinates: [number, number];
  selectedPoiId: string | null;
  allowPickPoi: boolean;
  onMovePin: (coords: [number, number]) => void;
  onSelectPoi: (poi: PoiFeature) => void;
}

export function useFieldMiniMap({
  containerRef,
  dataset,
  coordinates,
  selectedPoiId,
  allowPickPoi,
  onMovePin,
  onSelectPoi,
}: UseFieldMiniMapParams) {
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const readyRef = useRef(false);
  const latestRef = useRef({
    dataset,
    selectedPoiId,
    allowPickPoi,
    onMovePin,
    onSelectPoi,
  });

  useEffect(() => {
    latestRef.current = {
      dataset,
      selectedPoiId,
      allowPickPoi,
      onMovePin,
      onSelectPoi,
    };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    maplibregl.setWorkerUrl("/maplibre-gl-worker.js");

    const map = new maplibregl.Map({
      container,
      style: buildBaseMapStyle("light"),
      center: coordinates,
      zoom: 16.8,
      pitch: 0,
      bearing: HOME_VIEW.bearing,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      maxBounds: MAX_BOUNDS,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    const marker = new maplibregl.Marker({
      color: "#1d4ed8",
      draggable: true,
    })
      .setLngLat(coordinates)
      .addTo(map);
    markerRef.current = marker;

    marker.on("dragend", () => {
      const pos = marker.getLngLat();
      latestRef.current.onMovePin([pos.lng, pos.lat]);
    });

    map.on("load", () => {
      const cur = latestRef.current;
      map.addSource("campo-edificios", {
        type: "geojson",
        data: cur.dataset.edificios,
      });
      map.addSource("campo-puntos", {
        type: "geojson",
        data: cur.dataset.puntos,
      });

      map.addLayer({
        id: "campo-edificios-fill",
        type: "fill",
        source: "campo-edificios",
        paint: {
          "fill-color": "#3b6fd8",
          "fill-opacity": 0.25,
        },
      });
      map.addLayer({
        id: "campo-edificios-line",
        type: "line",
        source: "campo-edificios",
        paint: {
          "line-color": "#1e3a8a",
          "line-opacity": 0.45,
          "line-width": 1,
        },
      });
      map.addLayer({
        id: "campo-puntos-selected",
        type: "circle",
        source: "campo-puntos",
        filter: ["==", ["get", "id"], cur.selectedPoiId ?? ""],
        paint: {
          "circle-radius": 11,
          "circle-color": "rgba(14, 165, 233, 0.22)",
          "circle-stroke-color": "#0284c7",
          "circle-stroke-width": 2.5,
        },
      });
      map.addLayer({
        id: "campo-puntos-circle",
        type: "circle",
        source: "campo-puntos",
        paint: {
          "circle-radius": 6.5,
          "circle-color": [
            "match",
            ["get", "tipo"],
            "EXTINTOR",
            POI_TYPE_COLORS.EXTINTOR,
            "CENTRO_MEDICO",
            POI_TYPE_COLORS.CENTRO_MEDICO,
            "BOTIQUIN",
            POI_TYPE_COLORS.BOTIQUIN,
            "SALIDA_EMERGENCIA",
            POI_TYPE_COLORS.SALIDA_EMERGENCIA,
            "ENTRADA",
            POI_TYPE_COLORS.ENTRADA,
            "#1d4ed8",
          ],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1.8,
        },
      });

      map.on("mouseenter", "campo-puntos-circle", () => {
        if (latestRef.current.allowPickPoi) {
          map.getCanvas().style.cursor = "pointer";
        }
      });
      map.on("mouseleave", "campo-puntos-circle", () => {
        map.getCanvas().style.cursor = "";
      });

      readyRef.current = true;
    });

    map.on("click", (ev) => {
      const cur = latestRef.current;
      if (cur.allowPickPoi && map.getLayer("campo-puntos-circle")) {
        const hits = map.queryRenderedFeatures(ev.point, {
          layers: ["campo-puntos-circle"],
        });
        if (hits.length > 0) {
          const poiId = String(hits[0].properties?.id ?? "");
          const poi = cur.dataset.puntos.features.find(
            (f) => f.properties.id === poiId
          );
          if (poi) {
            cur.onSelectPoi(poi);
            return;
          }
        }
      }
      cur.onMovePin([ev.lngLat.lng, ev.lngLat.lat]);
    });

    return () => {
      marker.remove();
      map.remove();
      mapRef.current = null;
      readyRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef]);

  useEffect(() => {
    markerRef.current?.setLngLat(coordinates);
    mapRef.current?.easeTo({ center: coordinates, duration: 350 });
  }, [coordinates]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const bSrc = map.getSource("campo-edificios") as
      | maplibregl.GeoJSONSource
      | undefined;
    const pSrc = map.getSource("campo-puntos") as
      | maplibregl.GeoJSONSource
      | undefined;
    bSrc?.setData(dataset.edificios);
    pSrc?.setData(dataset.puntos);
    if (map.getLayer("campo-puntos-selected")) {
      map.setFilter("campo-puntos-selected", [
        "==",
        ["get", "id"],
        selectedPoiId ?? "",
      ]);
    }
    if (!allowPickPoi) {
      map.getCanvas().style.cursor = "";
    }
  }, [dataset, selectedPoiId, allowPickPoi]);
}
