import type { StyleSpecification } from "@maplibre/maplibre-react-native";

/**
 * Color de fondo del campus. Al no depender de un estilo remoto evitamos el
 * lila por defecto de demotiles y logramos que nuestras capas resalten.
 */
export const MAP_BACKGROUND_COLOR = "#0f172a";

/**
 * Estilo local mínimo: solo un fondo sólido. Las capas de áreas, edificios,
 * senderos y puntos de interés se añaden como fuentes GeoJSON en la pantalla.
 */
export const MAP_STYLE: StyleSpecification = {
  version: 8,
  name: "SIG UAGRM — Campus oscuro",
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: {
        "background-color": MAP_BACKGROUND_COLOR,
      },
    },
  ],
};
