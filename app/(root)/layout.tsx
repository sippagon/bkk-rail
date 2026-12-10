import type { ReactNode } from "react";
import { themeInitScript } from "@/lib/theme";
import "../globals.css";

// Root layout for "/" only. Language pages use app/[lang]/layout.tsx.
export default function RootRedirectLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="bg-app text-fg">{children}</body>
    </html>
  );
}
