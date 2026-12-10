export type Theme = "dark" | "light";
export const THEME_KEY = "bkk-rail:theme";

/** Runs in <head> before first paint, so the page never flashes the wrong theme. */
export const themeInitScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t}catch(e){}`;

export const currentTheme = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
