# BKK Rail: Bangkok rail route and fare planner

Requirements and implementation spec, written to hand to a coding agent.

- Status: design approved, ready for implementation
- Design canvas (UI mockups): https://claude.ai/artifact/EKMasi5nwNkCTdPmqxq4ag
- Date: 10 Dec 2026

---

## 1. Goal

Bangkok's urban rail is split across several operators (BTS, MRT, Airport Rail Link, SRT Red Lines). Each has its own website, map and fare calculator. Build one single-page web app (SPA) where a rider:

1. types where they are going **from** and **to**,
2. picks their **rider type**,
3. gets **one route** across all lines, with the **total fare**, the **fare per line**, the **accepted payment methods** per line, and the route drawn on a **map that shows every station and the real shape of the lines**.

### Non-goals (v1)

- No GPS or location permission. The user always types the origin.
- No real-time train positions or arrival times (no public source exists).
- No ticket purchase or payment.
- No route options (no "fastest / cheapest / fewest changes" choice). The app shows one best route.
- No 3D map. (Considered and dropped for v1. See §12.)
- No user accounts or backend.

---

## 2. Key decisions from the design discussion

| Topic | Decision |
|---|---|
| Data source | There is no free public API for Bangkok rail fares, lines or payment methods. All of it lives in **versioned JSON data files** maintained by us and loaded by the app at runtime. Updating a fare means editing data, not code. |
| "Real-time" | Fares and lines change a few times a year, not live. The data files are updated by hand when a policy changes. |
| Fare logic | **Engine = code, rules = data.** The fare scheme is chosen by **trip date** (`effectiveFrom` / `effectiveTo`), so a future fare change can be added in advance and switches on by itself. |
| Rider types | Exactly three: **Standard, Student, Senior**. |
| Payment methods | Shown per line segment (e.g. Cash, Rabbit card, Credit/debit tap), plus a one-line trip summary ("Cash works for the whole trip…"). Stored as data. |
| Station codes | Every station label shows its official code (e.g. **N8** Mo Chit, **E4** Asok, **A1** Suvarnabhumi). Interchanges show all codes (e.g. **N2 · A8** Phaya Thai). |
| Map | 2D. Default view draws lines with their **real track shape** (e.g. ARL bends south after Lat Krabang into Suvarnabhumi). Optional **Diagram** toggle for a clean schematic. |
| Theme | Black and white (neutral dark), not dark blue. Only the train lines use their official colors. |
| Language | Thai and English, switchable. Station search works in both. |
| Coverage | All currently operating lines (see §4.1), not only the ones in the mockup. |
| SEO | Must be findable on Google in English and Thai. Pages are pre-rendered static HTML (not a client-only SPA), with `/en/` and `/th/` URLs, station / line / popular-route pages and structured data. See §9. |

---

## 3. UI / UX spec

See the design canvas for the three screens: **Desktop · Route result on station map**, **Mobile · Search**, **Mobile · Route and fare**.

### 3.1 Visual style

| Token | Value |
|---|---|
| Background | `#0A0A0A` (app), `#0F0F0F` (map area) |
| Panel | `#141414` |
| Card | `#1A1A1A` / input `#1C1C1C` |
| Border | `#2E2E2E` (chips `#3A3A3A`) |
| Text | `#FAFAFA` primary, `#D4D4D4` secondary, `#A1A1A1` muted |
| Selected control | white background `#FAFAFA`, black text |
| Font | IBM Plex Sans Thai (covers Thai + Latin), weights 400/500/600/700 |
| Radius | inputs 12–14px, cards 14–16px, chips pill |

Line colors are data (`lines[].color`). The mockup used: BTS Sukhumvit `#7CC242`, BTS Silom `#0B7A45`, MRT Blue `#2E6BD6`, ARL `#C8344F`. **Verify all line colors against the official maps** and add the rest (Purple, Yellow, Pink, Gold, Dark Red, Light Red).

Accessibility: text contrast ≥ 4.5:1, touch targets ≥ 44px, real `<button>`/`<input>`/`<label>`, `aria-label` on icon-only buttons, keyboard-navigable autocomplete. Don't rely on line color alone: always show the line name or code next to it.

### 3.2 Desktop layout (≥ 1024px)

Left panel (~400px, scrolls) + map filling the rest.

Left panel, top to bottom:
1. **Header**: app name, TH/EN language toggle.
2. **From / To inputs** with a swap button. Each input is an autocomplete (see §3.4).
3. **Rider**: segmented control, Standard | Student | Senior. Default Standard; remember the choice in `localStorage`.
4. **Your trip** card: total time (≈), number of stops and changes, then a vertical timeline:
   - board station (name + code)
   - line segment: line badge (line color), number of stops, ≈ minutes, **payment chips** for that line
   - transfer: "Walk to <line> · ≈ N min"
   - … repeat …
   - exit station (name + code)
5. **Fare** card:
   - fare-rules picker: "Rules for <trip date> ▾" (defaults to today; lets the user see fares on another date, e.g. after a policy change)
   - one row per fare component (per operator/segment)
   - discount/cap row when applicable ("Cap or transfer discount −฿X")
   - **Total · <rider type>**, large
   - **Pay with** note (see §6.3)

