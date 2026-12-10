import type { NetworkIndex } from "@/lib/data/places";
import type { Diagram } from "@/lib/data/schema";
import { tr, type Lang } from "@/lib/format";
import { between, type Pt } from "@/lib/polyline";
import type { Route } from "@/lib/routing/dijkstra";

type Props = {
  diagram: Diagram;
  index: NetworkIndex;
  lang: Lang;
  route?: Route | null;
  viewBox?: [number, number, number, number];
  label: string;
  className?: string;
  style?: React.CSSProperties;
};

const pts = (p: Pt[]) => p.map(([x, y]) => `${x},${y}`).join(" ");

/** Schematic map (pure SVG, no hooks): renders in Server Components for SEO pages too. */
export function DiagramSvg({ diagram, index, lang, route, viewBox, label, className, style }: Props) {
  const vb = viewBox ?? diagram.viewBox;
  const hasRoute = !!route?.legs.length;

  // One dot + one label per diagram position (interchanges drawn at one spot share it).
  const groups = new Map<string, string[]>();
  for (const s of index.network.stations) {
    const p = diagram.stations[s.id];
    if (!p) continue;
    const key = p.join(",");
    groups.set(key, [...(groups.get(key) ?? []), s.id]);
  }

  const routeLegs =
    route?.legs.map((leg) => {
      const path = diagram.lines[leg.lineId];
      const a = diagram.stations[leg.fromStationId];
      const b = diagram.stations[leg.toStationId];
      return { leg, points: path && a && b ? between(path as Pt[], a, b) : [] };
    }) ?? [];

  const first = route?.legs[0]?.fromStationId;
  const last = route?.legs.at(-1)?.toStationId;
  const origin = first ? diagram.stations[first] : undefined;
  const dest = last ? diagram.stations[last] : undefined;

  return (
    <svg role="img" aria-label={label} viewBox={vb.join(" ")} className={className} style={style} preserveAspectRatio="xMidYMid meet">
      {index.network.lines.map((l) => {
        const p = diagram.lines[l.id];
        return p ? (
          <polyline
            key={l.id}
            points={pts(p as Pt[])}
            fill="none"
            stroke={l.color}
            strokeWidth={7}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={hasRoute ? 0.4 : 0.9}
          />
        ) : null;
      })}
      {/* walking links between interchange stations drawn apart */}
      {index.network.transfers.map((t, i) => {
        const a = diagram.stations[t.from];
        const b = diagram.stations[t.to];
        if (!a || !b || (a[0] === b[0] && a[1] === b[1])) return null;
        return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#A1A1A1" strokeWidth={2} strokeDasharray="4 4" />;
      })}
      {routeLegs.map(({ leg, points }, i) => (
        <polyline
          key={i}
          points={pts(points)}
          fill="none"
          stroke={index.line.get(leg.lineId)!.color}
          strokeWidth={12}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {[...groups.entries()].map(([key, ids]) => {
        const [x, y] = key.split(",").map(Number) as Pt;
        const interchange = ids.some((id) => index.station.get(id)!.complexId);
        return interchange ? (
          <circle key={key} cx={x} cy={y} r={8} fill="#0A0A0A" stroke="#FAFAFA" strokeWidth={3.5} />
        ) : (
          <circle key={key} cx={x} cy={y} r={5} fill="#FAFAFA" stroke="#0A0A0A" strokeWidth={2} />
        );
      })}
      <g fontFamily="var(--font-plex-thai), 'IBM Plex Sans Thai', sans-serif" fontSize={13} fill="#D4D4D4">
        {[...groups.entries()].map(([key, ids]) => {
          const [x, y] = key.split(",").map(Number) as Pt;
          const side = diagram.labels[ids[0]!] ?? "right";
          const codes = [...new Set(ids.map((id) => index.station.get(id)!.code))].join(" · ");
          const name = [...new Set(ids.map((id) => tr(index.station.get(id)!.name, lang)))].join(" / ");
          const pos =
            side === "left"
              ? { x: x - 15.7, y: y + 4.5, anchor: "end" as const }
              : side === "right"
                ? { x: x + 15.7, y: y + 4.5, anchor: "start" as const }
                : side === "above"
                  ? { x, y: y - 13.7, anchor: "middle" as const }
                  : { x, y: y + 22.8, anchor: "middle" as const };
          return (
            <text key={key} x={pos.x} y={pos.y} textAnchor={pos.anchor} paintOrder="stroke" stroke="#0F0F0F" strokeWidth={3}>
              <tspan fontWeight={700} fill="#FAFAFA">
                {codes}
              </tspan>{" "}
              {name}
            </text>
          );
        })}
      </g>
      {origin && <circle cx={origin[0]} cy={origin[1]} r={11} fill="#FAFAFA" stroke="#0A0A0A" strokeWidth={4} />}
      {dest && <rect x={dest[0] - 12} y={dest[1] - 12} width={24} height={24} rx={5} fill="#FAFAFA" stroke="#0A0A0A" strokeWidth={4} />}
    </svg>
  );
}

/** Bounding box of the route on the diagram, padded; null when there is no route. */
export function routeBox(diagram: Diagram, route: Route | null | undefined, padX = 190, padY = 70): [number, number, number, number] | null {
  const ps = route?.legs.flatMap((l) => l.stationIds.map((id) => diagram.stations[id]).filter((p): p is Pt => !!p)) ?? [];
  if (!ps.length) return null;
  const xs = ps.map((p) => p[0]);
  const ys = ps.map((p) => p[1]);
  const x0 = Math.min(...xs) - padX;
  const y0 = Math.min(...ys) - padY;
  return [x0, y0, Math.max(...xs) + padX - x0, Math.max(...ys) + padY - y0];
}
