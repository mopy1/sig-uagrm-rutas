const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const packagesRoot = path.resolve(projectRoot, "..", "packages");

const config = getDefaultConfig(projectRoot);

// Permite consumir el paquete compartido @sig-uagrm/core (link local).
config.watchFolders = [packagesRoot];

// Trata los .geojson como módulos para que require() devuelva el objeto parseado.
config.resolver.sourceExts = [...config.resolver.sourceExts, "geojson"];
config.transformer.babelTransformerPath = require.resolve(
  "./metro.geojson-transformer.js",
);

module.exports = config;
