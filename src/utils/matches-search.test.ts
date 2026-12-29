import { describe, expect, it } from "vitest";
import { matchesSearch } from "./matches-search";

describe("matchesSearch", () => {
  it.each([
    { name: "ignores accents and case", search: "garcia", fields: ["Ana GARCÍA"], expected: true },
    { name: "finds all words in any order", search: "garcía ana", fields: ["Ana García"], expected: true },
    { name: "looks in every field", search: "ana@", fields: ["Ana", "ana@example.com"], expected: true },
    { name: "finds phone numbers typed without spaces", search: "600111", fields: ["Ana", "+34 600 111 222"], expected: true },
    { name: "matches everything when empty", search: "  ", fields: ["Ana"], expected: true },
    { name: "rejects other people", search: "luis", fields: ["Ana García"], expected: false },
  ])("$name", ({ search, fields, expected }) => {
    expect(matchesSearch(search, fields)).toBe(expected);
  });
});
