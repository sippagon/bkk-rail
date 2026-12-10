import type { NetworkIndex } from "@/lib/data/places";
import type { Diagram } from "@/lib/data/schema";
import { tr, type Lang } from "@/lib/format";
import { asParts, pathThrough, type Pt } from "@/lib/polyline";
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

// Theme colours come from CSS variables (app/globals.css), so the diagram follows the theme.
const C = { bg: "var(--color-map)", fg: "var(--color-fg)", fg2: "var(--color-fg-2)" };
const LINE_W = 8;
const pts = (p: Pt[]) => p.map(([x, y]) => `${x},${y}`).join(" ");
const key = (a: Pt, b: Pt) => [a.join(","), b.join(",")].sort().join("|");

/** Schematic map (pure SVG, no hooks): renders in Server Components for SEO pages too. */
export function DiagramSvg({ diagram, index, lang, route, viewBox, label, className, style }: Props) {
  const vb = viewBox ?? diagram.viewBox;
  const hasRoute = !!route?.legs.length;
  const onRoute = new Set(route?.legs.flatMap((l) => l.stationIds) ?? []);
  const lineOfRouteStation = new Map<string, string>();
  for (const leg of route?.legs ?? []) for (const id of leg.stationIds) lineOfRouteStation.set(id, leg.lineId);

  // Segments used by more than one line are drawn side by side.
  const sharers = new Map<string, string[]>();
  const lineParts = index.network.lines.map((l) => ({ line: l, parts: diagram.lines[l.id] ? asParts(diagram.lines[l.id] as Pt[] | Pt[][]) : [] }));
  for (const { line, parts } of lineParts)
    for (const p of parts)
      for (let i = 0; i < p.length - 1; i++) {
        const k = key(p[i]!, p[i + 1]!);
        const list = sharers.get(k) ?? [];
        if (!list.includes(line.id)) sharers.set(k, [...list, line.id]);
      }
  const offsetSeg = (a: Pt, b: Pt, lineId: string): [Pt, Pt] => {
    const list = sharers.get(key(a, b)) ?? [lineId];
    if (list.length < 2) return [a, b];
    const shift = (list.indexOf(lineId) - (list.length - 1) / 2) * (LINE_W + 1);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    return [
      [a[0] + nx * shift, a[1] + ny * shift],
      [b[0] + nx * shift, b[1] + ny * shift],
    ];
  };

  // One dot + one label per position (an interchange's stations share a position).
  const groups = new Map<string, string[]>();
  for (const s of index.network.stations) {
    const p = diagram.stations[s.id];
    if (p) groups.set(p.join(","), [...(groups.get(p.join(",")) ?? []), s.id]);
  }

  const routeLegs =
    route?.legs.map((leg) => {
      const path = diagram.lines[leg.lineId];
      const stops = leg.stationIds.map((id) => diagram.stations[id]).filter((p): p is Pt => !!p);
      return { leg, points: path && stops.length >= 2 ? pathThrough(asParts(path as Pt[] | Pt[][]), stops) : [] };
    }) ?? [];
  const first = route?.legs[0]?.fromStationId;
  const last = route?.legs.at(-1)?.toStationId;
  const origin = first ? diagram.stations[first] : undefined;
  const dest = last ? diagram.stations[last] : undefined;

  return (
    <svg role="img" aria-label={label} viewBox={vb.join(" ")} className={className} style={style} preserveAspectRatio="xMidYMid meet">
      {/* network */}
      <g opacity={hasRoute ? 0.2 : 1} strokeLinecap="round" fill="none">
        {lineParts.flatMap(({ line, parts }) =>
          parts.flatMap((p, pi) =>
            p.slice(0, -1).map((a, i) => {
              const [s, e] = offsetSeg(a, p[i + 1]!, line.id);
              return <line key={`${line.id}-${pi}-${i}`} x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1]} stroke={line.color} strokeWidth={LINE_W} />;
            }),
          ),
        )}
      </g>

      {/* route: dark casing under the line colour */}
      {routeLegs.map(({ points }, i) => (
        <polyline key={`c${i}`} points={pts(points)} fill="none" stroke={C.bg} strokeWidth={LINE_W + 12} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {routeLegs.map(({ leg, points }, i) => (
        <polyline key={`r${i}`} points={pts(points)} fill="none" stroke={index.line.get(leg.lineId)!.color} strokeWidth={LINE_W + 4} strokeLinecap="round" strokeLinejoin="round" />
      ))}

      {/* stations */}
      {[...groups.entries()].map(([k, ids]) => {
        const [x, y] = k.split(",").map(Number) as Pt;
        const interchange = ids.length > 1 || ids.some((id) => index.station.get(id)!.complexId);
        const routed = ids.find((id) => onRoute.has(id));
        if (routed) {
          const color = index.line.get(lineOfRouteStation.get(routed)!)!.color;
          return <circle key={k} cx={x} cy={y} r={interchange ? 11 : 7} fill={C.fg} stroke={interchange ? C.bg : color} strokeWidth={interchange ? 4 : 3.5} />;
        }
        return (
          <circle
            key={k}
            cx={x}
            cy={y}
            r={interchange ? 9 : 5}
            fill={interchange ? C.bg : C.fg}
            stroke={interchange ? C.fg : C.bg}
            strokeWidth={interchange ? 3.5 : 2}
            opacity={hasRoute ? 0.35 : 1}
          />
        );
      })}

      {/* labels: "CODE Name"; route stations bold and bright, the rest faded */}
      <g fontFamily="var(--font-plex-thai), 'IBM Plex Sans Thai', sans-serif">
        {[...groups.entries()].map(([k, ids]) => {
          const [x, y] = k.split(",").map(Number) as Pt;
          const side = diagram.labels[ids[0]!] ?? "right";
          const codes = [...new Set(ids.map((id) => index.station.get(id)!.code))].join(" · ");
          const name = tr(index.placeOfStation.get(ids[0]!)!.name, lang);
          const routed = ids.some((id) => onRoute.has(id));
          const d = 15;
          const at =
            side === "left"
              ? { x: x - d, y: y + 5, anchor: "end" as const, rot: 0 }
              : side === "right"
                ? { x: x + d, y: y + 5, anchor: "start" as const, rot: 0 }
                : side === "above"
                  ? { x, y: y - d, anchor: "middle" as const, rot: 0 }
                  : side === "below"
                    ? { x, y: y + d + 9, anchor: "middle" as const, rot: 0 }
                    : side === "belowLeft"
                      ? { x: x - 12, y: y + 26, anchor: "end" as const, rot: 0 }
                      : side === "belowRight"
                        ? { x: x + 12, y: y + 26, anchor: "start" as const, rot: 0 }
                        : side === "up"
                          ? { x: x + 10, y: y - 8, anchor: "start" as const, rot: -45 }
                          : { x: x + 10, y: y + 16, anchor: "start" as const, rot: 45 };
          return (
            <text
              key={k}
              x={at.x}
              y={at.y}
              textAnchor={at.anchor}
              transform={at.rot ? `rotate(${at.rot} ${at.x} ${at.y})` : undefined}
              fill={routed ? C.fg : C.fg2}
              fontWeight={routed ? 600 : 400}
              fontSize={routed ? 16 : 14}
              opacity={hasRoute && !routed ? 0.4 : 1}
              paintOrder="stroke"
              stroke={C.bg}
              strokeWidth={4}
              strokeLinejoin="round"
            >
              <tspan fontWeight={700} fill={C.fg}>
                {codes}
              </tspan>{" "}
              {name}
            </text>
          );
        })}
      </g>

      {origin && <circle cx={origin[0]} cy={origin[1]} r={14} fill={C.fg} stroke={C.bg} strokeWidth={5} />}
      {dest && <rect x={dest[0] - 14} y={dest[1] - 14} width={28} height={28} rx={6} fill={C.fg} stroke={C.bg} strokeWidth={5} />}
    </svg>
  );
}

/** Bounding box of the route on the diagram, padded for labels; null when there is no route. */
export function routeBox(diagram: Diagram, route: Route | null | undefined, padX = 260, padY = 140): [number, number, number, number] | null {
  const ps = route?.legs.flatMap((l) => l.stationIds.map((id) => diagram.stations[id]).filter((p): p is Pt => !!p)) ?? [];
  if (!ps.length) return null;
  const xs = ps.map((p) => p[0]);
  const ys = ps.map((p) => p[1]);
  const x0 = Math.min(...xs) - padX;
  const y0 = Math.min(...ys) - padY;
  return [x0, y0, Math.max(...xs) + padX - x0, Math.max(...ys) + padY - y0];
}
