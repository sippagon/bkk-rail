import { beforeAll, describe, expect, it } from "vitest";
import { clone, loadSeed } from "../test/seed";
import { computeTrip, makeContext, type RailContext } from "../trip";

// Checks the real data files against the fares we know from official sources.
let ctx: RailContext;
beforeAll(async () => {
  ctx = makeContext(await loadSeed());
});
const fare = (from: string, to: string, rider: "standard" | "student" | "senior" = "standard") => {
  const t = computeTrip(ctx, from, to, rider, "2026-12-10");
  if (t.kind !== "ok") throw new Error(`no route ${from} → ${to}`);
  return t.fare;
};

describe("baseline fares in public/data", () => {
  it("ARL: 15 for 1 station, +5 per station (product owner)", () => {
    expect(fare("A5", "makkasan").total).toBe(15);
    expect(fare("A5", "phaya-thai").segments.at(-1)!.amount).toBe(25);
    expect(fare("A1", "makkasan").segments[0]!.amount).toBe(35);
  });

  it("SRT Red: official end-to-end prices", () => {
    expect([fare("krung-thep-aphiwat", "RN10").total, fare("krung-thep-aphiwat", "RN10", "student").total, fare("krung-thep-aphiwat", "RN10", "senior").total]).toEqual([42, 38, 21]);
    expect([fare("krung-thep-aphiwat", "RW06").total, fare("krung-thep-aphiwat", "RW06", "student").total, fare("krung-thep-aphiwat", "RW06", "senior").total]).toEqual([35, 31, 17]);
  });

  it("MRT Blue: official table (12+ stations = 44)", () => {
    expect(fare("lat-phrao", "BL16").total).toBe(17); // Lat Phrao → Ratchadaphisek, 1 station
    expect(fare("BL16", "BL28").total).toBe(44);
  });

  it("BTS: core-only, and a core + extension trip capped at 65", () => {
    expect(fare("siam", "E9").total).toBe(47); // 9 stations, core max
    expect(fare("N24", "E23").total).toBe(65);
  });

  it("lines without discount data say so instead of guessing", () => {
    const f = fare("BL16", "BL28", "student");
    expect(f.total).toBeNull();
    expect(f.segments[0]!.note?.en).toBe("Fare not available");
  });

  it("changing a fare number in the data changes the result (no code change)", () => {
    const data = clone(ctx.data);
    const arl = data.fares.find((f) => f.id === "arl")!.products[0]!.rule;
    if (arl.type !== "odMatrix") throw new Error("expected odMatrix");
    arl.matrix["A8-A1"] = 99;
    const t = computeTrip(makeContext(data), "phaya-thai", "A1", "standard", "2026-12-10");
    expect(t.kind === "ok" && t.fare.segments.find((s) => s.fareGroup === "arl")!.amount).toBe(99);
  });
});
