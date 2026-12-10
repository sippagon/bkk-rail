import type { Edge, Graph } from "./graph";

export type Leg = { lineId: string; fromStationId: string; toStationId: string; stationIds: string[]; minutes: number };
export type Transfer = { fromStationId: string; toStationId: string; walkMinutes: number; sameFareSystem: boolean };

/** transfers[i] sits between legs[i] and legs[i + 1]. */
export type Route = {
  legs: Leg[];
  transfers: Transfer[];
  minutes: number; // ≈ ride + walk, no penalty
  stops: number;
  changes: number;
  weight: number; // minutes + transfer penalties, used for ranking
};

type Step = { from: string; edge: Edge };

/** Lowest weight path from `from` to `to`; ties broken by fewer transfers. null if unreachable. */
export function shortestRoute(graph: Graph, from: string, to: string): Route | null {
  if (!graph.adj.has(from) || !graph.adj.has(to)) return null;
  const best = new Map<string, { w: number; t: number }>([[from, { w: 0, t: 0 }]]);
  const prev = new Map<string, Step>();
  const done = new Set<string>();
  // ~200 nodes: a linear scan beats a heap in clarity and is instant.
  const open = new Set<string>([from]);

  while (open.size) {
    let u = "";
    let bu = { w: Infinity, t: Infinity };
    for (const n of open) {
      const b = best.get(n)!;
      if (b.w < bu.w || (b.w === bu.w && b.t < bu.t)) {
        u = n;
        bu = b;
      }
    }
    open.delete(u);
    done.add(u);
    if (u === to) break;

    for (const e of graph.adj.get(u) ?? []) {
      if (done.has(e.to)) continue;
      const w = bu.w + (e.kind === "ride" ? e.minutes : e.walkMinutes + graph.transferPenalty);
      const t = bu.t + (e.kind === "transfer" ? 1 : 0);
      const cur = best.get(e.to);
      if (!cur || w < cur.w || (w === cur.w && t < cur.t)) {
        best.set(e.to, { w, t });
        prev.set(e.to, { from: u, edge: e });
        open.add(e.to);
      }
    }
  }
  if (!done.has(to)) return null;

  const steps: Step[] = [];
  for (let n = to; n !== from; ) {
    const s = prev.get(n)!;
    steps.unshift(s);
    n = s.from;
  }
  return toRoute(steps, best.get(to)!.w);
}

function toRoute(steps: Step[], weight: number): Route {
  const legs: Leg[] = [];
  const transfers: Transfer[] = [];
  let leg: Leg | null = null;
  for (const { from, edge } of steps) {
    if (edge.kind === "ride") {
      if (leg && leg.lineId === edge.lineId) {
        leg.stationIds.push(edge.to);
        leg.toStationId = edge.to;
        leg.minutes += edge.minutes;
      } else {
        leg = { lineId: edge.lineId, fromStationId: from, toStationId: edge.to, stationIds: [from, edge.to], minutes: edge.minutes };
        legs.push(leg);
      }
    } else {
      transfers.push({ fromStationId: from, toStationId: edge.to, walkMinutes: edge.walkMinutes, sameFareSystem: edge.sameFareSystem });
      leg = null;
    }
  }
  // Times are estimates: whole minutes for display (the total is rounded once, from the unrounded sum).
  const minutes = Math.round(legs.reduce((a, l) => a + l.minutes, 0) + transfers.reduce((a, t) => a + t.walkMinutes, 0));
  for (const l of legs) l.minutes = Math.max(1, Math.round(l.minutes));
  return {
    legs,
    transfers,
    minutes,
    stops: legs.reduce((a, l) => a + l.stationIds.length - 1, 0),
    changes: transfers.length,
    weight,
  };
}
