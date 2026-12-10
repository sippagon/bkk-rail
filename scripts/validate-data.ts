// CI gate: npm run validate-data. Exits 1 on any error; warnings are printed only.
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadRailData } from "../lib/data/parse";
import { SeoRoutesSchema } from "../lib/data/schema";
import { validateRailData } from "../lib/data/validate";
import { bangkokDate } from "../lib/date";

const dir = resolve(process.argv[2] ?? join(process.cwd(), "public", "data"));
const readJson = async (p: string) => JSON.parse(await readFile(join(dir, p), "utf8"));

async function main() {
  const data = await loadRailData(readJson);
  const seo = SeoRoutesSchema.parse(await readJson("seo-routes.json")).routes;
  const { errors, warnings } = validateRailData(data, bangkokDate(), seo);
  for (const w of warnings) console.warn(`warn  ${w}`);
  for (const e of errors) console.error(`ERROR ${e}`);
  console.log(`\n${data.manifest.dataVersion}: ${errors.length} errors, ${warnings.length} warnings`);
  if (errors.length) process.exit(1);
}

main().catch((err) => {
  console.error(`ERROR ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
