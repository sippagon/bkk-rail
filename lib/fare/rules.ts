import type { FareRule, RoundingMode } from "../data/schema";

/** What a rule needs to know about one fare segment (one ride between two gates). */
export type SegmentTrip = {
  from: string;
  to: string;
  stationsTravelled: number;
  stationIds: string[]; // in travel order
  km: number | null; // track distance; null if a segment has no distance data
};

export function roundBy(x: number, how: RoundingMode): number {
  const v = +x.toFixed(9); // avoid 37.79999… style float noise
  return how === "halfDown" ? Math.ceil(v - 0.5) : Math[how](v);
}
const fromTable = (table: number[], n: number) => table[Math.min(Math.max(n, 0), table.length - 1)]!;

/** Price one segment. null = no price in the data (shown as "Fare not available"). */
export function priceSegment(rule: FareRule, trip: SegmentTrip): number | null {
  switch (rule.type) {
    case "flat":
      return rule.amount;
    case "stationCountTable": {
      const fare = fromTable(rule.table, trip.stationsTravelled);
      return rule.maxFare === undefined ? fare : Math.min(fare, rule.maxFare);
    }
    case "odMatrix": {
      const direct = rule.matrix[`${trip.from}-${trip.to}`];
      if (direct !== undefined) return direct;
      if (rule.directional) return null;
      return rule.matrix[`${trip.to}-${trip.from}`] ?? null;
    }
    case "distanceTable": {
      if (trip.km === null) return null;
      const km = trip.km;
      return (rule.bands.find((b) => km <= b.upToKm) ?? rule.bands.at(-1)!).fare;
    }
    case "zoneTable": {
      const za = rule.stationZone[trip.from];
      const zb = rule.stationZone[trip.to];
      if (za === undefined || zb === undefined) return null;
      const zones = Math.abs(za - zb) + 1;
      return rule.table[Math.min(zones, rule.table.length) - 1]!;
    }
    case "perKm": {
      if (trip.km === null) return null;
      const km = rule.roundKmUp ? Math.ceil(+trip.km.toFixed(9)) : trip.km;
      const fare = roundBy(rule.base + rule.perKm * km, rule.rounding);
      return Math.min(rule.max, Math.max(rule.min, fare));
    }
    case "coreExtension": {
      const core = new Set(rule.coreStations);
      let nCore = 0;
      let nExt = 0;
      for (let i = 0; i < trip.stationIds.length - 1; i++) {
        if (core.has(trip.stationIds[i]!) && core.has(trip.stationIds[i + 1]!)) nCore++;
        else nExt++;
      }
      if (nCore === 0 && nExt === 0) return fromTable(rule.core, 0);
      const fare = (nCore ? fromTable(rule.core, nCore) : 0) + (nExt ? fromTable(rule.extension, nExt) : 0);
      return Math.min(fare, rule.max);
    }
  }
}
