const SITE = "http://site.invalid";

/** A path within this site, or null for anything that would lead somewhere else. */
export function safePath(value: string | undefined): string | null {
  if (!value?.startsWith("/") || !URL.canParse(value, SITE)) return null;
  const { origin, pathname, search } = new URL(value, SITE);
  return origin === SITE && !pathname.startsWith("//") ? pathname + search : null;
}
