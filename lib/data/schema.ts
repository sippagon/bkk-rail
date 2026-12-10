import { z } from "zod";

// One schema for build time, CI (scripts/validate-data.ts) and runtime (lib/data/loader.ts).

export const I18nSchema = z.object({ en: z.string().min(1), th: z.string().min(1) });
export type I18n = z.infer<typeof I18nSchema>;

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "must be a #RRGGBB hex color");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD");

export const ManifestSchema = z.object({
  schemaVersion: z.literal(1),
  dataVersion: z.string().min(1),
  updatedAt: z.string().min(1),
  settings: z.object({ transferPenaltyMinutes: z.number().min(0) }).optional(),
  files: z.object({
    network: z.string(),
    geometry: z.string(),
    diagram: z.string(),
    payments: z.string(),
    fares: z.array(z.string()).min(1),
  }),
});
export type Manifest = z.infer<typeof ManifestSchema>;

// Convention: a station belongs to exactly one line (lineId). Physical interchanges are
// several stations linked by `transfers` and grouped by `complexId`. Branches are separate lines.
export const StationSchema = z.object({
  id: z.string().min(1),
  lineId: z.string().min(1),
  code: z.string().min(1),
  name: I18nSchema,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  aliases: z.array(z.string()).default([]),
  complexId: z.string().optional(),
  underground: z.boolean().optional(),
});
export type Station = z.infer<typeof StationSchema>;

export const LineSchema = z.object({
  id: z.string().min(1),
  operatorId: z.string().min(1),
  name: I18nSchema,
  shortName: I18nSchema,
  color: hex,
  textColor: hex,
  stations: z.array(z.string()).min(2),
  avgMinutesBetweenStations: z.number().positive(),
  segmentMinutes: z.record(z.string(), z.number().positive()).default({}),
  fareGroup: z.string().min(1),
});
export type Line = z.infer<typeof LineSchema>;

export const NetworkSchema = z.object({
  operators: z.array(z.object({ id: z.string(), name: I18nSchema })),
  lines: z.array(LineSchema).min(1),
  stations: z.array(StationSchema).min(1),
  complexes: z.array(z.object({ id: z.string(), name: I18nSchema, stationIds: z.array(z.string()).min(2) })).default([]),
  transfers: z
    .array(
      z.object({
        from: z.string(),
        to: z.string(),
        walkMinutes: z.number().min(0),
        sameFareSystem: z.boolean(),
        oneWay: z.boolean().optional(),
      }),
    )
    .default([]),
});
export type Network = z.infer<typeof NetworkSchema>;

const Position = z.tuple([z.number(), z.number()]);
export const GeometrySchema = z.object({
  type: z.literal("FeatureCollection"),
  features: z.array(
    z.object({
      type: z.literal("Feature"),
      properties: z.object({ lineId: z.string() }),
      geometry: z.union([
        z.object({ type: z.literal("LineString"), coordinates: z.array(Position).min(2) }),
        z.object({ type: z.literal("MultiLineString"), coordinates: z.array(z.array(Position).min(2)).min(1) }),
      ]),
    }),
  ),
});
export type Geometry = z.infer<typeof GeometrySchema>;

export const LabelSide = z.enum(["left", "right", "above", "below"]);
export const DiagramSchema = z.object({
  viewBox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  stations: z.record(z.string(), Position),
  lines: z.record(z.string(), z.array(Position).min(2)),
  labels: z.record(z.string(), LabelSide).default({}),
});
export type Diagram = z.infer<typeof DiagramSchema>;

export const PaymentsSchema = z.object({
  methods: z.array(
    z.object({
      id: z.string(),
      name: I18nSchema,
      note: I18nSchema.optional(),
      // true for anything you tap at the gate (stored-value or bank card); false for cash.
      tap: z.boolean(),
    }),
  ),
  acceptance: z.array(
    z.object({
      lineIds: z.array(z.string()).min(1),
      methods: z.array(z.string()).min(1),
      effectiveFrom: isoDate,
      effectiveTo: isoDate.nullable().optional(),
      source: z.string().min(1),
    }),
  ),
});
export type Payments = z.infer<typeof PaymentsSchema>;

export const FareRuleSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("flat"), amount: z.number().min(0) }),
  z.object({
    type: z.literal("stationCountTable"),
    table: z.array(z.number().min(0)).min(1),
    maxFare: z.number().min(0).optional(),
  }),
  z.object({
    type: z.literal("odMatrix"),
    matrix: z.record(z.string(), z.number().min(0)),
    directional: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("distanceTable"),
    bands: z.array(z.object({ upToKm: z.number().positive(), fare: z.number().min(0) })).min(1),
  }),
  z.object({
    type: z.literal("zoneTable"),
    stationZone: z.record(z.string(), z.number().int().min(1)),
    // index 0 = trip within 1 zone, index 1 = 2 zones, ... clamped to the last entry
    table: z.array(z.number().min(0)).min(1),
  }),
]);
export type FareRule = z.infer<typeof FareRuleSchema>;

export const RiderTypeSchema = z.enum(["standard", "student", "senior"]);
export type RiderType = z.infer<typeof RiderTypeSchema>;
export const RIDER_TYPES = RiderTypeSchema.options;

const RiderAdjustmentSchema = z.object({
  fareGroups: z.array(z.string()).min(1), // "*" = all
  type: z.enum(["percentOff", "amountOff", "fixed", "free"]),
  value: z.number().min(0).default(0),
  requires: I18nSchema.optional(),
});
export type RiderAdjustment = z.infer<typeof RiderAdjustmentSchema>;

export const TripRuleSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("transferDiscount"), between: z.tuple([z.string(), z.string()]), amount: z.number().min(0) }),
  z.object({
    type: z.literal("tripCap"),
    amount: z.number().min(0),
    appliesTo: z.array(z.string()).default(["*"]), // line ids, "*" = all
    riderTypes: z.array(RiderTypeSchema).optional(),
  }),
  z.object({ type: z.literal("noEntryFeeOnTransfer"), fareGroups: z.array(z.string()).default(["*"]) }),
]);
export type TripRule = z.infer<typeof TripRuleSchema>;

export const FareSchemeSchema = z.object({
  id: z.string().min(1),
  name: I18nSchema,
  effectiveFrom: isoDate,
  effectiveTo: isoDate.nullable().optional(),
  source: z.string().min(1),
  placeholder: z.boolean().optional(),
  riderTypes: z.array(RiderTypeSchema).min(1),
  products: z.array(z.object({ fareGroup: z.string(), rule: FareRuleSchema })).min(1),
  riderAdjustments: z.partialRecord(RiderTypeSchema, z.array(RiderAdjustmentSchema)).default({}),
  tripRules: z.array(TripRuleSchema).default([]),
  note: I18nSchema.optional(),
});
export type FareScheme = z.infer<typeof FareSchemeSchema>;

export const SeoRoutesSchema = z.object({
  routes: z.array(z.object({ from: z.string(), to: z.string() })),
});
export type SeoRoutes = z.infer<typeof SeoRoutesSchema>;

export type RailData = {
  manifest: Manifest;
  network: Network;
  geometry: Geometry;
  diagram: Diagram;
  payments: Payments;
  fares: FareScheme[];
};
