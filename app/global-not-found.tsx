import type { Metadata } from "next";
import Link from "next/link";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = { title: "Page not found | BKK Rail", robots: { index: false } };

// Static 404 (out/404.html). Bilingual because the language is unknown here.
// The form sends free text to the planner, which searches stations for it.
export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-dvh items-center justify-center bg-app p-6 font-sans text-fg">
        <main className="flex w-full max-w-md flex-col gap-5 rounded-card border border-border bg-panel p-6">
          <h1 className="text-2xl font-bold">
            Page not found <span lang="th" className="block text-lg font-semibold text-fg-2">ไม่พบหน้านี้</span>
          </h1>
          {(["en", "th"] as const).map((lang) => (
            <form key={lang} action={`/${lang}/`} method="get" role="search" className="flex flex-col gap-2" lang={lang}>
              <label htmlFor={`q-${lang}`} className="text-sm text-fg-2">
                {lang === "en" ? "Find a station" : "ค้นหาสถานี"}
              </label>
              <div className="flex gap-2">
                <input
                  id={`q-${lang}`}
                  name="to"
                  required
                  placeholder={lang === "en" ? "e.g. Siam, Asok, Airport" : "เช่น สยาม อโศก สนามบิน"}
                  className="h-11 min-w-0 flex-1 rounded-input border border-border bg-input px-3 text-fg outline-none"
                />
                <button type="submit" className="h-11 rounded-input bg-fg px-4 font-semibold text-app">
                  {lang === "en" ? "Search" : "ค้นหา"}
                </button>
              </div>
            </form>
          ))}
          <p className="flex gap-4 text-sm">
            <Link href="/en/" className="underline">Home</Link>
            <Link href="/th/" className="underline" lang="th">หน้าแรก</Link>
          </p>
        </main>
      </body>
    </html>
  );
}
