"use client";
import { useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { NetworkIndex, Place } from "@/lib/data/places";
import { tr, type Lang } from "@/lib/format";
import { buildSearchIndex, searchPlaces } from "@/lib/search";
import { LineBadges } from "../LineBadge";

type Props = {
  index: NetworkIndex;
  lang: Lang;
  label: string;
  placeholder: string;
  value: string | null; // place id
  onChange: (placeId: string | null) => void;
  marker: "origin" | "destination";
};

/** Keyboard-accessible combobox (ARIA 1.2 pattern): ↑/↓ to move, Enter to pick, Esc to close. */
export function StationSearch({ index, lang, label, placeholder, value, onChange, marker }: Props) {
  const t = useTranslations("planner");
  const id = useId();
  const entries = useMemo(() => buildSearchIndex(index), [index]);
  const selected = value ? index.place.get(value) : undefined;
  const [query, setQuery] = useState<string | null>(null); // null = show the selected place
  const [active, setActive] = useState(0);
  const results = query ? searchPlaces(entries, query) : [];
  const open = query !== null && query.trim() !== "";

  const display = (p: Place) => `${tr(p.name, lang)} · ${p.codes.join(" · ")}`;
  const pick = (p: Place) => {
    onChange(p.id);
    setQuery(null);
  };

  return (
    <div className="relative">
      <label className="flex h-12 items-center gap-2.5 rounded-input border border-border bg-input px-3.5 focus-within:border-fg-2">
        <span
          aria-hidden="true"
          className={marker === "origin" ? "size-2.5 shrink-0 rounded-full border-2 border-fg" : "size-2.5 shrink-0 rounded-[2px] bg-fg"}
        />
        <span className="sr-only">{label}</span>
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${id}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-[#8F8F8F]"
          placeholder={placeholder}
          value={query ?? (selected ? display(selected) : "")}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            if (!e.target.value) onChange(null);
          }}
          onBlur={() => setTimeout(() => setQuery(null), 150)}
          onKeyDown={(e) => {
            if (!open) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && results[active]) {
              e.preventDefault();
              pick(results[active]);
            } else if (e.key === "Escape") {
              setQuery(null);
            }
          }}
        />
      </label>
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-[52px] z-30 max-h-80 overflow-auto rounded-card border border-border bg-card p-1 shadow-2xl"
        >
          {results.length === 0 && <li className="px-3 py-3 text-sm text-muted">{t("noResults", { query: query ?? "" })}</li>}
          {results.map((p, i) => (
            <li
              key={p.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(p)}
              onMouseEnter={() => setActive(i)}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${i === active ? "bg-note" : ""}`}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px] font-medium">{tr(p.name, lang)}</span>
                <span className="truncate text-xs text-muted">{tr(p.name, lang === "en" ? "th" : "en")}</span>
              </span>
              <LineBadges index={index} stationIds={p.stationIds} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
