import { Quaternion, Vector3 } from "three";
import type { City, Trip } from "./trips.ts";
const rad = Math.PI / 180;
export const unit = (c: City) =>
  new Vector3(
    Math.sin(c.lon * rad) * Math.cos(c.lat * rad),
    Math.sin(c.lat * rad),
    Math.cos(c.lon * rad) * Math.cos(c.lat * rad),
  );
export const between = (a: Vector3, b: Vector3, t: number) =>
  a
    .clone()
    .applyQuaternion(
      new Quaternion()
        .identity()
        .slerp(new Quaternion().setFromUnitVectors(a, b), t),
    );
export const limit = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => limit(x) ** 2 * (3 - 2 * limit(x));
export function progressAt(t: number) {
  return limit((t - 0.075) / 0.85);
}

// Each leg is fully framed at its midpoint. Blend on either side of the
// boundary, easing the logarithm of scale for even apparent zoom speed.
export function cameraAt(trips: Trip[], time: number) {
  if (!trips.length)
    return { aim: new Vector3(0.35, 0.45, 0.82).normalize(), zoom: 1 };
  function route(i: number) {
    const trip = trips[Math.max(0, Math.min(trips.length - 1, i))];
    const a = unit(trip.from),
      b = unit(trip.to);
    const angle = a.angleTo(b);
    // Allocate around 40% of a portrait frame to the route, leaving room for labels.
    const zoom = Math.min(34, Math.max(1, 1 / angle - 0.6));
    return { aim: between(a, b, 0.5), zoom };
  }
  // Anticipate a long flight before it starts. Restrict relative changes over
  // adjacent shots so a local connection never cuts straight to a world view.
  function pose(i: number) {
    i = Math.max(0, Math.min(trips.length - 1, i));
    const p = route(i);
    for (let k = 1; k <= 3; k++) {
      p.zoom = Math.min(
        p.zoom,
        Math.min(route(i - k).zoom, route(i + k).zoom) * 3.15 ** k,
      );
    }
    return p;
  }
  const left = Math.floor(time - 0.5);
  const a = pose(left),
    b = pose(left + 1);
  const t = ease(time - left - 0.5);
  const recap = ease((time - trips.length + 0.18) / 1.95);
  const weight = b.zoom ** 0.7 * t;
  return {
    aim: between(a.aim, b.aim, weight / (weight + (1 - t) * a.zoom ** 0.7)),
    zoom: Math.exp(
      ((1 - t) * Math.log(a.zoom) + t * Math.log(b.zoom)) * (1 - recap),
    ),
  };
}