Map area: route highlighted (thick, full color), the rest of the network dimmed. Controls: zoom in, zoom out, fit route. Legend at the bottom (line colors, interchange symbol). Toggle **Map | Diagram** (§7).

### 3.3 Mobile layout (< 1024px)

- **Search screen**: map overview at the top, bottom sheet with "Plan a trip": From / To inputs + swap, rider segmented control, **Recent** trips (last 5, stored locally). No "near you".
- **Route screen**: back button + "From → To" and "<rider> · rules for <date>" in a top bar; map with the route; bottom sheet with total time and total fare, one card per line segment (line color bar, line name, from → to, stops, payment chips, segment fare), the transfer walk between them, the discount row and the Pay-with note.

### 3.4 Station search (autocomplete)

- Matches Thai name, English name, station code (`E4`, `bl22`), and aliases (e.g. "Airport", "สนามบิน", "Terminal 21" → Asok/Sukhumvit, "MBK" → National Stadium). Aliases are data.
- Case-, space- and diacritic-insensitive. Thai tone marks are ignored for matching.
- Each result shows: name in the current language, the other language smaller, line badges and codes.
- Interchange complexes (several stations that are one walk apart, e.g. Asok + Sukhumvit) can be picked as one place. The router chooses which platform.
- If From = To, show a friendly message instead of a route.

### 3.5 States

- Empty (no From/To): map shows the whole network.
- No route found: "No rail route between these stations" (e.g. disconnected data).
- Data failed to load: retry button. If a cached copy exists (Service Worker / `localStorage`), use it and show "Using saved data from <date>".
- Fare unknown for a segment (missing data): show the segment with "Fare not available" and exclude it from the total, clearly labelled "Total excludes …".

### 3.6 Language

- All UI strings in `i18n/en.json` and `i18n/th.json`.
- Station and line names come from data (`name.en`, `name.th`).
- Remember the language in `localStorage`. Default from `navigator.language` (th → Thai, else English).

---

## 4. Data

All data lives in static JSON files served next to the app (or from a separate data repo / CDN). The app downloads `manifest.json` first, then the files it lists. **No code change is needed to update stations, fares or payment methods.**

```
/data
  manifest.json
  network.json          # operators, lines, stations, interchanges, aliases
  geometry.geojson      # real track shapes, one LineString per line (or per branch)
  diagram.json          # schematic coordinates for the Diagram view
  payments.json         # payment methods and which lines accept them
  fares/
    <effectiveFrom>_<id>.json   # one file per fare scheme period
```

### 4.1 Coverage required for v1

All lines operating today. **Verify the current station lists against the operators' official maps.**

- BTS Sukhumvit Line (Khu Khot ↔ Kheha)
- BTS Silom Line (National Stadium ↔ Bang Wa)
- BTS Gold Line
- MRT Blue Line (full loop + extensions)
- MRT Purple Line
- MRT Yellow Line (monorail)
- MRT Pink Line (monorail, including any branch in operation)
- Airport Rail Link (Phaya Thai ↔ Suvarnabhumi, 8 stations)
- SRT Dark Red Line and Light Red Line

New lines (e.g. MRT Orange Line when it opens) are added as data only.

### 4.2 `manifest.json`

```json
{
  "schemaVersion": 1,
  "dataVersion": "2026-12-10.1",
  "updatedAt": "2026-12-10T08:00:00Z",
  "files": {
    "network": "network.json",
    "geometry": "geometry.geojson",
    "diagram": "diagram.json",
    "payments": "payments.json",
    "fares": ["fares/2025-10-01_flat20.json", "fares/2027-01-01_unified.json"]
  }
}
```

The app caches data by `dataVersion` and refetches when it changes.

### 4.3 `network.json`

```json
{
  "operators": [
    { "id": "bts", "name": { "en": "BTS Skytrain", "th": "รถไฟฟ้าบีทีเอส" } },
    { "id": "mrt", "name": { "en": "MRT", "th": "รถไฟฟ้ามหานคร" } },
    { "id": "arl", "name": { "en": "Airport Rail Link", "th": "แอร์พอร์ต เรล ลิงก์" } },
    { "id": "srt", "name": { "en": "SRT Red Lines", "th": "รถไฟชานเมืองสายสีแดง" } }
  ],
  "lines": [
    {
      "id": "bts-sukhumvit",
      "operatorId": "bts",
      "name": { "en": "BTS Sukhumvit Line", "th": "สายสุขุมวิท" },
      "shortName": { "en": "BTS Sukhumvit", "th": "BTS สุขุมวิท" },
      "color": "#7CC242",
      "textColor": "#0A0A0A",
      "stations": ["N8", "N7", "N5", "N4", "N3", "N2", "N1", "CEN", "E1", "E2"],
      "avgMinutesBetweenStations": 2,
      "segmentMinutes": { "N8-N7": 2 },
      "fareGroup": "bts-main"
    }
  ],
  "stations": [
    {
      "id": "N2",
      "lineId": "bts-sukhumvit",
      "code": "N2",
      "name": { "en": "Phaya Thai", "th": "พญาไท" },
      "lat": 13.7568,
      "lng": 100.5339,
      "aliases": ["Phayathai"],
      "complexId": "phaya-thai"
    }
  ],
  "complexes": [
    {
      "id": "phaya-thai",
      "name": { "en": "Phaya Thai", "th": "พญาไท" },
      "stationIds": ["N2", "A8"]
    }
  ],
  "transfers": [
    { "from": "N2", "to": "A8", "walkMinutes": 5, "sameFareSystem": false }
  ]
}
```

