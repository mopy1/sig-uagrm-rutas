const upstreamTransformer = require("@expo/metro-config/babel-transformer");

/**
 * Metro solo interpreta como JSON los archivos con extensión .json. Este
 * transformer envuelve los .geojson como un módulo CommonJS para que
 * `require("./capa.geojson")` devuelva el objeto GeoJSON ya parseado.
 */
module.exports.transform = function transform(params) {
  if (params.filename.endsWith(".geojson")) {
    const json = params.src.replace(/^\uFEFF/, "");
    return upstreamTransformer.transform({
      ...params,
      src: `module.exports = ${json};`,
    });
  }

  return upstreamTransformer.transform(params);
};
