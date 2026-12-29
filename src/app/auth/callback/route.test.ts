import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({
  returnPath: vi.fn<() => { value: string } | undefined>(),
  exchangeCodeForSession: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.returnPath, delete: vi.fn() }) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchangeCodeForSession } }),
}));

const signIn = () => GET(new NextRequest("http://localhost:3200/auth/callback?code=abc"));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.exchangeCodeForSession.mockResolvedValue({ error: null });
});

describe("sign-in callback", () => {
  it("returns to the page that asked to sign in", async () => {
    mocks.returnPath.mockReturnValue({ value: "/recommend/123" });

    await expect(signIn()).rejects.toThrow(/^redirect \/recommend\/123$/);
  });

  it("opens the parties when no page asked", async () => {
    await expect(signIn()).rejects.toThrow(/^redirect \/events$/);
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example"])("never leaves the site for %s", async (value) => {
    mocks.returnPath.mockReturnValue({ value });

    await expect(signIn()).rejects.toThrow(/^redirect \/events$/);
  });

  it("goes back to the login page when the code is not valid", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ error: { message: "expired" } });

    await expect(signIn()).rejects.toThrow(/^redirect \/login\?error=signin$/);
  });
});