Rules:
- A **station** belongs to exactly one line. A physical interchange is several stations linked by `transfers` and grouped by a `complexId`.
- `id` must be unique across the network. Use the official code where it is unique. Where two lines share a code (e.g. "CEN" Siam serves both BTS lines), use one station on both lines: list `CEN` in both lines' `stations` arrays and give the station a `lineIds` array instead of `lineId`. Pick one convention and enforce it in validation.
- `stations` order in a line = travel order. Branches (e.g. Pink Line branch, Red Lines) are separate `lines` entries or a `branches` field. Pick one.
- `transfers` are bidirectional unless `oneWay: true`.
- Travel time: `segmentMinutes` overrides `avgMinutesBetweenStations` for specific pairs.
- Coordinates: from OpenStreetMap or official sources. **Station codes and coordinates must be verified**; the codes in the mockup were filled in from general knowledge.

Station codes used in the mockup (to verify):
- BTS Sukhumvit: N8 Mo Chit, N7 Saphan Khwai, N5 Ari, N4 Sanam Pao, N3 Victory Monument, N2 Phaya Thai, N1 Ratchathewi, CEN Siam, E1 Chit Lom, E2 Phloen Chit, E3 Nana, E4 Asok, E5 Phrom Phong, E6 Thong Lo, E7 Ekkamai, E8 Phra Khanong, E9 On Nut
- BTS Silom: W1 National Stadium, CEN Siam, S1 Ratchadamri, S2 Sala Daeng, S3 Chong Nonsi
- ARL: A8 Phaya Thai, A7 Ratchaprarop, A6 Makkasan, A5 Ramkhamhaeng, A4 Hua Mak, A3 Ban Thap Chang, A2 Lat Krabang, A1 Suvarnabhumi
- MRT Blue: BL13 Chatuchak Park, BL14 Phahon Yothin, BL15 Lat Phrao, BL16 Ratchadaphisek, BL17 Sutthisan, BL18 Huai Khwang, BL19 Thailand Cultural Centre, BL20 Phra Ram 9, BL21 Phetchaburi, BL22 Sukhumvit, BL23 Queen Sirikit National Convention Centre, BL24 Khlong Toei, BL25 Lumphini, BL26 Silom, BL27 Sam Yan, BL28 Hua Lamphong

### 4.4 `geometry.geojson` (real track shape)

A GeoJSON `FeatureCollection`. One `LineString` (or `MultiLineString`) per line, with `properties.lineId`. Source: OpenStreetMap railway ways (`railway=subway|light_rail|monorail|rail` with the route relation for each line), simplified (Douglas–Peucker, ~5 m tolerance) and joined into one path per line.

- Must show real bends, e.g. the ARL turning south after Lat Krabang (A2) into Suvarnabhumi (A1), the MRT Blue loop, the Gold Line hook.
- OSM data is ODbL. Show the attribution "© OpenStreetMap contributors" on the map.
- Write a one-off script (`scripts/build-geometry.ts`) that turns an OSM export (Overpass JSON) into this file, so it can be regenerated. Check the result by eye; OSM has gaps and duplicate ways.

### 4.5 `diagram.json` (schematic view)

```json
{
  "viewBox": [0, 0, 1200, 900],
  "stations": { "N8": [260, 90], "A1": [1090, 470] },
  "lines": { "arl": [[260, 390], [990, 390], [1090, 470]] },
  "labels": { "N2": "left", "A6": "below" }
}
```

Lines are drawn with 0°, 45° and 90° segments only. Keep the real direction of each line (the ARL still turns down at Lat Krabang). Hand-authored; can be partly generated from the geographic coordinates and then adjusted.

### 4.6 `payments.json`

```json
{
  "methods": [
    { "id": "cash", "name": { "en": "Cash", "th": "เงินสด" }, "note": { "en": "Single-journey ticket or token", "th": "บัตร/เหรียญโดยสารเที่ยวเดียว" } },
    { "id": "rabbit", "name": { "en": "Rabbit card", "th": "บัตรแรบบิท" } },
    { "id": "emv", "name": { "en": "Credit / debit tap", "th": "แตะบัตรเครดิต/เดบิต" } },
    { "id": "mangmoom", "name": { "en": "Mangmoom card", "th": "บัตรแมงมุม" } }
  ],
  "acceptance": [
    { "lineIds": ["bts-sukhumvit", "bts-silom", "bts-gold"], "methods": ["cash", "rabbit"], "effectiveFrom": "2026-01-01", "source": "<url>" },
    { "lineIds": ["arl"], "methods": ["cash", "emv"], "effectiveFrom": "2025-11-08", "source": "<url>" },
    { "lineIds": ["mrt-blue", "mrt-purple", "mrt-yellow", "mrt-pink"], "methods": ["cash", "emv", "mangmoom"], "effectiveFrom": "2026-06-01", "source": "<url>" }
  ]
}
```

