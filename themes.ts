export const themes = {
  sand: {
    name: "Sand",
    light: true,
    sky: "#f5efe5",
    ink: "#422e20",
    accent: "#b33816",
    ocean: "#7daba9",
    land: "#edcf99",
  },
  sage: {
    name: "Sage",
    light: true,
    sky: "#edf2e7",
    ink: "#203d2d",
    accent: "#154c34",
    ocean: "#83aaa1",
    land: "#c9d6a8",
  },
  dusk: {
    name: "Sunset",
    light: false,
    sky: "#1d101e",
    ink: "#fff5eb",
    accent: "#ffcb78",
    ocean: "#351c42",
    land: "#b45051",
  },
  graphite: {
    name: "Graphite",
    light: false,
    sky: "#101111",
    ink: "#fafafa",
    accent: "#ffe26b",
    ocean: "#151616",
    land: "#525456",
  },
  light: {
    name: "Daylight",
    light: true,
    sky: "#f5f6f4",
    ink: "#203636",
    accent: "#005749",
    ocean: "#75b9cb",
    land: "#e9ebda",
  },
  dark: {
    name: "Midnight",
    light: false,
    sky: "#090e17",
    ink: "#f2f6ff",
    accent: "#52f1cb",
    ocean: "#071323",
    land: "#194463",
  },
};
export type Theme = keyof typeof themes;
export const themeNames = Object.keys(themes) as Theme[];

export function channels(hex: string) {
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}
