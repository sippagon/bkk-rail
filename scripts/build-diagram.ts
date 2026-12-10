// Builds public/data/diagram.json from the hand-authored anchors in scripts/diagram-anchors.json.
//   npm run build-diagram
// Stations between two anchors are spaced evenly along the path. Fails if a run is not 0/45/90°,
// a station has no position, or an interchange's stations end up in different places.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadRailData } from "../lib/data/parse";
import type { Diagram } from "../lib/data/schema";

type Pt = [number, number];
type Item = Pt | { id: string; at: Pt };
type Anchors = { unit: number; margin: number; lines: Record<string, Item[]>; labels: Record<string, string> };

const DATA = join(process.cwd(), "public", "data");

async function main() {
  const cfg: Anchors = JSON.parse(await readFile(join(process.cwd(), "scripts", "diagram-anchors.json"), "utf8"));
  const data = await loadRailData(async (p) => JSON.parse(await readFile(join(DATA, p), "utf8")));
  const errors: string[] = [];
  const grid: Record<string, Pt> = {};
  const parts: Record<string, Pt[][]> = {};
  const dir: Record<string, "h" | "v" | "d"> = {};

  for (const line of data.network.lines) {
    const sequences = [line.stations, ...line.extraPaths];
    sequences.forEach((seq, n) => {
      const key = n === 0 ? line.id : `${line.id}#${n}`;
      const items = cfg.lines[key];
      if (!items) return void errors.push(`${key}: no path in diagram-anchors.json`);
      const pts: Pt[] = items.map((it) => (Array.isArray(it) ? it : it.at));
      for (let i = 0; i < pts.length - 1; i++) {
        const [dx, dy] = [pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]];
        if (!(dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy))) errors.push(`${key}: run ${pts[i]} → ${pts[i + 1]} is not 0/45/90°`);
      }
      // distance along the path at each point
      const along = [0];
      for (let i = 1; i < pts.length; i++) along.push(along[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
      const at = (d: number): { p: Pt; seg: number } => {
        for (let i = 0; i < pts.length - 1; i++) {
          if (d <= along[i + 1]! + 1e-9) {
            const t = (d - along[i]!) / (along[i + 1]! - along[i]! || 1);
            return { p: [pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * t, pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * t], seg: i };
          }
        }
        return { p: pts.at(-1)!, seg: pts.length - 2 };
      };
      // anchors in station order
      const anchors: { k: number; d: number }[] = [];
      items.forEach((it, i) => {
        if (Array.isArray(it)) return;
        const k = seq.indexOf(it.id);
        if (k < 0) errors.push(`${key}: anchor ${it.id} is not on this path`);
        else anchors.push({ k, d: along[i]! });
      });
      for (let a = 1; a < anchors.length; a++) if (anchors[a]!.k <= anchors[a - 1]!.k) errors.push(`${key}: anchors out of station order near ${seq[anchors[a]!.k]}`);
      if (anchors[0]?.k !== 0 || anchors.at(-1)?.k !== seq.length - 1) errors.push(`${key}: first and last stations must be anchors`);
      for (let a = 0; a < anchors.length - 1; a++) {
        const A = anchors[a]!;
        const B = anchors[a + 1]!;
        for (let k = A.k; k <= B.k; k++) {
          const { p, seg } = at(A.d + ((B.d - A.d) * (k - A.k)) / (B.k - A.k || 1));
          const id = seq[k]!;
          const rounded: Pt = [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000];
          if (grid[id] && (Math.abs(grid[id]![0] - rounded[0]) > 1e-6 || Math.abs(grid[id]![1] - rounded[1]) > 1e-6))
            errors.push(`${id}: placed twice at ${grid[id]} and ${rounded}`);
          grid[id] = rounded;
          const [dx, dy] = [pts[seg + 1]![0] - pts[seg]![0], pts[seg + 1]![1] - pts[seg]![1]];
          dir[id] ??= dy === 0 ? "h" : dx === 0 ? "v" : "d";
        }
      }
      (parts[line.id] ??= []).push(pts);
    });
  }

  for (const s of data.network.stations) if (!grid[s.id]) errors.push(`${s.id}: no position`);
  for (const c of data.network.complexes) {
    const ps = c.stationIds.map((id) => grid[id]?.join(","));
    if (new Set(ps).size > 1) errors.push(`interchange ${c.id}: stations at different places (${ps.join(" | ")})`);
  }
  if (errors.length) {
    for (const e of errors) console.error("ERROR", e);
    process.exit(1);
  }

  const xs = Object.values(grid).map((p) => p[0]);
  const ys = Object.values(grid).map((p) => p[1]);
  const [minX, minY] = [Math.min(...xs) - cfg.margin, Math.min(...ys) - cfg.margin];
  const [maxX, maxY] = [Math.max(...xs) + cfg.margin, Math.max(...ys) + cfg.margin];
  const px = ([x, y]: Pt): Pt => [Math.round((x - minX) * cfg.unit), Math.round((y - minY) * cfg.unit)];

  // An interchange is drawn once, so a label side set on any of its stations applies to all of them.
  const override: Record<string, string> = { ...cfg.labels };
  for (const c of data.network.complexes) {
    const side = c.stationIds.map((id) => cfg.labels[id]).find(Boolean);
    if (side) for (const id of c.stationIds) override[id] = side;
  }
  const labels: Diagram["labels"] = {};
  for (const id of Object.keys(grid)) {
    labels[id] = (override[id] ?? (dir[id] === "h" ? "up" : "right")) as Diagram["labels"][string];
  }
  const diagram: Diagram = {
    viewBox: [0, 0, Math.round((maxX - minX) * cfg.unit), Math.round((maxY - minY) * cfg.unit)],
    stations: Object.fromEntries(Object.entries(grid).map(([id, p]) => [id, px(p)])),
    lines: Object.fromEntries(Object.entries(parts).map(([id, ps]) => [id, ps.length === 1 ? ps[0]!.map(px) : ps.map((p) => p.map(px))])),
    labels,
  };
  await writeFile(join(DATA, "diagram.json"), JSON.stringify(diagram, null, 1) + "\n");
  console.log(`diagram.json: ${Object.keys(grid).length} stations, viewBox ${diagram.viewBox.join(" ")}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
