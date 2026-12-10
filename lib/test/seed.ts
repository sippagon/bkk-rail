// Test helper: the real seed data in public/data, loaded through the same schemas.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadRailData } from "../data/parse";
import type { RailData } from "../data/schema";

const DIR = join(__dirname, "..", "..", "public", "data");

export async function loadSeed(): Promise<RailData> {
  return loadRailData(async (p) => JSON.parse(await readFile(join(DIR, p), "utf8")));
}

export const clone = <T>(x: T): T => structuredClone(x);
