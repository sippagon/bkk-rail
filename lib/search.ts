import type { NetworkIndex, Place } from "./data/places";

/**
 * Lower-case, drop spaces and punctuation, drop combining marks. Combining marks cover Latin
 * diacritics and Thai tone marks / above-below vowels, so "หมอชิต" ≈ "หมอชิต" without tones.
 */
export function normalizeForSearch(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "");
}

type Entry = { place: Place; keys: string[] };

export function buildSearchIndex(index: NetworkIndex): Entry[] {
  return index.places.map((place) => {
    const names = place.stationIds.flatMap((id) => {
      const s = index.station.get(id)!;
      return [s.name.en, s.name.th];
    });
    const keys = [place.name.en, place.name.th, ...place.name.en.split(" / "), ...place.name.th.split(" / "), ...names, ...place.codes, ...place.aliases];
    return { place, keys: [...new Set(keys.map(normalizeForSearch).filter(Boolean))] };
  });
}

/** Best matches first: exact, then prefix, then substring. */
export function searchPlaces(entries: Entry[], query: string, limit = 8): Place[] {
  const q = normalizeForSearch(query);
  if (!q) return [];
  const scored: { place: Place; score: number }[] = [];
  for (const e of entries) {
    let score = Infinity;
    for (const k of e.keys) {
      if (k === q) score = Math.min(score, 0);
      else if (k.startsWith(q)) score = Math.min(score, 1);
      else if (k.includes(q)) score = Math.min(score, 2);
    }
    if (score < Infinity) scored.push({ place: e.place, score });
  }
  scored.sort((a, b) => a.score - b.score || b.place.stationIds.length - a.place.stationIds.length || a.place.name.en.localeCompare(b.place.name.en));
  return scored.slice(0, limit).map((s) => s.place);
}
