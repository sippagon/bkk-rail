"use client";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { useTranslations } from "next-intl";
import type { RailContext } from "@/lib/trip";
import { tr, type Lang } from "@/lib/format";
import type { Route } from "@/lib/routing/dijkstra";
import type { MapViewMode } from "@/lib/store";
import { DiagramView, type MapHandle } from "./DiagramView";

// MapLibre is large: load it only in the browser, only when the Map view is shown.
const MapView = dynamic(() => import("./MapView"), { ssr: false });

type Props = {
  ctx: RailContext;
  lang: Lang;
  route: Route | null;
  view: MapViewMode;
  onViewChange: (v: MapViewMode) => void;
  onSetFrom: (placeId: string) => void;
  onSetTo: (placeId: string) => void;
  belowBar?: boolean; // mobile route screen: a top bar sits over the map
};

export function MapPanel({ ctx, lang, route, view, onViewChange, onSetFrom, onSetTo, belowBar }: Props) {
  const t = useTranslations("map");
  const handle = useRef<MapHandle>(null);
  const { data, index } = ctx;
  const btn = "flex size-11 items-center justify-center rounded-input border border-border bg-panel text-fg";

  return (
    <div className="relative size-full overflow-hidden bg-map">
      {view === "map" ? (
        <MapView
          ref={handle}
          geometry={data.geometry}
          index={index}
          lang={lang}
          route={route}
          label={t("label")}
          setFromLabel={t("setFrom")}
          setToLabel={t("setTo")}
          onSetFrom={onSetFrom}
          onSetTo={onSetTo}
        />
      ) : (
        <DiagramView ref={handle} diagram={data.diagram} index={index} lang={lang} route={route} label={t("label")} />
      )}

      <div className={`absolute left-3 flex flex-col items-start gap-2 lg:top-5 lg:left-5 ${belowBar ? "top-20" : "top-3"}`}>
        <div role="group" aria-label={t("view")} className="flex rounded-input border border-border bg-panel p-1">
          {(["map", "diagram"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => onViewChange(v)}
              className={`h-9 rounded-[9px] px-3 text-sm ${view === v ? "bg-fg font-semibold text-app" : "text-fg-2"}`}
            >
              {t(v)}
            </button>
          ))}
        </div>
        {view === "diagram" && (
          <span className="hidden rounded-[10px] border border-border bg-panel px-3 py-2 text-[13px] text-fg-2 lg:block">{t("schematic")}</span>
        )}
      </div>

      <div className={`absolute right-3 flex flex-col gap-2 lg:top-5 lg:right-5 ${belowBar ? "top-20" : "top-3"}`}>
        <button type="button" aria-label={t("zoomIn")} className={`${btn} hidden text-[22px] lg:flex`} onClick={() => handle.current?.zoomIn()}>
          +
        </button>
        <button type="button" aria-label={t("zoomOut")} className={`${btn} hidden text-[22px] lg:flex`} onClick={() => handle.current?.zoomOut()}>
          −
        </button>
        <button type="button" aria-label={t("fit")} className={btn} onClick={() => handle.current?.fit()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
      </div>

      <ul className="absolute right-5 bottom-8 left-5 hidden flex-wrap gap-x-4 gap-y-2 rounded-[14px] border border-border bg-panel px-3.5 py-3 text-xs text-fg-2 lg:flex">
        {data.network.lines.map((l) => (
          <li key={l.id} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-1 w-4 rounded-sm" style={{ background: l.color }} />
            {tr(l.shortName, lang)}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-full border-[3px] border-fg" />
          {t("interchange")}
        </li>
      </ul>
    </div>
  );
}
