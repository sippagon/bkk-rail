import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Breadcrumbs, card, h2, link, Shell } from "@/components/seo/Shell";
import { getContext } from "@/lib/data/readLocal";
import { RIDER_TYPES } from "@/lib/data/schema";
import { describeRule } from "@/lib/fare/describe";
import { formatDate, tr, type Lang } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

type Props = { params: Promise<{ lang: Lang }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "seo" });
  return pageMeta(lang, "fares/", t("faresTitle"), t("faresDesc"));
}

export default async function FaresPage({ params }: Props) {
  const { lang } = await params;
  setRequestLocale(lang);
  const t = await getTranslations({ locale: lang });
  const { index, data } = await getContext();
  const groupLines = (g: string) => index.network.lines.filter((l) => l.fareGroup === g).map((l) => tr(l.shortName, lang)).join(", ");
  const schemes = [...data.fares].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));

  return (
    <Shell lang={lang} path="fares/">
      <Breadcrumbs lang={lang} items={[{ name: t("seo.home"), path: "" }, { name: t("seo.faresTitle"), path: "fares/" }]} />
      <h1 className="text-3xl font-bold">{t("seo.faresTitle")}</h1>
      <p className="text-fg-2">{t("seo.faresIntro")}</p>
      {schemes.map((f) => (
        <section key={f.id} className={card} aria-labelledby={`f-${f.id}`}>
          <h2 id={`f-${f.id}`} className={h2}>
            {tr(f.name, lang)} ·{" "}
            {f.effectiveTo
              ? t("seo.periodTo", { from: formatDate(f.effectiveFrom, lang), to: formatDate(f.effectiveTo, lang) })
              : t("seo.period", { from: formatDate(f.effectiveFrom, lang) })}
          </h2>
          {f.placeholder && <p className="text-sm text-[#E5A84B]">{t("fare.placeholder")}</p>}
          <ul className="flex flex-col gap-1 text-sm text-fg-2">
            {f.products.map((p) => (
              <li key={p.fareGroup}>
                <b className="text-fg">{groupLines(p.fareGroup)}</b>: {describeRule(p.rule, lang)}
              </li>
            ))}
            {f.tripRules
              .filter((r) => r.type === "tripCap")
              .map((r, i) => (
                <li key={i}>{tr({ en: `Whole trip capped at ฿${r.amount}`, th: `ค่าโดยสารทั้งเที่ยวไม่เกิน ฿${r.amount}` }, lang)}</li>
              ))}
          </ul>
          <h3 className="text-sm font-semibold">{t("seo.riderTypes")}</h3>
          <ul className="flex flex-col gap-1 text-sm text-fg-2">
            {RIDER_TYPES.filter((r) => f.riderAdjustments[r]?.length).map((r) => (
              <li key={r}>
                <b className="text-fg">{t(`planner.riders.${r}`)}</b>:{" "}
                {f.riderAdjustments[r]!.map((a) => `${a.type === "percentOff" ? `−${a.value}%` : a.type === "amountOff" ? `−฿${a.value}` : a.type === "fixed" ? `฿${a.value}` : tr({ en: "free", th: "ฟรี" }, lang)}${a.requires ? ` (${tr(a.requires, lang)})` : ""}`).join("; ")}
              </li>
            ))}
          </ul>
          {f.note && <p className="text-sm text-muted">{tr(f.note, lang)}</p>}
          <p className="text-xs text-muted">
            {t("seo.sourceLabel")}: {/^https?:\/\//.test(f.source) ? <a className={link} href={f.source} rel="nofollow noopener">{f.source}</a> : f.source}
          </p>
        </section>
      ))}
    </Shell>
  );
}
