import { describe, expect, it } from "vitest";
import { partyCost } from "./party-cost";

const event = { budget: 200, location: "", place_price: null };

describe("partyCost", () => {
  it("leaves skipped items out", () => {
    const items = [{ price: 150, kept: true }, { price: 90, kept: false }];

    expect(partyCost(event, items, [])).toMatchObject({ planned: 150, left: 50, unpriced: 0 });
  });

  it("goes below zero when over budget", () => {
    expect(partyCost(event, [{ price: 240, kept: true }], []).left).toBe(-40);
  });

  it("counts kept items and a place without a price, but not a price of zero", () => {
    const items = [{ price: null, kept: true }, { price: null, kept: false }, { price: 0, kept: true }];

    expect(partyCost({ ...event, location: "Retiro Park" }, items, [])).toMatchObject({ planned: 0, unpriced: 2 });
  });

  it("ignores the price of a place that was removed", () => {
    expect(partyCost({ ...event, place_price: 100 }, [], []).planned).toBe(0);
    expect(partyCost({ ...event, place_price: 100, location: "Retiro Park" }, [], []).planned).toBe(100);
  });

  it("uses the actual amount of other costs once it is known", () => {
    const expenses = [{ planned: 50, actual: 70 }, { planned: 20, actual: null }];

    expect(partyCost(event, [], expenses)).toEqual({ planned: 70, spent: 70, other: 90, left: 110, unpriced: 0 });
  });
});
