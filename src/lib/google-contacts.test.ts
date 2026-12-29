import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchGoogleContacts, googleConsentUrl } from "./google-contacts";

const fetchMock = vi.fn<typeof fetch>();
const redirectUri = "http://localhost:3200/contacts/google/callback";

beforeEach(() => {
  vi.stubEnv("SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID", "client");
  vi.stubEnv("SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET", "secret");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const reply = (...bodies: unknown[]): void => {
  for (const body of bodies) fetchMock.mockResolvedValueOnce(Response.json(body));
};

describe("googleConsentUrl", () => {
  it("lets the user pick an account and asks only to read contacts", () => {
    const url = new URL(googleConsentUrl({ state: "abc", redirectUri }) ?? "");

    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "client",
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/contacts.readonly",
      state: "abc",
      prompt: "select_account",
    });
  });

  it("is null when Google is not set up", () => {
    vi.stubEnv("SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET", "");

    expect(googleConsentUrl({ state: "abc", redirectUri })).toBeNull();
  });
});

describe("fetchGoogleContacts", () => {
  it("reads every page and prefers primary details", async () => {
    reply(
      { access_token: "token" },
      {
        connections: [
          {
            resourceName: "people/1",
            names: [{ displayName: "Ana" }],
            phoneNumbers: [{ value: "1" }, { value: "2", metadata: { primary: true } }],
            emailAddresses: [{ value: "ana@example.com" }],
          },
        ],
        nextPageToken: "next",
      },
      { connections: [{ resourceName: "people/2", names: [{ displayName: "Luis" }] }] },
    );

    const contacts = await fetchGoogleContacts({ code: "code", redirectUri });

    expect(contacts).toEqual([
      { google_id: "people/1", name: "Ana", phone: "2", email: "ana@example.com" },
      { google_id: "people/2", name: "Luis", phone: "", email: "" },
    ]);
    expect(String(fetchMock.mock.calls[2]?.[0])).toContain("pageToken=next");
  });

  it("names contacts without a name after their company, email or phone, and skips empty ones", async () => {
    reply(
      { access_token: "token" },
      {
        connections: [
          { resourceName: "people/1", organizations: [{ name: "Bakery" }], phoneNumbers: [{ value: "1" }] },
          { resourceName: "people/2", emailAddresses: [{ value: "x@example.com" }] },
          { resourceName: "people/3", phoneNumbers: [{ value: "3" }] },
          { resourceName: "people/4" },
        ],
      },
    );

    const contacts = await fetchGoogleContacts({ code: "code", redirectUri });

    expect(contacts.map((c) => c.name)).toEqual(["Bakery", "x@example.com", "3"]);
  });

  it("shortens values that are too long to save", async () => {
    reply(
      { access_token: "token" },
      { connections: [{ resourceName: "people/1", names: [{ displayName: "a".repeat(150) }] }] },
    );

    const [contact] = await fetchGoogleContacts({ code: "code", redirectUri });

    expect(contact?.name).toHaveLength(100);
  });

  it("returns nothing for an account without contacts", async () => {
    reply({ access_token: "token" }, {});

    expect(await fetchGoogleContacts({ code: "code", redirectUri })).toEqual([]);
  });

  it("fails when Google refuses", async () => {
    fetchMock.mockResolvedValueOnce(new Response("denied", { status: 403 }));

    await expect(fetchGoogleContacts({ code: "code", redirectUri })).rejects.toThrow("403");
  });
});
