import type { FeatureCollection } from "geojson";

// require() estáticos para que Metro empaquete cada capa en el build.
const areas = require("./areas_verdes.geojson") as FeatureCollection;
const edificios = require("./edificios.geojson") as FeatureCollection;
const perimetro = require("./perimetro_campus.geojson") as FeatureCollection;
const puntosInteres = require("./puntos_interes.geojson") as FeatureCollection;
const senderos = require("./senderos.geojson") as FeatureCollection;

export { areas, edificios, perimetro, puntosInteres, senderos };
