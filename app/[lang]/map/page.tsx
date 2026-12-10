import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DiagramSvg } from "@/components/map/DiagramSvg";
import { Breadcrumbs, card, h2, link, Shell } from "@/components/seo/Shell";
import { getContext } from "@/lib/data/readLocal";
import { lineSlug, lineStationIds } from "@/lib/data/places";
import { tr, type Lang } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

type Props = { params: Promise<{ lang: Lang }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "seo" });
  return pageMeta(lang, "map/", t("mapTitle"), t("mapDesc"));
}

export default async function MapPage({ params }: Props) {
  const { lang } = await params;
  setRequestLocale(lang);
  const t = await getTranslations({ locale: lang });
  const { index, data } = await getContext();
  return (
    <Shell lang={lang} path="map/">
      <Breadcrumbs lang={lang} items={[{ name: t("seo.home"), path: "" }, { name: t("seo.mapTitle"), path: "map/" }]} />
      <h1 className="text-3xl font-bold">{t("seo.mapTitle")}</h1>
      <p className="text-fg-2">{t("seo.mapDesc")}</p>
      <figure className={card}>
        <DiagramSvg diagram={data.diagram} index={index} lang={lang} label={t("seo.mapTitle")} className="w-full rounded-input bg-map" />
        <figcaption className="text-sm text-muted">{t("map.schematic")}</figcaption>
      </figure>
      {index.network.lines.map((l) => (
        <section key={l.id} className={card} aria-labelledby={`l-${l.id}`}>
          <h2 id={`l-${l.id}`} className={h2}>
            <Link className={link} href={`/${lang}/line/${lineSlug(l)}/`}>{tr(l.name, lang)}</Link>
          </h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-2">
            {lineStationIds(l).map((id) => {
              const s = index.station.get(id)!;
              return (
                <li key={id}>
                  <Link className="hover:text-fg" href={`/${lang}/station/${index.placeOfStation.get(id)!.slug}/`}>
                    <b className="text-fg">{s.code}</b> {tr(s.name, lang)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Shell>
  );
}
