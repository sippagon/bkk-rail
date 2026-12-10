"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { RiderType } from "./data/schema";
import { bangkokDate } from "./date";

export type MapViewMode = "map" | "diagram";
export type RecentTrip = { from: string; to: string };

type PlannerState = {
  from: string | null; // place id
  to: string | null;
  rider: RiderType;
  date: string; // YYYY-MM-DD, Bangkok; not persisted (defaults to today)
  view: MapViewMode;
  recents: RecentTrip[];
  set: (patch: Partial<Pick<PlannerState, "from" | "to" | "rider" | "date" | "view">>) => void;
  swap: () => void;
  addRecent: (trip: RecentTrip) => void;
};

export const usePlanner = create<PlannerState>()(
  persist(
    (set) => ({
      from: null,
      to: null,
      rider: "standard",
      date: bangkokDate(),
      view: "map",
      recents: [],
      set: (patch) => set(patch),
      swap: () => set((s) => ({ from: s.to, to: s.from })),
      addRecent: (trip) =>
        set((s) => ({
          recents: [trip, ...s.recents.filter((r) => !(r.from === trip.from && r.to === trip.to))].slice(0, 5),
        })),
    }),
    {
      name: "bkk-rail:planner",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ rider: s.rider, view: s.view, recents: s.recents }),
      skipHydration: true, // hydrated in Planner after reading the URL, to avoid SSR mismatch
    },
  ),
);