Facts gathered during the discussion (Dec 2026). **Verify before launch**, as they keep changing:
- BTS (Green and Gold lines): Rabbit card or cash. No contactless bank card at the gates.
- Airport Rail Link: contactless credit/debit cards accepted at all stations since 8 Nov 2025, plus cash tokens.
- MRT: moving fully to EMV contactless (bank cards or the Mangmoom EMV card) during 2026. Old MRT cards stop being accepted on the Blue and Purple lines from 1 Jun 2026. Accepted card types can differ by line.
- SRT Red Lines: contactless accepted. Confirm the other methods.

Every `acceptance` entry carries a `source` URL so whoever maintains the data can recheck it.

### 4.7 Fare files: `fares/<effectiveFrom>_<id>.json`

One file per fare scheme period. The engine picks the scheme(s) whose `effectiveFrom ≤ tripDate < effectiveTo` (missing `effectiveTo` = still in force).

```json
{
  "id": "unified-2027",
  "name": { "en": "Unified fare", "th": "ค่าโดยสารร่วม" },
  "effectiveFrom": "2027-01-01",
  "effectiveTo": null,
  "source": "<url to official announcement>",
  "riderTypes": ["standard", "student", "senior"],
  "products": [
    {
      "fareGroup": "bts-main",
      "rule": { "type": "stationCountTable", "table": [17, 17, 20, 23, 26, 30, 33, 37, 40, 43, 45], "maxFare": 45 }
    },
    {
      "fareGroup": "arl",
      "rule": { "type": "odMatrix", "matrix": { "A8-A1": 45, "A8-A2": 45 } }
    },
    {
      "fareGroup": "bts-extension",
      "rule": { "type": "flat", "amount": 15 }
    }
  ],
  "riderAdjustments": {
    "student": [{ "fareGroups": ["bts-main"], "type": "percentOff", "value": 0, "requires": { "en": "Student Rabbit card", "th": "บัตรแรบบิทนักเรียน" } }],
    "senior":  [{ "fareGroups": ["*"], "type": "percentOff", "value": 50, "requires": { "en": "Senior card / ID", "th": "บัตรผู้สูงอายุ" } }]
  },
  "tripRules": [
    { "type": "transferDiscount", "between": ["mrt-blue", "mrt-purple"], "amount": 0 },
    { "type": "tripCap", "amount": 45, "appliesTo": ["*"], "riderTypes": ["standard", "student", "senior"] }
  ]
}
```

**All numbers above are placeholders to show the shape, not real fares.** The real tables must be filled in from official sources. Each file has a `source`.

Supported `rule.type` values (implement all of them; add new ones as new code + data when needed):

| type | Meaning |
|---|---|
| `flat` | Same price for any ride within the fare group |
| `stationCountTable` | Price by number of stations travelled (index = stations, clamp to last entry), optional `maxFare` |
| `odMatrix` | Exact price per origin–destination pair (symmetric unless `directional: true`) |
| `distanceTable` | Price by km bands (`[{ "upToKm": 5, "fare": 17 }, …]`) |
| `zoneTable` | Price by zones crossed (needs `stationZone` map) |

`riderAdjustments.type`: `percentOff`, `amountOff`, `fixed`, `free`. Optional `requires` text is shown under the total (e.g. "Needs a student Rabbit card").

`tripRules` apply after per-segment fares:

| type | Meaning |
|---|---|
| `tripCap` | Total for the whole journey (optionally only for some lines/rider types) cannot exceed `amount` |
| `transferDiscount` | Subtract `amount` when the route changes between the listed lines |
| `noEntryFeeOnTransfer` | When two consecutive segments are in the same fare system (no exit through gates), charge them as one ride: concatenate the stations and price once |

Fare policy context from the discussion (**re-check current status before filling data**):
- A 20-baht flat fare for **registered Thai citizens** (registered on the "Tang Rat" app) started on all electric train lines on 1 Oct 2025. Unregistered riders paid the standard fare.
- In June 2026 the Cabinet approved a unified fare (17–45 baht), expected from 1 Jan 2027, and revoked the 20-baht flat-fare resolution.
- The rider types were deliberately cut to Standard / Student / Senior. If a registration-based fare is still in force when building, either model it as a `tripRules` note ("Registered Thai citizens may pay ฿20, see <source>") shown under the total, or ask the product owner before adding a fourth rider type.

### 4.8 Data validation

- Define all schemas with **Zod** (or JSON Schema) in `src/data/schema.ts`; the same schema validates at build time (CI) and at runtime.
- `scripts/validate-data.ts` (run in CI on every push to the data) checks:
  - every station id referenced by lines, transfers, complexes, diagram, geometry exists
  - every line has a `fareGroup` that some fare file covers for every date from today onward (warn if a gap)
  - fare periods for the same `fareGroup` don't overlap
  - `odMatrix` covers every station pair of its group (or warns)
  - colors are valid hex, both `en` and `th` names exist
  - every geometry line passes within 100 m of each of its stations
- A bad data file must never reach production: CI fails.

---

## 5. Routing

