import { themes, type Theme } from "./themes";
import { ease } from "./camera.ts";

const rad = Math.PI / 180;
// Nearby streets and coastlines use the same orthographic projection as the globe.
export async function loadDetail() {
  const data = new Int16Array(
    await (await fetch("/map-lines.bin")).arrayBuffer(),
  );
  const bands = new Map<number, number[]>();
  // Cache bounds in the same angular units as the packed coordinates.
  const bounds = new Int16Array(data.length);
  // Bucket path starts by 5-degree cells. Each path stays within 4 degrees of its start.
  for (let i = 0; i < data.length; i += 2 + 2 * data[i + 1]) {
    const key =
      Math.floor(data[i + 2] / 900) + 72 * Math.floor(data[i + 3] / 1800);
    let west = 32767,
      east = -32768,
      south = 32767,
      north = -32768;
    for (let j = i + 2; j < i + 2 + 2 * data[i + 1]; j += 2) {
      west = Math.min(west, data[j]);
      east = Math.max(east, data[j]);
      south = Math.min(south, data[j + 1]);
      north = Math.max(north, data[j + 1]);
    }
    bounds.set([west, east, south, north], i);
    if (!bands.has(key)) bands.set(key, []);
    bands.get(key)!.push(i);
  }

  const sin = Float32Array.from({ length: 65536 }, (_, i) =>
    Math.sin(((i - 32768) * rad) / 360),
  );
  const cos = Float32Array.from({ length: 65536 }, (_, i) =>
    Math.cos(((i - 32768) * rad) / 360),
  );
  function detail(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    r: number,
    x0: number,
    y0: number,
    lon: number,
    lat: number,
    s: number,
    theme: Theme,
    preview = false,
  ) {
    const opacity = ease((r / Math.min(w, h) - 1.5) / 3.5);
    if (!opacity) return;
    ctx.save();
    ctx.globalAlpha = opacity;
    const { ink, ocean, light, land } = themes[theme];
    const styles = [ink + "44", light ? ocean : land, ink + "66", ink + "88"];
    const sn = Math.sin(lat),
      cs = Math.cos(lat);
    const range =
      Math.asin(Math.min(1, Math.hypot(w / 2, Math.max(y0, h - y0)) / r)) / rad;
    const latitude = lat / rad,
      longitude = lon / rad;
    const maxLat = Math.max(
      Math.abs(latitude - range),
      Math.abs(latitude + range),
    );
    const span =
      maxLat >= 89 ? 180 : Math.min(180, range / Math.cos(maxLat * rad) + 5);
    const west = (longitude - span) * 180,
      east = (longitude + span) * 180;
    const south = (latitude - range) * 360,
      north = (latitude + range) * 360;
    const sl = Math.sin(lon),
      cl = Math.cos(lon);
    const paths = styles.map(() => new Path2D());
    const seen = new Set<number>();
    for (
      let j = Math.floor((latitude - range - 5) / 5);
      j <= Math.floor((latitude + range + 5) / 5);
      j++
    ) {
      for (
        let k = Math.floor((longitude - span) / 5);
        k <= Math.floor((longitude + span) / 5);
        k++
      ) {
        const key = ((k + 108) % 72) - 36 + j * 72;
        if (seen.has(key)) continue;
        seen.add(key);
        const indices = bands.get(key);
        if (!indices) continue;
        for (const i of indices) {
          if (bounds[i + 2] > north || bounds[i + 3] < south) continue;
          const wrap =
            Math.round((longitude - data[i + 2] / 180) / 360) * 64800;
          if (bounds[i] + wrap > east || bounds[i + 1] + wrap < west) continue;
          // Cull only shapes smaller than a single physical pixel.
          if (
            preview &&
            (Math.max(
              2 * (bounds[i + 1] - bounds[i]),
              bounds[i + 3] - bounds[i + 2],
            ) *
              rad *
              r) /
              360 <
              0.5
          )
            continue;
          const path = paths[data[i]],
            end = i + 2 + 2 * data[i + 1];
          let start = true,
            px = 0,
            py = 0;
          for (let pos = i + 2; pos < end; pos += 2) {
            const u = data[pos] * 2 + 32768,
              v = data[pos + 1] + 32768;
            const ca = cos[v],
              sa = sin[v];
            const z = ca * (cos[u] * cl + sin[u] * sl);
            if (z * cs + sa * sn < 0) {
              start = true;
              continue;
            }
            const x = x0 + r * ca * (sin[u] * cl - cos[u] * sl),
              y = y0 - r * (sa * cs - z * sn);
            if (
              preview &&
              !start &&
              pos + 2 < end &&
              Math.abs(x - px) + Math.abs(y - py) < 0.46
            )
              continue;
            px = x;
            py = y;
            if (start) path.moveTo(x, y);
            else path.lineTo(x, y);
            start = false;
          }
        }
      }
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    paths.forEach((path, i) => {
      ctx.strokeStyle = styles[i];
      ctx.lineWidth = (i === 0 ? 0.65 : i === 3 ? 1.1 : 0.84) * s;
      if (i === 2) ctx.setLineDash([4 * s, 3 * s]);
      ctx.stroke(path);
      ctx.setLineDash([]);
    });
    ctx.restore();
  }
  return { detail, data };
}
