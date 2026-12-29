import { describe, expect, it } from "vitest";
import { whatsappLink } from "./whatsapp-link";

describe("whatsappLink", () => {
  it.each([
    { name: "accents and emoji", text: "¡Únete al cumpleaños! 🎉" },
    { name: "characters with a meaning in links", text: "Ana & Leo #1? 100% + cake" },
    { name: "line breaks", text: "Join us\nhttp://localhost:3200/join/abc" },
  ])("keeps $name in the message", ({ text }) => {
    const link = whatsappLink(text);

    expect(link).toMatch(/^https:\/\/wa\.me\/\?text=[^\s&#+]+$/);
    expect(new URL(link).searchParams.get("text")).toBe(text);
  });
});
