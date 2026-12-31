import { describe, expect, it } from "vitest";
import { agreedDeposit, agreedPrice, itemTotal, missingPrices, readAgreedItem, unpricedReason } from "./agreed-items";

const party = { expected_guests: 50, expected_kids: 10 };
const unknownParty = { expected_guests: null, expected_kids: 0 };
const each = (price: number | null, quantity = 1) => ({ price, quantity, pricing: null });
const perGuest = (adult: number, kid: number | null) =>
  ({ price: null, quantity: 1, pricing: { kind: "guest", adult, kid } }) as const;
const bySize = {
  price: null,
  quantity: 1,
  pricing: { kind: "range", ranges: [{ from: 25, to: 50, price: 400 }, { from: 51, to: 100, price: 700 }] },
} as const;

function typed(values: Readonly<Record<string, string>>): FormData {
  const form = new FormData();
  const all = { description: "Tacos", price_kind: "item", price: "4000", quantity: "1", ...values };
  for (const [name, value] of Object.entries(all)) form.set(name, value);
  return form;
}

describe("itemTotal", () => {
  it("multiplies a price per item by its quantity, whoever comes", () => {
    expect(itemTotal(each(0.1, 3), unknownParty)).toBe(0.3);
    expect(itemTotal(each(null, 3), party)).toBeNull();
  });

  it.each([
    ["a different price for kids", 60, 5400],
    ["the same price for kids when theirs is blank", null, 6000],
    ["nothing for kids when theirs is zero", 0, 4800],
  ])("charges %s", (_name, kid, total) => {
    expect(itemTotal(perGuest(120, kid), party)).toBe(total);
  });

  it("rounds to cents", () => {
    expect(itemTotal(perGuest(0.1, 0.2), { expected_guests: 4, expected_kids: 1 })).toBe(0.5);
  });

  it("finds the group size counting adults and kids", () => {
    expect(itemTotal(bySize, party)).toBe(400);
    expect(itemTotal(bySize, { expected_guests: 51, expected_kids: 10 })).toBe(700);
  });
});

describe("unpricedReason", () => {
  it("tells why an item has no total", () => {
    expect(unpricedReason(each(null), party)).toBe("no_price");
    expect(unpricedReason(perGuest(120, 60), unknownParty)).toBe("no_guests");
    expect(unpricedReason(bySize, unknownParty)).toBe("no_guests");
    expect(unpricedReason(bySize, { expected_guests: 101, expected_kids: 0 })).toBe("out_of_range");
    expect(unpricedReason(each(0), party)).toBeNull();
  });
});

describe("agreedPrice, missingPrices and agreedDeposit", () => {
  it("add up without rounding errors, keeping deposits apart from the price", () => {
    const items = [{ ...each(0.1), deposit: 0.1 }, { ...each(0.2), deposit: 0.2 }];

    expect(agreedPrice(items, party)).toBe(0.3);
    expect(agreedDeposit(items)).toBe(0.3);
  });

  it("multiply prices by their quantity, but not deposits", () => {
    const items = [{ ...each(0.1, 3), deposit: 500 }, { ...each(null, 2), deposit: 0 }];

    expect(agreedPrice(items, party)).toBe(0.3);
    expect(agreedDeposit(items)).toBe(500);
    expect(missingPrices(items, party)).toBe(1);
  });

  it("have no price without items, which is different from free", () => {
    expect(agreedPrice([], party)).toBeNull();
    expect(agreedPrice([each(0)], party)).toBe(0);
    expect(agreedPrice([each(null)], party)).toBeNull();
  });

  it("count an item as missing its price until the guests are known", () => {
    const items = [each(800), perGuest(120, 60)];

    expect(agreedPrice(items, unknownParty)).toBe(800);
    expect(missingPrices(items, unknownParty)).toBe(1);
    expect(agreedPrice(items, party)).toBe(6200);
    expect(missingPrices(items, party)).toBe(0);
  });
});

describe("readAgreedItem", () => {
  it("reads a price per item with its quantity", () => {
    expect(readAgreedItem(typed({ description: "  Tacos for 50 ", quantity: "40" }))).toEqual({
      description: "Tacos for 50", price: 4000, quantity: 40, pricing: null, deposit: 0,
    });
  });

  it("reads prices for adults and kids, and forgets the ones of other kinds", () => {
    const guest = { price_kind: "guest", adult_price: "120.50", quantity: "9" };

    expect(readAgreedItem(typed({ ...guest, kid_price: "0" }))).toMatchObject({
      price: null, quantity: 1, pricing: { kind: "guest", adult: 120.5, kid: 0 },
    });
    expect(readAgreedItem(typed({ ...guest, kid_price: "" }))).toMatchObject({ pricing: { kind: "guest", adult: 120.5, kid: null } });
  });

  it("reads prices by group size", () => {
    const form = typed({ price_kind: "range", range_from: "25", range_to: "50", range_price: "400" });

    expect(readAgreedItem(form)).toMatchObject({
      price: null, quantity: 1, pricing: { kind: "range", ranges: [{ from: 25, to: 50, price: 400 }] },
    });
  });

  it("reads blank prices as not known yet, also with a deposit", () => {
    const blank = { price: null, pricing: null };

    expect(readAgreedItem(typed({ price: " " }))).toMatchObject({ ...blank, deposit: 0 });
    expect(readAgreedItem(typed({ price: "", has_deposit: "on", deposit: "500" }))).toMatchObject({ ...blank, deposit: 500 });
    expect(readAgreedItem(typed({ price_kind: "guest", adult_price: "", kid_price: "" }))).toMatchObject(blank);
  });

  it("reads a deposit larger than the price, because it comes back", () => {
    expect(readAgreedItem(typed({ price: "0", has_deposit: "on", deposit: "500.50" }))).toMatchObject({ price: 0, deposit: 500.5 });
  });

  it("ignores a deposit that is not ticked", () => {
    expect(readAgreedItem(typed({ deposit: "500" }))).toMatchObject({ deposit: 0 });
  });

  it.each<Readonly<Record<string, string>>>([
    { description: "  " },
    { description: "x".repeat(201) },
    { price: "-1" },
    { price: "1.234" },
    { quantity: "0" },
    { quantity: "1.5" },
    { price_kind: "other" },
    { price_kind: "guest", adult_price: "", kid_price: "60" },
    { price_kind: "guest", adult_price: "-1", kid_price: "" },
    { price_kind: "range" },
    { price_kind: "range", range_from: "50", range_to: "25", range_price: "400" },
    { has_deposit: "on" },
    { has_deposit: "on", deposit: "" },
    { has_deposit: "on", deposit: "0" },
  ])("refuses %o", (values) => {
    expect(readAgreedItem(typed(values))).toBeNull();
  });
});
