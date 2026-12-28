import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default function config(phase: string): NextConfig {
  // Development must never read or write the hosted project's data.
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/.test(url)) {
      throw new Error(
        `"npm run dev" only works with a local Supabase, but NEXT_PUBLIC_SUPABASE_URL is "${url}". See README.md.`,
      );
    }
  }
  return nextConfig;
}
