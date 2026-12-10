import {
  DiagramSchema,
  FareSchemeSchema,
  GeometrySchema,
  ManifestSchema,
  NetworkSchema,
  PaymentsSchema,
  type Manifest,
  type RailData,
} from "./schema";

/** Loads and validates every file listed in the manifest with the given reader. */
export async function loadRailData(readJson: (path: string) => Promise<unknown>): Promise<RailData> {
  const manifest: Manifest = ManifestSchema.parse(await readJson("manifest.json"));
  const f = manifest.files;
  const [network, geometry, diagram, payments, ...fares] = await Promise.all([
    readJson(f.network),
    readJson(f.geometry),
    readJson(f.diagram),
    readJson(f.payments),
    ...f.fares.map(readJson),
  ]);
  return {
    manifest,
    network: NetworkSchema.parse(network),
    geometry: GeometrySchema.parse(geometry),
    diagram: DiagramSchema.parse(diagram),
    payments: PaymentsSchema.parse(payments),
    fares: fares.map((x, i) => {
      const r = FareSchemeSchema.safeParse(x);
      if (!r.success) throw new Error(`${f.fares[i]}: ${r.error.message}`);
      return r.data;
    }),
  };
}
