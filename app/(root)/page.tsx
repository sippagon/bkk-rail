import type { Metadata } from "next";
import Link from "next/link";

// Static export can't do a server-side Accept-Language redirect, so "/" shows
// a language picker and a tiny script sends Thai browsers to /th/, others to /en/.
export const metadata: Metadata = {
  title: "BKK Rail",
  robots: { index: false, follow: true },
  alternates: { languages: { en: "/en/", th: "/th/", "x-default": "/en/" } },
};

const redirect = `try{var l=(navigator.language||"").toLowerCase();location.replace(l.indexOf("th")===0?"/th/":"/en/")}catch(e){}`;

export default function RootPage() {
  return (
    <main style={{ padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <script dangerouslySetInnerHTML={{ __html: redirect }} />
      <p>
        <Link href="/en/" hrefLang="en">English</Link> · <Link href="/th/" hrefLang="th">ภาษาไทย</Link>
      </p>
    </main>
  );
}
