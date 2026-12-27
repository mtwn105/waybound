// Refresh worldwide city and coastline resources at development/build time.
import { writeFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Error(r.statusText);
  return r;
}
async function cities() {
  const z = Buffer.from(
    await (
      await get("https://download.geonames.org/export/dump/cities15000.zip")
    ).arrayBuffer(),
  );
  const start = 30 + z.readUInt16LE(26) + z.readUInt16LE(28);
  const data = inflateRawSync(z.subarray(start))
    .toString()
    .trim()
    .split("\n")
    .map((line) => {
      const f = line.split("\t");
      return { name: f[1], lat: +f[4], lon: +f[5], cc: f[8], pop: +f[14] };
    })
    .filter((c) => c.name && c.cc && Number.isFinite(c.lat + c.lon));
  if (data.length < 10000) throw Error("Incomplete city file");
  await writeFile("public/cities.json", JSON.stringify(data));
}
async function land() {
  const data = await (
    await get(
      "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson",
    )
  ).json();
  const rings = data.features.flatMap(({ geometry: g }) =>
    g.type === "Polygon" ? g.coordinates : g.coordinates.flat(),
  );
  if (!rings.length) throw Error("Missing coastline");
  await writeFile("public/land.json", JSON.stringify(rings));
}
await Promise.all(
  [cities(), land()].map((task) =>
    task.catch((e) => console.warn("Using bundled geography:", e.message)),
  ),
);
