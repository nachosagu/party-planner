import { describe, expect, it } from "vitest";
import { agreedDeposit, agreedPrice, missingPrices, readAgreedItem } from "./agreed-items";

function typed(values: Readonly<Record<string, string>>): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries({ description: "Tacos", price: "4000", ...values })) form.set(name, value);
  return form;
}

describe("agreedPrice and agreedDeposit", () => {
  it("add up without rounding errors, keeping deposits apart from the price", () => {
    const items = [{ price: 0.1, deposit: 0.1 }, { price: 0.2, deposit: 0.2 }];

    expect(agreedPrice(items)).toBe(0.3);
    expect(agreedDeposit(items)).toBe(0.3);
  });

  it("have no price without items, which is different from free", () => {
    expect(agreedPrice([])).toBeNull();
    expect(agreedPrice([{ price: 0 }])).toBe(0);
  });

  it("add up what is priced, and count what isn't", () => {
    const items = [{ price: 800 }, { price: null }, { price: 0 }];

    expect(agreedPrice(items)).toBe(800);
    expect(missingPrices(items)).toBe(1);
    expect(agreedPrice([{ price: null }])).toBeNull();
  });
});

describe("readAgreedItem", () => {
  it("reads an item without a deposit", () => {
    expect(readAgreedItem(typed({ description: "  Tacos for 50 " }))).toEqual({
      description: "Tacos for 50", price: 4000, deposit: 0,
    });
  });

  it("reads a deposit larger than the price, because it comes back", () => {
    const form = typed({ price: "0", has_deposit: "on", deposit: "500.50" });

    expect(readAgreedItem(form)).toEqual({ description: "Tacos", price: 0, deposit: 500.5 });
  });

  it("reads a blank price as not known yet, also with a deposit", () => {
    expect(readAgreedItem(typed({ price: " " }))).toEqual({ description: "Tacos", price: null, deposit: 0 });
    expect(readAgreedItem(typed({ price: "", has_deposit: "on", deposit: "500" }))).toMatchObject({ price: null, deposit: 500 });
  });

  it("ignores a deposit that is not ticked", () => {
    expect(readAgreedItem(typed({ deposit: "500" }))).toMatchObject({ deposit: 0 });
  });

  it.each<Readonly<Record<string, string>>>([
    { description: "  " },
    { description: "x".repeat(201) },
    { price: "-1" },
    { price: "1.234" },
    { has_deposit: "on" },
    { has_deposit: "on", deposit: "" },
    { has_deposit: "on", deposit: "0" },
  ])("refuses %o", (values) => {
    expect(readAgreedItem(typed(values))).toBeNull();
  });
});
