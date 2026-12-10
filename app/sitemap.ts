import type { MetadataRoute } from "next";
import { getContext, getSeoRoutes } from "@/lib/data/readLocal";
import { lineSlug } from "@/lib/data/places";
import { routeSlug, url } from "@/lib/seo";

export const dynamic = "force-static";

/** Every indexable page, both languages, with hreflang alternates. The planner with a query is not listed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { index, data } = await getContext();
  const routes = await getSeoRoutes();
  const paths = [
    "",
    "map/",
    "fares/",
    "payment/",
    ...index.network.lines.map((l) => `line/${lineSlug(l)}/`),
    ...index.places.map((p) => `station/${p.slug}/`),
    ...routes.map((r) => `route/${routeSlug(index.place.get(r.from)!, index.place.get(r.to)!)}/`),
  ];
  const lastModified = new Date(data.manifest.updatedAt);
  return paths.flatMap((p) =>
    (["en", "th"] as const).map((lang) => ({
      url: url(lang, p),
      lastModified,
      alternates: { languages: { en: url("en", p), th: url("th", p), "x-default": url("en", p) } },
    })),
  );
}
