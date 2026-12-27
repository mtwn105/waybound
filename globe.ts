import { channels, themes, type Theme } from "./themes";
import { loadDetail } from "./detail.ts";
import { Vector3 } from "three";
import { gpuSurface } from "./surface";
import { unit, between, limit, ease, cameraAt, progressAt } from "./camera.ts";
import {
  type City,
  type Trip,
  stats,
  fmt,
  reelDate,
  type DateStyle,
} from "./trips.ts";
const tau = 2 * Math.PI;
const canvas = (w: number, h: number) => {
  let el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el.getContext("2d")!;
};
async function loadImage(url: string) {
  const im = new Image();
  im.src = url;
  await im.decode();
  return im;
}
const car =
  "M-10 3L-8 -5Q-8 -7 -6 -7H6Q8 -7 8 -5L10 3V7H-10ZM-9 0H9M-6 4H-4M4 4H6M-8 7V9M8 7V9";
const train =
  "M-8 -6Q-8 -10 0 -10Q8 -10 8 -6V4Q8 7 5 7H-5Q-8 7 -8 4ZM-8 0H8M-5 4H-4M4 4H5M-4 7L-7 10M4 7L7 10M0 -10V0";
const symbols = {
  Train: train,
  Car: car,
  Bus: "M-8 -9H8V7H-8ZM-8 1H8M-6 4H-4M4 4H6M-6 7V9M6 7V9M-10 -5V0M10 -5V0",
  Motorbike:
    "M-8 1a4 4 0 1 0 .01 0M8 1a4 4 0 1 0 .01 0M8 5L4 -7H1M-8 5L-4 -3H5L0 5Z",
  Other: "M-8 0H8M2 -6L8 0L2 6",
};
export const flags = import.meta.glob<string>(
  "/node_modules/flag-icons/flags/4x3/*.svg",
  { query: "?url", import: "default", eager: true },
);
export const flagUrl = (c: City) =>
  flags["/node_modules/flag-icons/flags/4x3/" + c.cc.toLowerCase() + ".svg"];