- Build a graph at load time:
  - **node** = station on a line
  - **ride edge** = consecutive stations on a line, weight = travel minutes
  - **transfer edge** = from `transfers`, weight = `walkMinutes` + **transfer penalty** (default 4 min, configurable in `manifest` or a `settings.json`) to prefer fewer changes
  - **origin/destination** = all stations of the chosen complex (multi-source / multi-target)
- Algorithm: Dijkstra (graph is ~200 nodes, runs instantly in the browser). No server.
- Return **one** route: lowest weighted time. Tie-break: fewer transfers, then lower total fare.
- Output a list of **legs**: `{ lineId, fromStationId, toStationId, stationIds[], minutes }` and **transfers**: `{ fromStationId, toStationId, walkMinutes }`.
- Times are estimates ("≈"). Don't show clock times.

---

## 6. Fare engine

Pure functions, no UI, fully unit-tested: `src/fare/engine.ts`.

```ts
calculateFare(route: Route, riderType: 'standard' | 'student' | 'senior', tripDate: Date, data: FareData): FareResult
```

Steps:
1. Select active fare schemes for `tripDate` (per `fareGroup`).
2. Split the route legs into **fare segments**: consecutive legs in the same `fareGroup` with no gate exit between them (`noEntryFeeOnTransfer`) are merged into one segment.
3. Price each segment with its `rule`.
4. Apply `riderAdjustments` for the rider type.
5. Apply `tripRules` in order (transfer discounts, then caps).
6. Return:

```ts
type FareResult = {
  scheme: { id: string; name: I18n; source: string }[];
  segments: { fareGroup: string; lineIds: string[]; from: string; to: string; amount: number | null; note?: I18n }[];
  adjustments: { label: I18n; amount: number }[];   // negative = discount
  total: number | null;                              // null if any segment unknown
  partialTotal?: number;                             // when some segments are unknown
  requirements: I18n[];                              // e.g. "Needs a student Rabbit card"
};
```

### 6.1 Payment summary

```ts
paymentSummary(route: Route, tripDate: Date, payments: PaymentsData): {
  perLeg: { lineId: string; methods: string[] }[];
  commonToAll: string[];            // methods accepted on every leg
}
```

Pay-with sentence rules (i18n templates):
- If `commonToAll` contains a card method → "You can tap one card for the whole trip."
- Else if `commonToAll` contains `cash` → "Cash works for the whole trip. <Method> only works on the <line> part." (list methods that only some legs accept)
- Else → "No single payment method works for the whole trip. You need <X> for <line> and <Y> for <line>."

### 6.2 Unit tests (minimum)

- Each `rule.type` with edge cases (0 stations, beyond table length, max fare)
- Segment merging across a same-operator interchange vs. a cross-operator interchange
- Rider adjustments for each type
- Trip cap and transfer discount ordering
- Scheme selection on the boundary dates (`effectiveFrom` inclusive, `effectiveTo` exclusive), timezone **Asia/Bangkok**
- Missing fare data → `total: null`, `partialTotal` set
- Payment summary sentences for: all-card trip, cash-only common, nothing common

---

## 7. Map rendering

Two views, toggle **Map | Diagram**, remembered in `localStorage`. Default: **Map**.

### 7.1 Map view (real geography)

- **MapLibre GL JS**, with the line shapes from `geometry.geojson` and stations from `network.json`.
- Basemap: minimal dark style. Either no tiles (lines over a plain `#0F0F0F` background plus a light road/river layer from a free vector source) or a free/self-hosted OSM-based vector style. Avoid any paid tile provider unless approved. Attribution required.
- Layers: dimmed network lines (opacity 0.4), highlighted route legs (full color, wider), station dots (white dot with dark outline; interchanges = bigger ring), labels "**CODE** Name" (code bold), hidden by collision detection at low zoom, all shown when zoomed in.
- On route result: fit bounds to the route with padding (account for the left panel / bottom sheet).
- Origin marker: white circle. Destination marker: white rounded square.
- Tap a station → small popover: name TH/EN, codes, lines, "Set as From" / "Set as To".

### 7.2 Diagram view (schematic)

- SVG from `diagram.json`, same styling as the mockup: 0/45/90° segments, all stations, codes on labels, route highlighted, rest dimmed.
- Pan/zoom with pointer + wheel + pinch (e.g. a small pan-zoom helper or d3-zoom).
- "Schematic map · not to scale" label.

---

## 8. Tech stack

There is **no backend / BFF**: all data is static JSON, and route + fare are calculated in the browser. Next.js is used to pre-render the SEO pages (§9), not to run a server. No API routes are needed (except an optional revalidation hook, see below).

