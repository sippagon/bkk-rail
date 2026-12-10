import { haversineMeters } from "../geo";
import type { FareRule, Station } from "../data/schema";

/** What a rule needs to know about one fare segment (one ride between two gates). */
export type SegmentTrip = {
  from: string;
  to: string;
  stationsTravelled: number;
  stationIds: string[]; // in travel order, used for distance
};

/** Price one segment. null = no price in the data (shown as "Fare not available"). */
export function priceSegment(rule: FareRule, trip: SegmentTrip, station: Map<string, Station>): number | null {
  switch (rule.type) {
    case "flat":
      return rule.amount;
    case "stationCountTable": {
      const i = Math.min(Math.max(trip.stationsTravelled, 0), rule.table.length - 1);
      const fare = rule.table[i]!;
      return rule.maxFare === undefined ? fare : Math.min(fare, rule.maxFare);
    }
    case "odMatrix": {
      const direct = rule.matrix[`${trip.from}-${trip.to}`];
      if (direct !== undefined) return direct;
      if (rule.directional) return null;
      return rule.matrix[`${trip.to}-${trip.from}`] ?? null;
    }
    case "distanceTable": {
      let km = 0;
      for (let i = 0; i < trip.stationIds.length - 1; i++) {
        const a = station.get(trip.stationIds[i]!);
        const b = station.get(trip.stationIds[i + 1]!);
        if (!a || !b) return null;
        km += haversineMeters([a.lng, a.lat], [b.lng, b.lat]) / 1000;
      }
      const band = rule.bands.find((b) => km <= b.upToKm) ?? rule.bands.at(-1)!;
      return band.fare;
    }
    case "zoneTable": {
      const za = rule.stationZone[trip.from];
      const zb = rule.stationZone[trip.to];
      if (za === undefined || zb === undefined) return null;
      const zones = Math.abs(za - zb) + 1;
      return rule.table[Math.min(zones, rule.table.length) - 1]!;
    }
  }
}
