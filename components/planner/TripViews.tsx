"use client";
import { useTranslations } from "next-intl";
import type { NetworkIndex } from "@/lib/data/places";
import type { Payments } from "@/lib/data/schema";
import type { FareResult } from "@/lib/fare/engine";
import type { PaymentSummary } from "@/lib/fare/payments";
import { baht, tr, type Lang } from "@/lib/format";
import type { Route } from "@/lib/routing/dijkstra";
import { LineBadge } from "../LineBadge";

type Common = { index: NetworkIndex; lang: Lang; route: Route; payments: PaymentSummary; methods: Payments["methods"] };

function Chips({ ids, methods, lang }: { ids: string[]; methods: Payments["methods"]; lang: Lang }) {
  return (
    <span className="flex flex-wrap gap-1.5 text-xs text-fg-2">
      {ids.map((id) => (
        <span key={id} className="rounded-full border border-chip px-2 py-px">
          {tr(methods.find((m) => m.id === id)?.name ?? { en: id, th: id }, lang)}
        </span>
      ))}
    </span>
  );
}

function StationName({ index, id, lang }: { index: NetworkIndex; id: string; lang: Lang }) {
  const s = index.station.get(id)!;
  return (
    <span className="font-semibold">
      {tr(s.name, lang)} <span className="font-normal text-muted">{s.code}</span>
    </span>
  );
}

/** Desktop "Your trip" card: vertical timeline in line colors. */
export function TripTimeline({ index, lang, route, payments, methods }: Common) {
  const t = useTranslations("trip");
  return (
    <section aria-labelledby="trip-title" className="flex flex-col rounded-card border border-border bg-card p-[18px]">
      <div className="mb-3.5 flex items-baseline justify-between gap-2">
        <h2 id="trip-title" className="text-base font-semibold">
          {t("title", { minutes: route.minutes })}
        </h2>
        <span className="text-[13px] text-muted">{t("summary", { stops: route.stops, changes: route.changes })}</span>
      </div>
      <ol className="flex flex-col text-sm">
        {route.legs.map((leg, i) => {
          const line = index.line.get(leg.lineId)!;
          const transfer = route.transfers[i];
          const next = route.legs[i + 1];
          return (
            <li key={i} className="flex flex-col">
              <div className="grid grid-cols-[14px_1fr] gap-x-3">
                <span aria-hidden="true" className="mt-1 size-3 rounded-full border-[3px] bg-app" style={{ borderColor: i === 0 ? line.color : "var(--color-fg)" }} />
                <StationName index={index} id={leg.fromStationId} lang={lang} />
                <span aria-hidden="true" className="mx-auto w-1 rounded" style={{ background: line.color }} />
                <div className="flex flex-col gap-1.5 py-3 text-fg-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <LineBadge line={line} lang={lang} />
                    {t("legInfo", { stops: leg.stationIds.length - 1, minutes: leg.minutes })}
                  </div>
                  <Chips ids={payments.perLeg[i]?.methods ?? []} methods={methods} lang={lang} />
                </div>
                <span
                  aria-hidden="true"
                  className="mt-1 size-3 rounded-full border-[3px] bg-app"
                  style={{ borderColor: next ? "var(--color-fg)" : line.color }}
                />
                <StationName index={index} id={leg.toStationId} lang={lang} />
              </div>
              {transfer && next && (
                <div className="grid grid-cols-[14px_1fr] gap-x-3">
                  <span aria-hidden="true" className="mx-auto h-8 border-l-[3px] border-dotted border-muted" />
                  <span className="flex items-center text-[13px] text-muted">
                    {t("walkTo", { line: tr(index.line.get(next.lineId)!.shortName, lang), minutes: transfer.walkMinutes })}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Which fare segment each leg belongs to (segments can merge legs). */
export function segmentOfLeg(route: Route, fare: FareResult): number[] {
  let s = 0;
  return route.legs.map((leg) => {
    const here = s;
    if (fare.segments[s]?.to === leg.toStationId) s++;
    return here;
  });
}

/** Mobile route sheet: one card per line segment, walks between them. */
export function SegmentCards({ index, lang, route, payments, methods, fare }: Common & { fare: FareResult }) {
  const t = useTranslations("trip");
  const tf = useTranslations("fare");
  const segOf = segmentOfLeg(route, fare);
  return (
    <ol className="flex flex-col gap-2">
      {route.legs.map((leg, i) => {
        const line = index.line.get(leg.lineId)!;
        const seg = fare.segments[segOf[i]!];
        const firstOfSeg = i === 0 || segOf[i - 1] !== segOf[i];
        const transfer = route.transfers[i];
        return (
          <li key={i} className="flex flex-col gap-2">
            <div className="flex gap-2.5 rounded-[14px] bg-input p-3">
              <span aria-hidden="true" className="w-1.5 self-stretch rounded" style={{ background: line.color }} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-sm font-semibold">{tr(line.shortName, lang)}</span>
                <span className="text-[13px] text-muted">
                  {tr(index.station.get(leg.fromStationId)!.name, lang)} → {tr(index.station.get(leg.toStationId)!.name, lang)} ·{" "}
                  {t("legInfo", { stops: leg.stationIds.length - 1, minutes: leg.minutes })}
                </span>
                <Chips ids={payments.perLeg[i]?.methods ?? []} methods={methods} lang={lang} />
              </div>
              <span className="text-sm text-fg-2">
                {firstOfSeg ? (seg?.amount != null ? baht(seg.amount) : tf("notAvailable")) : ""}
              </span>
            </div>
            {transfer && route.legs[i + 1] && (
              <div className="flex items-center gap-2 px-3 text-[13px] text-muted">
                <WalkIcon />
                {t("changeAt", { station: tr(index.placeOfStation.get(transfer.fromStationId)?.name ?? index.station.get(transfer.fromStationId)!.name, lang), minutes: transfer.walkMinutes })}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function WalkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="13" cy="4" r="2" />
      <path d="M10 21l2-6 3 3v3M9 12l2-4 4 2 2 3" />
    </svg>
  );
}
