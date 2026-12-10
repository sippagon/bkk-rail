// Builds public/data/geometry.geojson from OpenStreetMap route relations (ODbL: keep the attribution).
//
//   npm run build-geometry -- --fetch            query the Overpass API, save the raw JSON, build
//   npm run build-geometry -- osm-export.json    build from a saved Overpass export (out geom)
//
// Lines with no match keep their current shape. Always check the result by eye and run
// `npm run validate-data` (every station must be within 100 m of its line). OSM has gaps.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadRailData } from "../lib/data/parse";
import type { Geometry, Station } from "../lib/data/schema";
import { haversineMeters, type LngLat } from "../lib/geo";
import { between } from "../lib/polyline";

type OsmWay = { type: "way"; ref: number; role: string; geometry?: { lat: number; lon: number }[] };
type OsmRelation = { type: "relation"; id: number; tags?: Record<string, string>; members: (OsmWay | { type: string })[] };
type Sources = { bbox: [number, number, number, number]; lines: Record<string, { name: string; route: string }> };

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
  for (const line of data.network.lines) {
    const src = sources.lines[line.id];
    const rel = src && osm.elements.find(
      (r) =>
        r.type === "relation" &&
        new RegExp(src.route).test(r.tags?.route ?? "") &&
        [r.tags?.name, r.tags?.["name:en"], r.tags?.["name:th"], r.tags?.ref].some((v) => v && new RegExp(src.name, "i").test(v)),
    );
    const current = data.geometry.features.find((f) => f.properties.lineId === line.id);
    if (!rel) {
      console.warn(`${line.id}: no OSM relation matched, keeping current shape`);
      if (current) features.push(current);
      continue;
    }
    const ways = rel.members
      .filter((m): m is OsmWay => m.type === "way" && !!(m as OsmWay).geometry && !["platform", "stop"].includes((m as OsmWay).role))
      .map((w) => w.geometry!.map((g) => [g.lon, g.lat] as LngLat));
    const parts = chain(ways);
    // Use the longest chained part, clipped to the line's first and last station.
    const main = parts.sort((a, b) => length(b) - length(a))[0]!;
    const first = station.get(line.stations[0]!) as Station;
    const last = station.get(line.stations.at(-1)!) as Station;
    const clipped = between(main, [first.lng, first.lat], [last.lng, last.lat]) as LngLat[];
    const coords = simplify(clipped, SIMPLIFY_M).map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)] as [number, number]);
    console.log(`${line.id}: relation ${rel.id} "${rel.tags?.name}", ${ways.length} ways → ${parts.length} parts → ${coords.length} points`);
    features.push({ type: "Feature", properties: { lineId: line.id }, geometry: { type: "LineString", coordinates: coords } });
  }
  await writeFile(join(DATA, "geometry.geojson"), JSON.stringify({ type: "FeatureCollection", features }, null, 2) + "\n");
  console.log("wrote public/data/geometry.geojson. Now run: npm run validate-data");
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
