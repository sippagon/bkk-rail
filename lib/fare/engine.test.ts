import { describe, expect, it } from "vitest";
import type { FareRule, FareScheme, Line, Station } from "../data/schema";
import type { Leg, Route, Transfer } from "../routing/dijkstra";
import { calculateFare, type FareData } from "./engine";
import { priceSegment } from "./rules";

// ---- tiny synthetic network: line a (a0..a9, group "ga"), line b (b0..b5, group "ga"), line c (c0..c5, group "gc")
const mkLine = (id: string, n: number, fareGroup: string): Line => ({
  id, operatorId: "o", name: { en: id, th: id }, shortName: { en: id, th: id }, color: "#000000", textColor: "#FFFFFF",
  stations: Array.from({ length: n }, (_, i) => `${id}${i}`), extraPaths: [], avgMinutesBetweenStations: 2, segmentMinutes: {}, segmentKm: {}, fareGroup,
});
const lines = [mkLine("a", 10, "ga"), mkLine("b", 6, "ga"), mkLine("c", 6, "gc")];
const stations = new Map<string, Station>(
  lines.flatMap((l) =>
    l.stations.map((id, i): [string, Station] => [id, { id, lineId: l.id, code: id, name: { en: id, th: id }, lat: 13.7, lng: 100.5 + i * 0.01, aliases: [] }]),
  ),
);

const leg = (lineId: string, from: number, to: number): Leg => {
  const ids = Array.from({ length: Math.abs(to - from) + 1 }, (_, k) => `${lineId}${from + (to > from ? k : -k)}`);
  return { lineId, fromStationId: ids[0]!, toStationId: ids.at(-1)!, stationIds: ids, minutes: 2 * (ids.length - 1) };
};
const route = (legs: Leg[], same: boolean[] = []): Route => {
  const transfers: Transfer[] = legs.slice(1).map((l, i) => ({
    fromStationId: legs[i]!.toStationId, toStationId: l.fromStationId, walkMinutes: 3, sameFareSystem: same[i] ?? false,
  }));
  return { legs, transfers, minutes: 0, stops: 0, changes: transfers.length, weight: 0 };
};

const scheme = (over: Partial<FareScheme> = {}): FareScheme => ({
  id: "s", name: { en: "S", th: "S" }, effectiveFrom: "2026-01-01", effectiveTo: null, source: "test",
  riderTypes: ["standard", "student", "senior"],
  products: [
    { fareGroup: "ga", rule: { type: "stationCountTable", table: [10, 15, 20, 25, 30], maxFare: 28 } },
    { fareGroup: "gc", rule: { type: "flat", amount: 20 } },
  ],
  riderAdjustments: {},
  tripRules: [],
  ...over,
});
const data = (...fares: FareScheme[]): FareData => ({ fares, lines: new Map(lines.map((l) => [l.id, l])), stations });

