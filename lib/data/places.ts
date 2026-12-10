import type { I18n, Line, Network, Station } from "./schema";

/** Something a rider can pick as From/To: an interchange complex or a single station. */
export type Place = {
  id: string; // complex id or station id
  name: I18n;
  stationIds: string[];
  codes: string[];
  lineIds: string[];
  aliases: string[];
  slug: string;
};

export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function buildPlaces(network: Network): Place[] {
  const byId = new Map(network.stations.map((s) => [s.id, s]));
  const places: Place[] = [];
  const make = (id: string, name: I18n, stations: Station[]): Place => {
    const codes = [...new Set(stations.map((s) => s.code))];
    return {
      id,
      name,
      stationIds: stations.map((s) => s.id),
      codes,
      lineIds: stations.map((s) => s.lineId),
      aliases: [...new Set(stations.flatMap((s) => s.aliases))],
      slug: [slugify(name.en.split(" / ")[0]!), ...codes.map((c) => c.toLowerCase())].join("-"),
    };
  };
  for (const c of network.complexes) {
    places.push(make(c.id, c.name, c.stationIds.map((id) => byId.get(id)).filter((s): s is Station => !!s)));
  }
  for (const s of network.stations) {
    if (!s.complexId) places.push(make(s.id, s.name, [s]));
  }
  return places;
}

/** Lookup tables used across the app. Build once per data version. */
export type NetworkIndex = {
  network: Network;
  station: Map<string, Station>;
  line: Map<string, Line>;
  places: Place[];
  place: Map<string, Place>;
  placeBySlug: Map<string, Place>;
  placeOfStation: Map<string, Place>;
};

export function indexNetwork(network: Network): NetworkIndex {
  const places = buildPlaces(network);
  const placeOfStation = new Map<string, Place>();
  for (const p of places) for (const s of p.stationIds) placeOfStation.set(s, p);
  return {
    network,
    station: new Map(network.stations.map((s) => [s.id, s])),
    line: new Map(network.lines.map((l) => [l.id, l])),
    places,
    place: new Map(places.map((p) => [p.id, p])),
    placeBySlug: new Map(places.map((p) => [p.slug, p])),
    placeOfStation,
  };
}

export function lineSlug(line: Line): string {
  return slugify(line.name.en);
}

/** Every station of a line: the main path, then branch-only stations (e.g. Pink Line MT01, MT02). */
export function lineStationIds(line: Line): string[] {
  return [...line.stations, ...line.extraPaths.flat().filter((id) => !line.stations.includes(id))].filter((id, i, a) => a.indexOf(id) === i);
}
