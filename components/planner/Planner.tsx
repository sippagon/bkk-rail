"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { loadDataInBrowser } from "@/lib/data/loader";
import { RiderTypeSchema } from "@/lib/data/schema";
import { bangkokDate } from "@/lib/date";
import { formatDate, tr, type Lang } from "@/lib/format";
import { buildSearchIndex, searchPlaces } from "@/lib/search";
import { usePlanner } from "@/lib/store";
import { computeTrip, makeContext, type RailContext } from "@/lib/trip";
import { MapPanel } from "../map/MapPanel";
import { ThemeToggle } from "../ThemeToggle";
import { FareCard } from "./FareCard";
import { RiderToggle } from "./RiderToggle";
import { StationSearch } from "./StationSearch";
import { SegmentCards, TripTimeline } from "./TripViews";

type Load = { state: "loading" } | { state: "error" } | { state: "ready"; ctx: RailContext; fromCache: boolean };

/** Query string for the current state (rider/date/view are not separate indexed pages: canonical stays clean). */
function queryOf(s: { from: string | null; to: string | null; rider: string; date: string; view: string }, ctx?: RailContext) {
  const q = new URLSearchParams();
  const slug = (id: string | null) => (id ? (ctx?.index.place.get(id)?.slug ?? id) : null);
  const f = slug(s.from);
  const t = slug(s.to);
  if (f) q.set("from", f);
  if (t) q.set("to", t);
  if (s.rider !== "standard") q.set("rider", s.rider);
  if (s.date !== bangkokDate()) q.set("date", s.date);
  if (s.view !== "map") q.set("view", s.view);
  const str = q.toString();
  return str ? `?${str}` : "";
}

/** from/to accept a place id, a slug, or free text (404 search box, WebSite SearchAction) → best match. */
function stateFromUrl(ctx: RailContext, search: string) {
  const q = new URLSearchParams(search);
  const place = (v: string | null) =>
    v ? (ctx.index.place.get(v)?.id ?? ctx.index.placeBySlug.get(v)?.id ?? searchPlaces(buildSearchIndex(ctx.index), v)[0]?.id ?? null) : null;
  const r = RiderTypeSchema.safeParse(q.get("rider"));
  const d = q.get("date");
  const v = q.get("view");
  const patch: Partial<Pick<ReturnType<typeof usePlanner.getState>, "from" | "to" | "rider" | "date" | "view">> = {
    ...(q.has("from") ? { from: place(q.get("from")) } : {}),
    ...(q.has("to") ? { to: place(q.get("to")) } : {}),
    ...(r.success ? { rider: r.data } : {}),
    ...(d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? { date: d } : {}),
    ...(v === "map" || v === "diagram" ? { view: v } : {}),
  };
  return { patch, both: !!(patch.from && patch.to) };
}

