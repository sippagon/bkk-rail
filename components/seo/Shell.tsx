import Link from "next/link";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { getRailData } from "@/lib/data/readLocal";
import { lineSlug } from "@/lib/data/places";
import { formatDate, tr, type Lang } from "@/lib/format";
import { breadcrumbLd, url } from "@/lib/seo";
import { ThemeToggle } from "../ThemeToggle";

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export type Crumb = { name: string; path: string }; // path relative to /<lang>/, "" = home

/** Visible breadcrumb + BreadcrumbList JSON-LD. The last crumb is the current page. */
export function Breadcrumbs({ lang, items }: { lang: Lang; items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <JsonLd data={breadcrumbLd(items.map((c) => ({ name: c.name, url: url(lang, c.path) })))} />
      <ol className="flex flex-wrap gap-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex gap-1.5">
            {i > 0 && <span aria-hidden="true">›</span>}
            {i < items.length - 1 ? (
              <Link href={`/${lang}/${it.path}`} className="underline-offset-2 hover:underline">
                {it.name}
              </Link>
            ) : (
              <span aria-current="page" className="text-fg-2">
                {it.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Frame for the pre-rendered guide pages: header with language switch, content, footer links. */
export async function Shell({ lang, path, children }: { lang: Lang; path: string; children: ReactNode }) {
  const t = await getTranslations({ locale: lang });
  const data = await getRailData();
  const other: Lang = lang === "en" ? "th" : "en";
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-panel">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <Link href={`/${lang}/`} className="flex items-center gap-2.5 text-lg font-bold">
            <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-[9px] bg-fg">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-app)" strokeWidth="2.2" strokeLinecap="round">
                <rect x="5" y="3" width="14" height="14" rx="3" />
                <path d="M8 21l2-4M16 21l-2-4M5 11h14" />
              </svg>
            </span>
            {t("app.name")}
          </Link>
          <span className="ml-auto" />
          <ThemeToggle labels={{ toLight: t("theme.toLight"), toDark: t("theme.toDark") }} />
          <Link
            href={`/${other}/${path}`}
            hrefLang={other}
            aria-label={t("lang.switchLabel")}
            className="flex h-11 items-center rounded-lg border border-border px-3 text-sm text-muted"
          >
            {t("lang.switch")}
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6">{children}</main>
      <footer className="border-t border-border bg-panel text-sm text-muted">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-6">
          <nav aria-label={t("seo.lines")} className="flex flex-wrap gap-x-4 gap-y-2">
            {data.network.lines.map((l) => (
              <Link key={l.id} href={`/${lang}/line/${lineSlug(l)}/`} className="hover:text-fg">
                {tr(l.name, lang)}
              </Link>
            ))}
          </nav>
          <nav className="flex flex-wrap gap-x-4 gap-y-2">
            <Link href={`/${lang}/map/`} className="hover:text-fg">{t("seo.mapTitle")}</Link>
            <Link href={`/${lang}/fares/`} className="hover:text-fg">{t("seo.faresTitle")}</Link>
            <Link href={`/${lang}/payment/`} className="hover:text-fg">{t("seo.paymentTitle")}</Link>
          </nav>
          <p>
            {t("data.updated", { date: formatDate(data.manifest.updatedAt, lang) })} · Map data © OpenStreetMap contributors
          </p>
        </div>
      </footer>
    </div>
  );
}

export const card = "flex flex-col gap-3 rounded-card border border-border bg-card p-5";
export const h2 = "text-lg font-semibold";
export const link = "text-fg underline decoration-chip underline-offset-4 hover:decoration-fg";
