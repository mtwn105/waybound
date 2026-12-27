import { defineConfig } from "vite";
export default defineConfig({
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.private/**",
        "**/*.mp4",
        "**/Timeline*.json",
        "**/location-history*.json",
      ],
    },
  },
});
