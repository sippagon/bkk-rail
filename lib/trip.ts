import { indexNetwork, type NetworkIndex } from "./data/places";
import type { RailData, RiderType } from "./data/schema";
import { calculateFare, type FareData, type FareResult } from "./fare/engine";
import { paymentSummary, type PaymentSummary } from "./fare/payments";
import type { Route } from "./routing/dijkstra";
import { buildGraph, DEFAULT_TRANSFER_PENALTY, type Graph } from "./routing/graph";
import { planTrip } from "./routing/plan";

/** Everything derived from one data version. Used by the planner (browser) and the SEO pages (build). */
export type RailContext = { data: RailData; index: NetworkIndex; graph: Graph; fareData: FareData };

export function makeContext(data: RailData): RailContext {
  const index = indexNetwork(data.network);
  return {
    data,
    index,
    graph: buildGraph(data.network, data.manifest.settings?.transferPenaltyMinutes ?? DEFAULT_TRANSFER_PENALTY),
    fareData: { fares: data.fares, lines: index.line, stations: index.station },
  };
}

export type TripResult =
  | { kind: "ok"; route: Route; fare: FareResult; payments: PaymentSummary }
  | { kind: "same" }
  | { kind: "none" };

export function computeTrip(ctx: RailContext, fromPlaceId: string, toPlaceId: string, rider: RiderType, date: string): TripResult {
  const plan = planTrip(ctx.index, ctx.graph, fromPlaceId, toPlaceId, (r) => calculateFare(r, rider, date, ctx.fareData).total);
  if (plan.kind !== "ok") return plan;
  return {
    kind: "ok",
    route: plan.route,
    fare: calculateFare(plan.route, rider, date, ctx.fareData),
    payments: paymentSummary(plan.route, date, ctx.data.payments),
  };
}