| Part | Choice |
|---|---|
| Framework | **Next.js (App Router) + React + TypeScript** (strict) |
| SEO pages | Server Components + **static generation** (`generateStaticParams`) for every `/[lang]/` home, station, line, popular-route, map, fares and payment page |
| Planner UI | Client Components (`"use client"`): StationSearch, RiderToggle, TripTimeline, FareCard, PayWith, MapView, DiagramView |
| Route + fare engine | Plain TypeScript modules with no React or Next.js imports, so they run in the browser, at build time (for SEO page fare text) and in unit tests |
| Data schemas | **Zod** (same schema at build time, in CI and at runtime) |
| i18n | **next-intl**, `/en/` and `/th/` path prefixes, messages in `messages/en.json` and `messages/th.json` |
| SEO helpers | Next.js `metadata` / `generateMetadata` (title, description, canonical, hreflang `alternates.languages`, Open Graph), `app/sitemap.ts`, `app/robots.ts`, `opengraph-image.tsx` per station/route page |
| Map | **MapLibre GL JS**, loaded with `next/dynamic` (`ssr: false`) only when the map is visible; **SVG** for the Diagram view |
| Styling | Tailwind CSS (or CSS Modules) with the colors from §3.1 as CSS variables / theme tokens |
| Font | `next/font` with IBM Plex Sans Thai (Thai + Latin subsets, `display: swap`) |
| State | React state + a small store (Zustand) for from / to / rider / date / view |
| URL state | Route pages use clean paths (§9.2); rider, date and view are query parameters (`?rider=student&date=2027-01-05&view=diagram`), which must not create separate indexed pages (canonical points to the clean path) |
| Offline | PWA: Service Worker caches the app shell and the last data version (works offline on the train) |
| Tests | Vitest (engine, routing, data validation), Playwright (one end-to-end flow on desktop + mobile viewport) |
| Hosting | **To be decided** (Vercel or Cloudflare Pages / Workers). Keep the app host-neutral: no host-specific APIs in app code. |

**Data updates and rebuilding (host-neutral):**
- Preferred: pages use static generation with **revalidation** (ISR / on-demand `revalidatePath`). After a data change, CI calls a protected revalidate endpoint so only the affected pages regenerate. Works on Vercel and on Cloudflare via the OpenNext adapter.
- Fallback: if the chosen host only serves static files (`output: "export"`), a data change triggers a **full static rebuild + deploy** in CI. With ~200 stations × 2 languages plus a few hundred route pages this is still fast.
- Either way, the planner reads `manifest.json` at runtime, so the interactive results update as soon as the new data is deployed.

Suggested structure:

```
app/
  [lang]/
    page.tsx                    # home + planner
    station/[slug]/page.tsx
    route/[slug]/page.tsx
    line/[slug]/page.tsx
    map/page.tsx
    fares/page.tsx
    payment/page.tsx
    layout.tsx                  # html lang, fonts, next-intl provider
  sitemap.ts
  robots.ts
  api/revalidate/route.ts       # optional, only if the host supports revalidation
components/                     # client + server UI components
lib/
  data/                         # loader, schema.ts (Zod), cache
  routing/                      # graph.ts, dijkstra.ts
  fare/                         # engine.ts, rules/*.ts, payments.ts
  seo/                          # metadata helpers, JSON-LD builders
messages/                       # en.json, th.json
public/data/                    # manifest.json, network.json, geometry.geojson, diagram.json, payments.json, fares/*, seo-routes.json
scripts/                        # validate-data.ts, build-geometry.ts
```

---

## 9. SEO (Google, for foreigners and Thai users)

Goal: people searching Google in English **or** Thai for a station, a trip or a fare land on this site. Example searches to rank for:
- EN: "Mo Chit to Suvarnabhumi airport train", "Asok BTS fare", "Bangkok skytrain map", "BTS MRT fare calculator", "how to get to Suvarnabhumi by train"
- TH: "หมอชิต ไป สุวรรณภูมิ", "ค่ารถไฟฟ้า อโศก", "แผนที่รถไฟฟ้า", "คำนวณค่ารถไฟฟ้า", "แอร์พอร์ตลิงก์ ราคา"

### 9.1 Rendering: every SEO page is real HTML

- All pages below are **pre-rendered at build time** from the data files (Next.js static generation). The HTML must already contain the title, headings, station list, route steps and fare text, without JavaScript. Google can run JS, but pre-rendered HTML is indexed faster and more reliably, and link previews (LINE, Facebook, X) need it.
- The interactive planner (search, map) hydrates on top of the same page.
- A data update regenerates these pages (revalidation, or a full static rebuild on a static-only host; see §8), so fares in the HTML stay current. The app code itself is unchanged.

### 9.2 Bilingual URLs

Language in the path, one URL per language per page:

```
/en/                                   home / planner
/th/
/en/station/asok-e4/                   station page (slug = English name + code)
/th/station/asok-e4/                   same slug in Thai version (Thai text on page)
/en/route/mo-chit-n8-to-suvarnabhumi-a1/
/th/route/mo-chit-n8-to-suvarnabhumi-a1/
/en/line/airport-rail-link/
/en/map/                               full network map page
/en/fares/                             how fares work, current fare rules, rider types
/en/payment/                           which card works on which line
```

- `/` redirects to `/en/` or `/th/` based on `Accept-Language` (302, not 301), and shows a language switcher. Never auto-redirect a page that already has a language in its path.
- Every page has `<html lang="en">` or `<html lang="th">`.
- **hreflang** on every page, both directions plus `x-default`:
  ```html
  <link rel="alternate" hreflang="en" href="https://<domain>/en/station/asok-e4/">
  <link rel="alternate" hreflang="th" href="https://<domain>/th/station/asok-e4/">
  <link rel="alternate" hreflang="x-default" href="https://<domain>/en/station/asok-e4/">
  ```
