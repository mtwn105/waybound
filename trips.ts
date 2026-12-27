import airports from "./airports.json" with { type: "json" };
export type City = {
  name: string;
  cc: string;
  lat: number;
  lon: number;
  pop: number;
};
export type Mode = "Flight" | "Train" | "Car" | "Bus" | "Motorbike" | "Other";
export type Trip = {
  from: City;
  to: City;
  date: string;
  km: number;
  mode: Mode;
  estimated: boolean;
};
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
export const dateLabel = (s: string) =>
  new Date(s + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
export const flag = (c: City) =>
  String.fromCodePoint(...[...c.cc].map((l) => 127397 + l.charCodeAt(0)));
export const id = (c: City) =>
  c.name + ", " + c.cc + " · " + c.lat.toFixed(2) + ", " + c.lon.toFixed(2);
type Point = Pick<City, "lat" | "lon">;
export function distance(a: Point, b: Point) {
  const r = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.min(
          1,
          Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
            Math.cos(a.lat * r) *
              Math.cos(b.lat * r) *
              Math.sin(((b.lon - a.lon) * r) / 2) ** 2,
        ),
      ),
    )
  );
}
export function stats(trips: Trip[]) {
  const cities = trips.flatMap((t) => [t.from, t.to]);
  return {
    cities: new Set(cities.map(id)).size,
    countries: new Set(cities.map((c) => c.cc)).size,
    flights: trips.filter((t) => t.mode === "Flight").length,
    km: trips.reduce((n, t) => n + t.km, 0),
  };
}
export function demo(db: City[], year: number) {
  const list = [
    "London",
    "Dubai",
    "Mumbai",
    "Pune",
    "Bengaluru",
    "Singapore",
    "Bangkok",
    "Tokyo",
    "Kyoto",
    "Osaka",
    "London",
  ].map((n) => db.filter((c) => c.name === n).sort((a, b) => b.pop - a.pop)[0]);
  return list.slice(1).map((to, i): Trip => ({
    from: list[i],
    to,
    mode: i === 2 ? "Car" : i === 7 || i === 8 ? "Train" : "Flight",
    date:
      year +
      "-" +
      [
        "01-12",
        "02-06",
        "02-10",
        "03-18",
        "04-23",
        "05-08",
        "07-14",
        "07-19",
        "07-23",
        "09-16",
      ][i],
    km: Math.round(distance(list[i], to)),
    estimated: true,
  }));
}
function point(v: any): Point | null {
  const parts = String(v?.latLng ?? v)
    .replace(/geo:|°/g, "")
    .split(",");
  if (parts.length !== 2 || parts.some((p) => !p.trim())) return null;
  const [lat, lon] = parts.map(Number);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
function mode(s: string): Mode {
  if (/FLY|PLANE|FLIGHT/.test(s)) return "Flight";
  if (/TRAIN|RAIL|SUBWAY/.test(s)) return "Train";
  if (/MOTORCYCL/.test(s)) return "Motorbike";
  if (/BUS/.test(s)) return "Bus";
  return /VEHICLE|CAR/.test(s) ? "Car" : "Other";
}
export function parse(data: any, db: City[]): Trip[] {
  const segments = Array.isArray(data) ? data : data?.semanticSegments;
  if (!Array.isArray(segments))
    throw Error("Choose an Android or iPhone Timeline JSON export.");
  const rows = segments
    .filter(
      (s) =>
        s &&
        (s.visit || s.activity) &&
        Number.isFinite(Date.parse(s.startTime)),
    )
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
  function nearest(p: Point | null, airport = false) {
    if (!p) return;
    const hub = airport ? airports.find((a) => distance(p, a) < 6) : undefined;
    let best: City | undefined,
      score = Infinity;
    for (const c of db) {
      if (hub && hub.cc !== c.cc) continue;
      if (Math.abs(c.lat - p.lat) > 1) continue;
      const d = distance(p, c);
      if (d > (airport ? 90 : 50)) continue;
      // Favor a metropolitan center over its suburbs, especially at airports.
      const weight =
        ((hub?.name === c.name ? 0.25 : 1) * (d + (airport ? 22 : 10))) /
        Math.pow(Math.min(c.pop, 10000000), airport ? 0.46 : 0.33);
      if (weight < score) {
        score = weight;
        best = c;
      }
    }
    return best;
  }
  const visits = rows.some((s) => s.visit);
  const trips: Trip[] = [];
  let city: City | undefined;
  let moves: { km: number; mode: Mode; date: string }[] = [];
  function stop(next: City | undefined, date: string, flight = false) {
    if (!next) return;
    if (city && city !== next && (flight || distance(city, next) >= 45)) {
      const main = moves.slice().sort((a, b) => b.km - a.km)[0];
      const total = moves.reduce((n, m) => n + m.km, 0);
      const direct = distance(city, next);
      const estimated = total < direct * 0.75 || total > direct * 3;
      trips.push({
        from: city,
        to: next,
        date: main?.date ?? date,
        mode: flight ? "Flight" : (main?.mode ?? "Other"),
        estimated,
        km: Math.round(estimated ? direct : total),
      });
    } else if (city && city !== next) {
      moves = [];
      return;
    }
    city = next;
    moves = [];
  }
  for (const s of rows) {
    const day = s.startTime.slice(0, 10);
    const a = s.activity;
    if (a) {
      const m = mode(String(a.topCandidate?.type).toUpperCase());
      const fly = m === "Flight";
      const start = point(a.start),
        end = point(a.end);
      const km = Number(a.distanceMeters) / 1000;
      if (fly || (!city && km > 32)) stop(nearest(start, fly), day);
      moves.push({
        mode: m,
        km: Number.isFinite(km) && km > 0 ? km : 0,
        date: day,
      });
      if (
        fly ||
        (!visits && km > 32 && start && end && distance(start, end) > 32)
      )
        stop(nearest(end, fly), day, fly);
    } else if (
      !Number(s.visit.hierarchyLevel) &&
      Date.parse(s.endTime) - Date.parse(s.startTime) >= 1800000
    ) {
      stop(nearest(point(s.visit.topCandidate?.placeLocation)), day);
    }
  }
  if (!trips.length)
    throw Error(
      "No city-to-city trips found. Check the Timeline export or add a trip manually.",
    );
  return trips;
}

export type DateStyle = "full" | "month" | "hidden";
const monthNames = new Intl.DateTimeFormat("en", { month: "long" });
export function reelDate(date: string, style: DateStyle) {
  if (style === "hidden") return "";
  if (style === "month") return monthNames.format(new Date(date + "T12:00"));
  return dateLabel(date) + " " + date.slice(0, 4);
}
