"use client";
import { useTranslations } from "next-intl";
import { RIDER_TYPES, type RiderType } from "@/lib/data/schema";

export function RiderToggle({ value, onChange }: { value: RiderType; onChange: (r: RiderType) => void }) {
  const t = useTranslations("planner");
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">{t("rider")}</legend>
      <div className="grid grid-cols-3 rounded-input border border-border bg-input p-1">
        {RIDER_TYPES.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={value === r}
            onClick={() => onChange(r)}
            className={`h-11 rounded-[9px] text-sm lg:h-9 ${value === r ? "bg-fg font-semibold text-app" : "text-fg-2 hover:text-fg"}`}
          >
            {t(`riders.${r}`)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
