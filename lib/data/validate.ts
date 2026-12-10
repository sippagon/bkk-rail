import { distanceToPolylineMeters, type LngLat } from "../geo";
import { lineSegments } from "../routing/graph";
import { buildPlaces } from "./places";
import type { FareScheme, RailData, SeoRoutes } from "./schema";

export type ValidationReport = { errors: string[]; warnings: string[] };

const MAX_STATION_OFF_TRACK_M = 100;

/** Cross-file checks (spec §4.8). Shape checks are done by the Zod schemas while loading. */
export function validateRailData(data: RailData, today: string, seoRoutes?: SeoRoutes["routes"]): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { network, diagram, geometry, payments, fares } = data;

  const stationIds = new Set<string>();
  for (const s of network.stations) {
    if (stationIds.has(s.id)) errors.push(`station id "${s.id}" is not unique`);
    stationIds.add(s.id);
  }
  const lineIds = new Set(network.lines.map((l) => l.id));
  const operatorIds = new Set(network.operators.map((o) => o.id));
  const station = new Map(network.stations.map((s) => [s.id, s]));

  for (const l of network.lines) {
    if (!operatorIds.has(l.operatorId)) errors.push(`line ${l.id}: unknown operator "${l.operatorId}"`);
    if (new Set(l.stations).size !== l.stations.length) errors.push(`line ${l.id}: a station is listed twice`);
    for (const id of l.stations) {
      const s = station.get(id);
      if (!s) errors.push(`line ${l.id}: unknown station "${id}"`);
      else if (s.lineId !== l.id) errors.push(`line ${l.id}: station ${id} has lineId "${s.lineId}"`);
    }
    for (const path of l.extraPaths) {
      for (const id of path) {
        const s = station.get(id);
        if (!s) errors.push(`line ${l.id}: unknown station "${id}" in extraPaths`);
        else if (s.lineId !== l.id) errors.push(`line ${l.id}: extraPaths station ${id} has lineId "${s.lineId}"`);
      }
      if (!l.stations.includes(path[0]!) && !l.stations.includes(path.at(-1)!))
        errors.push(`line ${l.id}: extraPaths ${path.join("→")} does not touch the main path`);
    }
    const pairs = new Set(lineSegments(l).flatMap(([a, b]) => [`${a}-${b}`, `${b}-${a}`]));
    for (const [field, map] of [["segmentMinutes", l.segmentMinutes], ["segmentKm", l.segmentKm]] as const) {
      for (const key of Object.keys(map)) {
        if (!pairs.has(key)) errors.push(`line ${l.id}: ${field} "${key}" is not two neighbouring stations`);
      }
    }
  }
  for (const s of network.stations) {
    if (!lineIds.has(s.lineId)) errors.push(`station ${s.id}: unknown line "${s.lineId}"`);
    else {
      const l = network.lines.find((x) => x.id === s.lineId)!;
      if (!l.stations.includes(s.id) && !l.extraPaths.some((p) => p.includes(s.id))) errors.push(`station ${s.id}: not listed in line ${s.lineId}`);
    }
  }
  for (const t of network.transfers) {
    for (const id of [t.from, t.to]) if (!stationIds.has(id)) errors.push(`transfer ${t.from}-${t.to}: unknown station "${id}"`);
  }
  const complexIds = new Set(network.complexes.map((c) => c.id));
  for (const c of network.complexes) {
    for (const id of c.stationIds) {
      if (!stationIds.has(id)) errors.push(`complex ${c.id}: unknown station "${id}"`);
      else if (station.get(id)!.complexId !== c.id) errors.push(`complex ${c.id}: station ${id} has complexId "${station.get(id)!.complexId}"`);
    }
  }
  for (const s of network.stations) {
    if (s.complexId && !complexIds.has(s.complexId)) errors.push(`station ${s.id}: unknown complex "${s.complexId}"`);
  }

  // Diagram
  for (const id of Object.keys(diagram.stations)) if (!stationIds.has(id)) errors.push(`diagram: unknown station "${id}"`);
  for (const id of Object.keys(diagram.labels)) if (!stationIds.has(id)) errors.push(`diagram labels: unknown station "${id}"`);
  for (const id of Object.keys(diagram.lines)) if (!lineIds.has(id)) errors.push(`diagram: unknown line "${id}"`);
  for (const s of network.stations) if (!diagram.stations[s.id]) errors.push(`diagram: station ${s.id} has no position`);
  for (const l of network.lines) if (!diagram.lines[l.id]) errors.push(`diagram: line ${l.id} has no path`);

  // Geometry: every line drawn, every station within 100 m of its line.
  const geoByLine = new Map<string, LngLat[][]>();
  for (const f of geometry.features) {
    if (!lineIds.has(f.properties.lineId)) errors.push(`geometry: unknown line "${f.properties.lineId}"`);
    const parts = f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates;
    geoByLine.set(f.properties.lineId, [...(geoByLine.get(f.properties.lineId) ?? []), ...(parts as LngLat[][])]);
  }
  for (const l of network.lines) {
    const parts = geoByLine.get(l.id);
    if (!parts) {
      errors.push(`geometry: line ${l.id} has no shape`);
      continue;
    }
    for (const id of new Set([...l.stations, ...l.extraPaths.flat()])) {
      const s = station.get(id);
      if (!s) continue;
      const d = Math.min(...parts.map((p) => distanceToPolylineMeters([s.lng, s.lat], p)));
      if (d > MAX_STATION_OFF_TRACK_M) errors.push(`geometry: station ${id} is ${Math.round(d)} m from line ${l.id} (max ${MAX_STATION_OFF_TRACK_M})`);
    }
  }

  // Payments
  const methodIds = new Set(payments.methods.map((m) => m.id));
  for (const a of payments.acceptance) {
    for (const id of a.lineIds) if (!lineIds.has(id)) errors.push(`payments: unknown line "${id}"`);
    for (const id of a.methods) if (!methodIds.has(id)) errors.push(`payments: unknown method "${id}"`);
  }
  for (const l of network.lines) {
    if (!payments.acceptance.some((a) => a.lineIds.includes(l.id) && a.effectiveFrom <= today))
      warnings.push(`payments: no accepted methods for line ${l.id} on ${today}`);
  }

  // Fares
  const groups = new Set(network.lines.map((l) => l.fareGroup));
  const ids = new Set<string>();
  for (const f of fares) {
    if (ids.has(f.id)) errors.push(`fares: scheme id "${f.id}" is not unique`);
    ids.add(f.id);
    if (f.effectiveTo && f.effectiveTo <= f.effectiveFrom) errors.push(`fares ${f.id}: effectiveTo is not after effectiveFrom`);
    if (f.placeholder) warnings.push(`fares ${f.id}: some numbers are estimates, not from an official source`);
    for (const p of f.products) if (!groups.has(p.fareGroup)) warnings.push(`fares ${f.id}: fareGroup "${p.fareGroup}" is not used by any line`);
  }
  for (const g of groups) {
    const periods = fares
      .filter((f) => f.products.some((p) => p.fareGroup === g))
      .map((f) => ({ id: f.id, from: f.effectiveFrom, to: f.effectiveTo ?? null }))
      .sort((a, b) => a.from.localeCompare(b.from));
    for (let i = 0; i < periods.length - 1; i++) {
      const a = periods[i]!;
      const b = periods[i + 1]!;
      if (a.to === null || a.to > b.from) errors.push(`fares: periods ${a.id} and ${b.id} overlap for fareGroup ${g}`);
      else if (a.to < b.from) {
        if (b.from > today) warnings.push(`fares: gap for fareGroup ${g} from ${a.to} to ${b.from}`);
      }
    }
    const coversToday = periods.some((p) => p.from <= today && (p.to === null || today < p.to));
    if (!coversToday) warnings.push(`fares: no fare for fareGroup ${g} on ${today}`);
    const last = periods.at(-1);
    if (last && last.to !== null) warnings.push(`fares: no fare for fareGroup ${g} from ${last.to} onward`);
  }
  for (const f of fares) checkProducts(f, data, warnings);

  // SEO routes refer to real places
  if (seoRoutes) {
    const places = new Set(buildPlaces(network).map((p) => p.id));
    for (const r of seoRoutes) {
      for (const id of [r.from, r.to]) if (!places.has(id)) errors.push(`seo-routes: unknown place "${id}"`);
      if (r.from === r.to) errors.push(`seo-routes: "${r.from}" to itself`);
    }
  }

  return { errors, warnings };
}

