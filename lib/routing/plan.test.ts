import { beforeAll, describe, expect, it } from "vitest";
import { indexNetwork, type NetworkIndex } from "../data/places";
import type { Network } from "../data/schema";
import { clone, loadSeed } from "../test/seed";
import { shortestRoute } from "./dijkstra";
import { buildGraph } from "./graph";
import { planTrip } from "./plan";

let network: Network;
let index: NetworkIndex;
beforeAll(async () => {
  network = (await loadSeed()).network;
  index = indexNetwork(network);
});

describe("planTrip", () => {
  it("Mo Chit → Suvarnabhumi: BTS N8→N2, walk to A8, ARL A8→A1", () => {
    const r = planTrip(index, buildGraph(network), "mo-chit", "A1");
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    const { legs, transfers } = r.route;
    expect(legs.map((l) => [l.lineId, l.fromStationId, l.toStationId])).toEqual([
      ["bts-sukhumvit", "N8", "N2"],
      ["arl", "A8", "A1"],
    ]);
    expect(legs[0]!.stationIds).toEqual(["N8", "N7", "N5", "N4", "N3", "N2"]);
    expect(transfers).toEqual([{ fromStationId: "N2", toStationId: "A8", walkMinutes: 5, sameFareSystem: false }]);
    expect(r.route.stops).toBe(12);
    expect(r.route.changes).toBe(1);
    expect(r.route.minutes).toBe(10 + 5 + 26); // BTS 10 + walk 5 + ARL 26 (≈ 45 min in the design incl. waiting)
  });

  it("returns 'same' when From = To", () => {
    expect(planTrip(index, buildGraph(network), "siam", "siam").kind).toBe("same");
  });

  it("returns 'none' when the network is disconnected", () => {
    const n = clone(network);
    n.transfers = n.transfers.filter((t) => ![t.from, t.to].some((id) => id.startsWith("A")));
    expect(planTrip(indexNetwork(n), buildGraph(n), "mo-chit", "A1").kind).toBe("none");
  });

  it("picks the right platform inside a complex origin (Mo Chit complex → Ratchadaphisek uses MRT BL13)", () => {
    const r = planTrip(index, buildGraph(network), "mo-chit", "BL16");
    expect(r.kind === "ok" && r.route.legs.map((l) => l.fromStationId)).toEqual(["BL13"]);
    expect(r.kind === "ok" && r.route.changes).toBe(0);
  });

  it("changes between BTS lines at Siam with a same-fare-system transfer", () => {
    const r = planTrip(index, buildGraph(network), "N3", "S3");
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.route.legs.map((l) => l.lineId)).toEqual(["bts-sukhumvit", "bts-silom"]);
    expect(r.route.transfers[0]).toMatchObject({ fromStationId: "CEN-SUK", toStationId: "CEN-SIL", sameFareSystem: true });
  });

  it("rides round the Blue Line loop through Tha Phra (Charan 13 → Bang Phai, no change)", () => {
    const r = planTrip(index, buildGraph(network), "BL02", "BL33");
    expect(r.kind === "ok" && r.route.legs.map((l) => l.stationIds)).toEqual([["BL02", "BL01", "BL33"]]);
  });

  it("reaches the Pink Line branch (Min Buri → Impact Muang Thong Thani)", () => {
    const r = planTrip(index, buildGraph(network), "PK30", "MT01");
    expect(r.kind === "ok" && r.route.legs.at(-1)!.stationIds.slice(-2)).toEqual(["PK10", "MT01"]);
  });

  it("Don Mueang from Siam uses the Red Line", () => {
    const r = planTrip(index, buildGraph(network), "siam", "RN08");
    expect(r.kind === "ok" && r.route.legs.at(-1)!.lineId).toBe("srt-dark-red");
  });

  it("uses the fare to break an exact tie", () => {
    // Two parallel lines A–B with the same time: the cheaper one wins.
    const n: Network = {
      operators: [{ id: "o", name: { en: "o", th: "o" } }],
      lines: ["x", "y"].map((id) => ({
        id, operatorId: "o", name: { en: id, th: id }, shortName: { en: id, th: id }, color: "#000000", textColor: "#FFFFFF",
        stations: [`${id}1`, `${id}2`], extraPaths: [], avgMinutesBetweenStations: 3, segmentMinutes: {}, segmentKm: {}, fareGroup: id,
      })),
      stations: ["x1", "x2", "y1", "y2"].map((id) => ({
        id, lineId: id[0]!, code: id, name: { en: id, th: id }, lat: 0, lng: 0, aliases: [], complexId: id.endsWith("1") ? "a" : "b",
      })),
      complexes: [
        { id: "a", name: { en: "A", th: "A" }, stationIds: ["x1", "y1"] },
        { id: "b", name: { en: "B", th: "B" }, stationIds: ["x2", "y2"] },
      ],
      transfers: [],
    };
    const r = planTrip(indexNetwork(n), buildGraph(n), "a", "b", (route) => (route.legs[0]!.lineId === "y" ? 10 : 20));
    expect(r.kind === "ok" && r.route.legs[0]!.lineId).toBe("y");
  });

  it("transfer penalty prefers fewer changes", () => {
    const g0 = buildGraph(network, 0);
    const g = buildGraph(network, 100);
    expect(shortestRoute(g, "N8", "A1")!.weight).toBeGreaterThan(shortestRoute(g0, "N8", "A1")!.weight);
  });
});
