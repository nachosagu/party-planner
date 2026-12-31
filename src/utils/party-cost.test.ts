import { describe, expect, it } from "vitest";
import { partyCost } from "./party-cost";

const unpricedItem = { id: "cake", price: null, kept: true, pricing: null, pricing_currency: null, quantity: 1 };

const event = { budget: 200, currency: "MXN", expected_guests: null, expected_kids: 0 };

describe("partyCost", () => {
  it("leaves skipped items out", () => {
    const items = [{ ...unpricedItem, price: 150 }, { ...unpricedItem, price: 90, kept: false }];

    expect(partyCost(event, items, [], [])).toMatchObject({ planned: 150, left: 50, unpriced: 0 });
  });

  it("goes below zero when over budget", () => {
    expect(partyCost(event, [{ ...unpricedItem, price: 240 }], [], []).left).toBe(-40);
  });

  it("counts kept items without a price, but not a price of zero", () => {
    const items = [unpricedItem, { ...unpricedItem, kept: false }, { ...unpricedItem, price: 0 }];

    expect(partyCost(event, items, [], [])).toMatchObject({ planned: 0, unpriced: 1 });
  });

  it("leaves out a rent saved before the venue was an idea", () => {
    const old = { ...event, location: "Retiro Hall", location_is_venue: true, place_price: 100 };

    expect(partyCost(old, [], [], [])).toMatchObject({ planned: 0, total: 0, unpriced: 0 });
  });

  it("uses the actual amount of other costs once it is known", () => {
    const expenses = [{ planned: 50, actual: 70 }, { planned: 20, actual: null }];

    expect(partyCost(event, [], expenses, [])).toEqual({ planned: 70, spent: 70, other: 90, total: 90, left: 110, unpriced: 0 });
  });

  it("follows the number of people expected", () => {
    const menu = { ...unpricedItem, pricing: { kind: "person", price: 12 } as const, pricing_currency: "MXN" };
    const items = [menu, { ...unpricedItem, price: 50 }];

    expect(partyCost(event, items, [], [])).toMatchObject({ total: 50, unpriced: 1 });
    expect(partyCost({ ...event, expected_guests: 10 }, items, [], [])).toMatchObject({ total: 170, left: 30, unpriced: 0 });
  });

  it("counts what was agreed for kept ideas, without its deposits", () => {
    const agreed = [{ pricing: null, quantity: 1, price: 90, deposit: 500 }, { pricing: null, quantity: 1, price: 30, deposit: 0 }];
    const items = [{ ...unpricedItem, price: 10, agreed }, { ...unpricedItem, id: "band", kept: false, agreed }];

    expect(partyCost(event, items, [], [])).toMatchObject({ planned: 120, total: 120, left: 80, unpriced: 0 });
  });

  it("counts a kept idea as unpriced while any of its items is", () => {
    const agreed = [{ pricing: null, quantity: 1, price: 90 }, { pricing: null, quantity: 1, price: null }];
    const items = [
      { ...unpricedItem, agreed },
      { ...unpricedItem, id: "dj", price: 100, agreed },
      { ...unpricedItem, id: "band", kept: false, agreed },
    ];

    expect(partyCost(event, items, [], [])).toMatchObject({ total: 190, unpriced: 2 });
  });

  it("charges adults and kids for the items of an idea", () => {
    const buffet = { pricing: { kind: "guest", adult: 120, kid: 60 }, quantity: 1, price: null } as const;
    const items = [{ ...unpricedItem, agreed: [buffet] }];

    expect(partyCost(event, items, [], [])).toMatchObject({ total: 0, unpriced: 1 });
    expect(partyCost({ ...event, expected_guests: 50, expected_kids: 10 }, items, [], [])).toMatchObject({ total: 5400, unpriced: 0 });
  });

  it("counts payments, also the ones of cancelled ideas", () => {
    const paid = { amount: 300, commission: 10, deposit: 0, deposit_returned: null, status: "paid" } as const;
    const items = [{ ...unpricedItem, price: 1000 }, { ...unpricedItem, id: "band", price: 500, kept: false }];
    const payments = [{ ...paid, item_id: "cake" }, { ...paid, item_id: "band", status: "lost" } as const];

    expect(partyCost({ ...event, budget: 2000 }, items, [], payments)).toMatchObject({
      planned: 1000, spent: 620, total: 1320, left: 680,
    });
  });
});
