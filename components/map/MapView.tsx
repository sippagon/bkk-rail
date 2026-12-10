"use client";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, LngLatBoundsLike, Map as MlMap, MapLayerMouseEvent } from "maplibre-gl";
import type { FeatureCollection, Point } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import type { NetworkIndex } from "@/lib/data/places";
import type { Geometry } from "@/lib/data/schema";
import { tr, type Lang } from "@/lib/format";
import { between, type Pt } from "@/lib/polyline";
import type { Route } from "@/lib/routing/dijkstra";
import type { MapHandle } from "./DiagramView";

type Props = {
  geometry: Geometry;
  index: NetworkIndex;
  lang: Lang;
  route: Route | null;
  label: string;
  setFromLabel: string;
  setToLabel: string;
  onSetFrom: (placeId: string) => void;
  onSetTo: (placeId: string) => void;
  ref?: Ref<MapHandle>;
};

type FC = FeatureCollection;

/** Real-geography view: MapLibre with no tile provider, line shapes from geometry.geojson. */
export default function MapView(props: Props) {
  const { geometry, index, lang, route, label, ref } = props;
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const labels = useRef<{ marker: maplibregl.Marker; priority: number; placeId: string }[]>([]);
  const ends = useRef<maplibregl.Marker[]>([]);
  const ready = useRef(false);
  const cb = useRef(props);
  useLayoutEffect(() => {
    cb.current = props;
  });

  const lineParts = (lineId: string): Pt[][] =>
    geometry.features
      .filter((f) => f.properties.lineId === lineId)
      .flatMap((f) => (f.geometry.type === "LineString" ? [f.geometry.coordinates as Pt[]] : (f.geometry.coordinates as Pt[][])));

  const allBounds = (): LngLatBoundsLike => {
    const ss = index.network.stations;
    return [
      [Math.min(...ss.map((s) => s.lng)), Math.min(...ss.map((s) => s.lat))],
      [Math.max(...ss.map((s) => s.lng)), Math.max(...ss.map((s) => s.lat))],
    ];
  };
  const routeBounds = (): LngLatBoundsLike | null => {
    const ss = route?.legs.flatMap((l) => l.stationIds.map((id) => index.station.get(id)!)) ?? [];
    if (!ss.length) return null;
    return [
      [Math.min(...ss.map((s) => s.lng)), Math.min(...ss.map((s) => s.lat))],
      [Math.max(...ss.map((s) => s.lng)), Math.max(...ss.map((s) => s.lat))],
    ];
  };
  const fit = (animate = true) => {
    const m = map.current;
    if (!m) return;
    const { clientWidth: w, clientHeight: h } = m.getContainer();
    const px = Math.min(140, w * 0.18); // room for the "CODE Name" labels at the ends
    const py = Math.min(80, h * 0.15);
    m.fitBounds(routeBounds() ?? allBounds(), { padding: { top: py, bottom: py, left: px, right: px }, maxZoom: 15, animate });
  };

  useImperativeHandle(ref, () => ({
    zoomIn: () => map.current?.zoomIn(),
    zoomOut: () => map.current?.zoomOut(),
    fit: () => fit(),
  }));

  // Create the map once.
  useEffect(() => {
    if (!el.current) return;
    maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs"); // see scripts/copy-vendor.mjs
    const m = new maplibregl.Map({
      container: el.current,
      style: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#0F0F0F" } }] },
      bounds: allBounds(),
      fitBoundsOptions: { padding: 40 },
      attributionControl: { customAttribution: "© OpenStreetMap contributors" },
      dragRotate: false,
      pitchWithRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    map.current = m;
    m.getCanvas().setAttribute("aria-label", label);

    m.on("load", () => {
      ready.current = true; // isStyleLoaded() stays false while GeoJSON sources load
      const empty: FC = { type: "FeatureCollection", features: [] };
      m.addSource("network", { type: "geojson", data: empty });
      m.addSource("route", { type: "geojson", data: empty });
      m.addSource("stations", { type: "geojson", data: empty });
      m.addLayer({ id: "network", type: "line", source: "network", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 4, "line-opacity": ["get", "opacity"] } });
      m.addLayer({ id: "route", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 8 } });
      m.addLayer({
        id: "stations",
        type: "circle",
        source: "stations",
        paint: {
          "circle-radius": ["case", ["get", "interchange"], 6.5, 4],
          "circle-color": ["case", ["get", "interchange"], "#0A0A0A", "#FAFAFA"],
          "circle-stroke-color": ["case", ["get", "interchange"], "#FAFAFA", "#0A0A0A"],
          "circle-stroke-width": ["case", ["get", "interchange"], 3, 1.5],
        },
      });
      m.on("mouseenter", "stations", () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", "stations", () => (m.getCanvas().style.cursor = ""));
      m.on("click", "stations", (e: MapLayerMouseEvent) => {
        const f = e.features?.[0];
        if (!f) return;
        const placeId = String(f.properties.placeId);
        openPopup(m, placeId, (f.geometry as Point).coordinates as [number, number]);
      });
      m.on("moveend", placeLabels);
      draw();
      fit(false);
    });
    return () => {
      m.remove();
      map.current = null;
      ready.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openPopup(m: MlMap, placeId: string, at: [number, number]) {
    const { index: idx, lang: lg } = cb.current;
    const place = idx.place.get(placeId);
    if (!place) return;
    const box = document.createElement("div");
    box.className = "flex flex-col gap-1 text-fg";
    const title = document.createElement("strong");
    title.textContent = `${place.codes.join(" · ")} ${tr(place.name, lg)}`;
    const sub = document.createElement("span");
    sub.className = "text-xs text-muted";
    sub.textContent = `${tr(place.name, lg === "en" ? "th" : "en")} · ${place.lineIds.map((id) => tr(idx.line.get(id)!.shortName, lg)).join(", ")}`;
    const row = document.createElement("div");
    row.className = "mt-1 flex gap-2";
    const popup = new maplibregl.Popup({ closeButton: true, maxWidth: "280px", className: "bkk-popup" });
    for (const [text, fn] of [
      [cb.current.setFromLabel, () => cb.current.onSetFrom(placeId)],
      [cb.current.setToLabel, () => cb.current.onSetTo(placeId)],
    ] as const) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.className = "h-11 rounded-lg border border-border bg-input px-3 text-sm";
      b.onclick = () => {
        fn();
        popup.remove();
      };
      row.append(b);
    }
    box.append(title, sub, row);
    popup.setLngLat(at).setDOMContent(box).addTo(m);
  }

  /** Greedy label collision: route stations first, then interchanges, then the rest. */
  function placeLabels() {
    const m = map.current;
    if (!m) return;
    const taken: DOMRect[] = [];
    const sorted = [...labels.current].sort((a, b) => b.priority - a.priority);
    for (const l of sorted) {
      const node = l.marker.getElement();
      node.style.visibility = "hidden";
      const p = m.project(l.marker.getLngLat());
      const w = node.offsetWidth;
      const h = node.offsetHeight;
      const r = new DOMRect(p.x + 8, p.y - h / 2, w, h);
      const hit = taken.some((t) => r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top);
      if (!hit) {
        node.style.visibility = "visible";
        taken.push(r);
      }
    }
  }

  function draw() {
    const m = map.current;
    if (!m || !ready.current) return;
    const { index: idx, lang: lg, route: rt } = cb.current;
    const hasRoute = !!rt?.legs.length;
    (m.getSource("network") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: idx.network.lines.flatMap((l) =>
        lineParts(l.id).map((coords) => ({
          type: "Feature" as const,
          properties: { color: l.color, opacity: hasRoute ? 0.4 : 0.9 },
          geometry: { type: "LineString" as const, coordinates: coords },
        })),
      ),
    });
    (m.getSource("route") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: (rt?.legs ?? []).map((leg) => {
        const a = idx.station.get(leg.fromStationId)!;
        const b = idx.station.get(leg.toStationId)!;
        const parts = lineParts(leg.lineId);
        // use the part (branch) that passes closest to both ends
        const coords = parts.length ? between(parts[0]!, [a.lng, a.lat], [b.lng, b.lat]) : [[a.lng, a.lat], [b.lng, b.lat]];
        return { type: "Feature" as const, properties: { color: idx.line.get(leg.lineId)!.color }, geometry: { type: "LineString" as const, coordinates: coords } };
      }),
    });
    (m.getSource("stations") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: idx.network.stations.map((s) => ({
        type: "Feature" as const,
        properties: { placeId: idx.placeOfStation.get(s.id)!.id, interchange: !!s.complexId },
        geometry: { type: "Point" as const, coordinates: [s.lng, s.lat] },
      })),
    });

    // Labels: one per place, "CODE Name" with the code in bold.
    for (const l of labels.current) l.marker.remove();
    const onRoute = new Set(rt?.legs.flatMap((l) => l.stationIds) ?? []);
    labels.current = idx.places.map((p) => {
      const ss = p.stationIds.map((id) => idx.station.get(id)!);
      const lng = ss.reduce((a, s) => a + s.lng, 0) / ss.length;
      const lat = ss.reduce((a, s) => a + s.lat, 0) / ss.length;
      const node = document.createElement("div");
      node.className = "pointer-events-none whitespace-nowrap text-[12px] text-fg-2 [text-shadow:0_0_3px_#0F0F0F,0_0_3px_#0F0F0F]";
      const code = document.createElement("b");
      code.className = "text-fg";
      code.textContent = p.codes.join(" · ");
      node.append(code, ` ${tr(p.name, lg)}`);
      const priority = (p.stationIds.some((id) => onRoute.has(id)) ? 2 : 0) + (p.stationIds.length > 1 ? 1 : 0);
      const marker = new maplibregl.Marker({ element: node, anchor: "left", offset: [9, 0] }).setLngLat([lng, lat]).addTo(m);
      return { marker, priority, placeId: p.id };
    });

    // Origin: white circle; destination: white rounded square.
    for (const e of ends.current) e.remove();
    ends.current = [];
    if (rt?.legs.length) {
      const a = idx.station.get(rt.legs[0]!.fromStationId)!;
      const b = idx.station.get(rt.legs.at(-1)!.toStationId)!;
      for (const [s, shape] of [[a, "rounded-full"], [b, "rounded-[5px]"]] as const) {
        const node = document.createElement("div");
        node.className = `pointer-events-none size-[22px] border-4 border-app bg-fg ${shape}`;
        ends.current.push(new maplibregl.Marker({ element: node }).setLngLat([s.lng, s.lat]).addTo(m));
      }
    }
    requestAnimationFrame(placeLabels);
  }

  useEffect(() => {
    draw();
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, lang, index, geometry]);

  return (
    <div className="absolute inset-0">
      <div ref={el} className="size-full" />
    </div>
  );
}
