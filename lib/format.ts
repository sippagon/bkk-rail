import type { I18n } from "./data/schema";

export type Lang = "en" | "th";

export const tr = (x: I18n, lang: Lang) => x[lang];

export const baht = (n: number) => `฿${n.toLocaleString("en-US")}`;

export function joinList(items: string[], lang: Lang, type: "conjunction" | "disjunction" = "conjunction"): string {
  return new Intl.ListFormat(lang === "th" ? "th" : "en", { style: "long", type }).format(items);
}

export function formatDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y!, m! - 1, d!)),
  );
}
