import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Planner } from "@/components/planner/Planner";
import { JsonLd, link } from "@/components/seo/Shell";
import { getContext, getSeoRoutes } from "@/lib/data/readLocal";
import { lineSlug } from "@/lib/data/places";
import { tr, type Lang } from "@/lib/format";
import { pageMeta, routeSlug, shortName, websiteLd } from "@/lib/seo";

type Props = { params: Promise<{ lang: Lang }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "app" });
  return pageMeta(lang, "", t("tagline"), t("description"));
}

export default async function Home({ params }: Props) {
  const { lang } = await params;
  setRequestLocale(lang);
  const t = await getTranslations();
  const { index } = await getContext();
  const routes = await getSeoRoutes();

  return (
    <>
      <JsonLd data={websiteLd(lang, t("app.description"))} />
      <Planner lang={lang}>
        {/* Plain HTML for search engines and no-JS visitors; hidden on the mobile route screen. */}
        <section className="mt-2 flex flex-col gap-4 border-t border-border pt-5 text-sm text-fg-2">
          <p>{t("app.description")}</p>
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">{t("seo.popularRoutes")}</h2>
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
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">{t("seo.lines")}</h2>
            <ul className="flex flex-col gap-1.5">
              {index.network.lines.map((l) => (
                <li key={l.id}>
                  <Link className={link} href={`/${lang}/line/${lineSlug(l)}/`}>
                    {tr(l.name, lang)}
                  </Link>
                </li>
              ))}
              <li>
                <Link className={link} href={`/${lang}/map/`}>{t("seo.mapTitle")}</Link>
              </li>
              <li>
                <Link className={link} href={`/${lang}/fares/`}>{t("seo.faresTitle")}</Link>
              </li>
              <li>
                <Link className={link} href={`/${lang}/payment/`}>{t("seo.paymentTitle")}</Link>
              </li>
            </ul>
          </div>
        </section>
      </Planner>
    </>
  );
}
