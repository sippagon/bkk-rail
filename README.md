# BKK Rail

One place to plan a trip across all of Bangkok's urban rail lines (BTS, MRT, Airport Rail Link and the SRT Red Lines). Type where you're going **from** and **to** and pick your **rider type** (Standard, Student or Senior). You get one route across every line, with the **total fare**, the **fare per line**, the **payment methods** each line accepts, and the route drawn on a map with every station.

The app is bilingual (Thai and English), has no backend, and is static-first. Route and fare are worked out in the browser from versioned JSON data files, so changing a fare means editing data, not code.

> Status: all 10 operating lines (195 stations) with standard fares. MRT Blue, SRT Red Lines, ARL and Gold Line fares match official or confirmed prices. BTS, Purple, Yellow and Pink per-station steps are partly estimated, and the app says so on any trip that uses them. Student and senior fares are only in the data for BTS and the SRT Red Lines.
> Spec: [docs/bangkok-rail-planner-spec.md](docs/bangkok-rail-planner-spec.md) · Research notes: [docs/research-fares-network.md](docs/research-fares-network.md) · Design canvas: https://claude.ai/artifact/EKMasi5nwNkCTdPmqxq4ag

## Features

- Station search in Thai and English, by station code (`E4`, `BL22`) and by alias ("Airport", "DMK", "MBK", "สนามบิน")
- Routing across all operating lines with Dijkstra (fewest changes preferred), including the MRT Blue loop and the Pink Line branch
- Fare engine where the rules are data. The fare file is picked by trip date, so a future fare change switches on by itself
- Payment methods per line, plus a "Pay with" summary for the whole trip
- Two map views: **Map** (real track shapes from OpenStreetMap on an OpenFreeMap basemap) and **Diagram** (hand-laid schematic, 0/45/90° lines)
- Light and dark theme (follows the device setting until you pick one)
- Pre-rendered pages for every station and line, popular routes, the network map, fares and payment, under `/en/` and `/th/`
- Never asks for your location

Not built yet: offline use (Service Worker), CI pipeline, Lighthouse checks (Phase 8 in the plan).

## Tech stack

Next.js (App Router, static export) · React · TypeScript (strict) · Tailwind CSS · Zod · next-intl · Zustand · MapLibre GL JS · Vitest · Playwright

## Project layout

```
app/[lang]/         pages: planner, station, line, route, map, fares, payment
components/         UI components (planner, map + diagram, guide pages, theme toggle)
lib/data/           Zod schemas, data loader, validation, places/interchanges
lib/routing/        graph + Dijkstra + trip planning
lib/fare/           fare engine, rule types, payment summary
messages/           en.json, th.json
public/data/        manifest.json, network.json, geometry.geojson, diagram.json,
                    payments.json, fares/*.json (one file per operator), seo-routes.json
scripts/            validate-data, build-geometry, build-diagram, check-seo, build helpers
docs/               spec, research notes
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Static build into `out/` (copies the MapLibre worker first, flattens prefetch files after) |
| `npm start` | Serve `out/` locally |
| `npm test` | Unit tests (Vitest): data validation, routing, fare engine and rules, payments, search, known fares |
| `npm run e2e` | End-to-end tests (Playwright, desktop + 360px) against `out/`. Needs `npx playwright install chromium` once |
| `npm run validate-data` | Check every data file: references, fare periods, every station within 100 m of its track |
| `npm run check-seo` | Check every exported page: lang, one h1, canonical, hreflang, title/description length, sitemap |
| `npm run build-geometry -- osm-export.json` | Rebuild `geometry.geojson` and the track km between stations from an OSM export. `-- --fetch` downloads a new export from Overpass first. Relations per line: `scripts/geometry-sources.json` |
| `npm run build-diagram` | Rebuild `diagram.json` from the hand-placed points in `scripts/diagram-anchors.json` |

Set `NEXT_PUBLIC_SITE_URL` to the real domain before a production build (default `https://bkk-rail.example`).

## Updating data

1. Edit the JSON in `public/data/`. For a fare change, add a new file in `fares/` with its `effectiveFrom` and end the old one with `effectiveTo`, then list it in `manifest.json`.
2. New or moved stations: update `network.json`, then run `npm run build-geometry -- osm-export.json` (track km) and add the station to `scripts/diagram-anchors.json` if it is an end or an interchange, then `npm run build-diagram`.
3. Bump `dataVersion` in `manifest.json`. Open apps pick up the new data on their next load.
4. Run `npm run validate-data` and `npm test`, then rebuild and deploy (the pre-rendered pages show fares for the build date).

Fare numbers, station codes and payment rules should come from official sources. Each fare and payment entry carries a `source`. A fare file with `"placeholder": true` holds estimated numbers; the app tells riders when a trip uses one.

## Attribution

Track shapes and station positions © OpenStreetMap contributors (ODbL). Basemap: OpenFreeMap, © OpenMapTiles, data from OpenStreetMap.