- `<link rel="canonical">` to the page itself (clean path, no query string).

### 9.3 Pages to generate

| Page type | Count (approx.) | Content |
|---|---|---|
| Station | one per station/complex × 2 languages | Name TH + EN, all codes, lines served, interchanges, payment methods per line, nearby connections, map snippet, "Plan a trip from here" (prefilled planner), links to popular routes from this station |
| Route | **popular pairs only**, not every pair (~200 stations² would be ~40,000 thin pages). Start with ~100–300 pairs: airports (A1 Suvarnabhumi, Don Mueang on the Red Line), Bang Sue / Krung Thep Aphiwat, Siam, Asok, Mo Chit, Chatuchak, Hua Lamphong, major malls and tourist spots. List kept in `data/seo-routes.json`. | H1 "Mo Chit (N8) to Suvarnabhumi (A1): route, fare and time" / Thai equivalent; step-by-step route, ≈ time, fare per rider type for the current fare period, payment methods, interchange tips, map, "Plan another trip". |
| Line | one per line | Station list in order with codes, colour, operator, payment methods, fare rules summary |
| Map | 1 | Full network (diagram) with text list of lines and stations |
| Fares / Payment / About | a few | Plain-language guides; date of last data update shown |

Other routes (not pre-generated) still work in the planner but are `noindex` (meta robots) to avoid thin duplicate pages.

Every page must have unique, useful text. No auto-spun filler: the content comes from the data (stations, fares, payment rules), with a short hand-written intro for the main pages and airports.

### 9.4 On-page basics

- `<title>` ≤ 60 chars, pattern: `Mo Chit to Suvarnabhumi Airport: Train Route & Fare | BKK Rail` / `หมอชิต ไป สุวรรณภูมิ: เส้นทางรถไฟฟ้า ค่าโดยสาร | BKK Rail`
- `<meta name="description">` ≤ 155 chars with the fare range and time, e.g. "BTS + Airport Rail Link, about 45 min, 1 change at Phaya Thai. Fare, payment methods and map."
- One `<h1>` per page; logical `<h2>` sections.
- Include common spellings and aliases in text where natural (e.g. "Phaya Thai (Phayathai)", "Suvarnabhumi Airport (BKK)", "Don Mueang (DMK)").
- Internal links: station ↔ line ↔ route pages, breadcrumbs (`Home › BTS Sukhumvit Line › Asok (E4)`).
- Images: map snapshots with descriptive `alt`, WebP/AVIF, explicit width/height.
- Open Graph + Twitter card tags per page (title, description, a generated OG image per route/station: line colours + "Mo Chit → Suvarnabhumi · ≈45 min").
- Show "Data updated <date>" on fare/route pages (freshness and trust).

### 9.5 Structured data (JSON-LD)

- Home: `WebSite` (with `SearchAction` pointing to the planner) and `WebApplication` (`applicationCategory: "TravelApplication"`, `offers.price: 0`).
- Station pages: `TrainStation` (or `SubwayStation` for MRT underground stations) with `name`, `alternateName` (Thai/English + code), `geo`.
- All pages: `BreadcrumbList`.
- Don't use FAQ markup expecting rich results (Google limits FAQ rich results to a small set of sites); a visible FAQ section on guides is still fine for content.
- Validate with Google's Rich Results Test in CI or before release.

### 9.6 Technical SEO

