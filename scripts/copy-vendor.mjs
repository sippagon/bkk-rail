// MapLibre v6 loads its web worker relative to its own module URL, which the bundler does not emit.
// Copy the worker from node_modules into public/vendor (same version as the installed package).
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/vendor", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/vendor/maplibre-gl-worker.mjs");
console.log("copy-vendor: maplibre-gl-worker.mjs");
