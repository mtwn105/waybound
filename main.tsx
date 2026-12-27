/// <reference types="vite/client" />
import { track } from "./analytics";
import { About, Guide, Privacy } from "./guide";
import { themes, themeNames, type Theme } from "./themes";
import React, {
  useState as use,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Palette,
  Plane,
  TrainFront,
  Bus,
  Car,
  Bike,
  MoveRight,
  Upload,
  Download,
  ChevronDown,
  CalendarDays,
  Globe2,
  MapPin,
  Route,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Maximize,
  Minimize,
  Plus,
  Minus,
  LocateFixed,
  X,
  Pencil,
  Trash2,
  RotateCcw,
  ArrowRight,
  Info,
  ShieldCheck,
  Check,
} from "lucide-react";
import {
  demo,
  parse,
  stats,
  fmt,
  dateLabel,
  id,
  distance,
  type City,
  type Trip,
  type Mode,
  type DateStyle,
} from "./trips.ts";
import { globe, type Draw, flagUrl } from "./globe";
import { cameraAt, ease, progressAt } from "./camera.ts";
import { movie } from "./video";
import "@fontsource-variable/inter";
import "./style.css";
const icons = {
  Flight: Plane,
  Train: TrainFront,
  Bus,
  Car,
  Motorbike: Bike,
  Other: MoveRight,
};
const speeds = [0.5, 1, 1.5, 2, 3, 4, 5];
const transport = Object.keys(icons) as Mode[];
const labels: Record<Mode, string> = {
  Flight: "Flights",
  Train: "Trains",
  Car: "Cars",
  Bus: "Buses",
  Motorbike: "Motorbikes",
  Other: "Other",
};
const year = new Date().getFullYear(),
  first = year + "-01-01",
  last = year + "-12-31";
const clock = (seconds: number) =>
  Math.floor(seconds / 60) +
  ":" +
  String(Math.floor(seconds % 60)).padStart(2, "0");