const badges = new Map<string, HTMLImageElement>();
export async function loadBadges(trips: Trip[]) {
  await Promise.all(
    [...new Set(trips.flatMap((t) => [flagUrl(t.from), flagUrl(t.to)]))]
      .filter(Boolean)
      .map(async (url) => badges.set(url, await loadImage(url))),
  );
}
export async function globe() {
  const [earth, mask, { detail, data }] = await Promise.all([
    loadImage("/earth-8k.jpg"),
    loadImage("/continents.png"),
    loadDetail(),
  ]);
  const gpu = gpuSurface(earth, mask, data);
  // Reuse a single sky layer. Painting thousands of stars per tick can force
  // the overlay canvas into software rendering.
  const backdrop = canvas(1, 1);
  let skyKey = "";
  const W = 4096,
    H = W / 2;
  const pixels = (() => {
    if (gpu) return new Uint8ClampedArray(0);
    const tex = canvas(W, H);
    tex.drawImage(earth, 0, 0, W, H);
    const raw = tex.getImageData(0, 0, W, H).data;
    tex.drawImage(mask, 0, 0, W, H);
    const land = tex.getImageData(0, 0, W, H).data;
    for (let i = 0; i < raw.length; i += 4) raw[i + 3] = land[i];
    return raw;
  })();
  let seed = 52;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const sky = Array.from({ length: 1800 }, () => [rand(), rand(), rand()]);
  let surface = canvas(1, 1),
    key = "";
  // Sample a rotating sphere in camera space, including on devices without WebGL.
  function sphere(
    size: number,
    lat: number,
    lon: number,
    scale: number,
    theme: Theme,
  ) {
    const k = [size, lat, lon, scale, theme].join(":");
    if (key === k) return surface.canvas;
    key = k;
    if (surface.canvas.width !== size) surface = canvas(size, size);
    const sea = channels(themes[theme].ocean),
      land = channels(themes[theme].land);
    const frame = surface.createImageData(size, size),
      dst = frame.data;
    const sn = Math.sin(lat),
      cs = Math.cos(lat);
    for (let j = 0; j < size; j++) {
      const y = (1 - (2 * j + 1) / size) * scale,
        xx = 1 - y * y;
      for (let i = 0; i < size; i++) {
        const x = ((2 * i + 1) / size - 1) * scale,
          z2 = xx - x * x;
        if (z2 < 0) continue;
        const z = Math.sqrt(z2);
        const u =
          (((Math.atan2(x, z * cs - y * sn) + lon) / tau + 1.5) * W) & (W - 1);
        const v = Math.min(
          H - 1,
          Math.floor((0.5 - Math.asin(y * cs + z * sn) / Math.PI) * H),
        );
        const src = (u + v * W) * 4,
          d = (j * size + i) * 4;
        const a = 1 - z,
          b = a * a,
          c = b * b;
        const mask = pixels[src + 3] / 255;
        const relief =
          (pixels[src + 1] - 17 - 31 * mask) * (0.42 + 0.68 * mask);
        const light = 0.98 + 0.08 * y - 0.05 * x - 0.52 * b;
        const glow = (c * 0.7 + b * 0.21 + c * c * c) * (0.74 + 0.4 * y) * 0.5;
        for (let channel = 0; channel < 3; channel++) {
          dst[d + channel] =
            ((1 - mask) * sea[channel] + mask * land[channel] + relief) *
              light +
            glow * sea[channel];
        }
        dst[d + 3] = 255;
      }
    }
    surface.putImageData(frame, 0, 0);
    return surface.canvas;
  }
  return function draw(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    trips: Trip[],
    time: number,
    zoom = 1,
    dx = 0,
    dy = 0,
    video = false,
    theme: Theme = "dark",
    dateStyle: DateStyle = "full",
  ) {
    ctx.save();
    const { light, ink, sky: background, accent: mint, ocean } = themes[theme];
    const live = !video && !!gpu && ctx.canvas.isConnected;
    const density = ctx.getTransform().a;
    const skyId = [w, h, density, theme].join(":");
    if (skyKey !== skyId) {
      skyKey = skyId;
      backdrop.canvas.width = Math.round(w * density);
      backdrop.canvas.height = Math.round(h * density);
      backdrop.setTransform(density, 0, 0, density, 0, 0);
      backdrop.fillStyle = background;
      backdrop.fillRect(0, 0, w, h);
      if (!light)
        for (const [x, y, a] of sky) {
          backdrop.fillStyle = "rgba(197,222,255," + a * 0.52 + ")";
          backdrop.fillRect(
            x * w,
            y * h,
            0.35 + a * a * 1.15,
            0.35 + a * a * 1.15,
          );
        }
    }
    if (live) ctx.clearRect(0, 0, w, h);
    else ctx.drawImage(backdrop.canvas, 0, 0, w, h);
    const n = trips.length,
      index = Math.min(n - 1, Math.floor(time)),
      t = time - index,
      trip = trips[index];
    const end = time >= n && n > 0;
    const { aim, zoom: cameraZoom } = cameraAt(trips, time);
    const lon = Math.atan2(aim.x, aim.z) + dx,
      lat = Math.max(-1.56, Math.min(1.56, Math.asin(aim.y) + dy));
    const x0 = w / 2,
      y0 = h * (video ? 0.48 : 0.55),
      r = Math.min(w * 0.405, h * 0.416) * zoom * cameraZoom;
    if (!live) {
      const glow = ctx.createRadialGradient(x0, y0, r * 0.97, x0, y0, r * 1.37);
      glow.addColorStop(0, ocean + "88");
      glow.addColorStop(0.23, ocean + "30");
      glow.addColorStop(0.62, ocean + "0c");
      glow.addColorStop(1, ocean + "00");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.save();

    if (gpu) {
      // Keep native pixel density. Quantize the crop to avoid reallocating
      // the WebGL drawing buffer on every small change of camera scale.
      const d = ctx.getTransform().a;
      const diameter = live ? Infinity : Math.ceil((r * d + 2) / 128) * 256;
      const dw = Math.min(diameter, Math.ceil((w * d) / 2) * 2);
      const dh = Math.min(diameter, Math.ceil(Math.max(y0, h - y0) * d) * 2);
      const layer = gpu(dw, dh, r * d, lat, lon, theme, live ? d : 0);
      const left = x0 - dw / (2 * d),
        top = y0 - dh / (2 * d);
      if (live) {
        // Let the browser composite the GPU output directly, avoiding a
        // WebGL-to-2D readback every frame on high-DPI displays.
        const stage = ctx.canvas.parentElement!;
        if (layer.parentElement !== stage) {
          for (const base of [backdrop.canvas, layer]) {
            base.className = "map-background";
            base.setAttribute("aria-hidden", "true");
            stage.insertBefore(base, ctx.canvas);
          }
        }
        backdrop.canvas.classList.add("sky-layer");
        layer.style.width = dw / d + "px";
        layer.style.height = dh / d + "px";
        layer.style.left = left + "px";
        layer.style.top = top + "px";
        layer.style.transformOrigin =
          dw / (2 * d) + "px " + dh / (2 * d) + "px";
        if (!video)
          stage.style.setProperty(
            "--halo",
            "radial-gradient(circle at 50% 55%, " +
              ocean +
              "88 " +
              r * 0.97 +
              "px," +
              ocean +
              "30 " +
              r * 1.062 +
              "px,transparent " +
              r * 1.37 +
              "px)",
          );
      } else {
        ctx.drawImage(layer, left, top, dw / d, dh / d);
      }
    } else {
      const size = Math.min(
        video ? 1200 : 1150,
        Math.round(r * ctx.getTransform().a * 2),
      );
      const clip = Math.min(r, Math.max(w * 0.5, y0, h - y0) + 1);
      ctx.drawImage(
        sphere(size, lat, lon, clip / r, theme),
        x0 - clip,
        y0 - clip,
        clip * 2,
        clip * 2,
      );
    }
    ctx.restore();
    if (!light && cameraZoom > 1) {
      ctx.save();
      ctx.globalAlpha = ease((cameraZoom - 1) / 1.85) * 0.55;
      ctx.fillStyle = "#01081344";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if (!n) {
      ctx.restore();
      return;
    }
    const project = (p: Vector3) => {
      let q = p
        .applyAxisAngle(new Vector3(0, 1, 0), -lon)
        .applyAxisAngle(new Vector3(1, 0, 0), lat);
      return { x: x0 + r * q.x, y: y0 - r * q.y, z: q.z };
    };
    const s = video ? w / 440 : Math.min(1, w / 440);
    if (!live || !gpu?.hasLines)
      detail(ctx, w, h, r, x0, y0, lon, lat, s, theme, live);
    const p = progressAt(t);
    function path(route: Trip, active: boolean) {
      const a = unit(route.from),
        b = unit(route.to),
        distance = a.angleTo(b);
      const height =
        (route.mode === "Flight" ? 0.24 : 0.08) * Math.min(1, distance * 2);
      function point(f: number) {
        const q = project(between(a, b, f));
        q.y -= r * height * Math.sin(Math.PI * f);
        return q;
      }
      function line(f0: number, f1: number, color: string, dashed = false) {
        ctx.beginPath();
        let last = false;
        const steps = active ? 64 : Math.max(6, Math.ceil(distance * 18));
        for (let i = 0; i <= steps; i++) {
          const q = point(f0 + ((f1 - f0) * i) / steps);
          if (q.z >= 0) {
            if (last) ctx.lineTo(q.x, q.y);
            else ctx.moveTo(q.x, q.y);
          }
          last = q.z >= 0;
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = (active ? 2.6 : 1.3) * s;
        ctx.setLineDash(dashed ? [5 * s, 6 * s] : []);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (!active) {
        line(0, 1, mint + "80");
        return;
      }
      ctx.save();
      ctx.shadowColor = mint;
      ctx.shadowBlur = light ? 0 : 10;
      line(0, p, mint);
      ctx.shadowBlur = 0;
      line(p, 1, ink + "dd", true);
      const start = point(0),
        finish = point(1);
      for (const [q, city, dir] of [
        [start, route.from, -1],
        [finish, route.to, 1],
      ] as const) {
        if (
          q.z < 0 ||
          q.x < 0 ||
          q.x > w ||
          q.y < 0 ||
          q.y > h ||
          (video && (q.y < h * 0.255 || q.y > h * 0.72))
        )
          continue;
        ctx.fillStyle = mint;
        ctx.strokeStyle = mint + "88";
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.arc(q.x, q.y, 11 * s, 0, tau);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(q.x, q.y, 5 * s, 0, tau);
        ctx.fill();
        ctx.font = "600 " + 15 * s + "px Inter Variable, sans-serif";
        const text = city.name,
          bw = Math.min(ctx.measureText(text).width + 26 * s, w * 0.43);
        const right = dir * (finish.x > start.x ? 1 : -1);
        const x = Math.max(
          4,
          Math.min(w - bw - 4, q.x + (right === 1 ? 15 * s : -bw - 15 * s)),
        );
        const offset =
          right === 1 ? q.x + 15 * s + bw > w - 5 : q.x - 15 * s - bw < 5;
        const y =
          q.y +
          (offset || Math.abs(finish.x - start.x) < 80 * s
            ? dir * (finish.y >= start.y ? 1 : -1) * 32 * s
            : 0);
        ctx.fillStyle = light ? "#fffffff2" : background + "ef";
        ctx.strokeStyle = "#ffffff40";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x, y - 17 * s, bw, 34 * s, 8 * s);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = ink;
        ctx.fillText(text, x + bw / 2, y, bw - 12 * s);
      }
      const q = point(p),
        next = point(p + 0.001);
      if (q.z >= 0 && p > 0 && p < 1) {
        ctx.translate(q.x, q.y);
        ctx.scale(s, s);
        ctx.shadowBlur = 10;
        ctx.shadowColor = "#050b14";
        if (route.mode === "Flight") {
          ctx.rotate(Math.atan2(next.y - q.y, next.x - q.x));
          ctx.fillStyle = "white";
          ctx.fill(
            new Path2D(
              "M22 0 Q21 -3 12 -3 L5 -3 -6 -19 -10 -19 -5 -3 -15 -2 -20 -8 -22 -8 -20 0 -22 8 -20 8 -15 2 -5 3 -10 19 -6 19 5 3 12 3 Q21 3 22 0",
            ),
          );
        } else {
          ctx.fillStyle = mint;
          ctx.beginPath();
          ctx.arc(0, 0, 16, 0, tau);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = light ? "white" : background;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.lineWidth = 1.8;
          ctx.stroke(new Path2D(symbols[route.mode]));
        }
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = 1 - 0.62 * ease((cameraZoom - 4) / 10);
    for (let i = 0; i < index; i++) path(trips[i], false);
    ctx.restore();
    path(trip, !end);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    function title(txt: string, y: number, size: number, color = ink) {
      ctx.font = "650 " + size * s + "px Inter Variable, sans-serif";
      ctx.fillStyle = color;
      ctx.fillText(txt, w / 2, y, w * 0.94);
    }
    if (end) {
      const sum = stats(trips);
      const summary = trips.every((t) => t.mode === trip.mode)
        ? {
            Flight: "flight",
            Train: "train ride",
            Car: "car trip",
            Motorbike: "motorbike trip",
            Bus: "bus ride",
            Other: "trip",
          }[trip.mode]
        : "trip";
      const count = video ? n : sum.flights;
      const noun = video ? summary : "flight";
      if (video) ctx.globalAlpha = ease((time - n) / 0.45);
      ctx.fillStyle = background + "cf";
      ctx.fillRect(0, 0, w, h);
      title(
        dateStyle !== "full"
          ? "My travels"
          : "My travels · " +
              (trips[0].date.slice(0, 4) === trip.date.slice(0, 4)
                ? ""
                : trips[0].date.slice(0, 4) + "–") +
              trip.date.slice(0, 4),
        h * 0.39,
        23,
      );
      title(fmt(sum.km) + " km", h * 0.495, 50, mint);
      title(
        sum.cities +
          " cities   ·   " +
          sum.countries +
          (sum.countries === 1 ? " country   ·   " : " countries   ·   ") +
          count +
          " " +
          noun +
          (count === 1 ? "" : "s"),
        h * 0.59,
        18,
      );
      if (video) {
        ctx.fillStyle = mint;
        ctx.fillRect(w * 0.455, h * 0.655, w * 0.09, Math.max(2, s));
        title("Created by Waybound", h * 0.7, 19);
        title("waybound.amitwani.dev", h * 0.733, 16, mint);
        title("In collaboration with", h * 0.789, 14);
        title("@wander.with.curls on Instagram", h * 0.82, 17);
      }
    } else if (video) {
      // Keep the titles legible over dense roads and previously travelled routes.
      const shade = ctx.createLinearGradient(0, 0, 0, h);
      for (const [stop, opacity] of [
        [0, 0.4],
        [0.18, 0.54],
        [0.28, 0],
        [0.68, 0],
        [0.8, 0.62],
        [1, 0.5],
      ]) {
        shade.addColorStop(
          stop,
          background +
            Math.round(opacity * 380)
              .toString(16)
              .padStart(2, "0"),
        );
      }
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
      const caption = reelDate(trip.date, dateStyle);
      if (caption) title(caption, h * 0.14, 16, mint);
      const routeY = h * (caption ? 0.19 : 0.165);
      const label = trip.from.name + " → " + trip.to.name;
      ctx.font = "650 " + 24 * s + "px Inter Variable, sans-serif";
      const width = Math.min(ctx.measureText(label).width, w * 0.7);
      ctx.fillStyle = ink;
      ctx.fillText(label, w / 2, routeY, width);
      for (const [city, dir] of [
        [trip.from, -1],
        [trip.to, 1],
      ] as const) {
        const img = badges.get(flagUrl(city));
        if (img)
          ctx.drawImage(
            img,
            w / 2 + dir * (width / 2 + 23 * s) - 12 * s,
            routeY - 9 * s,
            24 * s,
            18 * s,
          );
      }
      title(
        fmt(trips.slice(0, index).reduce((a, b) => a + b.km, 0) + trip.km * p) +
          " km",
        h * 0.79,
        40,
      );
      title("Distance travelled", h * 0.84, 16, mint);
    }
    ctx.restore();
  };
}
export type Draw = Awaited<ReturnType<typeof globe>>;