function checkProducts(f: FareScheme, data: RailData, warnings: string[]) {
  for (const p of f.products) {
    const groupStations = data.network.lines.filter((l) => l.fareGroup === p.fareGroup).flatMap((l) => l.stations);
    if (p.rule.type === "odMatrix") {
      const m = p.rule.matrix;
      const missing: string[] = [];
      for (let i = 0; i < groupStations.length; i++) {
        for (let j = 0; j < groupStations.length; j++) {
          if (i === j) continue;
          const a = groupStations[i]!;
          const b = groupStations[j]!;
          const has = m[`${a}-${b}`] !== undefined || (!p.rule.directional && m[`${b}-${a}`] !== undefined);
          if (!has && (p.rule.directional || i < j)) missing.push(`${a}-${b}`);
        }
      }
      if (missing.length) warnings.push(`fares ${f.id}: odMatrix for ${p.fareGroup} misses ${missing.length} pairs (e.g. ${missing.slice(0, 3).join(", ")})`);
    }
    if (p.rule.type === "zoneTable") {
      const zone = p.rule.stationZone;
      const missing = groupStations.filter((s) => zone[s] === undefined);
      if (missing.length) warnings.push(`fares ${f.id}: zoneTable for ${p.fareGroup} has no zone for ${missing.join(", ")}`);
    }
  }
}
