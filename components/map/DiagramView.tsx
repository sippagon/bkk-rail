"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { NetworkIndex } from "@/lib/data/places";
import type { Diagram } from "@/lib/data/schema";
import type { Lang } from "@/lib/format";
import type { Route } from "@/lib/routing/dijkstra";
import { DiagramSvg, routeBox } from "./DiagramSvg";

export type MapHandle = { zoomIn: () => void; zoomOut: () => void; fit: () => void };
type VB = [number, number, number, number];

type Props = { diagram: Diagram; index: NetworkIndex; lang: Lang; route: Route | null; label: string; ref?: Ref<MapHandle> };

/** Diagram with pan (drag), zoom (wheel, pinch, buttons) and fit-to-route. */
export function DiagramView({ diagram, index, lang, route, label, ref }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [vb, setVb] = useState<VB>(() => routeBox(diagram, route) ?? diagram.viewBox);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const fit = () => setVb(routeBox(diagram, route) ?? diagram.viewBox);
  // Refit whenever the route changes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(fit, [route, diagram]);

  /** Zoom by `k` (<1 = in) around a point given as a fraction of the box (0..1). */
  const zoom = (k: number, fx = 0.5, fy = 0.5) =>
    setVb(([x, y, w, h]) => {
      const nw = Math.min(Math.max(w * k, 120), diagram.viewBox[2] * 2);
      const nh = (h * nw) / w;
      return [x + (w - nw) * fx, y + (h - nh) * fy, nw, nh];
    });

  useImperativeHandle(ref, () => ({ zoomIn: () => zoom(0.7), zoomOut: () => zoom(1 / 0.7), fit }));

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  // Screen px → viewBox units (preserveAspectRatio "meet": the larger ratio wins).
  const unitsPerPx = () => {
    const r = box.current!.getBoundingClientRect();
    return Math.max(vb[2] / r.width, vb[3] / r.height);
  };

  return (
    <div
      ref={box}
      className="absolute inset-0 touch-none select-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }}
      onPointerMove={(e) => {
        const ps = pointers.current;
        const prev = ps.get(e.pointerId);
        if (!prev) return;
        if (ps.size === 1) {
          const u = unitsPerPx();
          const dx = (e.clientX - prev.x) * u;
          const dy = (e.clientY - prev.y) * u;
          setVb(([x, y, w, h]) => [x - dx, y - dy, w, h]);
        } else if (ps.size === 2) {
          const other = [...ps.entries()].find(([id]) => id !== e.pointerId)![1];
          const before = Math.hypot(prev.x - other.x, prev.y - other.y);
          const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
          if (before > 0 && after > 0) zoom(before / after);
        }
        ps.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }}
      onPointerUp={(e) => pointers.current.delete(e.pointerId)}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
    >
      <DiagramSvg diagram={diagram} index={index} lang={lang} route={route} viewBox={vb} label={label} className="size-full" />
    </div>
  );
}