describe("rule types", () => {
  const trip = (n: number) => ({ from: "a0", to: `a${n}`, stationsTravelled: n, stationIds: Array.from({ length: n + 1 }, (_, i) => `a${i}`), km: n * 1.08 });

  it("flat", () => {
    expect(priceSegment({ type: "flat", amount: 15 }, trip(3))).toBe(15);
  });

  it("stationCountTable: 0 stations, normal, beyond table length, maxFare", () => {
    const rule: FareRule = { type: "stationCountTable", table: [10, 15, 20, 25, 30], maxFare: 28 };
    expect(priceSegment(rule, trip(0))).toBe(10);
    expect(priceSegment(rule, trip(2))).toBe(20);
    expect(priceSegment(rule, trip(9))).toBe(28); // clamps to 30, then max 28
    expect(priceSegment({ type: "stationCountTable", table: [10, 15] }, trip(9))).toBe(15);
  });

  it("odMatrix: symmetric by default, directional when set, missing pair = null", () => {
    const rule: FareRule = { type: "odMatrix", matrix: { "a0-a3": 33 } };
    expect(priceSegment(rule, trip(3))).toBe(33);
    expect(priceSegment(rule, { ...trip(3), from: "a3", to: "a0" })).toBe(33);
    expect(priceSegment({ ...rule, directional: true }, { ...trip(3), from: "a3", to: "a0" })).toBeNull();
    expect(priceSegment(rule, trip(4))).toBeNull();
  });

  it("distanceTable: picks the first band that covers the km, last band beyond", () => {
    // 0.01° lng at 13.7°N ≈ 1.08 km per station
    const rule: FareRule = { type: "distanceTable", bands: [{ upToKm: 2, fare: 16 }, { upToKm: 5, fare: 25 }] };
    expect(priceSegment(rule, trip(1))).toBe(16);
    expect(priceSegment(rule, trip(3))).toBe(25);
    expect(priceSegment(rule, trip(9))).toBe(25);
  });

  it("zoneTable: zones crossed, clamped, missing zone = null", () => {
    const rule: FareRule = { type: "zoneTable", stationZone: { a0: 1, a3: 2, a9: 4 }, table: [15, 20] };
    expect(priceSegment(rule, { ...trip(0), to: "a0" })).toBe(15);
    expect(priceSegment(rule, trip(3))).toBe(20);
    expect(priceSegment(rule, trip(9))).toBe(20);
    expect(priceSegment(rule, trip(4))).toBeNull();
  });

  it("perKm: base + per km, rounded, kept between min and max; unknown km = null", () => {
    const rule: FareRule = { type: "perKm", base: 12, perKm: 1.5, min: 12, max: 42, roundKmUp: false, rounding: "round" };
    expect(priceSegment(rule, { ...trip(0), km: 0 })).toBe(12);
    expect(priceSegment(rule, { ...trip(3), km: 15.3 })).toBe(35); // 12 + 22.95
    // SRT Red: km rounded up first: 14.47 km → 15 km → 12 + 22.5 = 34.5 → 35 (official Krung Thep Aphiwat–Taling Chan)
    expect(priceSegment({ ...rule, roundKmUp: true }, { ...trip(3), km: 14.47 })).toBe(35);
    expect(priceSegment(rule, { ...trip(9), km: 30 })).toBe(42);
    expect(priceSegment(rule, { ...trip(3), km: null })).toBeNull();
  });

  it("coreExtension: core and extension priced separately, summed, capped", () => {
    // core = a0..a4, extension = a5..a9
    const rule: FareRule = { type: "coreExtension", coreStations: ["a0", "a1", "a2", "a3", "a4"], core: [17, 17, 25, 28, 32], extension: [17, 17, 20, 23, 26, 29], max: 50 };
    expect(priceSegment(rule, trip(2))).toBe(25); // core only
    const ext = (from: number, to: number) => ({ from: `a${from}`, to: `a${to}`, stationsTravelled: to - from, stationIds: Array.from({ length: to - from + 1 }, (_, i) => `a${from + i}`), km: null });
    expect(priceSegment(rule, ext(5, 8))).toBe(23); // extension only, 3 stations
    expect(priceSegment(rule, ext(2, 6))).toBe(25 + 20); // 2 core + 2 extension (a4→a5 counts as extension)
    expect(priceSegment(rule, ext(0, 9))).toBe(50); // 32 + 29 = 61, capped
  });
});

