import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims: async () => ({ data: { claims: {} } }) } }),
}));

const google = vi.fn<typeof fetch>();

async function languageAskedOfGoogle(cookie?: string): Promise<string | null> {
  const headers = { "accept-language": "fr-FR", ...(cookie && { cookie }) };
  await GET(new NextRequest("http://localhost:3200/api/places?q=retiro&session=abc", { headers }));
  return new Headers(google.mock.lastCall?.[1]?.headers).get("Accept-Language");
}

beforeEach(() => {
  google.mockReset().mockImplementation(async () => Response.json({ suggestions: [] }));
  vi.stubGlobal("fetch", google);
  vi.stubEnv("GOOGLE_PLACES_API_KEY", "key");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("place suggestions", () => {
  it("are in Spanish by default, whatever the browser's language", async () => {
    expect(await languageAskedOfGoogle()).toBe("es");
  });

  it("are in the chosen language", async () => {
    expect(await languageAskedOfGoogle("language=en")).toBe("en");
  });
});
