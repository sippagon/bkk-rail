import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LineBadge } from "@/components/LineBadge";
import { DiagramSvg } from "@/components/map/DiagramSvg";
import { Breadcrumbs, card, h2, JsonLd, link, Shell } from "@/components/seo/Shell";
import { getContext, getSeoRoutes } from "@/lib/data/readLocal";
import { lineSlug } from "@/lib/data/places";
import { bangkokDate } from "@/lib/date";
import { acceptedMethods } from "@/lib/fare/payments";
import { joinList, tr, type Lang } from "@/lib/format";
import { LANGS, pageMeta, routeSlug, shortName, stationLd } from "@/lib/seo";

type Props = { params: Promise<{ lang: Lang; slug: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const { index } = await getContext();
  return LANGS.flatMap((lang) => index.places.map((p) => ({ lang, slug: p.slug })));
}

async function load(slug: string) {
  const ctx = await getContext();
  const place = ctx.index.placeBySlug.get(slug);
  if (!place) notFound();
  return { ctx, place };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const { ctx, place } = await load(slug);
  const t = await getTranslations({ locale: lang, namespace: "seo" });
  const name = shortName(tr(place.name, lang));
  const codes = place.codes.join(", ");
  const lines = joinList([...new Set(place.lineIds)].map((id) => tr(ctx.index.line.get(id)!.name, lang)), lang);
  return pageMeta(lang, `station/${slug}/`, t("stationMetaTitle", { name, codes }), t("stationDesc", { name, codes, lines }));
}

export default async function StationPage({ params }: Props) {
  const { lang, slug } = await params;
  setRequestLocale(lang);
  const { ctx, place } = await load(slug);
  const t = await getTranslations({ locale: lang });
  const { index, data } = ctx;
  const today = bangkokDate();
  const other: Lang = lang === "en" ? "th" : "en";
  const stations = place.stationIds.map((id) => index.station.get(id)!);
  const firstLine = index.line.get(stations[0]!.lineId)!;
  const routes = (await getSeoRoutes()).filter((r) => r.from === place.id || r.to === place.id);
  const methodName = (id: string) => tr(data.payments.methods.find((m) => m.id === id)?.name ?? { en: id, th: id }, lang);

  // Diagram crop around the station.
  const pts = stations.map((s) => data.diagram.stations[s.id]).filter((p): p is [number, number] => !!p);
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;

  return (
    <Shell lang={lang} path={`station/${slug}/`}>
      <JsonLd data={stationLd(index, place, lang)} />
      <Breadcrumbs
        lang={lang}
        items={[
          { name: t("seo.home"), path: "" },
          { name: tr(firstLine.name, lang), path: `line/${lineSlug(firstLine)}/` },
          { name: `${shortName(tr(place.name, lang))} (${place.codes.join(" · ")})`, path: `station/${slug}/` },
        ]}
      />
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{t("seo.stationTitle", { name: tr(place.name, lang), codes: place.codes.join(" · ") })}</h1>
        <p className="text-fg-2">
          {tr(place.name, other)}
          {place.aliases.length > 0 && <> · {place.aliases.join(", ")}</>}
        </p>
      </div>

      <section className={card} aria-labelledby="lines">
        <h2 id="lines" className={h2}>{t("seo.linesServed")}</h2>
        <ul className="flex flex-col gap-3">
          {stations.map((s) => {
            const line = index.line.get(s.lineId)!;
            const methods = acceptedMethods(line.id, today, data.payments);
            return (
              <li key={s.id} className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <LineBadge line={line}>{s.code}</LineBadge>
                  <Link className={link} href={`/${lang}/line/${lineSlug(line)}/`}>{tr(line.name, lang)}</Link>
                  <span className="text-muted">· {tr(s.name, lang)}</span>
                </span>
                <span className="text-sm text-fg-2">
                  {t("seo.payments")}: {joinList(methods.map(methodName), lang)}
                </span>
              </li>
            );
          })}
        </ul>
        {stations.length > 1 && (
          <p className="text-sm text-fg-2">
            {t("seo.interchanges")}:{" "}
            {joinList(
              index.network.transfers
                .filter((tr_) => place.stationIds.includes(tr_.from) && place.stationIds.includes(tr_.to))
                .map((x) => {
                  const a = index.line.get(index.station.get(x.from)!.lineId)!;
                  const b = index.line.get(index.station.get(x.to)!.lineId)!;
                  return `${tr(a.shortName, lang)} ↔ ${tr(b.shortName, lang)} (≈ ${x.walkMinutes} min)`;
                }),
              lang,
            )}
          </p>
        )}
      </section>

      <section className={card} aria-labelledby="map">
        <h2 id="map" className={h2}>{t("map.map")}</h2>
        <DiagramSvg
          diagram={data.diagram}
          index={index}
          lang={lang}
          viewBox={[cx - 260, cy - 160, 520, 320]}
          label={`${t("map.label")}: ${tr(place.name, lang)}`}
          className="h-64 w-full rounded-input bg-map"
        />
        <Link href={`/${lang}/?from=${place.slug}`} className="flex h-11 items-center justify-center rounded-input bg-fg font-semibold text-app">
          {t("seo.planFromHere")}
        </Link>
      </section>

      {routes.length > 0 && (
        <section className={card} aria-labelledby="routes">
          <h2 id="routes" className={h2}>{t("seo.popularRoutes")}</h2>
          <ul className="flex flex-col gap-1.5">
            {routes.map((r) => {
              const from = index.place.get(r.from)!;
              const to = index.place.get(r.to)!;
              return (
                <li key={`${r.from}-${r.to}`}>
                  <Link className={link} href={`/${lang}/route/${routeSlug(from, to)}/`}>
                    {shortName(tr(from.name, lang))} → {shortName(tr(to.name, lang))}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </Shell>
  );
}
