import type { Theme } from "./themes";
import type { DateStyle } from "./trips.ts";

// Only allow public UI choices. Keep imported values and exception text out of events.
type Events = {
  timeline_import: "started" | "complete" | "failed";
  playback: "play" | "pause" | "complete";
  playback_speed: number;
  trip_edit: "add" | "edit" | "remove";
  theme_select: Theme;
  open_panel:
    | "Help"
    | "About Waybound"
    | "Import Timeline"
    | "Export video"
    | "Date range";
  export_start: {
    speed: number;
    quality: "quick" | "high";
    dates: DateStyle;
    transport:
      | "all"
      | "mixed"
      | "Flight"
      | "Train"
      | "Bus"
      | "Car"
      | "Motorbike"
      | "Other";
  };
  export_result: "complete" | "failed" | "cancelled";
  video_save: "mp4";
};
declare global {
  interface Window {
    umami?: {
      track: (name: string, values: Record<string, string | number>) => void;
    };
  }
}
export function track<K extends keyof Events>(name: K, value: Events[K]) {
  try {
    window.umami?.track(name, typeof value === "object" ? value : { value });
  } catch {
    // An unavailable analytics service must never interrupt playback or export.
  }
}
