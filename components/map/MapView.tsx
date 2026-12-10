"use client";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, LngLatBoundsLike, Map as MlMap, MapLayerMouseEvent } from "maplibre-gl";
import type { FeatureCollection, Point } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import type { NetworkIndex } from "@/lib/data/places";
import type { Geometry } from "@/lib/data/schema";
import { tr, type Lang } from "@/lib/format";
import { pathThrough, type Pt } from "@/lib/polyline";
import type { Route } from "@/lib/routing/dijkstra";
import { currentTheme, type Theme } from "@/lib/theme";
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

// Free OSM-based vector basemaps, no API key (https://openfreemap.org). Attribution comes with the style.
const BASEMAP: Record<Theme, string> = {
  dark: "https://tiles.openfreemap.org/styles/dark",
  light: "https://tiles.openfreemap.org/styles/positron",
};
const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Real-geography view: MapLibre over an OpenFreeMap basemap, line shapes from geometry.geojson. */
export default function MapView(props: Props) {
  const { geometry, index, lang, route, label, ref } = props;
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const labels = useRef<{ marker: maplibregl.Marker; priority: number }[]>([]);
  const ends = useRef<maplibregl.Marker[]>([]);
  const ready = useRef(false);
  const cb = useRef(props);
  useLayoutEffect(() => {
    cb.current = props;
  });

  const lineParts = (lineId: string): Pt[][] =>
    cb.current.geometry.features
      .filter((f) => f.properties.lineId === lineId)
      .flatMap((f) => (f.geometry.type === "LineString" ? [f.geometry.coordinates as Pt[]] : (f.geometry.coordinates as Pt[][])));

  const bounds = (ss: { lng: number; lat: number }[]): LngLatBoundsLike => [
    [Math.min(...ss.map((s) => s.lng)), Math.min(...ss.map((s) => s.lat))],
    [Math.max(...ss.map((s) => s.lng)), Math.max(...ss.map((s) => s.lat))],
  ];
  const fit = (animate = true) => {
    const m = map.current;
    if (!m) return;
    const { index: idx, route: rt } = cb.current;
    const routeStations = rt?.legs.flatMap((l) => l.stationIds.map((id) => idx.station.get(id)!)) ?? [];
    const { clientWidth: w, clientHeight: h } = m.getContainer();
    const px = Math.min(140, w * 0.18); // room for the "CODE Name" labels at the ends
    const py = Math.min(80, h * 0.15);
    m.fitBounds(bounds(routeStations.length ? routeStations : idx.network.stations), { padding: { top: py, bottom: py, left: px, right: px }, maxZoom: 15, animate });
  };

  useImperativeHandle(ref, () => ({
    zoomIn: () => map.current?.zoomIn(),
    zoomOut: () => map.current?.zoomOut(),
    fit: () => fit(),
  }));

  // Create the map once; re-add our layers whenever the basemap style (re)loads.
  useEffect(() => {
    if (!el.current) return;
    maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs"); // see scripts/copy-vendor.mjs
    const m = new maplibregl.Map({
      container: el.current,
      style: BASEMAP[currentTheme()],
      bounds: bounds(index.network.stations),
      fitBoundsOptions: { padding: 40 },
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    map.current = m;
    m.getCanvas().setAttribute("aria-label", label);

    // On a narrow map the attribution starts collapsed behind its ⓘ button (still one tap away).
    m.once("load", () => {
      if (m.getContainer().clientWidth < 640) m.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
    });

    let first = true;
    m.on("style.load", () => {
      addOverlay(m);
      ready.current = true; // isStyleLoaded() stays false while GeoJSON sources load
      draw();
      if (first) fit(false);
      first = false;
    });
    m.on("mouseenter", "stations", () => (m.getCanvas().style.cursor = "pointer"));
    m.on("mouseleave", "stations", () => (m.getCanvas().style.cursor = ""));
    m.on("click", "stations", (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (f) openPopup(m, String(f.properties.placeId), (f.geometry as Point).coordinates as [number, number]);
    });
    m.on("moveend", placeLabels);

    // Theme switch → swap the basemap (our layers come back on "style.load").
    const observer = new MutationObserver(() => {
      ready.current = false;
      m.setStyle(BASEMAP[currentTheme()], { diff: false });
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
      ready.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addOverlay(m: MlMap) {
    // Quieter basemap: hide its POI, road and transit labels (ours are the ones that matter); keep place names.
    for (const layer of m.getStyle().layers ?? []) {
      if (layer.type === "symbol" && !/place|water_name/.test(layer.id)) m.setLayoutProperty(layer.id, "visibility", "none");
    }
    const bg = css("--color-app");
    const fg = css("--color-fg");
    m.addSource("network", { type: "geojson", data: EMPTY });
    m.addSource("route", { type: "geojson", data: EMPTY });
    m.addSource("stations", { type: "geojson", data: EMPTY });
    const width = (a: number, b: number) => ["interpolate", ["linear"], ["zoom"], 10, a, 15, b] as unknown as number;
    m.addLayer({ id: "network", type: "line", source: "network", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": width(2.5, 6), "line-opacity": ["get", "opacity"] } });
    m.addLayer({ id: "route-casing", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": bg, "line-width": width(10, 18) } });
    m.addLayer({ id: "route", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": width(6, 11) } });
    m.addLayer({
      id: "stations",
      type: "circle",
      source: "stations",
      paint: {
        // route stations: white dot with a ring in the line colour; others: small, faded when a route is shown
        "circle-radius": ["case", ["get", "onRoute"], ["case", ["get", "interchange"], 8, 6], ["case", ["get", "interchange"], 5.5, 3.5]],
        "circle-color": ["case", ["get", "onRoute"], fg, ["case", ["get", "interchange"], bg, fg]],
        "circle-stroke-color": ["case", ["get", "onRoute"], ["get", "ring"], ["case", ["get", "interchange"], fg, bg]],
        "circle-stroke-width": ["case", ["get", "onRoute"], 3, ["case", ["get", "interchange"], 2.5, 1.5]],
        "circle-opacity": ["case", ["get", "dim"], 0.45, 1],
        "circle-stroke-opacity": ["case", ["get", "dim"], 0.45, 1],
      },
    });
  }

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
    for (const l of [...labels.current].sort((a, b) => b.priority - a.priority)) {
      const node = l.marker.getElement();
      node.style.visibility = "hidden";
      const p = m.project(l.marker.getLngLat());
      const r = new DOMRect(p.x + 8, p.y - node.offsetHeight / 2, node.offsetWidth, node.offsetHeight);
      if (!taken.some((t) => r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top)) {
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
    const ringOf = new Map<string, string>();
    for (const leg of rt?.legs ?? []) for (const id of leg.stationIds) ringOf.set(id, idx.line.get(leg.lineId)!.color);

    (m.getSource("network") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: idx.network.lines.flatMap((l) =>
        lineParts(l.id).map((coords) => ({
          type: "Feature" as const,
          properties: { color: l.color, opacity: hasRoute ? 0.25 : 0.95 },
          geometry: { type: "LineString" as const, coordinates: coords },
        })),
      ),
    });
    (m.getSource("route") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: (rt?.legs ?? []).map((leg) => {
        const stops = leg.stationIds.map((id) => idx.station.get(id)!).map((s) => [s.lng, s.lat] as Pt);
        return {
          type: "Feature" as const,
          properties: { color: idx.line.get(leg.lineId)!.color },
          geometry: { type: "LineString" as const, coordinates: pathThrough(lineParts(leg.lineId), stops) },
        };
      }),
    });
    (m.getSource("stations") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: idx.network.stations.map((s) => ({
        type: "Feature" as const,
        properties: {
          placeId: idx.placeOfStation.get(s.id)!.id,
          interchange: !!s.complexId,
          onRoute: ringOf.has(s.id),
          ring: ringOf.get(s.id) ?? "#000000",
          dim: hasRoute && !ringOf.has(s.id),
        },
        geometry: { type: "Point" as const, coordinates: [s.lng, s.lat] },
      })),
    });

    // Labels: one per place, "CODE Name" with the code in bold; route stations larger and brighter.
    for (const l of labels.current) l.marker.remove();
    labels.current = idx.places.map((p) => {
      const ss = p.stationIds.map((id) => idx.station.get(id)!);
      const lng = ss.reduce((a, s) => a + s.lng, 0) / ss.length;
      const lat = ss.reduce((a, s) => a + s.lat, 0) / ss.length;
      const routed = p.stationIds.some((id) => ringOf.has(id));
      const node = document.createElement("div");
      node.className = `pointer-events-none whitespace-nowrap [text-shadow:0_0_3px_var(--color-app),0_0_3px_var(--color-app),0_0_2px_var(--color-app)] ${
        routed ? "text-[13px] font-semibold text-fg" : `text-[12px] text-fg-2 ${hasRoute ? "opacity-50" : ""}`
      }`;
      const code = document.createElement("b");
      code.className = "text-fg";
      code.textContent = p.codes.join(" · ");
      node.append(code, ` ${tr(p.name, lg)}`);
      const priority = (routed ? 2 : 0) + (p.stationIds.length > 1 ? 1 : 0);
      const marker = new maplibregl.Marker({ element: node, anchor: "left", offset: [10, 0] }).setLngLat([lng, lat]).addTo(m);
      return { marker, priority };
    });

    // Origin: circle; destination: rounded square.
    for (const e of ends.current) e.remove();
    ends.current = [];
    if (rt?.legs.length) {
      const a = idx.station.get(rt.legs[0]!.fromStationId)!;
      const b = idx.station.get(rt.legs.at(-1)!.toStationId)!;
      for (const [s, shape] of [[a, "rounded-full"], [b, "rounded-[5px]"]] as const) {
        const node = document.createElement("div");
        node.className = `pointer-events-none size-[24px] border-[5px] border-app bg-fg ${shape}`;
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
