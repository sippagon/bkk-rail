import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LineBadge } from "@/components/LineBadge";
import { DiagramSvg } from "@/components/map/DiagramSvg";
import { Breadcrumbs, card, h2, link, Shell } from "@/components/seo/Shell";
import { getContext } from "@/lib/data/readLocal";
import { lineSlug, lineStationIds } from "@/lib/data/places";
import { bangkokDate, isActiveOn } from "@/lib/date";
import { describeRule } from "@/lib/fare/describe";
import { acceptedMethods } from "@/lib/fare/payments";
import { formatDate, joinList, tr, type Lang } from "@/lib/format";
import { LANGS, pageMeta } from "@/lib/seo";

type Props = { params: Promise<{ lang: Lang; slug: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const { index } = await getContext();
  return LANGS.flatMap((lang) => index.network.lines.map((l) => ({ lang, slug: lineSlug(l) })));
}

async function load(slug: string) {
  const ctx = await getContext();
  const line = ctx.index.network.lines.find((l) => lineSlug(l) === slug);
  if (!line) notFound();
  return { ctx, line };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const { line } = await load(slug);
  const t = await getTranslations({ locale: lang, namespace: "seo" });
  const name = tr(line.name, lang);
  return pageMeta(lang, `line/${slug}/`, t("lineTitle", { name }), t("lineDesc", { name, count: lineStationIds(line).length }));
}

export default async function LinePage({ params }: Props) {
  const { lang, slug } = await params;
  setRequestLocale(lang);
  const { ctx, line } = await load(slug);
  const t = await getTranslations({ locale: lang });
  const { index, data } = ctx;
  const today = bangkokDate();
  const operator = data.network.operators.find((o) => o.id === line.operatorId);
  const methods = acceptedMethods(line.id, today, data.payments).map((id) =>
    tr(data.payments.methods.find((m) => m.id === id)?.name ?? { en: id, th: id }, lang),
  );
  const schemes = data.fares
    .filter((f) => f.products.some((p) => p.fareGroup === line.fareGroup) && (f.effectiveTo == null || f.effectiveTo > today))
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));

  return (
    <Shell lang={lang} path={`line/${slug}/`}>
      <Breadcrumbs
        lang={lang}
        items={[
          { name: t("seo.home"), path: "" },
          { name: tr(line.name, lang), path: `line/${slug}/` },
        ]}
      />
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{t("seo.lineTitle", { name: tr(line.name, lang) })}</h1>
        <p className="flex flex-wrap items-center gap-2 text-fg-2">
          <LineBadge line={line} lang={lang} />
          {t("seo.operator")}: {operator ? tr(operator.name, lang) : line.operatorId} · {t("seo.payments")}: {joinList(methods, lang)}
        </p>
      </div>

      <section className={card} aria-labelledby="list">
        <h2 id="list" className={h2}>{t("seo.stationList")}</h2>
        <ol className="flex flex-col">
          {lineStationIds(line).map((id) => {
            const s = index.station.get(id)!;
            const place = index.placeOfStation.get(id)!;
            const others = place.stationIds.filter((x) => x !== id).map((x) => index.station.get(x)!);
            return (
              <li key={id} className="flex min-h-11 items-center gap-3 border-b border-border last:border-0">
                <span aria-hidden="true" className="size-3 shrink-0 rounded-full border-[3px] bg-app" style={{ borderColor: line.color }} />
                <span className="w-14 shrink-0 font-bold">{s.code}</span>
                <Link className={link} href={`/${lang}/station/${place.slug}/`}>
                  {tr(s.name, lang)}
                </Link>
                <span className="ml-auto flex gap-1">
                  {others.map((o) => (
                    <LineBadge key={o.id} line={index.line.get(o.lineId)!}>
                      {o.code}
                    </LineBadge>
                  ))}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className={card} aria-labelledby="fares">
        <h2 id="fares" className={h2}>{t("fare.title")}</h2>
        <ul className="flex flex-col gap-2 text-sm text-fg-2">
          {schemes.map((f) => {
            const p = f.products.find((x) => x.fareGroup === line.fareGroup)!;
            const period = isActiveOn(today, f.effectiveFrom, f.effectiveTo)
              ? t("seo.rulesIn", { name: tr(f.name, lang), date: formatDate(today, lang) })
              : `${tr(f.name, lang)}: ${t("seo.period", { from: formatDate(f.effectiveFrom, lang) })}`;
            return (
              <li key={f.id}>
                <b className="text-fg">{period}</b> · {describeRule(p.rule, lang)}
                {f.placeholder && <span className="text-warn"> · {t("fare.placeholder")}</span>}
              </li>
            );
          })}
        </ul>
        <Link className={link} href={`/${lang}/fares/`}>{t("seo.faresTitle")}</Link>
      </section>

      <section className={card} aria-labelledby="map">
        <h2 id="map" className={h2}>{t("map.map")}</h2>
        <DiagramSvg diagram={data.diagram} index={index} lang={lang} label={`${t("map.label")}: ${tr(line.name, lang)}`} className="h-80 w-full rounded-input bg-map" />
      </section>
    </Shell>
  );
}
