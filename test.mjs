import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, parse, stats, distance } from "./trips.ts";
import cities from "./public/cities.json" with { type: "json" };
const a = { name: "London", lat: 51.51, lon: -0.13, cc: "GB", pop: 9000000 };
const b = { name: "Paris", lat: 48.86, lon: 2.35, cc: "FR", pop: 2000000 };
const db = [a, b];
const at = (h) => "2026-01-04T" + String(h).padStart(2, "0") + ":00:00+01:00";
const point = (c) => ({ latLng: c.lat + "°, " + c.lon + "°" });
const visit = (c, h) => ({
  startTime: at(h),
  endTime: at(h + 1),
  visit: { topCandidate: { placeLocation: point(c) } },
});
const move = (from, to, h, type) => ({
  startTime: at(h),
  endTime: at(h + 1),
  activity: {
    start: point(from),
    end: point(to),
    distanceMeters: 399500,
    topCandidate: { type },
  },
});
test("Android combines repeated visits, sorts dates and counts round trips", () => {
  const trips = parse(
    {
      semanticSegments: [
        visit(b, 5),
        move(a, b, 4, "IN_TRAIN"),
        visit(a, 1),
        visit(a, 2),
        move(b, a, 6, "FLYING"),
        visit(a, 7),
      ],
    },
    db,
  );
  assert.deepEqual(stats(trips), {
    cities: 2,
    countries: 2,
    km: 800,
    flights: 1,
  });
  assert.equal(trips[0].mode, "Train");
  assert.equal(trips[0].estimated, false);
});
test("iOS supports geo URIs, string distances and leading path records", () => {
  const rows = [
    { timelinePath: [] },
    {
      startTime: at(1),
      activity: {
        start: "geo:51.51,-0.13",
        end: "geo:48.86,2.35",
        distanceMeters: "355000",
        topCandidate: { type: "flying" },
      },
    },
  ];
  const [flight] = parse(rows, db);
  assert.equal(flight.km, 355);
  assert.equal(flight.from, a);
  assert.equal(flight.to, b);
});
test("missing activity data gets a marked estimate", () => {
  const [trip] = parse([visit(a, 1), visit(b, 4)], db);
  assert.equal(trip.mode, "Other");
  assert.equal(trip.estimated, true);
  assert.equal(trip.km, Math.round(distance(a, b)));
});
test("empty and unsupported files do not create fictitious results", () => {
  assert.throws(() => parse({}, db));
  assert.throws(() => parse([visit(a, 3)], db));
});
test("demo works with bundled cities", () => {
  assert.equal(stats(demo(cities, 2026)).cities, 10);
});

import { cameraAt, progressAt } from "./camera.ts";
test("3× camera eases between long and short legs without scale jumps", () => {
  const trips = [
    { from: a, to: b },
    { from: b, to: { lat: 35, lon: 140 } },
    { from: a, to: b },
  ];
  let prev = cameraAt(trips, 0);
  for (let i = 1; i <= 64 * 5; i++) {
    const pose = cameraAt(trips, i / 64);
    assert.ok(pose.zoom >= 0.9999 && pose.zoom <= 34.001);
    assert.ok(Math.abs(Math.log(pose.zoom / prev.zoom)) < 0.03);
    assert.ok(pose.aim.angleTo(prev.aim) < 0.085);
    prev = pose;
  }
  assert.equal(prev.zoom, 1);
  assert.equal(progressAt(0), 0);
  assert.equal(progressAt(1), 1);
});
test("camera follows the short arc across the antimeridian", () => {
  const pose = cameraAt(
    [{ from: { lat: 0, lon: 179 }, to: { lat: 0, lon: -179 } }],
    0.5,
  );
  assert.ok(pose.aim.z < -0.999);
});
test("local trips fill the frame while long flights retain globe context", () => {
  const city = { lat: 19.08, lon: 72.88 };
  const local = cameraAt([{ from: city, to: { lat: 18.52, lon: 73.86 } }], 0.5);
  const flight = cameraAt(
    [{ from: city, to: { lat: 22.28, lon: 114.17 } }],
    0.5,
  );
  assert.ok(local.zoom >= 30);
  assert.ok(flight.zoom <= 1.1);
});
import { reelDate } from "./trips.ts";
test("reel captions can omit both day and year", () => {
  assert.equal(reelDate("2026-01-01", "month"), "January");
  assert.equal(reelDate("2025-12-31", "hidden"), "");
  assert.equal(reelDate("2026-01-01", "full"), "1 Jan 2026");
});

import { track } from "./analytics.ts";
test("analytics sends only the specified control data and tolerates blockers", () => {
  const events = [];
  const previous = globalThis.window;
  try {
    globalThis.window = {};
    track("playback", "play");
    globalThis.window.umami = { track: (...args) => events.push(args) };
    track("timeline_import", "failed");
    track("export_start", {
      speed: 5,
      quality: "quick",
      dates: "hidden",
      transport: "Train",
    });
    assert.deepEqual(events, [
      ["timeline_import", { value: "failed" }],
      [
        "export_start",
        { speed: 5, quality: "quick", dates: "hidden", transport: "Train" },
      ],
    ]);
    globalThis.window.umami.track = () => {
      throw Error("blocked");
    };
    assert.doesNotThrow(() => track("export_result", "cancelled"));
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});
