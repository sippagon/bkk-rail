import { bangkokDate, isActiveOn } from "../date";
import type { FareScheme, I18n, Line, RiderAdjustment, RiderType, Station, TripRule } from "../data/schema";
import { haversineMeters } from "../geo";
import type { Route } from "../routing/dijkstra";
import { pairValue } from "../routing/graph";
import { priceSegment, roundBy } from "./rules";

export type FareData = { fares: FareScheme[]; lines: Map<string, Line>; stations: Map<string, Station> };

export type FareSegment = {
  fareGroup: string;
  lineIds: string[];
  from: string;
  to: string;
  amount: number | null; // before rider discounts
  note?: I18n;
};

export type FareResult = {
  scheme: { id: string; name: I18n; source: string; placeholder?: boolean; note?: I18n }[];
  segments: FareSegment[];
  adjustments: { label: I18n; amount: number }[]; // negative = discount
  total: number | null; // null if any segment is unknown
  partialTotal?: number; // set when some segments are unknown
  requirements: I18n[];
};

const L = {
  notAvailable: { en: "Fare not available", th: "ไม่มีข้อมูลค่าโดยสาร" },
  rider: {
    standard: { en: "Discount", th: "ส่วนลด" },
    student: { en: "Student discount", th: "ส่วนลดนักเรียน" },
    senior: { en: "Senior discount", th: "ส่วนลดผู้สูงอายุ" },
  },
  transfer: { en: "Transfer discount", th: "ส่วนลดเปลี่ยนสาย" },
  cap: (n: number) => ({ en: `Fare cap ฿${n}`, th: `ค่าโดยสารสูงสุด ฿${n}` }),
} as const;

const matches = (list: string[], id: string) => list.includes("*") || list.includes(id);

function activeScheme(fares: FareScheme[], fareGroup: string, date: string): FareScheme | undefined {
  return fares.find((f) => isActiveOn(date, f.effectiveFrom, f.effectiveTo) && f.products.some((p) => p.fareGroup === fareGroup));
}

/** Track km of the legs: the line's segmentKm where given, else straight-line distance between stations. */
function trackKm(legs: Route["legs"], data: FareData): number | null {
  let km = 0;
  for (const leg of legs) {
    const line = data.lines.get(leg.lineId);
    for (let i = 0; i < leg.stationIds.length - 1; i++) {
      const a = leg.stationIds[i]!;
      const b = leg.stationIds[i + 1]!;
      const given = line && pairValue(line.segmentKm, a, b);
      if (given !== undefined) {
        km += given;
        continue;
      }
      const sa = data.stations.get(a);
      const sb = data.stations.get(b);
      if (!sa || !sb) return null;
      km += haversineMeters([sa.lng, sa.lat], [sb.lng, sb.lat]) / 1000;
    }
  }
  return km;
}

function applyRider(amount: number, adj: RiderAdjustment): number {
  switch (adj.type) {
    case "percentOff":
      return roundBy(amount * (1 - adj.value / 100), adj.rounding);
    case "amountOff":
      return Math.max(0, amount - adj.value);
    case "fixed":
      return Math.min(amount, adj.value);
    case "free":
      return 0;
  }
}

