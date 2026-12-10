"use client";
import { useEffect, useState } from "react";
import { currentTheme, THEME_KEY, type Theme } from "@/lib/theme";

/** Light / dark switch. Saved in localStorage; first visit follows the system setting. */
export function ThemeToggle({ labels }: { labels: { toLight: string; toDark: string } }) {
  const [theme, setTheme] = useState<Theme | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read the theme set by themeInitScript after hydration
  useEffect(() => setTheme(currentTheme()), []);

  const next: Theme = theme === "light" ? "dark" : "light";
  return (
    <button
      type="button"
      aria-label={next === "light" ? labels.toLight : labels.toDark}
      title={next === "light" ? labels.toLight : labels.toDark}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        localStorage.setItem(THEME_KEY, next);
        setTheme(next);
      }}
      className="flex size-11 items-center justify-center rounded-lg border border-border text-muted hover:text-fg lg:size-8"
    >
      {theme === "light" ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      )}
    </button>
  );
}
