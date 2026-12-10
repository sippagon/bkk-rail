import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cache } from "react";
import { makeContext } from "../trip";
import { loadRailData } from "./parse";
import { SeoRoutesSchema } from "./schema";

const DATA_DIR = join(process.cwd(), "public", "data");

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(join(DATA_DIR, path), "utf8"));
}

/** Build-time access to public/data for the pre-rendered pages. */
export const getRailData = cache(() => loadRailData(readJson));

export const getSeoRoutes = cache(async () => SeoRoutesSchema.parse(await readJson("seo-routes.json")).routes);

export const getContext = cache(async () => makeContext(await getRailData()));