describe("calculateFare", () => {
  it("prices a single segment", () => {
    const r = calculateFare(route([leg("a", 0, 2)]), "standard", "2026-12-10", data(scheme()));
    expect(r.segments).toMatchObject([{ fareGroup: "ga", from: "a0", to: "a2", amount: 20 }]);
    expect(r.total).toBe(20);
  });

  it("merges legs across a same-system interchange when noEntryFeeOnTransfer applies", () => {
    const s = scheme({ tripRules: [{ type: "noEntryFeeOnTransfer", fareGroups: ["ga"] }] });
    const r = calculateFare(route([leg("a", 0, 2), leg("b", 0, 1)], [true]), "standard", "2026-12-10", data(s));
    expect(r.segments).toHaveLength(1);
    expect(r.segments[0]).toMatchObject({ lineIds: ["a", "b"], from: "a0", to: "b1", amount: 25 }); // 3 stations
  });

  it("does not merge across a cross-operator interchange (gate exit)", () => {
    const s = scheme({ tripRules: [{ type: "noEntryFeeOnTransfer", fareGroups: ["*"] }] });
    const r = calculateFare(route([leg("a", 0, 2), leg("c", 0, 1)], [false]), "standard", "2026-12-10", data(s));
    expect(r.segments.map((x) => x.amount)).toEqual([20, 20]);
    expect(r.total).toBe(40);
  });

  it("does not merge same-system legs when the scheme has no noEntryFeeOnTransfer rule", () => {
    const r = calculateFare(route([leg("a", 0, 2), leg("b", 0, 1)], [true]), "standard", "2026-12-10", data(scheme()));
    expect(r.segments.map((x) => x.amount)).toEqual([20, 15]);
  });

  it.each([
    ["percentOff", 50, 10],
    ["amountOff", 5, 15],
    ["fixed", 12, 12],
    ["free", 0, 0],
  ] as const)("rider adjustment %s", (type, value, expected) => {
    const s = scheme({ riderAdjustments: { senior: [{ fareGroups: ["*"], type, value, rounding: "round", requires: { en: "Senior card", th: "บัตรผู้สูงอายุ" } }] } });
    const r = calculateFare(route([leg("a", 0, 2)]), "senior", "2026-12-10", data(s));
    expect(r.total).toBe(expected);
    expect(r.adjustments).toEqual([{ label: expect.objectContaining({ en: "Senior discount" }), amount: expected - 20 }]);
    expect(r.requirements).toEqual([{ en: "Senior card", th: "บัตรผู้สูงอายุ" }]);
  });

  it("halfDown rounding matches SRT student and senior prices", () => {
    // official: adult 42/35/12 → student 38/31/11, senior 21/17/6
    const s = scheme({
      products: [{ fareGroup: "ga", rule: { type: "flat", amount: 35 } }],
      riderAdjustments: {
        student: [{ fareGroups: ["*"], type: "percentOff", value: 10, rounding: "halfDown" }],
        senior: [{ fareGroups: ["*"], type: "percentOff", value: 50, rounding: "halfDown" }],
      },
    });
    const rt = route([leg("a", 0, 2)]);
    expect(calculateFare(rt, "student", "2026-12-10", data(s)).total).toBe(31);
    expect(calculateFare(rt, "senior", "2026-12-10", data(s)).total).toBe(17);
    const s42 = { ...s, products: [{ fareGroup: "ga", rule: { type: "flat" as const, amount: 42 } }] };
    expect(calculateFare(rt, "student", "2026-12-10", data(s42)).total).toBe(38);
    expect(calculateFare(rt, "senior", "2026-12-10", data(s42)).total).toBe(21);
  });

  it("rider adjustment only for its fare groups and its rider type", () => {
    const s = scheme({ riderAdjustments: { student: [{ fareGroups: ["gc"], type: "percentOff", value: 50, rounding: "round" }] } });
    const two = route([leg("a", 0, 2), leg("c", 0, 1)]);
    expect(calculateFare(two, "student", "2026-12-10", data(s)).total).toBe(20 + 10);
    expect(calculateFare(two, "standard", "2026-12-10", data(s)).total).toBe(40);
  });

  it("applies the transfer discount before the cap", () => {
    const s = scheme({
      tripRules: [
        { type: "tripCap", amount: 35, appliesTo: ["*"] },
        { type: "transferDiscount", between: ["a", "c"], amount: 10 },
      ],
    });
    // 28 (maxFare) + 20 = 48 → transfer −10 = 38 → cap 35 (−3)
    const r = calculateFare(route([leg("a", 0, 4), leg("c", 0, 1)]), "standard", "2026-12-10", data(s));
    expect(r.adjustments.map((a) => [a.label.en, a.amount])).toEqual([
      ["Transfer discount", -10],
      ["Fare cap ฿35", -3],
    ]);
    expect(r.total).toBe(35);
  });

  it("cap limited to some lines and rider types", () => {
    const s = scheme({ tripRules: [{ type: "tripCap", amount: 20, appliesTo: ["a"], riderTypes: ["student"] }] });
    const rt = route([leg("a", 0, 4), leg("c", 0, 1)]); // a=28 (max), c=20
    expect(calculateFare(rt, "student", "2026-12-10", data(s)).total).toBe(20 + 20);
    expect(calculateFare(rt, "standard", "2026-12-10", data(s)).total).toBe(48);
  });

  it("selects the scheme by date in Asia/Bangkok: effectiveFrom inclusive, effectiveTo exclusive", () => {
    const old = scheme({ id: "old", effectiveFrom: "2025-01-01", effectiveTo: "2027-01-01" });
    const next = scheme({ id: "new", effectiveFrom: "2027-01-01", products: [{ fareGroup: "ga", rule: { type: "flat", amount: 99 } }] });
    const d = data(old, next);
    const rt = route([leg("a", 0, 2)]);
    expect(calculateFare(rt, "standard", "2026-12-31", d).scheme[0]!.id).toBe("old");
    expect(calculateFare(rt, "standard", "2027-01-01", d).scheme[0]!.id).toBe("new");
    // 2026-12-31T17:30Z is already 1 Jan 2027 00:30 in Bangkok (UTC+7)
    expect(calculateFare(rt, "standard", new Date("2026-12-31T17:30:00Z"), d).total).toBe(99);
    expect(calculateFare(rt, "standard", new Date("2026-12-31T16:30:00Z"), d).total).toBe(20);
  });

  it("missing fare data: total null, partialTotal set, segment flagged", () => {
    const s = scheme({ products: [{ fareGroup: "ga", rule: { type: "flat", amount: 17 } }] }); // no gc
    const r = calculateFare(route([leg("a", 0, 2), leg("c", 0, 1)]), "standard", "2026-12-10", data(s));
    expect(r.total).toBeNull();
    expect(r.partialTotal).toBe(17);
    expect(r.segments[1]).toMatchObject({ amount: null, note: { en: "Fare not available" } });
  });

  it("no scheme in force on the date: all unknown", () => {
    const r = calculateFare(route([leg("a", 0, 2)]), "standard", "2020-01-01", data(scheme()));
    expect(r.total).toBeNull();
    expect(r.partialTotal).toBe(0);
  });
});