- `sitemap.xml` (index + per-language sitemaps) generated at build, including hreflang alternates; `robots.txt` pointing to it.
- Fast: Core Web Vitals "good" on mobile (LCP < 2.5 s, INP < 200 ms, CLS < 0.1). Load MapLibre and the map only when the map is in view or on interaction (don't block LCP with the map). Self-host the font subset (Thai + Latin) with `font-display: swap`.
- HTTPS, one canonical host (redirect `www` ↔ apex), trailing-slash rule consistent.
- Custom 404 page with search.
- No important content only inside the canvas/WebGL map: station names and route steps are always in HTML text.

### 9.7 Launch and tracking

- Register the domain in **Google Search Console** (both languages are on one property), submit the sitemap, watch coverage and hreflang errors.
- Optional: Bing Webmaster Tools.
- Privacy-friendly analytics (e.g. Plausible / Umami or GA4 with consent) to see which routes people search, and add those to `seo-routes.json`.
- A `.com` or `.co.th`/`.in.th` domain with a readable name helps both audiences. Domain choice is an open item.

### 9.8 SEO acceptance criteria

- [ ] View-source of a station or route page shows the full text content (no JS needed).
- [ ] Every page has correct `lang`, canonical, hreflang (en, th, x-default), unique title and description.
- [ ] Sitemap lists all indexable pages in both languages; `noindex` pages are not in it.
- [ ] Rich Results Test passes for home, a station page and a route page.
- [ ] Lighthouse SEO = 100 and Core Web Vitals "good" on a mid-range phone profile.
- [ ] Fare text on route pages matches the planner result for today's date after a data update and page regeneration.

---

## 10. Updating data (operations)

1. Edit the JSON file (new fare file with `effectiveFrom`, payment change, new station).
2. Bump `dataVersion` in `manifest.json`.
3. Push. CI runs `validate-data`. If it passes, CI deploys the new data and regenerates the SEO pages (revalidation, or full static rebuild, depending on the host; see §8).
4. Open apps pick up the new version on next load (and the Service Worker refreshes the cache).

Later (optional): a simple admin page or a Google Sheet that exports to the same JSON. Not in v1.

---

## 11. Acceptance criteria

- [ ] Typing "Mo Chit", "หมอชิต", "N8" or "mo chit" all find Mo Chit.
- [ ] Mo Chit → Suvarnabhumi returns BTS Sukhumvit N8 → N2, walk to A8, ARL A8 → A1, with stops, ≈ times, per-segment fares and a total, for each rider type.
- [ ] Changing the rider type updates the fare immediately; the choice survives a reload.
- [ ] Changing the "Rules for <date>" date to a date in a different fare period changes the fare according to that period's file.
- [ ] The trip shows payment chips per line and the correct Pay-with sentence.
- [ ] Map view draws the ARL with its real bend into Suvarnabhumi; all stations show "CODE Name" when zoomed in; the route is highlighted and fitted.
- [ ] Diagram view shows every station with codes and the highlighted route.
- [ ] TH/EN toggle switches all UI text and station names.
- [ ] Works at 360px wide (mobile layout with bottom sheet) and on desktop.
- [ ] No location permission is ever requested.
- [ ] Editing a fare number in a data file and bumping `dataVersion` changes the app's result with **no code change or rebuild of the app code**.
- [ ] Invalid data fails CI.
- [ ] Lighthouse: accessibility ≥ 95, performance ≥ 85 on mobile.
- [ ] All SEO criteria in §9.8 pass.

---

## 12. Out of scope / future ideas

- 3D map (elevated lines above the street, underground lines below). Dropped for v1 as too much work for the value.
- Live service alerts, timetables, first/last train times.
- Buses, boats, BRT.
- Route options (fastest / cheapest / fewest changes). Removed by product decision.
- Accounts, saved trips across devices.
- Admin UI for data editing.

---

## 13. Open items before launch

1. **Real fare tables** for every fare group, for the period in force now and the 1 Jan 2027 unified fare. Each with an official source URL.
2. **Verify station codes, names (TH/EN) and coordinates** for all lines (the mockup codes came from general knowledge).
3. **Verify payment acceptance** per line, with sources (changing during 2026).
4. **Student and senior rules** per operator: discount amount, which card/ID is needed.
5. **Line colors**: confirm official hex values.
6. **Interchange walk times** (rough estimates are fine for v1; e.g. Phaya Thai BTS ↔ ARL ≈ 5 min).
7. Decide how to show a registration-based fare (e.g. the 20-baht scheme) if one is still in force (§4.7).
8. App name ("BKK Rail" is a placeholder) and **domain**.
9. Initial list of popular routes for `seo-routes.json` (airports, major interchanges, tourist spots).
10. Short hand-written intro text (EN + TH) for the home page, airport stations and guide pages.

---

## 14. Implementation notes (10 Dec 2026)

Where the build differs from this spec, and why.

| Spec | Built | Why |
|---|---|---|
| §8 ISR or static export | Static export (`output: "export"`), full rebuild on data change | Hosting not decided; works on any static host incl. Vercel |
| §9.2 `/` redirects by Accept-Language (302) | `/` picks `/en/` or `/th/` in the browser from `navigator.language`, with plain links as fallback | No server with a static export |
| §4.3 Siam as one station with `lineIds` | One station per line (`CEN-SUK`, `CEN-SIL`); every interchange is a `complex` + `transfers` | One convention for all interchanges, simpler graph |
| §4.3 branches as separate lines | `extraPaths` on a line: Pink Line branch (PK10→MT01→MT02) and the MRT Blue loop closure (BL02→BL01) | Keeps one line per colour; the graph adds the extra track |
| §4.7 rule types | Added `perKm` (SRT Red Lines: 12 + 1.50 × track km, km rounded up) and `coreExtension` (BTS core + extensions, capped at 65). Rider discounts have a `rounding` option (`halfDown` matches SRT student/senior prices) | Needed to express the real fare rules |
| §4.7 fare files per period | One file per operator. Government schemes (20-baht flat fare, 2027 17–45 baht cap) are left out | Product decision: standard fares only, no temporary schemes |
| §4.5 diagram hand-authored | Ends, interchanges and bends are hand-placed in `scripts/diagram-anchors.json`; `npm run build-diagram` spaces the other stations and checks the angles | Hand-drawn look without placing 195 stations by hand |
| §7.1 basemap | OpenFreeMap vector styles (dark / positron), no API key | Free, OSM-based, no paid provider |
| §3.1 dark theme only | Dark and light theme, switch in the header | Requested after review |
| §5 tie-break by fare | Every platform pair of the origin/destination places is routed; ties are ranked by changes, then fare | Keeps the router independent of the fare engine |
| Student/senior fares | Only BTS and SRT Red Lines have rules in the data. Other lines show "Fare not available" for those riders instead of a guess | No sourced rules yet |

Still open: real per-station tables for BTS, Purple, Yellow and Pink; student/senior rules for MRT, monorails, ARL and Gold; PWA/offline, CI and Lighthouse (Phase 8); domain and hosting.