/** Pure: route + rider + date + data → fare breakdown (spec §6). */
export function calculateFare(route: Route, riderType: RiderType, tripDate: Date | string, data: FareData): FareResult {
  const date = bangkokDate(tripDate);
  const groupOf = (lineId: string) => data.lines.get(lineId)?.fareGroup ?? `?${lineId}`;

  // 1–2. Scheme per leg, then merge legs that don't exit the gates (noEntryFeeOnTransfer).
  type Part = { fareGroup: string; scheme?: FareScheme; legs: Route["legs"] };
  const parts: Part[] = [];
  route.legs.forEach((leg, i) => {
    const fareGroup = groupOf(leg.lineId);
    const scheme = activeScheme(data.fares, fareGroup, date);
    const prev = parts.at(-1);
    const t = route.transfers[i - 1];
    const merge =
      prev &&
      t?.sameFareSystem &&
      prev.fareGroup === fareGroup &&
      prev.scheme === scheme &&
      scheme?.tripRules.some((r) => r.type === "noEntryFeeOnTransfer" && matches(r.fareGroups, fareGroup));
    if (merge) prev.legs.push(leg);
    else parts.push({ fareGroup, scheme, legs: [leg] });
  });

  // 3. Price each segment.
  const segments: FareSegment[] = parts.map((p) => {
    const first = p.legs[0]!;
    const last = p.legs.at(-1)!;
    const product = p.scheme?.products.find((x) => x.fareGroup === p.fareGroup);
    const usable = product && p.scheme!.riderTypes.includes(riderType);
    const stationIds = p.legs.flatMap((l, i) => (i === 0 ? l.stationIds : l.stationIds.slice(1)));
    const amount = usable
      ? priceSegment(product.rule, {
          from: first.fromStationId,
          to: last.toStationId,
          stationsTravelled: p.legs.reduce((a, l) => a + l.stationIds.length - 1, 0),
          stationIds,
          km: trackKm(p.legs, data),
        })
      : null;
    return {
      fareGroup: p.fareGroup,
      lineIds: [...new Set(p.legs.map((l) => l.lineId))],
      from: first.fromStationId,
      to: last.toStationId,
      amount,
      ...(amount === null ? { note: L.notAvailable } : {}),
    };
  });

  // 4. Rider adjustments (per segment, from that segment's scheme), shown as one discount row.
  const requirements = new Map<string, I18n>();
  let riderDelta = 0;
  const adjusted = segments.map((s, i) => {
    if (s.amount === null) return null;
    let a = s.amount;
    for (const adj of parts[i]!.scheme?.riderAdjustments[riderType] ?? []) {
      if (!matches(adj.fareGroups, s.fareGroup)) continue;
      a = applyRider(a, adj);
      if (adj.requires) requirements.set(adj.requires.en, adj.requires);
    }
    riderDelta += a - s.amount;
    return a;
  });
  const adjustments: FareResult["adjustments"] = [];
  if (riderDelta !== 0) adjustments.push({ label: L.rider[riderType], amount: riderDelta });

  // 5. Trip rules from the schemes in use: transfer discounts first, then caps.
  const schemes = [...new Set(parts.map((p) => p.scheme).filter((s): s is FareScheme => !!s))];
  const rules: TripRule[] = schemes.flatMap((s) => s.tripRules);
  let running = adjusted.reduce<number>((a, x) => a + (x ?? 0), 0);

  for (const r of rules) {
    if (r.type !== "transferDiscount") continue;
    let n = 0;
    for (let i = 0; i < route.legs.length - 1; i++) {
      const pair = [route.legs[i]!.lineId, route.legs[i + 1]!.lineId];
      if (pair.includes(r.between[0]) && pair.includes(r.between[1]) && pair[0] !== pair[1]) n++;
    }
    const off = Math.min(running, n * r.amount);
    if (off > 0) {
      adjustments.push({ label: L.transfer, amount: -off });
      running -= off;
    }
  }
  for (const r of rules) {
    if (r.type !== "tripCap") continue;
    if (r.riderTypes && !r.riderTypes.includes(riderType)) continue;
    const all = r.appliesTo.includes("*");
    const sub = all
      ? running
      : segments.reduce((a, s, i) => a + (s.lineIds.some((id) => r.appliesTo.includes(id)) ? (adjusted[i] ?? 0) : 0), 0);
    if (sub > r.amount) {
      adjustments.push({ label: L.cap(r.amount), amount: r.amount - sub });
      running -= sub - r.amount;
    }
  }

  const unknown = segments.some((s) => s.amount === null);
  return {
    scheme: schemes.map((s) => ({
      id: s.id,
      name: s.name,
      source: s.source,
      ...(s.placeholder ? { placeholder: true } : {}),
      ...(s.note ? { note: s.note } : {}),
    })),
    segments,
    adjustments,
    total: unknown ? null : running,
    ...(unknown ? { partialTotal: running } : {}),
    requirements: [...requirements.values()],
  };
}
