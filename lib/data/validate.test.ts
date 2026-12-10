import { beforeAll, describe, expect, it } from "vitest";
import { clone, loadSeed } from "../test/seed";
import { FareSchemeSchema, NetworkSchema, type RailData } from "./schema";
import { validateRailData } from "./validate";

const TODAY = "2026-12-10";
let seed: RailData;
beforeAll(async () => {
  seed = await loadSeed();
});

const errorsOf = (d: RailData) => validateRailData(d, TODAY).errors;
const warningsOf = (d: RailData) => validateRailData(d, TODAY).warnings;

describe("validateRailData", () => {
  it("passes the seed data with no errors", () => {
    expect(errorsOf(seed)).toEqual([]);
  });

  it("flags a line that references an unknown station", () => {
    const d = clone(seed);
    d.network.lines[0]!.stations.push("XX9");
    expect(errorsOf(d)).toContainEqual(expect.stringContaining('unknown station "XX9"'));
  });

  it("flags a transfer to an unknown station", () => {
    const d = clone(seed);
    d.network.transfers.push({ from: "N8", to: "NOPE", walkMinutes: 1, sameFareSystem: false });
    expect(errorsOf(d)).toContainEqual(expect.stringContaining('unknown station "NOPE"'));
  });

  it("flags a complex listing a missing station and a station with no diagram position", () => {
    const d = clone(seed);
    d.network.complexes[0]!.stationIds.push("GHOST");
    delete d.diagram.stations["A1"];
    const errs = errorsOf(d);
    expect(errs).toContainEqual(expect.stringContaining('complex mo-chit: unknown station "GHOST"'));
    expect(errs).toContainEqual(expect.stringContaining("diagram: station A1 has no position"));
  });

  it("flags a station more than 100 m from its line geometry", () => {
    const d = clone(seed);
    d.network.stations.find((s) => s.id === "A1")!.lat += 0.01; // ~1.1 km north
    expect(errorsOf(d)).toContainEqual(expect.stringContaining("geometry: station A1"));
  });

  it("flags overlapping fare periods for the same fareGroup", () => {
    const d = clone(seed);
    d.fares.push({ ...clone(d.fares[0]!), id: "copy", effectiveFrom: "2026-01-01" });
    expect(errorsOf(d)).toContainEqual(expect.stringContaining("overlap for fareGroup"));
  });

  it("warns when a fareGroup has no fare today", () => {
    const d = clone(seed);
    d.fares = d.fares.filter((f) => f.effectiveFrom > TODAY);
    expect(warningsOf(d)).toContainEqual(expect.stringContaining(`no fare for fareGroup bts-main on ${TODAY}`));
  });

  it("warns when an odMatrix misses station pairs", () => {
    const d = clone(seed);
    const arl = d.fares[0]!.products.find((p) => p.fareGroup === "arl")!;
    if (arl.rule.type !== "odMatrix") throw new Error("expected odMatrix");
    delete arl.rule.matrix["A8-A1"];
    expect(warningsOf(d)).toContainEqual(expect.stringContaining("misses 1 pairs"));
  });

  it("flags seo routes that name an unknown place", () => {
    expect(validateRailData(seed, TODAY, [{ from: "siam", to: "atlantis" }]).errors).toContainEqual(
      expect.stringContaining('unknown place "atlantis"'),
    );
  });

  it("schema rejects a bad colour and a missing Thai name", () => {
    const net = clone(seed.network);
    net.lines[0]!.color = "green";
    expect(NetworkSchema.safeParse(net).success).toBe(false);
    const scheme = clone(seed.fares[0]!) as unknown as { name: { en: string; th?: string } };
    delete scheme.name.th;
    expect(FareSchemeSchema.safeParse(scheme).success).toBe(false);
  });
});
