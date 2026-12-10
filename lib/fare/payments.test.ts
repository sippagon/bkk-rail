import { describe, expect, it } from "vitest";
import type { Payments } from "../data/schema";
import type { Leg, Route } from "../routing/dijkstra";
import { acceptedMethods, paymentSummary } from "./payments";

const payments: Payments = {
  methods: [
    { id: "cash", name: { en: "Cash", th: "เงินสด" }, tap: false },
    { id: "rabbit", name: { en: "Rabbit", th: "แรบบิท" }, tap: true },
    { id: "emv", name: { en: "Card", th: "บัตร" }, tap: true },
  ],
  acceptance: [
    { lineIds: ["bts"], methods: ["cash", "rabbit"], effectiveFrom: "2026-01-01", source: "t" },
    { lineIds: ["arl"], methods: ["cash", "emv"], effectiveFrom: "2025-11-08", source: "t" },
    { lineIds: ["mrt"], methods: ["cash", "emv"], effectiveFrom: "2026-06-01", source: "t" },
    { lineIds: ["mrt"], methods: ["emv"], effectiveFrom: "2027-01-01", source: "t" },
  ],
};
const leg = (lineId: string): Leg => ({ lineId, fromStationId: "x", toStationId: "y", stationIds: ["x", "y"], minutes: 2 });
const route = (...ids: string[]): Route => ({ legs: ids.map(leg), transfers: [], minutes: 0, stops: 0, changes: 0, weight: 0 });

describe("payments", () => {
  it("uses the newest entry in force on the date", () => {
    expect(acceptedMethods("mrt", "2026-12-31", payments)).toEqual(["cash", "emv"]);
    expect(acceptedMethods("mrt", "2027-01-01", payments)).toEqual(["emv"]);
    expect(acceptedMethods("mrt", "2026-01-01", payments)).toEqual([]);
  });

  it("all-card trip: one tap card works everywhere", () => {
    const s = paymentSummary(route("arl", "mrt"), "2026-12-10", payments);
    expect(s.commonToAll).toEqual(["cash", "emv"]);
    expect(s.sentence).toEqual({ kind: "oneCard", methodIds: ["emv"] });
  });

  it("cash is the only common method: lists the partial ones with their lines", () => {
    const s = paymentSummary(route("bts", "arl"), "2026-12-10", payments);
    expect(s.perLeg).toEqual([
      { lineId: "bts", methods: ["cash", "rabbit"] },
      { lineId: "arl", methods: ["cash", "emv"] },
    ]);
    expect(s.sentence).toEqual({
      kind: "cashAll",
      partial: [
        { methodId: "rabbit", lineIds: ["bts"] },
        { methodId: "emv", lineIds: ["arl"] },
      ],
    });
  });

  it("nothing in common: per-line needs", () => {
    const s = paymentSummary(route("bts", "mrt"), "2027-02-01", payments);
    expect(s.commonToAll).toEqual([]);
    expect(s.sentence).toEqual({
      kind: "none",
      perLine: [
        { lineId: "bts", methodIds: ["cash", "rabbit"] },
        { lineId: "mrt", methodIds: ["emv"] },
      ],
    });
  });
});
