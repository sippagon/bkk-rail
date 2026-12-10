"use client";
import { useTranslations } from "next-intl";
import type { NetworkIndex } from "@/lib/data/places";
import type { Payments, RiderType } from "@/lib/data/schema";
import type { FareResult } from "@/lib/fare/engine";
import type { PaymentSummary } from "@/lib/fare/payments";
import { baht, joinList, tr, type Lang } from "@/lib/format";

type Props = {
  index: NetworkIndex;
  lang: Lang;
  fare: FareResult;
  payments: PaymentSummary;
  methods: Payments["methods"];
  rider: RiderType;
  date: string;
  onDateChange: (d: string) => void;
  /** Mobile: segment fares are on the segment cards, so hide those rows here. */
  compact?: boolean;
};

export function FareCard({ index, lang, fare, payments, methods, rider, date, onDateChange, compact }: Props) {
  const t = useTranslations("fare");
  const tp = useTranslations("planner");
  const operatorShort = (lineIds: string[]) => {
    const line = index.line.get(lineIds[0]!)!;
    return line.operatorId.toUpperCase();
  };
  const stationName = (id: string) => tr(index.station.get(id)!.name, lang);
  const unknown = fare.segments.filter((s) => s.amount === null);

  return (
    <section aria-labelledby="fare-title" className="flex flex-col gap-2.5 rounded-card border border-border bg-card p-[18px]">
      <div className="flex items-center justify-between gap-2">
        <h2 id="fare-title" className="text-base font-semibold">
          {t("title")}
        </h2>
        <label className="flex h-11 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs text-fg-2 lg:h-[30px]">
          {t("rulesFor")}
          <input
            type="date"
            value={date}
            required
            onChange={(e) => e.target.value && onDateChange(e.target.value)}
            className="bg-transparent text-xs text-fg [color-scheme:dark] outline-none"
          />
        </label>
      </div>
      {!compact &&
        fare.segments.map((s, i) => (
          <div key={i} className="flex justify-between gap-3 text-sm text-fg-2">
            <span>
              {operatorShort(s.lineIds)} · {stationName(s.from)} → {stationName(s.to)}
            </span>
            <span className="shrink-0">{s.amount != null ? baht(s.amount) : t("notAvailable")}</span>
          </div>
        ))}
      {fare.adjustments.map((a, i) => (
        <div key={i} className="flex justify-between text-sm text-fg-2">
          <span>{tr(a.label, lang)}</span>
          <span>{a.amount < 0 ? `− ${baht(-a.amount)}` : baht(a.amount)}</span>
        </div>
      ))}
      <div className="h-px bg-border" />
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-muted">{t("total", { rider: tp(`riders.${rider}`) })}</span>
        <span className="text-[26px] font-bold" data-testid="fare-total">
          {fare.total != null ? baht(fare.total) : baht(fare.partialTotal ?? 0) + "*"}
        </span>
      </div>
      {unknown.length > 0 && (
        <p className="text-xs text-muted">
          * {t("excludes", { segments: joinList(unknown.map((s) => `${stationName(s.from)} → ${stationName(s.to)}`), lang) })}
        </p>
      )}
      {fare.requirements.length > 0 && (
        <p className="text-xs text-muted">{t("needs", { items: joinList(fare.requirements.map((r) => tr(r, lang)), lang) })}</p>
      )}
      {fare.scheme.some((s) => s.placeholder) && <p className="text-xs text-warn">{t("placeholder")}</p>}
      {fare.scheme.map((s) => s.note && <p key={s.id} className="text-xs text-muted">{tr(s.note, lang)}</p>)}
      <PayWith index={index} lang={lang} payments={payments} methods={methods} />
    </section>
  );
}

export function PayWith({ index, lang, payments, methods }: { index: NetworkIndex; lang: Lang; payments: PaymentSummary; methods: Payments["methods"] }) {
  const t = useTranslations("pay");
  const m = (id: string) => tr(methods.find((x) => x.id === id)?.name ?? { en: id, th: id }, lang);
  const lines = (ids: string[]) => joinList(ids.map((id) => tr(index.line.get(id)!.shortName, lang)), lang);
  const s = payments.sentence;
  let text: string;
  if (s.kind === "oneCard") text = t("oneCard", { methods: joinList(s.methodIds.map(m), lang, "disjunction") });
  else if (s.kind === "cashAll") text = [t("cashAll"), ...s.partial.map((p) => t("partial", { method: m(p.methodId), lines: lines(p.lineIds) }))].join(" ");
  else text = [t("none"), ...s.perLine.map((p) => t("need", { methods: joinList(p.methodIds.map(m), lang, "disjunction"), line: lines([p.lineId]) }))].join(" ");

  return (
    <div className="flex gap-2.5 rounded-input bg-note p-3 text-[13px] leading-[1.45] text-fg-2">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="mt-px shrink-0 text-fg">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20" />
      </svg>
      <p>
        <b className="text-fg">{t("title")}</b> {text}
      </p>
    </div>
  );
}
