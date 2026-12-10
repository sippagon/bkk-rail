import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LineBadge } from "@/components/LineBadge";
import { DiagramSvg, routeBox } from "@/components/map/DiagramSvg";
import { Breadcrumbs, card, h2, link, Shell } from "@/components/seo/Shell";
import { getContext, getSeoRoutes } from "@/lib/data/readLocal";
import { RIDER_TYPES } from "@/lib/data/schema";
import { bangkokDate } from "@/lib/date";
import { baht, formatDate, joinList, tr, type Lang } from "@/lib/format";
import { computeTrip } from "@/lib/trip";
import { LANGS, pageMeta, parseRouteSlug, routeSlug, shortName } from "@/lib/seo";

type Props = { params: Promise<{ lang: Lang; slug: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const { index } = await getContext();
  const routes = await getSeoRoutes();
  return LANGS.flatMap((lang) => routes.map((r) => ({ lang, slug: routeSlug(index.place.get(r.from)!, index.place.get(r.to)!) })));
}

// Fares on these pages are for the build date; a data change triggers a rebuild (spec §8).
async function load(slug: string) {
  const ctx = await getContext();
  const pair = parseRouteSlug(ctx.index, slug);
  if (!pair) notFound();
  const date = bangkokDate();
  const trip = computeTrip(ctx, pair.from.id, pair.to.id, "standard", date);
  if (trip.kind !== "ok") notFound();
  return { ctx, ...pair, trip, date };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const { ctx, from, to, trip } = await load(slug);
  const t = await getTranslations({ locale: lang, namespace: "seo" });
  const f = shortName(tr(from.name, lang));
  const tt = shortName(tr(to.name, lang));
  const lines = [...new Set(trip.route.legs.map((l) => tr(ctx.index.line.get(l.lineId)!.shortName, lang)))].join(" + ");
  const at = trip.route.transfers[0] ? shortName(tr(ctx.index.placeOfStation.get(trip.route.transfers[0].fromStationId)!.name, lang)) : "";
  return pageMeta(
    lang,
    `route/${slug}/`,
    t("routeMetaTitle", { from: f, to: tt }),
    t("routeDesc", { lines, minutes: trip.route.minutes, changes: trip.route.changes, at }),
  );
}

export default async function RoutePage({ params }: Props) {
  const { lang, slug } = await params;
  setRequestLocale(lang);
  const { ctx, from, to, trip, date } = await load(slug);
  const t = await getTranslations({ locale: lang });
  const { index, data } = ctx;
  const sName = (id: string) => `${tr(index.station.get(id)!.name, lang)} (${index.station.get(id)!.code})`;
  const f = shortName(tr(from.name, lang));
  const tt = shortName(tr(to.name, lang));
  const fares = RIDER_TYPES.map((r) => ({ rider: r, fare: computeTrip(ctx, from.id, to.id, r, date) }));
  const requirements = [...new Set(fares.flatMap((x) => (x.fare.kind === "ok" ? x.fare.fare.requirements.map((r) => tr(r, lang)) : [])))];
  const placeholder = trip.fare.scheme.some((s) => s.placeholder);
  const methodName = (id: string) => tr(data.payments.methods.find((m) => m.id === id)?.name ?? { en: id, th: id }, lang);

  return (
    <Shell lang={lang} path={`route/${slug}/`}>
      <Breadcrumbs
        lang={lang}
        items={[
          { name: t("seo.home"), path: "" },
          { name: `${f} (${from.codes.join(" · ")})`, path: `station/${from.slug}/` },
          { name: `${f} → ${tt}`, path: `route/${slug}/` },
        ]}
      />
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">
          {t("seo.routeTitle", { from: `${f} (${from.codes.join(", ")})`, to: `${tt} (${to.codes.join(", ")})` })}
        </h1>
        <p className="text-fg-2">
          {t("trip.minutes", { count: trip.route.minutes })} · {t("trip.summary", { stops: trip.route.stops, changes: trip.route.changes })}
          {trip.fare.total != null && <> · {baht(trip.fare.total)}</>}
        </p>
      </div>

      <section className={card} aria-labelledby="steps">
        <h2 id="steps" className={h2}>{t("seo.steps")}</h2>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-fg-2">
          {trip.route.legs.flatMap((leg, i) => {
            const line = index.line.get(leg.lineId)!;
            const towards = line.stations.indexOf(leg.toStationId) > line.stations.indexOf(leg.fromStationId) ? line.stations.at(-1)! : line.stations[0]!;
            const transfer = trip.route.transfers[i];
            const next = trip.route.legs[i + 1];
            const items = [
              <li key={`b${i}`}>
                <span className="mr-2 align-middle">
                  <LineBadge line={line} lang={lang} />
                </span>
                {t("seo.board", { line: tr(line.name, lang), station: sName(leg.fromStationId), towards: tr(index.station.get(towards)!.name, lang) })}{" "}
                {t("seo.ride", { stops: leg.stationIds.length - 1, minutes: leg.minutes, station: sName(leg.toStationId) })}
              </li>,
            ];
            if (transfer && next)
              items.push(
                <li key={`w${i}`}>
                  {t("seo.walk", { line: tr(index.line.get(next.lineId)!.name, lang), station: sName(next.fromStationId), minutes: transfer.walkMinutes })}
                </li>,
              );
            return items;
          })}
          <li>{t("seo.exit", { station: sName(trip.route.legs.at(-1)!.toStationId) })}</li>
        </ol>
      </section>

      <section className={card} aria-labelledby="fare">
        <h2 id="fare" className={h2}>{t("seo.faresByRider")}</h2>
        <p className="text-sm text-muted">
          {joinList(trip.fare.scheme.map((s) => t("seo.rulesIn", { name: tr(s.name, lang), date: formatDate(date, lang) })), lang)}
        </p>
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr>
              <th scope="col" className="py-2 font-medium">{t("seo.rider")}</th>
              {trip.fare.segments.map((s, i) => (
                <th key={i} scope="col" className="py-2 font-medium">
                  {s.lineIds.map((id) => tr(index.line.get(id)!.shortName, lang)).join(" + ")}
                </th>
              ))}
              <th scope="col" className="py-2 font-medium">{t("fare.totalFare")}</th>
            </tr>
          </thead>
          <tbody>
            {fares.map(({ rider, fare }) =>
              fare.kind === "ok" ? (
                <tr key={rider} className="border-t border-border">
                  <th scope="row" className="py-2 font-medium">{t(`planner.riders.${rider}`)}</th>
                  {fare.fare.segments.map((s, i) => (
                    <td key={i} className="py-2 text-fg-2">{s.amount != null ? baht(s.amount) : t("fare.notAvailable")}</td>
                  ))}
                  <td className="py-2 font-bold">{fare.fare.total != null ? baht(fare.fare.total) : "—"}</td>
                </tr>
              ) : null,
            )}
          </tbody>
        </table>
        {requirements.length > 0 && <p className="text-xs text-muted">{t("fare.needs", { items: joinList(requirements, lang) })}</p>}
        {placeholder && <p className="text-xs text-[#E5A84B]">{t("fare.placeholder")}</p>}
      </section>

      <section className={card} aria-labelledby="pay">
        <h2 id="pay" className={h2}>{t("seo.payments")}</h2>
        <ul className="flex flex-col gap-1 text-sm text-fg-2">
          {trip.payments.perLeg.map((p, i) => (
            <li key={i}>
              <b className="text-fg">{tr(index.line.get(p.lineId)!.shortName, lang)}</b>: {joinList(p.methods.map(methodName), lang)}
            </li>
          ))}
        </ul>
      </section>

      <section className={card} aria-labelledby="map">
        <h2 id="map" className={h2}>{t("map.map")}</h2>
        <DiagramSvg
          diagram={data.diagram}
          index={index}
          lang={lang}
          route={trip.route}
          viewBox={routeBox(data.diagram, trip.route) ?? undefined}
          label={`${t("map.label")}: ${f} → ${tt}`}
          className="h-80 w-full rounded-input bg-map"
        />
        <div className="flex flex-wrap gap-3">
          <Link href={`/${lang}/?from=${from.slug}&to=${to.slug}`} className="flex h-11 items-center rounded-input bg-fg px-4 font-semibold text-app">
            {t("seo.planThis")}
          </Link>
          <Link href={`/${lang}/`} className="flex h-11 items-center rounded-input border border-border px-4">
            {t("seo.planAnother")}
          </Link>
          <Link className={`${link} flex items-center`} href={`/${lang}/station/${to.slug}/`}>
            {tt} ({to.codes.join(" · ")})
          </Link>
        </div>
      </section>
    </Shell>
  );
}
