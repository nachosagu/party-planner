import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({
  cookie: vi.fn<() => { value: string } | undefined>(),
  fetchGoogleContacts: vi.fn(),
  saveGoogleContacts: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie, delete: vi.fn() }) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({ requireUser: async () => ({ supabase: "db" }) }));
vi.mock("@/lib/google-contacts", () => ({
  GOOGLE_STATE_COOKIE: "state",
  fetchGoogleContacts: mocks.fetchGoogleContacts,
}));
vi.mock("@/lib/save-google-contacts", () => ({ saveGoogleContacts: mocks.saveGoogleContacts }));

const callback = "http://localhost:3200/contacts/google/callback";
const visit = (query: string) => GET(new NextRequest(`${callback}?${query}`));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.cookie.mockReturnValue({ value: `abc ${callback}` });
});

describe("Google contacts callback", () => {
  it("saves the contacts and reports how many", async () => {
    const contacts = [{ google_id: "people/1", name: "Ana", phone: "", email: "" }];
    mocks.fetchGoogleContacts.mockResolvedValue(contacts);

    await expect(visit("code=code&state=abc")).rejects.toThrow("redirect /contacts?imported=1");

    expect(mocks.fetchGoogleContacts).toHaveBeenCalledWith({ code: "code", redirectUri: callback });
    expect(mocks.saveGoogleContacts).toHaveBeenCalledWith("db", contacts);
  });

  it.each([
    { name: "a state from another browser", query: "code=code&state=other", cookie: `abc ${callback}` },
    { name: "a missing state cookie", query: "code=code&state=abc", cookie: undefined },
    { name: "an empty state", query: "code=code&state=", cookie: undefined },
  ])("rejects $name without calling Google", async ({ query, cookie }) => {
    mocks.cookie.mockReturnValue(cookie === undefined ? undefined : { value: cookie });

    await expect(visit(query)).rejects.toThrow("redirect /contacts?error=google");

    expect(mocks.fetchGoogleContacts).not.toHaveBeenCalled();
  });

  it("reports a cancelled import", async () => {
    await expect(visit("error=access_denied&state=abc")).rejects.toThrow("redirect /contacts?error=cancelled");
  });

  it("reports a failed import", async () => {
    mocks.fetchGoogleContacts.mockRejectedValue(new Error("403"));

    await expect(visit("code=code&state=abc")).rejects.toThrow("redirect /contacts?error=google");
  });
});
