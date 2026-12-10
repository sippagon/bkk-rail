import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Breadcrumbs, card, link, Shell } from "@/components/seo/Shell";
import { getContext } from "@/lib/data/readLocal";
import { lineSlug } from "@/lib/data/places";
import { bangkokDate } from "@/lib/date";
import { acceptedMethods } from "@/lib/fare/payments";
import { tr, type Lang } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

type Props = { params: Promise<{ lang: Lang }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "seo" });
  return pageMeta(lang, "payment/", t("paymentTitle"), t("paymentDesc"));
}

export default async function PaymentPage({ params }: Props) {
  const { lang } = await params;
  setRequestLocale(lang);
  const t = await getTranslations({ locale: lang });
  const { index, data } = await getContext();
  const today = bangkokDate();
  const { methods } = data.payments;

  return (
    <Shell lang={lang} path="payment/">
      <Breadcrumbs lang={lang} items={[{ name: t("seo.home"), path: "" }, { name: t("seo.paymentTitle"), path: "payment/" }]} />
      <h1 className="text-3xl font-bold">{t("seo.paymentTitle")}</h1>
      <p className="text-fg-2">{t("seo.paymentIntro")}</p>
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-muted">
            <tr>
              <th scope="col" className="py-2 font-medium">{t("seo.lines")}</th>
              {methods.map((m) => (
                <th key={m.id} scope="col" className="py-2 font-medium">{tr(m.name, lang)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {index.network.lines.map((l) => {
              const ok = acceptedMethods(l.id, today, data.payments);
              return (
                <tr key={l.id} className="border-t border-border">
                  <th scope="row" className="py-2 font-medium">
                    <Link className={link} href={`/${lang}/line/${lineSlug(l)}/`}>{tr(l.shortName, lang)}</Link>
                  </th>
                  {methods.map((m) => (
                    <td key={m.id} className="py-2">
                      {ok.includes(m.id) ? <span aria-label="yes">✓</span> : <span aria-label="no" className="text-muted">—</span>}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-1 text-sm text-fg-2">
        {methods.filter((m) => m.note).map((m) => (
          <li key={m.id}>
            <b className="text-fg">{tr(m.name, lang)}</b>: {tr(m.note!, lang)}
          </li>
        ))}
      </ul>
    </Shell>
  );
}
