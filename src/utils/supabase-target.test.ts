import { describe, expect, it } from "vitest";
import { supabaseTargetError } from "./supabase-target";

const HOSTED = "https://abc.supabase.co";

describe("supabaseTargetError", () => {
  it.each(["http://127.0.0.1:55321", "http://localhost:55321/"])("lets local mode use %s", (url) => {
    expect(supabaseTargetError("local", url)).toBeNull();
  });

  it.each([HOSTED, "http://localhost.evil.com:80", "", undefined])("stops local mode from using %s", (url) => {
    expect(supabaseTargetError("local", url)).toContain("npm run start:prod");
  });

  it("lets hosted mode use an https address", () => {
    expect(supabaseTargetError("hosted", HOSTED)).toBeNull();
  });

  it.each(["http://127.0.0.1:55321", "https://localhost:55321", "https://127.0.0.1", "http://abc.supabase.co", "https://", "", undefined])(
    "stops hosted mode from using %s",
    (url) => {
      expect(supabaseTargetError("hosted", url)).toContain(".env.hosted");
    },
  );
});
