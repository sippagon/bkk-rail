import type { Line, Network } from "../data/schema";

export type Edge =
  | { kind: "ride"; to: string; lineId: string; minutes: number }
  | { kind: "transfer"; to: string; walkMinutes: number; sameFareSystem: boolean };

export type Graph = { adj: Map<string, Edge[]>; transferPenalty: number };

export const DEFAULT_TRANSFER_PENALTY = 4;

/** Neighbouring station pairs on a line: the main list plus any branch or loop-closing paths. */
export function lineSegments(line: Line): [string, string][] {
  const pairs: [string, string][] = [];
  for (const path of [line.stations, ...line.extraPaths]) {
    for (let i = 0; i < path.length - 1; i++) pairs.push([path[i]!, path[i + 1]!]);
  }
  return pairs;
}

/** Value for the pair "A-B" in either direction from a per-segment map. */
export const pairValue = (map: Record<string, number>, a: string, b: string): number | undefined => map[`${a}-${b}`] ?? map[`${b}-${a}`];

/** node = station; ride edges between neighbours on a line (both ways); transfer edges from `transfers`. */
export function buildGraph(network: Network, transferPenalty = DEFAULT_TRANSFER_PENALTY): Graph {
  const adj = new Map<string, Edge[]>();
  const add = (from: string, e: Edge) => {
    const list = adj.get(from);
    if (list) list.push(e);
    else adj.set(from, [e]);
  };
  for (const s of network.stations) adj.set(s.id, []);

  for (const line of network.lines) {
    for (const [a, b] of lineSegments(line)) {
      const minutes = pairValue(line.segmentMinutes, a, b) ?? line.avgMinutesBetweenStations;
      add(a, { kind: "ride", to: b, lineId: line.id, minutes });
      add(b, { kind: "ride", to: a, lineId: line.id, minutes });
    }
  }
  for (const t of network.transfers) {
    add(t.from, { kind: "transfer", to: t.to, walkMinutes: t.walkMinutes, sameFareSystem: t.sameFareSystem });
    if (!t.oneWay) add(t.to, { kind: "transfer", to: t.from, walkMinutes: t.walkMinutes, sameFareSystem: t.sameFareSystem });
  }
  return { adj, transferPenalty };
}
