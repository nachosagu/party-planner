import { describe, expect, it } from "vitest";
import { adultsOf, readGuestCount } from "./guest-count";

function typed(adults: string, kids: string): FormData {
  const form = new FormData();
  form.set("adults", adults);
  form.set("kids", kids);
  return form;
}

describe("readGuestCount", () => {
  it.each([
    ["40", "10", { expected_guests: 50, expected_kids: 10 }],
    ["40", "", { expected_guests: 40, expected_kids: 0 }],
    ["", "10", { expected_guests: 10, expected_kids: 10 }],
    ["", "", { expected_guests: null, expected_kids: 0 }],
    ["0", "0", { expected_guests: null, expected_kids: 0 }],
  ])("reads %o adults and %o kids", (adults, kids, expected) => {
    expect(readGuestCount(typed(adults, kids))).toEqual(expected);
  });

  it.each([["-1", ""], ["1.5", ""], ["99999", "2"], ["many", ""]])("refuses %o adults and %o kids", (adults, kids) => {
    expect(readGuestCount(typed(adults, kids))).toBeNull();
  });
});

describe("adultsOf", () => {
  it("is everyone who isn't a kid", () => {
    expect(adultsOf({ expected_guests: 50, expected_kids: 10 })).toBe(40);
    expect(adultsOf({ expected_guests: null, expected_kids: 0 })).toBeNull();
  });
});
