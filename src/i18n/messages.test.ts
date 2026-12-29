import { describe, expect, it } from "vitest";
import { toLanguage } from "./config";
import { messagesFor } from "./messages";

describe("toLanguage", () => {
  it.each([
    { value: "es", expected: "es" },
    { value: "en", expected: "en" },
    { value: "fr", expected: "es" },
    { value: "", expected: "es" },
    { value: undefined, expected: "es" },
  ])("reads $value as $expected", ({ value, expected }) => {
    expect(toLanguage(value)).toBe(expected);
  });
});

describe("messages", () => {
  it("counts people in Spanish", () => {
    const { contacts } = messagesFor("es");

    expect(contacts.members(1, 0)).toBe("1 adulto");
    expect(contacts.members(2, 1)).toBe("2 adultos, 1 niño");
    expect(contacts.members(0, 3)).toBe("3 niños");
  });

  it("counts people in English", () => {
    const { contacts } = messagesFor("en");

    expect(contacts.members(1, 0)).toBe("1 adult");
    expect(contacts.members(2, 1)).toBe("2 adults, 1 kid");
  });
});
