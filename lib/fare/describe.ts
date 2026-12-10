import type { FareRule } from "../data/schema";
import { baht, type Lang } from "../format";

/** One plain-language line about a fare rule, for the guide pages. */
export function describeRule(rule: FareRule, lang: Lang): string {
  const th = lang === "th";
  const range = (xs: number[]) => {
    const lo = Math.min(...xs);
    const hi = Math.max(...xs);
    return lo === hi ? baht(lo) : `${baht(lo)}–${baht(hi)}`;
  };
  switch (rule.type) {
    case "flat":
      return th ? `ราคาเดียว ${baht(rule.amount)} ทุกเที่ยว` : `Flat ${baht(rule.amount)} for any trip`;
    case "stationCountTable": {
      const xs = rule.maxFare === undefined ? rule.table : rule.table.map((x) => Math.min(x, rule.maxFare!));
      return th ? `${range(xs)} ตามจำนวนสถานี` : `${range(xs)} by number of stations`;
    }
    case "odMatrix":
      return th ? `${range(Object.values(rule.matrix))} ตามสถานีต้นทาง–ปลายทาง` : `${range(Object.values(rule.matrix))} by origin and destination`;
    case "distanceTable":
      return th ? `${range(rule.bands.map((b) => b.fare))} ตามระยะทาง` : `${range(rule.bands.map((b) => b.fare))} by distance`;
    case "zoneTable":
      return th ? `${range(rule.table)} ตามจำนวนโซน` : `${range(rule.table)} by zones`;
    case "perKm":
      return th
        ? `${baht(rule.base)} + ${rule.perKm} บาท/กม. (${baht(rule.min)}–${baht(rule.max)})`
        : `${baht(rule.base)} + ${rule.perKm} baht per km (${baht(rule.min)}–${baht(rule.max)})`;
    case "coreExtension":
      return th
        ? `ส่วนหลัก ${range(rule.core)}, ส่วนต่อขยาย ${range(rule.extension)}, รวมสูงสุด ${baht(rule.max)}`
        : `Core ${range(rule.core)}, extensions ${range(rule.extension)}, trips using both up to ${baht(rule.max)}`;
  }
}
