import type { StyleSpecification } from "maplibre-gl";
import { MAP_THEME_PALETTES } from "@/features/map/config";
import type { MapThemeMode } from "@/types/campus";

export function buildBaseMapStyle(theme: MapThemeMode): StyleSpecification {
  const palette = MAP_THEME_PALETTES[theme];

  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    light: {
      anchor: "viewport",
      color: "#ffffff",
      intensity: theme === "dark" ? 0.35 : 0.45,
      position: [1.25, 190, 42],
    },
    sources: {
      "campus-basemap": {
        type: "raster",
        tiles: palette.tileUrls,
        tileSize: 256,
        attribution: palette.attribution,
        maxzoom: palette.tileMaxZoom,
      },
    },
    layers: [
      {
        id: "campus-bg",
        type: "background",
        paint: {
          "background-color": palette.background,
        },
      },
      {
        id: "campus-basemap-layer",
        type: "raster",
        source: "campus-basemap",
        paint: {
          "raster-opacity": theme === "satellite" ? 0.96 : 0.9,
          "raster-saturation": theme === "light" ? -0.15 : 0,
        },
      },
    ],
  };
}
