import { describe, expect, it } from "vitest";
import { itemCost, readPricing, type PricedItem, type Pricing } from "./pricing";

const party = { currency: "MXN", expected_guests: 50, expected_kids: 0 };
const ranges: Pricing = {
  kind: "range",
  ranges: [
    { from: 25, to: 50, price: 400 },
    { from: 51, to: 100, price: 700 },
  ],
};
const item = (pricing: Pricing | null, rest: Partial<PricedItem> = {}): PricedItem => ({
  price: null,
  pricing,
  pricing_currency: pricing && "MXN",
  quantity: 1,
  ...rest,
});

describe("itemCost", () => {
  it("multiplies the price of an item by its quantity, whoever comes", () => {
    const cakes = item({ kind: "item", price: 30.1 }, { quantity: 3 });

    expect(itemCost(cakes, { ...party, expected_guests: null })).toEqual({ status: "known", amount: 90.3 });
  });

  it("multiplies a price per person by the people expected, ignoring the quantity", () => {
    const menu = item({ kind: "person", price: 12 }, { quantity: 3 });

    expect(itemCost(menu, party)).toEqual({ status: "known", amount: 600 });
  });

  it.each([
    { people: 25, amount: 400 },
    { people: 50, amount: 400 },
    { people: 51, amount: 700 },
    { people: 100, amount: 700 },
  ])("charges $amount in total for $people people", ({ people, amount }) => {
    expect(itemCost(item(ranges), { ...party, expected_guests: people })).toEqual({ status: "known", amount });
  });

  it.each([24, 101])("has no price for %i people, outside every group size", (people) => {
    expect(itemCost(item(ranges), { ...party, expected_guests: people })).toEqual({
      status: "unknown",
      reason: "out_of_range",
    });
  });

  it.each([ranges, { kind: "person", price: 12 } as const])("needs the number of people for a $kind price", (pricing) => {
    expect(itemCost(item(pricing), { ...party, expected_guests: null })).toEqual({
      status: "unknown",
      reason: "no_guests",
    });
  });

  it("multiplies the price of each of its items by its quantity", () => {
    const agreed = [{ pricing: null, quantity: 4, price: 100 }, { pricing: null, quantity: 1, price: 50 }];

    expect(itemCost(item(null, { price: 3000, agreed }), party)).toEqual({ status: "known", amount: 450 });
  });

  it("uses what was agreed with the vendor over a typed or calculated price", () => {
    const agreed = [{ pricing: null, quantity: 1, price: 4000 }, { pricing: null, quantity: 1, price: 800.5 }];

    expect(itemCost(item({ kind: "person", price: 12 }, { price: 100, agreed }), party)).toEqual({ status: "known", amount: 4800.5 });
    expect(itemCost(item(null, { quantity: 1, price: 100, agreed: [{ pricing: null, quantity: 1, price: 0 }] }), party)).toEqual({ status: "known", amount: 0 });
    expect(itemCost(item(null, { quantity: 1, price: 100, agreed: [] }), party)).toEqual({ status: "known", amount: 100 });
  });

  it("keeps the estimate until every item has a price, unless the priced ones already cost more", () => {
    const tables = { pricing: null, quantity: 1, price: 800 };
    const unknown = { pricing: null, quantity: 1, price: null };

    expect(itemCost(item(null, { quantity: 1, price: 3000, agreed: [unknown] }), party)).toEqual({ status: "known", amount: 3000 });
    expect(itemCost(item(null, { quantity: 1, price: 3000, agreed: [tables, unknown] }), party)).toEqual({ status: "known", amount: 3000 });
    expect(itemCost(item(null, { quantity: 1, price: 500, agreed: [tables, unknown] }), party)).toEqual({ status: "known", amount: 800 });
    expect(itemCost(item(null, { quantity: 1, price: 3000, agreed: [tables, tables] }), party)).toEqual({ status: "known", amount: 1600 });
  });

  it("without an estimate, uses the priced items", () => {
    expect(itemCost(item(null, { agreed: [{ pricing: null, quantity: 1, price: 800 }, { pricing: null, quantity: 1, price: null }] }), party)).toEqual({ status: "known", amount: 800 });
    expect(itemCost(item(null, { agreed: [{ pricing: null, quantity: 1, price: null }] }), party)).toEqual({ status: "unknown", reason: "no_price" });
  });

  it("does not mix currencies", () => {
    const menu = item({ kind: "person", price: 12 }, { pricing_currency: "EUR" });

    expect(itemCost(menu, party)).toEqual({ status: "unknown", reason: "currency" });
  });

  it("prefers a typed price, even zero, over everything else", () => {
    const menu = item({ kind: "person", price: 12 }, { pricing_currency: "EUR", price: 0 });

    expect(itemCost(menu, party)).toEqual({ status: "known", amount: 0 });
  });

  it("has no price without one", () => {
    expect(itemCost(item(null), party)).toEqual({ status: "unknown", reason: "no_price" });
  });
});

const form = (kind: string, fields: ReadonlyArray<readonly [string, string]>): FormData => {
  const data = new FormData();
  data.set("pricing_kind", kind);
  for (const [name, value] of fields) data.append(name, value);
  return data;
};
const rangeForm = (rows: ReadonlyArray<readonly [string, string, string]>): FormData =>
  form(
    "range",
    rows.flatMap(([from, to, price]) => [["range_from", from], ["range_to", to], ["range_price", price]] as const),
  );

describe("readPricing", () => {
  it.each(["item", "person"])("reads a price per %s", (kind) => {
    expect(readPricing(form(kind, [["price", "12.50"]]))).toEqual({ kind, price: 12.5 });
  });

  it("reads no price as unknown, not as free", () => {
    expect(readPricing(form("item", [["price", " "]]))).toBeNull();
    expect(readPricing(form("item", [["price", "0"]]))).toEqual({ kind: "item", price: 0 });
  });

  it("puts group sizes in order", () => {
    expect(readPricing(rangeForm([["51", "100", "700"], ["25", "50", "400"]]))).toEqual(ranges);
  });

  it("counts a shared limit in the smaller group", () => {
    expect(readPricing(rangeForm([["25", "50", "400"], ["50", "100", "700"]]))).toEqual(ranges);
  });

  it.each([
    { why: "overlap", rows: [["25", "50", "400"], ["40", "100", "700"]] as const },
    { why: "end before they start", rows: [["50", "25", "400"]] as const },
    { why: "lack a limit", rows: [["25", "", "400"]] as const },
    { why: "lack a price", rows: [["25", "50", ""]] as const },
    { why: "start at zero", rows: [["0", "50", "400"]] as const },
    { why: "split a person", rows: [["1.5", "50", "400"]] as const },
    { why: "are none", rows: [] as const },
  ])("refuses group sizes that $why", ({ rows }) => {
    expect(readPricing(rangeForm(rows))).toBe("invalid");
  });

  it.each([["item", "-1"], ["person", "abc"], ["person", "1.005"], ["other", "5"]])("refuses a price per %s of %s", (kind, price) => {
    expect(readPricing(form(kind, [["price", price]]))).toBe("invalid");
  });
});
