import { bangkokDate, isActiveOn } from "../date";
import type { Payments } from "../data/schema";
import type { Route } from "../routing/dijkstra";

/** Methods a line accepts on a date: the newest acceptance entry that is in force and names the line. */
export function acceptedMethods(lineId: string, date: string, payments: Payments): string[] {
  const entry = payments.acceptance
    .filter((a) => a.lineIds.includes(lineId) && isActiveOn(date, a.effectiveFrom, a.effectiveTo))
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
  return entry?.methods ?? [];
}

/** Structured "Pay with" sentence; the UI turns it into text with i18n templates. */
export type PaySentence =
  | { kind: "oneCard"; methodIds: string[] } // a tap card works on every leg
  | { kind: "cashAll"; partial: { methodId: string; lineIds: string[] }[] } // cash everywhere; these only on some lines
  | { kind: "none"; perLine: { lineId: string; methodIds: string[] }[] }; // nothing works on every leg

export type PaymentSummary = {
  perLeg: { lineId: string; methods: string[] }[];
  commonToAll: string[];
  sentence: PaySentence;
};

export function paymentSummary(route: Route, tripDate: Date | string, payments: Payments): PaymentSummary {
  const date = bangkokDate(tripDate);
  const perLeg = route.legs.map((l) => ({ lineId: l.lineId, methods: acceptedMethods(l.lineId, date, payments) }));
  const commonToAll = perLeg.length ? perLeg.map((l) => l.methods).reduce((a, b) => a.filter((m) => b.includes(m))) : [];
  const tap = new Set(payments.methods.filter((m) => m.tap).map((m) => m.id));
  const lines = [...new Set(perLeg.map((l) => l.lineId))];

  let sentence: PaySentence;
  const commonTap = commonToAll.filter((m) => tap.has(m));
  if (commonTap.length) {
    sentence = { kind: "oneCard", methodIds: commonTap };
  } else if (commonToAll.includes("cash")) {
    const others = [...new Set(perLeg.flatMap((l) => l.methods))].filter((m) => !commonToAll.includes(m));
    sentence = {
      kind: "cashAll",
      partial: others.map((m) => ({ methodId: m, lineIds: lines.filter((id) => perLeg.find((l) => l.lineId === id)!.methods.includes(m)) })),
    };
  } else {
    sentence = { kind: "none", perLine: lines.map((id) => ({ lineId: id, methodIds: perLeg.find((l) => l.lineId === id)!.methods })) };
  }
  return { perLeg, commonToAll, sentence };
}