export function Planner({ lang, children }: { lang: Lang; children?: ReactNode }) {
  const t = useTranslations();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [screen, setScreen] = useState<"search" | "route">("search");
  const { from, to, rider, date, view, recents, set, swap, addRecent } = usePlanner();
  const urlRead = useRef(false);

  const fetchData = useCallback(() => {
    loadDataInBrowser()
      .then(({ data, fromCache }) => {
        const ctx = makeContext(data);
        if (!urlRead.current) {
          // First load: the URL wins over saved settings.
          urlRead.current = true;
          const { patch, both } = stateFromUrl(ctx, window.location.search);
          usePlanner.getState().set(patch);
          if (both) setScreen("route");
        }
        setLoad({ state: "ready", ctx, fromCache });
      })
      .catch(() => setLoad({ state: "error" }));
  }, []);

  useEffect(() => {
    void usePlanner.persist.rehydrate();
    fetchData();
  }, [fetchData]);

  const ctx = load.state === "ready" ? load.ctx : undefined;

  const query = queryOf({ from, to, rider, date, view }, ctx);
  useEffect(() => {
    if (urlRead.current) window.history.replaceState(null, "", window.location.pathname + query);
  }, [query]);

  const trip = useMemo(() => (ctx && from && to ? computeTrip(ctx, from, to, rider, date) : null), [ctx, from, to, rider, date]);
  const route = trip?.kind === "ok" ? trip.route : null;

  useEffect(() => {
    if (trip?.kind === "ok" && from && to) addRecent({ from, to });
  }, [trip?.kind, from, to, addRecent]);

  const pickTo = (id: string | null) => {
    set({ to: id });
    if (id && from) setScreen("route");
  };
  const pickFrom = (id: string | null) => {
    set({ from: id });
    if (id && to) setScreen("route");
  };

  const other: Lang = lang === "en" ? "th" : "en";
  const name = (id: string | null) => (ctx && id ? tr(ctx.index.place.get(id)?.name ?? { en: id, th: id }, lang) : "");
  const onRoute = screen === "route" && trip?.kind === "ok";

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:flex-row">
      <aside
        className={`relative z-10 -mt-6 flex flex-1 flex-col gap-5 rounded-t-3xl border-t border-border bg-panel p-4 pt-3 lg:mt-0 lg:w-[400px] lg:flex-none lg:overflow-y-auto lg:rounded-none lg:border-t-0 lg:border-r lg:p-6`}
      >
        <span aria-hidden="true" className="mx-auto h-1 w-10 rounded bg-chip lg:hidden" />
        <header className={`items-center gap-2.5 ${onRoute ? "hidden lg:flex" : "flex"}`}>
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-[9px] bg-fg">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-app)" strokeWidth="2.2" strokeLinecap="round">
              <rect x="5" y="3" width="14" height="14" rx="3" />
              <path d="M8 21l2-4M16 21l-2-4M5 11h14" />
            </svg>
          </span>
          <h1 className="text-xl font-bold tracking-[-0.01em]">{t("app.name")}</h1>
          <span className="ml-auto" />
          <ThemeToggle labels={{ toLight: t("theme.toLight"), toDark: t("theme.toDark") }} />
          <Link
            href={`/${other}/${query}`}
            hrefLang={other}
            aria-label={t("lang.switchLabel")}
            className="flex h-11 items-center rounded-lg border border-border px-3 text-[13px] text-muted lg:h-8"
          >
            {lang === "en" ? "ไทย / EN" : "EN / ไทย"}
          </Link>
        </header>

        {load.state === "loading" && <p className="text-sm text-muted">{t("data.loading")}</p>}
        {load.state === "error" && (
          <div role="alert" className="flex items-center gap-3 rounded-card border border-border bg-card p-4 text-sm">
            {t("data.error")}
            <button type="button" onClick={() => { setLoad({ state: "loading" }); fetchData(); }} className="ml-auto h-11 rounded-lg bg-fg px-4 font-semibold text-app">
              {t("data.retry")}
            </button>
          </div>
        )}

        {ctx && (
          <>
            {load.state === "ready" && load.fromCache && (
              <p className="rounded-input bg-note p-3 text-xs text-fg-2">
                {t("data.cached", { date: formatDate(ctx.data.manifest.updatedAt, lang) })}
              </p>
            )}

            <div className={`flex-col gap-5 ${onRoute ? "hidden lg:flex" : "flex"}`}>
              <h2 className="text-base font-semibold lg:sr-only">{t("planner.title")}</h2>
              <div className="flex items-stretch gap-2.5">
                <div className="flex flex-1 flex-col gap-2">
                  <StationSearch index={ctx.index} lang={lang} label={t("planner.from")} placeholder={t("planner.fromPlaceholder")} value={from} onChange={pickFrom} marker="origin" />
                  <StationSearch index={ctx.index} lang={lang} label={t("planner.to")} placeholder={t("planner.toPlaceholder")} value={to} onChange={pickTo} marker="destination" />
                </div>
                <button
                  type="button"
                  aria-label={t("planner.swap")}
                  onClick={swap}
                  className="flex w-11 items-center justify-center rounded-input border border-border bg-input text-fg"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M7 4v16M3 8l4-4 4 4M17 20V4M21 16l-4 4-4-4" />
                  </svg>
                </button>
              </div>
              <RiderToggle value={rider} onChange={(r) => set({ rider: r })} />

              {recents.length > 0 && !(from && to) && (
                <section aria-labelledby="recent-title" className="flex flex-col gap-1">
                  <h3 id="recent-title" className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">
                    {t("planner.recent")}
                  </h3>
                  {recents
                    .filter((r) => ctx.index.place.has(r.from) && ctx.index.place.has(r.to))
                    .map((r) => (
                      <button
                        key={`${r.from}>${r.to}`}
                        type="button"
                        onClick={() => {
                          set({ from: r.from, to: r.to });
                          setScreen("route");
                        }}
                        className="flex min-h-11 items-center rounded-input px-2 text-left text-sm text-fg-2 hover:bg-input"
                      >
                        {name(r.from)} → {name(r.to)}
                      </button>
                    ))}
                </section>
              )}
            </div>

            {!(from && to) && <p className="text-sm text-muted">{t("trip.empty")}</p>}
            {trip?.kind === "same" && <p role="status" className="rounded-card border border-border bg-card p-4 text-sm">{t("trip.same")}</p>}
            {trip?.kind === "none" && <p role="status" className="rounded-card border border-border bg-card p-4 text-sm">{t("trip.none")}</p>}

            {trip?.kind === "ok" && (
              <div className={`flex-col gap-4 ${onRoute ? "flex" : "hidden lg:flex"}`}>
                {/* mobile summary */}
                <div className="flex items-end justify-between lg:hidden">
                  <div className="flex flex-col">
                    <span className="text-[30px] leading-[1.1] font-bold">{t("trip.minutes", { count: trip.route.minutes })}</span>
                    <span className="text-[13px] text-muted">{t("trip.summary", { stops: trip.route.stops, changes: trip.route.changes })}</span>
                  </div>
                </div>
                <div className="lg:hidden">
                  <SegmentCards index={ctx.index} lang={lang} route={trip.route} payments={trip.payments} methods={ctx.data.payments.methods} fare={trip.fare} />
                </div>
                <div className="hidden lg:block">
                  <TripTimeline index={ctx.index} lang={lang} route={trip.route} payments={trip.payments} methods={ctx.data.payments.methods} />
                </div>
                <div className="lg:hidden">
                  <FareCard compact index={ctx.index} lang={lang} fare={trip.fare} payments={trip.payments} methods={ctx.data.payments.methods} rider={rider} date={date} onDateChange={(d) => set({ date: d })} />
                </div>
                <div className="hidden lg:block">
                  <FareCard index={ctx.index} lang={lang} fare={trip.fare} payments={trip.payments} methods={ctx.data.payments.methods} rider={rider} date={date} onDateChange={(d) => set({ date: d })} />
                </div>
              </div>
            )}
            <p className="text-xs text-muted">{t("data.updated", { date: formatDate(ctx.data.manifest.updatedAt, lang) })}</p>
          </>
        )}
        {!onRoute && children}
      </aside>

      <main className="relative order-first h-[44dvh] shrink-0 lg:order-none lg:h-auto lg:flex-1">
        {ctx && (
          <MapPanel
            ctx={ctx}
            lang={lang}
            route={route}
            view={view}
            onViewChange={(v) => set({ view: v })}
            onSetFrom={pickFrom}
            onSetTo={pickTo}
            belowBar={onRoute}
          />
        )}
        {onRoute && (
          <div className="absolute top-3 right-3 left-3 z-20 flex items-center gap-2.5 rounded-card border border-border bg-panel p-1.5 lg:hidden">
            <button type="button" aria-label={t("planner.back")} onClick={() => setScreen("search")} className="flex size-11 items-center justify-center rounded-input text-fg">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[15px] font-semibold">
                {name(from)} → {name(to)}
              </span>
              <span className="text-xs text-muted">
                {t(`planner.riders.${rider}`)} · {t("fare.rulesFor")} {formatDate(date, lang)}
              </span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
