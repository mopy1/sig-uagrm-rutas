import type { FeatureCollection } from "geojson";
import type {
  BuildingsFeatureCollection,
  PathsFeatureCollection,
  PoisFeatureCollection,
} from "@sig-uagrm/core";

// require() estáticos para que Metro empaquete cada capa en el build.
// Los tipos del campus viven en @sig-uagrm/core y describen 1:1 el GeoJSON real.
const areas = require("./areas_verdes.geojson") as FeatureCollection;
const edificios = require("./edificios.geojson") as BuildingsFeatureCollection;
const perimetro = require("./perimetro_campus.geojson") as FeatureCollection;
const puntosInteres = require("./puntos_interes.geojson") as PoisFeatureCollection;
const senderos = require("./senderos.geojson") as PathsFeatureCollection;

export { areas, edificios, perimetro, puntosInteres, senderos };
