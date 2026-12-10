import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  // Host-neutral static build into out/ (see docs/bangkok-rail-planner-spec.md §8).
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // One 404 page for both root layouts (app/[lang] and app/(root)).
  experimental: { globalNotFound: true },
};

export default withNextIntl(nextConfig);
