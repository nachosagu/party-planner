import { describe, expect, it } from "vitest";
import { readQuantity } from "./quantity";

describe("readQuantity", () => {
  it.each([["1", 1], [" 12 ", 12], ["9999", 9999]])("reads %j", (text, quantity) => {
    expect(readQuantity(text)).toBe(quantity);
  });

  it.each(["", "0", "-2", "1.5", "10000", "two", "1e3"])("rejects %j", (text) => {
    expect(readQuantity(text)).toBeNull();
  });
});
