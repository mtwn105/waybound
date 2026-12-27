// Convert Natural Earth 1:10m lines into short, independently cullable paths.
// Usage: node scripts/map-lines.mjs <folder containing ne_10m_*.geojson>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const layers = [
  "roads",
  "rivers_lake_centerlines",
  "admin_1_states_provinces_lines",
  "coastline",
];
const chunks = [];
for (const [layer, name] of layers.entries()) {
  const data = JSON.parse(
    readFileSync(join(process.argv[2], "ne_10m_" + name + ".geojson"), "utf8"),
  );
  for (const { geometry, properties } of data.features) {
    if (!geometry) continue;
    if (layer === 0 && properties.featurecla !== "Road") continue;
    for (const path of geometry.type === "LineString"
      ? [geometry.coordinates]
      : geometry.coordinates) {
      let line = [];
      function emit() {
        if (line.length >= 4)
          chunks.push(new Int16Array([layer, line.length / 2, ...line]));
        line = line.slice(-2);
      }
      for (const [lon, lat] of path) {
        const x = Math.round(lon * 180),
          y = Math.round(lat * 360);
        if (x === line.at(-2) && y === line.at(-1)) continue;
        if (
          line.length >= 128 ||
          Math.abs(x - line[0]) > 720 ||
          Math.abs(y - line[1]) > 1440
        )
          emit();
        line.push(x, y);
      }
      emit();
    }
  }
}
writeFileSync(
  "public/map-lines.bin",
  Buffer.concat(chunks.map((a) => Buffer.from(a.buffer))),
);
