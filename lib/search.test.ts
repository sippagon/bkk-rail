import { beforeAll, describe, expect, it } from "vitest";
import { indexNetwork } from "./data/places";
import { buildSearchIndex, normalizeForSearch, searchPlaces } from "./search";
import { loadSeed } from "./test/seed";

let entries: ReturnType<typeof buildSearchIndex>;
beforeAll(async () => {
  entries = buildSearchIndex(indexNetwork((await loadSeed()).network));
});
const first = (q: string) => searchPlaces(entries, q)[0]?.id;

describe("station search", () => {
  it.each(["Mo Chit", "mo chit", "MOCHIT", "หมอชิต", "N8", "n8"])("finds Mo Chit for %j", (q) => {
    expect(first(q)).toBe("mo-chit");
  });

  it("ignores Thai tone marks", () => {
    expect(normalizeForSearch("พร้อมพงษ์")).toBe(normalizeForSearch("พรอมพงษ"));
    expect(first("พรอมพงษ")).toBe("E5");
  });

  it("matches codes and aliases", () => {
    expect(first("bl22")).toBe("asok");
    expect(first("Terminal 21")).toBe("asok");
    expect(first("MBK")).toBe("W1");
    expect(first("Airport")).toBe("A1");
    expect(first("สนามบิน")).toBe("A1");
  });

  it("an interchange is one place", () => {
    expect(searchPlaces(entries, "Phaya Thai").filter((p) => p.id === "phaya-thai")).toHaveLength(1);
    expect(searchPlaces(entries, "Phaya Thai")[0]!.stationIds).toEqual(["N2", "A8"]);
  });

  it("empty query gives nothing", () => {
    expect(searchPlaces(entries, "  ")).toEqual([]);
  });
});
