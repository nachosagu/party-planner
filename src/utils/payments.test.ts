import { describe, expect, it } from "vitest";
import {
  expectedItemCost,
  fileProblem,
  heldDeposit,
  isPartyOver,
  paymentCost,
  readPayment,
  usedLabels,
  type PaidAmounts,
} from "./payments";

const paid = (values: Partial<PaidAmounts> = {}): PaidAmounts => ({
  amount: 300,
  commission: 0,
  deposit: 0,
  deposit_returned: null,
  status: "paid",
  ...values,
});

function form(values: Readonly<Record<string, string | ReadonlyArray<string>>> = {}): FormData {
  const data = new FormData();
  const all = { amount: "300", paid_on: "2026-12-01", method: "cash", ...values };
  for (const [key, value] of Object.entries(all)) {
    for (const each of typeof value === "string" ? [value] : value) data.append(key, each);
  }
  return data;
}

describe("paymentCost", () => {
  it("adds the commission to the amount", () => {
    expect(paymentCost(paid({ commission: 10.1 }))).toBe(310.1);
  });

  it("leaves out a deposit that can still come back", () => {
    expect(paymentCost(paid({ deposit: 200 }))).toBe(100);
    expect(heldDeposit(paid({ deposit: 200 }))).toBe(200);
  });

  it("counts the part of the deposit that never came back", () => {
    const returned = paid({ deposit: 200, deposit_returned: 150 });

    expect(paymentCost(returned)).toBe(150);
    expect(heldDeposit(returned)).toBe(0);
  });
});

describe("expectedItemCost", () => {
  it("counts payments as part of the price", () => {
    expect(expectedItemCost(1000, true, [paid(), paid()])).toBe(1000);
  });

  it("follows what was paid when it is more than the price, or there is no price", () => {
    expect(expectedItemCost(500, true, [paid(), paid()])).toBe(600);
    expect(expectedItemCost(null, true, [paid()])).toBe(300);
  });

  it("adds commissions, lost payments and kept deposits to the price", () => {
    const payments = [paid({ commission: 10 }), paid({ status: "lost" }), paid({ deposit: 300, deposit_returned: 250 })];

    expect(expectedItemCost(1000, true, payments)).toBe(1360);
  });

  it("only counts what was paid for a cancelled idea", () => {
    expect(expectedItemCost(1000, false, [paid({ status: "lost", commission: 10 })])).toBe(310);
    expect(expectedItemCost(1000, false, [])).toBe(0);
  });
});

describe("readPayment", () => {
  it("reads a payment without extras", () => {
    expect(readPayment(form())).toEqual({
      ok: true,
      payment: { amount: 300, paid_on: "2026-12-01", method: "cash", commission: 0, commission_by: null, deposit: 0, labels: [] },
    });
  });

  it("reads every field", () => {
    const typed = form({
      amount: "300.50", method: "transfer", commission: "10", commission_by: "bank", has_deposit: "on", deposit: "100",
      label: [" Extra ", "extra", "", "Final"],
    });

    expect(readPayment(typed)).toEqual({
      ok: true,
      payment: {
        amount: 300.5, paid_on: "2026-12-01", method: "transfer", commission: 10, commission_by: "bank", deposit: 100,
        labels: ["Extra", "Final"],
      },
    });
  });

  it("forgets who charged a commission of nothing", () => {
    expect(readPayment(form({ commission: "", commission_by: "store" }))).toMatchObject({
      payment: { commission: 0, commission_by: null },
    });
  });

  const refused: ReadonlyArray<{ values: Readonly<Record<string, string | ReadonlyArray<string>>>; error: string }> = [
    { values: { amount: "" }, error: "invalid" },
    { values: { amount: "0" }, error: "invalid" },
    { values: { amount: "1.005" }, error: "invalid" },
    { values: { paid_on: "" }, error: "invalid" },
    { values: { method: "card" }, error: "invalid" },
    { values: { commission: "-1" }, error: "invalid" },
    { values: { has_deposit: "on", deposit: "" }, error: "invalid" },
    { values: { label: ["x".repeat(51)] }, error: "invalid" },
    { values: { has_deposit: "on", deposit: "301" }, error: "deposit" },
  ];
  it.each(refused)("refuses $values", ({ values, error }) => {
    expect(readPayment(form(values))).toEqual({ ok: false, error });
  });
});

describe("readPayment when editing", () => {
  it("keeps the deposit at least as big as what came back", () => {
    const typed = form({ has_deposit: "on", deposit: "100" });

    expect(readPayment(typed, 100)).toMatchObject({ ok: true });
    expect(readPayment(typed, 101)).toEqual({ ok: false, error: "returned" });
    expect(readPayment(form(), 50)).toEqual({ ok: false, error: "returned" });
  });
});

describe("fileProblem", () => {
  it.each([
    { type: "image/png", size: 1, expected: null },
    { type: "application/pdf", size: 10 * 1024 * 1024, expected: null },
    { type: "application/pdf", size: 10 * 1024 * 1024 + 1, expected: "size" },
    { type: "text/html", size: 1, expected: "type" },
  ])("checks a $type of $size bytes", ({ type, size, expected }) => {
    expect(fileProblem({ type, size })).toBe(expected);
  });
});

describe("usedLabels", () => {
  it("lists each label once, in order", () => {
    expect(usedLabels([{ labels: ["Extra", "Balloons"] }, { labels: ["Balloons"] }])).toEqual(["Balloons", "Extra"]);
  });
});

describe("isPartyOver", () => {
  it("waits a day, so it is over in every time zone", () => {
    expect(isPartyOver("2027-03-05T18:00:00", new Date("2027-03-06T17:59:00Z"))).toBe(false);
    expect(isPartyOver("2027-03-05T18:00:00", new Date("2027-03-06T18:00:00Z"))).toBe(true);
  });
});
