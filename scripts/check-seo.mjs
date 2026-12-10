// Checks the static export (out/) against spec §9.8: lang, one <h1>, canonical to itself,
// hreflang en/th/x-default, unique title ≤ 60, description ≤ 155, sitemap lists every page.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const OUT = process.argv[2] ?? "out";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://bkk-rail.example").replace(/\/$/, "");
const errors = [];
const titles = new Map();
const pages = [];

function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) {
      if (!n.startsWith("_") && !n.startsWith("__next")) walk(p);
    } else if (n === "index.html") pages.push(p);
  }
}
walk(join(OUT, "en"));
walk(join(OUT, "th"));

const attr = (html, re) => html.match(re)?.[1];
const decode = (s) => s?.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');

for (const file of pages) {
  const path = "/" + relative(OUT, file).split(sep).slice(0, -1).join("/") + "/";
  const lang = path.split("/")[1];
  const html = readFileSync(file, "utf8");
  const err = (m) => errors.push(`${path}: ${m}`);

  if (attr(html, /<html[^>]*\blang="([^"]+)"/) !== lang) err(`<html lang> is not "${lang}"`);
  const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1 !== 1) err(`${h1} <h1> elements`);
  const title = decode(attr(html, /<title>([^<]*)<\/title>/));
  if (!title) err("no <title>");
  else {
    if ([...title].length > 60) err(`title is ${[...title].length} chars: ${title}`);
    if (titles.has(title)) err(`title also used by ${titles.get(title)}`);
    titles.set(title, path);
  }
  const desc = decode(attr(html, /<meta name="description" content="([^"]*)"/));
  if (!desc) err("no meta description");
  else if ([...desc].length > 155) err(`description is ${[...desc].length} chars`);
  const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/);
  if (canonical !== SITE + path) err(`canonical ${canonical}`);
  const other = path.replace(/^\/(en|th)\//, "/");
  for (const [hl, l] of [["en", "en"], ["th", "th"], ["x-default", "en"]]) {
    const href = attr(html, new RegExp(`<link rel="alternate" hrefLang="${hl}" href="([^"]+)"`));
    if (href !== `${SITE}/${l}${other}`) err(`hreflang ${hl} = ${href}`);
  }
  if (/name="robots" content="[^"]*noindex/.test(html)) err("indexable page is noindex");
  if (!html.includes('application/ld+json')) err("no JSON-LD");
}

const sitemap = readFileSync(join(OUT, "sitemap.xml"), "utf8");
for (const file of pages) {
  const path = "/" + relative(OUT, file).split(sep).slice(0, -1).join("/") + "/";
  if (!sitemap.includes(`<loc>${SITE}${path}</loc>`)) errors.push(`${path}: not in sitemap.xml`);
}

for (const e of errors) console.error("ERROR", e);
console.log(`check-seo: ${pages.length} pages, ${errors.length} errors`);
process.exit(errors.length ? 1 : 0);
