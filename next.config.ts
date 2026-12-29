import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { supabaseTargetError } from "./src/utils/supabase-target";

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
  // Development only touches the hosted project's data when started with "npm run start:prod".
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    const target = process.env.SUPABASE_TARGET === "hosted" ? "hosted" : "local";
    const error = supabaseTargetError(target, process.env.NEXT_PUBLIC_SUPABASE_URL);
    if (error) throw new Error(error);
  }
  return nextConfig;
}
