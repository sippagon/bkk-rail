import type { Metadata } from "next";
import type { NetworkIndex, Place } from "./data/places";
import type { Lang } from "./format";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://bkk-rail.example").replace(/\/$/, "");
export const SITE_NAME = "BKK Rail";
export const LANGS: Lang[] = ["en", "th"];

/** Absolute URL for a language + path ("" for home, "station/asok-e4/" for others). */
export const url = (lang: Lang, path = "") => `${SITE_URL}/${lang}/${path}`;

/** "<base> | BKK Rail" when it fits in 60 chars, else just the base (§9.4). */
export function fitTitle(base: string): string {
  const full = `${base} | ${SITE_NAME}`;
  return full.length <= 60 ? full : base.length <= 60 ? base : base.slice(0, 59) + "…";
}

export function fitDescription(s: string): string {
  return s.length <= 155 ? s : s.slice(0, 154).replace(/\s+\S*$/, "") + "…";
}

/** title, description, canonical, hreflang en/th/x-default, Open Graph and Twitter for one page. */
export function pageMeta(lang: Lang, path: string, title: string, description: string, opts: { noindex?: boolean } = {}): Metadata {
  const t = fitTitle(title);
  const d = fitDescription(description);
  return {
    title: { absolute: t },
    description: d,
    alternates: {
      canonical: url(lang, path),
      languages: { en: url("en", path), th: url("th", path), "x-default": url("en", path) },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: t,
      description: d,
      url: url(lang, path),
      locale: lang === "th" ? "th_TH" : "en_US",
      alternateLocale: lang === "th" ? "en_US" : "th_TH",
    },
    twitter: { card: "summary_large_image", title: t, description: d },
    ...(opts.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Short display name: "Mo Chit / Chatuchak Park" → "Mo Chit". */
export const shortName = (s: string) => s.split(" / ")[0]!;

export const routeSlug = (from: Place, to: Place) => `${from.slug}-to-${to.slug}`;

export function parseRouteSlug(index: NetworkIndex, slug: string): { from: Place; to: Place } | null {
  const i = slug.indexOf("-to-");
  for (let at = i; at >= 0; at = slug.indexOf("-to-", at + 1)) {
    const from = index.placeBySlug.get(slug.slice(0, at));
    const to = index.placeBySlug.get(slug.slice(at + 4));
    if (from && to) return { from, to };
  }
  return null;
}

// ---- JSON-LD builders (§9.5) ----

export function breadcrumbLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}

export function websiteLd(lang: Lang, description: string) {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: url(lang),
      inLanguage: lang,
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${url(lang)}?to={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: SITE_NAME,
      url: url(lang),
      description,
      applicationCategory: "TravelApplication",
      operatingSystem: "Any",
      inLanguage: ["en", "th"],
      offers: { "@type": "Offer", price: 0, priceCurrency: "THB" },
    },
  ];
}

export function stationLd(index: NetworkIndex, place: Place, lang: Lang) {
  const ss = place.stationIds.map((id) => index.station.get(id)!);
  const other: Lang = lang === "en" ? "th" : "en";
  return {
    "@context": "https://schema.org",
    "@type": ss.every((s) => s.underground) ? "SubwayStation" : "TrainStation",
    name: place.name[lang],
    alternateName: [place.name[other], ...place.codes.map((c) => `${c} ${place.name.en}`), ...place.aliases],
    url: url(lang, `station/${place.slug}/`),
    geo: {
      "@type": "GeoCoordinates",
      latitude: +(ss.reduce((a, s) => a + s.lat, 0) / ss.length).toFixed(5),
      longitude: +(ss.reduce((a, s) => a + s.lng, 0) / ss.length).toFixed(5),
    },
  };
}
