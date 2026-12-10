# BKK Rail

One place to plan a trip across all of Bangkok's urban rail lines (BTS, MRT, Airport Rail Link and the SRT Red Lines). Type where you're going **from** and **to** and pick your **rider type** (Standard, Student or Senior). You get one route across every line, with the **total fare**, the **fare per line**, the **payment methods** each line accepts, and the route drawn on a map with every station.

The app is bilingual (Thai and English), has no backend, and is static-first. Route and fare are worked out in the browser from versioned JSON data files, so changing a fare means editing data, not code.

> Status: Phases 0–6 built with seed data for 4 lines (BTS Sukhumvit, BTS Silom, MRT Blue, ARL). **Fares are placeholders** until the real tables are sourced (Phase 7).
> Spec: [docs/bangkok-rail-planner-spec.md](docs/bangkok-rail-planner-spec.md) · Design canvas: https://claude.ai/artifact/EKMasi5nwNkCTdPmqxq4ag

## Features (v1)

- Station search in Thai and English, by station code (`E4`, `BL22`) and by alias ("Airport", "MBK", "สนามบิน")
- Routing across all operating lines with Dijkstra (fewest changes preferred)
- Fare engine where the rules are data. The fare scheme is picked by trip date, so a future fare change switches on by itself.
- Payment methods per line, plus a "Pay with" summary for the whole trip
- Two map views: **Map** (real track shapes, MapLibre GL) and **Diagram** (schematic SVG)
- Pre-rendered SEO pages for stations, lines and popular routes, under `/en/` and `/th/`
- Works offline (PWA). Never asks for your location.

## Tech stack

Next.js (App Router, static export) · React · TypeScript (strict) · Tailwind CSS · Zod · next-intl · Zustand · MapLibre GL JS · Vitest · Playwright

## Project layout

```
app/[lang]/         pages: planner, station, line, route, map, fares, payment
components/         UI components
lib/data/           Zod schemas, data loader, cache
lib/routing/        graph + Dijkstra
lib/fare/           fare engine, rule types, payment summary
messages/           en.json, th.json
public/data/        manifest.json, network.json, geometry.geojson, diagram.json,
                    payments.json, fares/*.json, seo-routes.json
scripts/            validate-data.ts, build-geometry.ts
docs/               spec
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Static build into `out/` (copies the MapLibre worker first, flattens prefetch files after) |
| `npm start` | Serve `out/` locally |
| `npm test` | Unit tests (Vitest): data validation, routing, fare engine, payments, search |
| `npm run e2e` | End-to-end tests (Playwright, desktop + 360px), against `out/` |
| `npm run validate-data` | Check every data file (runs in CI) |
| `npm run check-seo` | Check every exported page: lang, one h1, canonical, hreflang, title/description length, sitemap |
| `npm run build-geometry -- --fetch` | Rebuild `geometry.geojson` from OpenStreetMap (Overpass); sources in `scripts/geometry-sources.json` |

Set `NEXT_PUBLIC_SITE_URL` to the real domain before a production build (default `https://bkk-rail.example`).

## Updating data

1. Edit the JSON in `public/data/` (for example, add a new fare file with its `effectiveFrom`).
2. Bump `dataVersion` in `manifest.json`.
3. Push. CI validates the data, rebuilds and deploys. Open apps pick up the new version on their next load.

Fare numbers, station codes and payment rules must come from official sources. Each fare and payment entry carries a `source` URL.

## Attribution

Map line geometry © OpenStreetMap contributors (ODbL).
