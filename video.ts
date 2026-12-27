import type { Theme } from "./themes";
import { loadBadges } from "./globe";
import type { Draw } from "./globe";
import type { DateStyle, Trip } from "./trips";
export async function movie(
  draw: Draw,
  trips: Trip[],
  speed: number,
  progress: (n: number) => void,
  signal: AbortSignal,
  theme: Theme = "dark",
  quick = false,
  dateStyle: DateStyle = "full",
) {
  await loadBadges(trips);
  const {
    Output,
    Mp4OutputFormat,
    BufferTarget,
    CanvasSource,
    canEncodeVideo,
  } = await import("mediabunny");
  const canvas = document.createElement("canvas"),
    fps = quick ? 30 : 48;
  for (const width of quick ? [720] : [1080, 720]) {
    const height = (width * 16) / 9,
      bitrate = width === 1080 ? 12500000 : 6000000;
    if (!(await canEncodeVideo("avc", { width, height, bitrate }))) continue;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    const target = new BufferTarget(),
      out = new Output({ target, format: new Mp4OutputFormat() });
    const source = new CanvasSource(canvas, { codec: "avc", bitrate });
    out.addVideoTrack(source, { frameRate: fps });
    await out.start();
    try {
      const frames = Math.ceil((trips.length * 4 * fps) / speed);
      let lastProgress = -1,
        lastYield = performance.now();
      for (let i = 0; i < frames + fps * 3; i++) {
        signal.throwIfAborted();
        if (i <= frames + 2 * fps)
          draw(
            ctx,
            width,
            height,
            trips,
            i < frames
              ? (trips.length * i) / frames
              : trips.length + (i - frames) / fps,
            1,
            0,
            0,
            true,
            theme,
            dateStyle,
          );
        await source.add(i / fps, 1 / fps);
        const percent = Math.floor((100 * i) / (frames + fps * 3));
        if (percent !== lastProgress) {
          progress(percent);
          lastProgress = percent;
        }
        if (performance.now() - lastYield > 60) {
          await new Promise((r) => setTimeout(r, 0));
          lastYield = performance.now();
        }
      }
      await out.finalize();
      return URL.createObjectURL(
        new Blob([target.buffer!], { type: "video/mp4" }),
      );
    } catch (e) {
      await out.cancel();
      throw e;
    }
  }
  throw Error(
    "MP4 encoding is unavailable here. Try a recent Chrome or Safari browser on HTTPS or localhost.",
  );
}
