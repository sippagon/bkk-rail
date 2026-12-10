import type { NetworkIndex } from "@/lib/data/places";
import type { Line } from "@/lib/data/schema";
import { tr, type Lang } from "@/lib/format";

/** Line color is never the only signal: the badge always carries the name or code. */
export function LineBadge({ line, lang, children }: { line: Line; lang?: Lang; children?: React.ReactNode }) {
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-bold"
      style={{ background: line.color, color: line.textColor }}
    >
      {children ?? (lang ? tr(line.shortName, lang) : line.id)}
    </span>
  );
}

/** Station codes on their line colors, e.g. [N2][A8]. */
export function LineBadges({ index, stationIds }: { index: NetworkIndex; stationIds: string[] }) {
  return (
    <span className="flex shrink-0 gap-1">
      {stationIds.map((id) => {
        const s = index.station.get(id)!;
        return (
          <LineBadge key={id} line={index.line.get(s.lineId)!}>
            {s.code}
          </LineBadge>
        );
      })}
    </span>
  );
}
