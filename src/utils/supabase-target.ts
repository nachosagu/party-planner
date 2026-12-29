export type SupabaseTarget = "local" | "hosted";

const LOCAL_URL = /^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/;
const HOSTED_URL = /^https:\/\/(?!(127\.0\.0\.1|localhost)([:/]|$))[^/\s]+\/?$/;

/** Explains why the development server must not start with this Supabase address, or returns null if it may. */
export function supabaseTargetError(target: SupabaseTarget, url: string | undefined): string | null {
  if (target === "hosted") {
    return HOSTED_URL.test(url ?? "")
      ? null
      : `"npm run start:prod" needs the https address of the hosted Supabase, but NEXT_PUBLIC_SUPABASE_URL is "${url ?? ""}". Check .env.hosted.`;
  }
  return LOCAL_URL.test(url ?? "")
    ? null
    : `"npm run dev" only works with a local Supabase, but NEXT_PUBLIC_SUPABASE_URL is "${url ?? ""}". Check .env.local, or use "npm run start:prod" for the hosted one.`;
}
