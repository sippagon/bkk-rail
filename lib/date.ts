// All fare and payment dates are calendar dates in Asia/Bangkok, as "YYYY-MM-DD".

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function bangkokDate(d: Date | string = new Date()): string {
  if (typeof d === "string") return d;
  return fmt.format(d); // en-CA formats as YYYY-MM-DD
}

/** effectiveFrom inclusive, effectiveTo exclusive, missing effectiveTo = still in force. */
export function isActiveOn(date: string, from: string, to?: string | null): boolean {
  return from <= date && (to == null || date < to);
}
