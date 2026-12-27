# Waybound

**Turn your Google Maps Timeline into a vertical travel reel.** Watch your routes unfold on a rotating globe, correct the stops, and save the result as an MP4. The built-in sample takes you from London to Dubai and on through Asia.

[Open Waybound](https://waybound.amitwani.dev) · [Make your first reel](#make-your-first-reel) · [Run locally](#run-locally) · [Privacy](#privacy)

![Waybound desktop preview showing a flight from London to Dubai, the trip list and playback controls](docs/images/replay.png)

## Make your first reel

1. **Find your journeys.** On the phone you travelled with, open Google Maps → your profile picture → **Your Timeline**. Check a day you remember.
2. **Save your Timeline file.** On Android, open phone Settings → Location → Location services → Timeline → Export Timeline data. On iPhone, open Google Maps → profile picture → Settings → Location & Privacy → Export Timeline data. Save the JSON file somewhere you can find it. [Google Maps Timeline help](https://support.google.com/maps/answer/6258979)
3. **Choose Import Timeline** and open the JSON file. Use the calendar under **My travels** to select a year, holiday, or weekend. The pencil beside a trip lets you fix dates, distances, cities and transport.
4. **Press Play.** Drag the globe to rotate it, jump to a trip in the list, or choose a look from the palette. Tap the speed control to cycle from 0.5× to 5×.
5. **Choose Export video.** To make a flights-only reel, tap **Clear all**, then **Flights**. Select **Month only** or **Hide dates** to keep days and years out of the reel. Check the duration before rendering.
6. **Create video → Save MP4.** Keep the tab open until the file is ready. Review the cities and dates before sharing. On iPhone, open the MP4 in Files and choose Share → Save Video.

| Mobile replay · Sunset | Export settings · Daylight |
| :---: | :---: |
| <img src="docs/images/mobile.png" alt="Bangkok to Tokyo flight on a coral globe" width="285"> | <img src="docs/images/export.png" alt="Exporting flights only with month captions at five times speed" width="285"> |

All screenshots use the sample itinerary.

## Video settings

| Preset | Portrait MP4 | Frame rate |
| --- | --- | --- |
| Quick (default) | 720 × 1280 | 30 fps |
| High quality | 1080 × 1920, falling back to 720 × 1280 | 48 fps |

Each trip takes four seconds at 1× or 0.8 seconds at 5×. A three-second summary ends the silent video. Playback and export have separate speed controls. The export uses only selected transport types within the current date range. The player uses the same resolution while moving and paused. Video exports render at the selected output size.

Video creation needs a browser with H.264 encoding through WebCodecs on HTTPS or localhost. Try a recent Chrome or Safari and use Quick for lower memory use.

## Privacy

Waybound processes Timeline data and renders video in the browser. Imported trips and edits live in the current tab. Reloading restores the demo. The browser stores your theme preference. Keep private JSON files outside the project and avoid attaching personal Timelines to public issues.

The hosted app loads Umami from `stat.scube.in.net`. Its page views and custom events include UI actions and choices such as speed, theme, date display style, transport filter and quality. The custom events exclude file names, trip dates, cities, distances, coordinates and raw errors. See [analytics.ts](analytics.ts) for the event list. When self-hosting, remove the analytics script from [index.html](index.html) or configure your own website ID.

## Run locally

Use Node.js 24 with npm. The bundled geography lets you start immediately.

```sh
git clone https://github.com/mtwn105/waybound.git
cd waybound
npm ci
npm run dev
```

Open the URL printed by Vite. Choose **Help** for step-by-step instructions on Android and iPhone. Use the sample itinerary to test playback without a personal file.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the import, camera, caption and analytics tests |
| `npm run build` | Type-check the app and produce a static site in `dist/` |
| `npm run data` | Refresh city and land data from public sources |

## Deploy

Use a static site host with Node 24, build command `npm ci && npm run build`, and publish directory **dist**. Serve the site at the domain root over HTTPS. The production address is [waybound.amitwani.dev](https://waybound.amitwani.dev). Serve the binary map and globe textures alongside the JavaScript bundle. Only the contents of `dist/` belong on the web server.

## How the recap is calculated

- The importer reads Android semantic segments and iPhone Timeline arrays. It uses the local date written in the record. It ignores raw GPS signals and path breadcrumbs.
- It identifies stops from visits of 30 minutes or more, favoring populated cities and grouping nearby ground stops within 45 km. Flights use activity endpoints and nearby airport matches. Ground-only activity exports without visits can also provide endpoints.
- Travel between stops uses the dominant recorded transport mode. Distances outside 75% to 300% of the direct distance, including missing totals, are replaced by a marked great-circle estimate. Routes are illustrative. The country counter uses distinct country or territory codes.
- Review inferred stops and distances with the pencil before exporting. The recap counts only the trips included in the export.

## Development

`npm test` checks synthetic imports, visits, estimates and demo data. `npm run build` creates static assets in dist. Waybound uses React, TypeScript, Vite and Mediabunny. The app uses Three.js vector math and WebGL 2 to project an 8192 × 4096 globe texture with mipmap filtering. Devices without suitable graphics support use a lower-resolution canvas fallback.

## Local data and credits

- [GeoNames](https://www.geonames.org/export/) cities15000 extract, reduced to names, positions, country codes and populations under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Natural Earth](https://www.naturalearthdata.com/) 1:10m coastlines, local roads, rivers and regional boundaries, 1:50m land polygons and land boundaries, plus 1:10m shaded relief and ocean bathymetry (GRAY_HR_SR_OB_DR), public domain.
- [OurAirports](https://ourairports.com/data/) public domain airport coordinates, country codes and municipalities for scheduled medium and large airports.
- Earth night imagery from [three-globe examples](https://github.com/vasturiano/three-globe/tree/master/example/img). Flags from [flag-icons](https://github.com/lipis/flag-icons).
- `npm run data` optionally refreshes the city and land datasets. The globe uses a precomputed texture independent of these updates. The bundled files work offline.
- To rebuild the close-up vector overlay, run `node scripts/map-lines.mjs <folder>` with the Natural Earth 10m GeoJSON files for roads, rivers_lake_centerlines, admin_1_states_provinces_lines and coastline.


Made with ❤️ by **Amit Wani** in collaboration with [@wander.with.curls](https://www.instagram.com/wander.with.curls/).
