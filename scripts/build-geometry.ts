// Builds public/data/geometry.geojson from OpenStreetMap route relations (ODbL: keep the attribution),
// and writes each line's track km between neighbouring stations into network.json (segmentKm).
//
//   npm run build-geometry -- --fetch            query the Overpass API, save osm-export.json, build
//   npm run build-geometry -- osm-export.json    build from a saved Overpass export (out geom)
//
// Relations per line are listed in scripts/geometry-sources.json. Lines with no relation keep their
// current shape. Check the result by eye and run `npm run validate-data`. OSM has gaps.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadRailData } from "../lib/data/parse";
import type { Geometry, Line, Station } from "../lib/data/schema";
import { haversineMeters, type LngLat } from "../lib/geo";
import { between } from "../lib/polyline";
import { lineSegments } from "../lib/routing/graph";

type OsmWay = { type: "way"; ref: number; role: string; geometry?: { lat: number; lon: number }[] };
type OsmRelation = { type: "relation"; id: number; tags?: Record<string, string>; members: (OsmWay | { type: string })[] };
type Sources = { bbox: [number, number, number, number]; lines: Record<string, { relations: number[]; clip?: boolean }> };

const DATA = join(process.cwd(), "public", "data");
const JOIN_TOLERANCE_M = 30; // ends closer than this are joined
const SIMPLIFY_M = 5;

async function main() {
  const args = process.argv.slice(2);
  const sources: Sources = JSON.parse(await readFile(join(process.cwd(), "scripts", "geometry-sources.json"), "utf8"));
  const data = await loadRailData(async (p) => JSON.parse(await readFile(join(DATA, p), "utf8")));

  let osm: { elements: OsmRelation[] };
  if (args.includes("--fetch")) {
    const [s, w, n, e] = sources.bbox;
    const q = `[out:json][timeout:120];relation["type"="route"]["route"~"^(subway|light_rail|monorail|train)$"](${s},${w},${n},${e});out geom;`;
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: new URLSearchParams({ data: q }),
      headers: { "User-Agent": "bkk-rail-build-geometry/1.0" },
    });
    if (!res.ok) throw new Error(`Overpass ${res.status}`);
    osm = (await res.json()) as typeof osm;
    await writeFile("osm-export.json", JSON.stringify(osm));
    console.log(`saved osm-export.json (${osm.elements.length} relations)`);
  } else {
    if (!args[0]) throw new Error("give an Overpass export file or --fetch");
    osm = JSON.parse(await readFile(args[0], "utf8"));
  }

  const station = new Map(data.network.stations.map((s) => [s.id, s]));
  const features: Geometry["features"] = [];
  const network = JSON.parse(await readFile(join(DATA, "network.json"), "utf8")) as { lines: Line[] };

  for (const line of data.network.lines) {
    const src = sources.lines[line.id];
    const current = data.geometry.features.find((f) => f.properties.lineId === line.id);
    const rels = (src?.relations ?? []).map((id) => osm.elements.find((r) => r.type === "relation" && r.id === id));
    if (!rels.length || rels.some((r) => !r)) {
      console.warn(`${line.id}: relation missing in export, keeping current shape`);
      if (current) features.push(current);
      continue;
    }
    const parts: LngLat[][] = rels.map((rel, i) => {
      const ways = rel!.members
        .filter((m): m is OsmWay => m.type === "way" && !!(m as OsmWay).geometry && !["platform", "stop"].includes((m as OsmWay).role))
        .map((w) => w.geometry!.map((g) => [g.lon, g.lat] as LngLat));
      const main = chain(ways).sort((a, b) => length(b) - length(a))[0]!;
      // first relation = main line, clipped to its end stations; others (branches) kept whole
      if (i > 0 || src!.clip === false) return main;
      const first = station.get(line.stations[0]!) as Station;
      const last = station.get(line.stations.at(-1)!) as Station;
      return between(main, [first.lng, first.lat], [last.lng, last.lat]) as LngLat[];
    });
    const coords = parts.map((p) => simplify(p, SIMPLIFY_M).map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)] as [number, number]));
    console.log(`${line.id}: ${rels.map((r) => r!.id).join("+")} → ${coords.map((c) => c.length).join("+")} points`);
    features.push({
      type: "Feature",
      properties: { lineId: line.id },
      geometry: coords.length === 1 ? { type: "LineString", coordinates: coords[0]! } : { type: "MultiLineString", coordinates: coords },
    });

    // Track km between neighbouring stations: distance along the part both stations sit on.
    const segmentKm: Record<string, number> = {};
    for (const [a, b] of lineSegments(line)) {
      const sa = station.get(a)!;
      const sb = station.get(b)!;
      const pa: LngLat = [sa.lng, sa.lat];
      const pb: LngLat = [sb.lng, sb.lat];
      const straight = haversineMeters(pa, pb);
      let best = Infinity;
      for (const part of parts) {
        const piece = between(part, pa, pb) as LngLat[];
        const m = length(piece);
        // skip pieces that collapse to a point (station off this part) or run the long way round a loop
        if (piece.length >= 2 && m > straight * 0.5 && m < best && m < straight * 2.5) best = m;
      }
      segmentKm[`${a}-${b}`] = +((Number.isFinite(best) ? best : straight) / 1000).toFixed(3);
    }
    network.lines.find((l) => l.id === line.id)!.segmentKm = segmentKm;
  }
  await writeFile(join(DATA, "geometry.geojson"), JSON.stringify({ type: "FeatureCollection", features }, null, 2) + "\n");
  await writeFile(join(DATA, "network.json"), JSON.stringify(network, null, 2) + "\n");
  console.log("wrote geometry.geojson and segmentKm in network.json. Now run: npm run validate-data");
}

const length = (l: LngLat[]) => l.slice(1).reduce((a, p, i) => a + haversineMeters(l[i]!, p), 0);

/** Join ways end-to-end (reversing as needed) into as few polylines as possible. */
function chain(ways: LngLat[][]): LngLat[][] {
  const left = ways.map((w) => [...w]);
  const out: LngLat[][] = [];
  while (left.length) {
    let cur = left.shift()!;
    for (let grown = true; grown; ) {
      grown = false;
      for (let i = 0; i < left.length; i++) {
        const w = left[i]!;
        const near = (a: LngLat, b: LngLat) => haversineMeters(a, b) < JOIN_TOLERANCE_M;
        if (near(cur.at(-1)!, w[0]!)) cur = [...cur, ...w.slice(1)];
        else if (near(cur.at(-1)!, w.at(-1)!)) cur = [...cur, ...[...w].reverse().slice(1)];
        else if (near(cur[0]!, w.at(-1)!)) cur = [...w, ...cur.slice(1)];
        else if (near(cur[0]!, w[0]!)) cur = [...[...w].reverse(), ...cur.slice(1)];
        else continue;
        left.splice(i, 1);
        grown = true;
        break;
      }
    }
    out.push(cur);
  }
  return out;
}

/** Douglas–Peucker with a tolerance in metres. */
function simplify(pts: LngLat[], tol: number): LngLat[] {
  if (pts.length < 3) return pts;
  const k = Math.cos((pts[0]![1] * Math.PI) / 180) * 111320;
  const xy = pts.map(([x, y]) => [x * k, y * 110540] as const);
  const keep = new Array<boolean>(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = xy[a]!;
    const [bx, by] = xy[b]!;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let best = 0;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = xy[i]!;
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > best) {
        best = d;
        idx = i;
      }
    }
    if (best > tol && idx > 0) {
      keep[idx] = true;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