const country = new Intl.DisplayNames("en", { type: "region" });
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const db: City[] = await fetch("/cities.json").then((r) => r.json());
db.sort((a, b) => b.pop - a.pop);
const names = db.map((c) => normalize(c.name));
function CityField({
  label,
  value,
  select,
}: {
  label: string;
  value?: City;
  select: (c?: City) => void;
}) {
  const [text, set] = use(""),
    [open, show] = use(false);
  const [highlight, highlightCity] = use(0);
  const matches: City[] = [];
  const query = normalize(text.trim());
  if (open)
    for (let i = 0; i < names.length && matches.length < 8; i++) {
      if (names[i].startsWith(query)) matches.push(db[i]);
    }
  function choose(city: City) {
    select(city);
    show(false);
  }
  return (
    <label>
      {label}
      <input
        required
        placeholder="Search city"
        role="combobox"
        aria-expanded={open}
        aria-controls={label + "-matches"}
        aria-autocomplete="list"
        aria-activedescendant={
          open && matches.length ? label + "-" + highlight : undefined
        }
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.nativeEvent.stopImmediatePropagation();
            show(false);
            return;
          }
          if (!open || !matches.length) return;
          if (e.key === "Enter" && !value) {
            e.preventDefault();
            choose(matches[highlight]);
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const next =
              (highlight + (e.key === "ArrowDown" ? 1 : -1) + matches.length) %
              matches.length;
            highlightCity(next);
            document
              .getElementById(label + "-" + next)
              ?.scrollIntoView({ block: "nearest" });
          }
        }}
        autoComplete="off"
        value={value ? value.name + ", " + value.cc : open ? text : ""}
        onFocus={(e) => {
          set("");
          highlightCity(0);
          e.currentTarget.select();
          show(true);
        }}
        onClick={(e) => {
          if (value) {
            e.currentTarget.select();
            show(true);
          }
        }}
        onBlur={() => show(false)}
        onChange={(e) => {
          set(e.target.value);
          show(true);
          highlightCity(0);
          if (value) select();
        }}
      />
      {open && (
        <div className="options" role="listbox" id={label + "-matches"}>
          {!matches.length && (
            <small>No matching cities. Try a nearby city.</small>
          )}
          {matches.map((c, i) => (
            <button
              type="button"
              key={id(c)}
              role="option"
              id={label + "-" + i}
              aria-selected={i === highlight}
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(c)}
            >
              {c.name}, {country.of(c.cc)}
            </button>
          ))}
        </div>
      )}
    </label>
  );
}
function Editor({
  trip,
  save,
  remove,
}: {
  trip?: Trip;
  save: (t: Trip) => void;
  remove: () => void;
}) {
  const [from, a] = use(trip?.from),
    [to, b] = use(trip?.to),
    [km, set] = use(trip ? String(trip.km) : ""),
    [estimated, estimate] = use(trip?.estimated ?? true);
  function change(start?: City, end?: City) {
    a(start);
    b(end);
    estimate(true);
    set(start && end ? String(Math.round(distance(start, end))) : "");
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        if (from && to)
          save({
            from,
            to,
            date: String(data.get("date")),
            km: +km,
            mode: data.get("mode") as Mode,
            estimated,
          });
      }}
    >
      <CityField label="From" value={from} select={(c) => change(c, to)} />
      <CityField label="To" value={to} select={(c) => change(from, c)} />
      <label>
        Travel date
        <input
          required
          type="date"
          name="date"
          defaultValue={trip?.date ?? new Date().toISOString().slice(0, 10)}
        />
      </label>
      <label>
        Transport
        <select name="mode" defaultValue={trip?.mode}>
          {Object.keys(icons).map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <label>
        Distance in km {estimated ? "(estimated)" : ""}
        <input
          required
          type="number"
          min="1"
          value={km}
          onChange={(e) => {
            set(e.target.value);
            estimate(false);
          }}
        />
      </label>
      <div className="row">
        {trip && (
          <button type="button" onClick={remove}>
            <Trash2 /> Remove
          </button>
        )}
        <button className="primary" disabled={!from || !to || from === to}>
          <Check /> Save trip
        </button>
      </div>
    </form>
  );
}
function App() {
  const [theme, setTheme] = use<Theme>(() => {
    try {
      const saved = localStorage.getItem("waybound-theme") as Theme;
      if (themeNames.includes(saved)) return saved;
    } catch {}
    return "sand";
  });
  useEffect(() => {
    const colors = themes[theme];
    document.body.classList.toggle("light", colors.light);
    const style = document.body.style;
    style.setProperty("--mint", colors.accent);
    style.setProperty("--sky", colors.sky);
    style.setProperty("--ink", colors.ink);
    try {
      localStorage.setItem("waybound-theme", theme);
    } catch {
      /* Private browsing */
    }
  }, [theme]);
  const [all, update] = use(() => demo(db, year)),
    [sample, setSample] = use(true),
    [from, start] = use(first),
    [to, finish] = use(last);
  const [pos, seek] = use(0.475),
    [playing, play] = use(false),
    [speed, rate] = use(1),
    [dialog, open] = use(""),
    [selected, select] = use<Trip>(),
    [error, fail] = use(""),
    [progress, report] = use(-1),
    [url, link] = use("");
  const [quick, setQuick] = use(true);
  const [dateStyle, setDateStyle] = use<DateStyle>("full");
  const [exportSpeed, setExportSpeed] = use(1);
  const [modes, setModes] = use<Mode[]>(transport);

  const [draw, ready] = use<Draw>(),
    [view, move] = use([1, 0, 0]),
    [full, expand] = use(false),
    [size, resize] = use(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    cancel = useRef(new AbortController()),
    drag = useRef<number[]>([]);
  const trips = useMemo(
      () => all.filter((t) => t.date >= from && t.date <= to),
      [all, from, to],
    ),
    total = stats(trips),
    n = trips.length,
    index = Math.min(n - 1, Math.floor(pos)),
    leg = trips[index],
    done = pos >= n;
  const available = transport.filter((m) => trips.some((t) => t.mode === m));
  const reel = trips.filter((t) => modes.includes(t.mode));
  const Vehicle = icons[leg?.mode ?? "Flight"];
  const elapsed =
    trips.slice(0, index).reduce((a, b) => a + b.km, 0) +
    (leg?.km || 0) * progressAt(pos - index);
  const [targetZoom, setZoom] = use(1);
  const [outro, setOutro] = use(0);
  const reset = () => {
    setZoom(1);
    move([1, 0, 0]);
  };
  // Animate manual zoom on the compositor; redraw the globe once at the final scale.
  useLayoutEffect(() => {
    const el = canvas.current!;
    if (targetZoom === view[0]) return;
    const current = el.clientWidth
      ? el.getBoundingClientRect().width / el.clientWidth
      : 1;
    const factor = (current * view[0]) / targetZoom;
    const layers = el.parentElement!.querySelectorAll("canvas:not(.sky-layer)");
    layers.forEach((layer) =>
      layer.getAnimations().forEach((animation) => animation.cancel()),
    );
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      layers.forEach((layer) =>
        layer.animate(
          [{ transform: "scale(" + factor + ")" }, { transform: "scale(1)" }],
          { duration: 320, easing: "ease-in-out" },
        ),
      );
    }
    move(([, x, y]) => [targetZoom, x, y]);
  }, [targetZoom]);
  useEffect(() => {
    if (!done || !n) {
      setOutro(0);
      return;
    }
    const start = performance.now();
    let frame = 0;
    function step(now: number) {
      const t = Math.min(2, Math.max(0, (now - start) / 1000));
      setOutro(t);
      if (t < 2) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [done, n]);
  useEffect(() => {
    const page = document.querySelector<HTMLDivElement>(".modal");
    if (page) {
      page.scrollTop = 0;
      page.focus();
    }
  }, [dialog]);
  function modal(name = "") {
    play(false);
    fail("");
    if (name === "Export video") {
      setExportSpeed(speed);
      setModes(transport);
    }
    if (
      name === "Help" ||
      name === "About Waybound" ||
      name === "Import Timeline" ||
      name === "Export video" ||
      name === "Date range"
    )
      track("open_panel", name);
    open(name);
    if (!name) {
      cancel.current.abort();
      if (url) URL.revokeObjectURL(url);
      link("");
      report(-1);
    }
  }
  function jump(t: number) {
    seek(Math.min(n, Math.max(0, t)));
    reset();
  }
  function replace(next: Trip[], s = false) {
    update(next.sort((a, b) => a.date.localeCompare(b.date)));
    setSample(s);
    jump(0);
    modal();
  }
  useEffect(() => {
    globe()
      .then((g) => ready(() => g))
      .catch(() => fail("Globe assets failed to load. Reload to retry."));
    const observer = new ResizeObserver(() => resize((i) => i + 1));
    observer.observe(canvas.current!);
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        expand(false);
        modal();
      }
    }
    window.addEventListener("keydown", esc);
    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", esc);
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const beginning = performance.now(),
      initial = pos;
    let frame = 0;
    function tick(now: number) {
      const t = initial + ((now - beginning) * speed) / 4000;
      seek(Math.max(0, Math.min(n, t)));
      if (t >= n) {
        track("playback", "complete");
        play(false);
      } else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, n]);
  const lastPose = useRef<{ time: number; zoom: number } | undefined>(
    undefined,
  );
  const reduced = useMemo(
    () => matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  useLayoutEffect(() => {
    const c = canvas.current!,
      w = c.clientWidth,
      h = c.clientHeight,
      d = Math.min(2, devicePixelRatio);
    if (!draw || !w || !h) return;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
      c.width = w * d;
      c.height = h * d;
    }
    const ctx = c.getContext("2d")!;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    draw(
      ctx,
      w,
      h,
      trips,
      done ? pos + outro : pos,
      ...(view as [number, number, number]),
      false,
      theme,
      "full",
    );
    // Bridge missed frames on slower GPUs using compositor transforms.
    // Keep labels and terrain on the identical transform around the globe centre.
    const now = performance.now();
    const previous = lastPose.current;
    if (!playing || reduced.matches) {
      lastPose.current = undefined;
      return;
    }
    const zoom = cameraAt(trips, pos).zoom;
    lastPose.current = { time: now, zoom };
    if (!previous) return;
    const dt = now - previous.time;
    if (dt < 28 || dt > 300) return;
    const ratio = previous.zoom / zoom;
    if (Math.abs(ratio - 1) < 0.002 || Math.abs(ratio - 1) > 0.32) return;
    for (const layer of Array.from(
      c.parentElement!.querySelectorAll("canvas:not(.sky-layer)"),
    )) {
      if (layer.getAnimations().some((a) => a.id !== "camera-scale")) continue;
      layer.getAnimations().forEach((a) => a.cancel());
      layer.animate(
        [{ transform: "scale(" + ratio + ")" }, { transform: "scale(1)" }],
        { id: "camera-scale", duration: Math.min(100, dt), easing: "linear" },
      );
    }
  }, [size, pos, outro, view, all, from, to, draw, full, theme, playing]);
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".active"),
      list = el?.parentElement;
    if (el && list) list.scrollTop = el.offsetTop - 60;
  }, [index, all]);
  async function load(file: File) {
    track("timeline_import", "started");
    fail("Reading your Timeline…");
    try {
      const next = parse(JSON.parse(await file.text()), db);
      start(first);
      finish(last);
      if (!next.some((t) => t.date >= first && t.date <= last)) {
        start(next[0].date);
        finish(next.at(-1)!.date);
      }
      replace(next);
      track("timeline_import", "complete");
    } catch (e) {
      track("timeline_import", "failed");
      fail(
        e instanceof SyntaxError
          ? "Invalid JSON. Choose your original Timeline file."
          : (e as Error).message,
      );
    }
  }
  async function download() {
    cancel.current = new AbortController();
    const signal = cancel.current.signal;
    report(0);
    fail("");
    try {
      const selectedModes = available.filter((m) => modes.includes(m));
      track("export_start", {
        speed: exportSpeed,
        quality: quick ? "quick" : "high",
        dates: dateStyle,
        transport:
          selectedModes.length === 1
            ? selectedModes[0]
            : selectedModes.length === available.length
              ? "all"
              : "mixed",
      });
      const result = await movie(
        draw!,
        reel,
        exportSpeed,
        report,
        signal,
        theme,
        quick,
        dateStyle,
      );
      if (!signal.aborted) {
        link(result);
        track("export_result", "complete");
      } else URL.revokeObjectURL(result);
    } catch (e) {
      track("export_result", signal.aborted ? "cancelled" : "failed");
      if (!signal.aborted) fail((e as Error).message);
    } finally {
      if (!signal.aborted) report(-1);
      resize((v) => v + 1);
    }
  }
  return (
    <div className={full ? "app full" : "app"}>
      <header>
        <div className="brand">
          <span>
            <Plane fill="currentColor" />
          </span>
          Waybound
        </div>
        <nav aria-label="Waybound">
          <button onClick={() => modal("Help")}>Help</button>
          <button onClick={() => modal("About Waybound")}>About</button>
        </nav>
        <div className="actions">
          <button
            className="theme"
            title="Choose theme"
            aria-label="Choose theme"
            popoverTarget="themes"
          >
            <Palette />
          </button>
          <div popover="auto" id="themes">
            {themeNames.map((key) => (
              <button
                key={key}
                aria-pressed={key === theme}
                onClick={(e) => {
                  track("theme_select", key);
                  setTheme(key);
                  e.currentTarget.parentElement!.hidePopover();
                }}
              >
                <span
                  className="sample-map"
                  style={
                    {
                      "--water": themes[key].ocean,
                      "--continent": themes[key].land,
                      "--route": themes[key].accent,
                      "--space": themes[key].sky,
                    } as React.CSSProperties
                  }
                >
                  <i />
                </span>
                {themes[key].name}
                {theme === key && <Check />}
              </button>
            ))}
          </div>
          <button onClick={() => modal("Import Timeline")}>
            <Upload />
            Import<span className="wide"> Timeline</span>
          </button>
          <button
            className="primary"
            disabled={!n || !draw}
            onClick={() => modal("Export video")}
          >
            <Download />
            Export<span className="wide"> video</span>
          </button>
        </div>
      </header>
      <main>
        <aside>
          <section>
            <div className="row">
              <h1>My travels</h1>
              {sample && <em>Sample data</em>}
            </div>
            <button className="dates" onClick={() => modal("Date range")}>
              <CalendarDays />
              {from === first && to === last
                ? "Jan – Dec " + year
                : dateLabel(from) +
                  " " +
                  from.slice(0, 4) +
                  " – " +
                  dateLabel(to) +
                  " " +
                  to.slice(0, 4)}{" "}
              <ChevronDown />
            </button>
            <div className="distance">
              {fmt(total.km)} <small>km</small>
            </div>
            <div className="muted">
              Total distance{" "}
              <button
                title="About your data"
                onClick={() => modal("About your data")}
              >
                <Info size={14} />
              </button>
            </div>
            <div className="stats">
              <div>
                <MapPin />
                {total.cities}
                <span>Cities</span>
              </div>
              <div>
                <Globe2 />
                {total.countries}
                <span>Countries</span>
              </div>
              <div>
                <Plane />
                {total.flights}
                <span>Flights</span>
              </div>
            </div>
          </section>
          <div className="row heading">
            <h2>
              Trips <small>{n}</small>
            </h2>
            <button
              title="Add trip"
              onClick={() => {
                select(undefined);
                modal("Add trip");
              }}
            >
              <Plus /> Add trip
            </button>
          </div>
          <div className="list">
            {trips.map((t, i) => {
              const Icon = icons[t.mode];
              return (
                <div
                  className={"trip " + (i === index && !done ? "active" : "")}
                  key={i}
                >
                  <button
                    className="item"
                    onClick={() => {
                      play(false);
                      jump(i + 0.48);
                    }}
                  >
                    <i>
                      <Icon />
                    </i>
                    <div>
                      <strong>
                        {t.from.name} <ArrowRight />
                        {t.to.name}
                      </strong>
                      <small>
                        {dateLabel(t.date)}
                        <b>·</b>
                        {t.estimated ? "≈ " : ""}
                        {fmt(t.km)} km
                      </small>
                    </div>
                  </button>
                  <button
                    className="edit"
                    title="Edit trip"
                    onClick={() => {
                      select(t);
                      modal("Edit trip");
                    }}
                  >
                    <Pencil />
                  </button>
                </div>
              );
            })}
            {!n && (
              <p>
                No trips in this date range. Add a trip or change the dates.
              </p>
            )}
          </div>
          <footer>
            <button onClick={() => modal("About Waybound")}>
              <ShieldCheck /> Your trips stay in your browser
            </button>
          </footer>
        </aside>
        <article>
          <div className="stage">
            <canvas
              className="routes"
              ref={canvas}
              aria-label="Drag to rotate the travel globe"
              onPointerDown={(e) => {
                play(false);
                drag.current = [e.clientX, e.clientY, view[1], view[2]];
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  let [x, y, a, b] = drag.current;
                  move([
                    view[0],
                    a + (x - e.clientX) / 200,
                    b + (e.clientY - y) / 200,
                  ]);
                }
              }}
            />
            {!draw && (
              <div className="loading">{error || "Loading globe…"}</div>
            )}
            {leg && !done && (
              <div className="now">
                <div>
                  <img src={flagUrl(leg.from)} />
                  {leg.from.name}
                  <Vehicle />
                  <img src={flagUrl(leg.to)} />
                  {leg.to.name}
                </div>
                <small>
                  {dateLabel(leg.date)} {leg.date.slice(0, 4)} <b>·</b>{" "}
                  {fmt(elapsed)} km travelled
                </small>
              </div>
            )}
            <div className="tools">
              <button
                title="Zoom in"
                onClick={() => setZoom((v) => Math.min(3, v + 0.2))}
              >
                <Plus />
              </button>
              <button
                title="Zoom out"
                onClick={() => setZoom((v) => Math.max(0.6, v - 0.2))}
              >
                <Minus />
              </button>
              <button title="Reset globe" onClick={reset}>
                <LocateFixed />
              </button>
            </div>
          </div>
          <div className="player">
            <button
              title="Previous trip"
              disabled={!n}
              onClick={() => {
                play(false);
                jump(done ? n - 1 : index - 1);
              }}
            >
              <SkipBack fill="currentColor" />
            </button>
            <button
              className="primary play"
              title={playing ? "Pause" : done ? "Replay" : "Play"}
              disabled={!n || !draw}
              onClick={() => {
                if (done) jump(0);
                reset();
                track("playback", playing ? "pause" : "play");
                play(!playing);
              }}
            >
              {playing ? (
                <Pause fill="currentColor" />
              ) : done ? (
                <RotateCcw />
              ) : (
                <Play fill="currentColor" />
              )}
            </button>
            <button
              title="Next trip"
              disabled={!n}
              onClick={() => {
                play(false);
                jump(index + 1);
              }}
            >
              <SkipForward fill="currentColor" />
            </button>
            <small>{clock((pos * 4) / speed)}</small>
            <input
              aria-label="Seek"
              type="range"
              min="0"
              max={n}
              step="0.001"
              value={pos}
              style={{
                background:
                  "linear-gradient(90deg,var(--mint) " +
                  (pos / (n || 1)) * 100 +
                  "%,var(--edge) 0)",
              }}
              onChange={(e) => {
                play(false);
                jump(+e.target.value);
              }}
            />
            <small>{clock((n * 4) / speed)}</small>
            <button
              className="speed"
              title="Playback speed"
              onClick={() => {
                const next =
                  speeds[(speeds.indexOf(speed) + 1) % speeds.length];
                rate(next);
                track("playback_speed", next);
              }}
            >
              {speed}×
            </button>
            <button title="Toggle fullscreen" onClick={() => expand(!full)}>
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </article>
      </main>
      {dialog && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) modal();
          }}
        >
          <div
            className={
              "modal" +
              (dialog === "Help"
                ? " guide"
                : dialog === "Export video"
                  ? " export-settings"
                  : "")
            }
            tabIndex={-1}
            role="dialog"
            aria-label={dialog}
            aria-modal="true"
          >
            <div className="row">
              <h2>{dialog}</h2>
              <button title="Close" onClick={() => modal()}>
                <X />
              </button>
            </div>
            {dialog === "Help" && <Guide go={modal} />}
            {dialog === "About Waybound" && (
              <About guide={() => modal("Help")} />
            )}
            {dialog === "Import Timeline" && (
              <>
                <p>
                  Choose your Google Maps Timeline JSON file. It replaces the
                  current trips.
                </p>
                <label className="picker">
                  <Upload />
                  Choose Timeline file
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => {
                      if (e.target.files?.[0]) load(e.target.files[0]);
                    }}
                  />
                </label>
                <p>
                  <ShieldCheck /> Your file stays in this browser. Refreshing
                  clears your edits.
                </p>
                <button className="guide-link" onClick={() => modal("Help")}>
                  How to get your Timeline and make a reel
                </button>
                {!sample && (
                  <button
                    onClick={() => {
                      start(first);
                      finish(last);
                      replace(demo(db, year), true);
                    }}
                  >
                    Restore sample
                  </button>
                )}
              </>
            )}
            {dialog === "Date range" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  let f = new FormData(e.currentTarget);
                  if (String(f.get("from")) > String(f.get("to")))
                    return fail("End date must follow start date.");
                  start(String(f.get("from")));
                  finish(String(f.get("to")));
                  jump(0);
                  modal();
                }}
              >
                <label>
                  From
                  <input required type="date" name="from" defaultValue={from} />
                </label>
                <label>
                  Through
                  <input required type="date" name="to" defaultValue={to} />
                </label>
                <button className="primary">Apply dates</button>
              </form>
            )}
            {dialog.endsWith("trip") && (
              <Editor
                trip={selected}
                remove={() => {
                  track("trip_edit", "remove");
                  return replace(
                    all.filter((t) => t !== selected),
                    sample,
                  );
                }}
                save={(t) => {
                  track("trip_edit", selected ? "edit" : "add");
                  if (t.date < from) start(t.date);
                  if (t.date > to) finish(t.date);
                  const next = [...all.filter((v) => v !== selected), t];
                  replace(next, sample);
                  seek(
                    next
                      .filter((v) => v.date >= (t.date < from ? t.date : from))
                      .indexOf(t) + 0.45,
                  );
                }}
              />
            )}
            {dialog === "About your data" && (
              <>
                <Privacy />
                <p>
                  Trips use Timeline flights and stops of at least 30 minutes.
                  Nearby stops within 45 km are grouped. Airports, cities and
                  transport can be approximate. Use the pencil to correct trips.
                </p>
                <p>
                  ≈ marks straight-line estimates where recorded distances are
                  missing or inconsistent. Only displayed trips count toward the
                  total.
                </p>
                <p>
                  City data from{" "}
                  <a
                    href="https://www.geonames.org/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    GeoNames
                  </a>{" "}
                  (CC BY 4.0), airports from OurAirports, coastlines from
                  Natural Earth, textures via three-globe.
                </p>
              </>
            )}
            {dialog === "Export video" && (
              <>
                <div className="reel-info" aria-live="polite">
                  <strong>
                    {reel.length} {reel.length === 1 ? "trip" : "trips"} ·{" "}
                    {reel.length
                      ? clock(Math.ceil((reel.length * 4) / exportSpeed) + 3)
                      : "0:00"}
                  </strong>
                  <span>Vertical MP4 · 9:16 · {exportSpeed}×</span>
                </div>
                {progress < 0 && !url && (
                  <>
                    <div className="export-row">
                      <label>
                        Show dates
                        <select
                          value={dateStyle}
                          onChange={(e) =>
                            setDateStyle(e.target.value as DateStyle)
                          }
                        >
                          <option value="full">Full date</option>
                          <option value="month">Month only</option>
                          <option value="hidden">Hide dates</option>
                        </select>
                      </label>
                      <label>
                        Video speed
                        <select
                          value={exportSpeed}
                          onChange={(e) =>
                            setExportSpeed(Number(e.target.value))
                          }
                        >
                          {speeds.map((v) => (
                            <option key={v} value={v}>
                              {v}×
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <fieldset className="modes">
                      <legend>Transport</legend>
                      <button
                        className="select-all"
                        onClick={() =>
                          setModes(
                            available.every((m) => modes.includes(m))
                              ? []
                              : transport,
                          )
                        }
                      >
                        {available.every((m) => modes.includes(m))
                          ? "Clear all"
                          : "Select all"}
                      </button>
                      <div>
                        {available.map((mode) => {
                          const Icon = icons[mode];
                          const checked = modes.includes(mode);
                          return (
                            <button
                              key={mode}
                              aria-pressed={checked}
                              onClick={() =>
                                setModes(
                                  checked
                                    ? modes.filter((m) => m !== mode)
                                    : [...modes, mode],
                                )
                              }
                            >
                              <Icon />
                              {labels[mode]}
                              {checked && <Check />}
                            </button>
                          );
                        })}
                      </div>
                      <small>
                        {reel.length
                          ? "Routes and totals include only selected trips."
                          : "Select a transport type to create your video."}
                      </small>
                    </fieldset>
                    <strong>Video quality</strong>
                    <div
                      className="quality"
                      role="group"
                      aria-label="Video quality"
                    >
                      <button
                        aria-pressed={quick}
                        onClick={() => setQuick(true)}
                      >
                        Quick<small>720p · 30 fps</small>
                      </button>
                      <button
                        aria-pressed={!quick}
                        onClick={() => setQuick(false)}
                      >
                        High quality<small>Up to 1080p · 48 fps</small>
                      </button>
                    </div>
                  </>
                )}
                <p>
                  The final recap credits Waybound and @wander.with.curls on
                  Instagram.
                </p>
                <p className="local-note">
                  <ShieldCheck /> Video renders in your browser. Your Timeline
                  stays on this device.
                </p>
                {url ? (
                  <a
                    className="primary"
                    href={url}
                    download="Waybound.mp4"
                    onClick={() => track("video_save", "mp4")}
                  >
                    <Download /> Save MP4
                  </a>
                ) : progress >= 0 ? (
                  <>
                    <progress value={progress} max={100} />
                    <p>Rendering {progress}% · Keep this tab open</p>
                    <button onClick={() => modal()}>Cancel</button>
                  </>
                ) : (
                  <button
                    className="primary"
                    disabled={!reel.length}
                    onClick={download}
                  >
                    <Download />
                    Create video
                  </button>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
