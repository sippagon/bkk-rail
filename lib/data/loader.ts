import { loadRailData } from "./parse";
import type { RailData } from "./schema";

// Browser loader: always asks for manifest.json (no-cache), so a new dataVersion is picked
// up on the next load with no app rebuild. The last good data is kept in localStorage.

const CACHE_KEY = "bkk-rail:data";

export type LoadResult = { data: RailData; fromCache: boolean };

type Cached = { dataVersion: string; data: RailData };

function readCache(): Cached | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Cached) : null;
  } catch {
    return null;
  }
}

export async function loadDataInBrowser(base = "/data/"): Promise<LoadResult> {
  const cached = readCache();
  try {
    const manifestRes = await fetch(base + "manifest.json", { cache: "no-cache" });
    if (!manifestRes.ok) throw new Error(`manifest ${manifestRes.status}`);
    const manifest: unknown = await manifestRes.json();
    const version = (manifest as { dataVersion?: string }).dataVersion;
    if (cached && version && cached.dataVersion === version) return { data: cached.data, fromCache: false };

    const data = await loadRailData(async (path) => {
      if (path === "manifest.json") return manifest;
      // dataVersion in the query busts HTTP caches when the data changes.
      const res = await fetch(`${base}${path}?v=${encodeURIComponent(version ?? "")}`);
      if (!res.ok) throw new Error(`${path} ${res.status}`);
      return res.json();
    });
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ dataVersion: data.manifest.dataVersion, data } satisfies Cached));
    } catch {
      // storage full or blocked: the app still works without the offline copy
    }
    return { data, fromCache: false };
  } catch (err) {
    if (cached) return { data: cached.data, fromCache: true };
    throw err;
  }
}
