import type { NetworkIndex } from "../data/places";
import { shortestRoute, type Route } from "./dijkstra";
import type { Graph } from "./graph";

export type PlanResult =
  | { kind: "ok"; route: Route }
  | { kind: "same" }
  | { kind: "none" };

/**
 * Origin/destination are places (a complex = several platforms). Try every platform pair,
 * keep routes that start and end on a train (no walk inside the chosen complex), then rank by
 * weight, fewer changes, and finally `fareOf` (lower total fare), if given.
 */
export function planTrip(
  index: NetworkIndex,
  graph: Graph,
  fromPlaceId: string,
  toPlaceId: string,
  fareOf?: (r: Route) => number | null,
): PlanResult {
  const from = index.place.get(fromPlaceId);
  const to = index.place.get(toPlaceId);
  if (!from || !to) return { kind: "none" };
  if (from.id === to.id) return { kind: "same" };

  const candidates: Route[] = [];
  for (const a of from.stationIds) {
    for (const b of to.stationIds) {
      const r = shortestRoute(graph, a, b);
      if (r && r.legs.length > 0 && r.transfers.length === r.legs.length - 1) candidates.push(r);
    }
  }
  if (!candidates.length) return { kind: "none" };

  const fare = (r: Route) => fareOf?.(r) ?? Infinity;
  candidates.sort((x, y) => x.weight - y.weight || x.changes - y.changes || fare(x) - fare(y));
  return { kind: "ok", route: candidates[0]! };
}
