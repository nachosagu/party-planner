import { describe, expect, it } from "vitest";
import { contactLink } from "./contact-link";

describe("contactLink", () => {
  it.each([
    { name: "calls a phone number", contact: "+34 (600) 111-222", expected: "tel:+34600111222" },
    { name: "writes to an email address", contact: "ana@example.com", expected: "mailto:ana@example.com" },
    { name: "does not link other text", contact: "ask Ana", expected: null },
    { name: "does not link text that only looks like an email", contact: "a b@c?bcc=d", expected: null },
    { name: "does not link nothing", contact: "", expected: null },
  ])("$name", ({ contact, expected }) => {
    expect(contactLink(contact)).toBe(expected);
  });
});
