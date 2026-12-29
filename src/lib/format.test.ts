import { describe, expect, it } from "vitest";
import * as format from "./format";
import { formatDate, formatMoney } from "./format";

/** Intl separates amounts with special spaces that look like normal ones. */
const plainSpaces = (text: string): string => text.replace(/\s/g, " ");

describe("formatMoney", () => {
  it.each([
    { amount: 4800.5, expected: "$4,800.50" },
    { amount: 1234567.891, expected: "$1,234,567.89" },
    { amount: 80, expected: "$80.00" },
    { amount: 0, expected: "$0.00" },
    { amount: -4800.5, expected: "-$4,800.50" },
  ])("writes $amount pesos as $expected", ({ amount, expected }) => {
    expect(formatMoney(amount, "MXN")).toBe(expected);
  });

  it.each([
    { currency: "EUR", expected: "€4,800.50" },
    { currency: "GBP", expected: "£4,800.50" },
    { currency: "USD", expected: "$4,800.50 USD" },
    { currency: "ARS", expected: "$4,800.50 ARS" },
    { currency: "COP", expected: "$4,800.50 COP" },
    { currency: "CLP", expected: "$4,800.50 CLP" },
  ])("tells $currency from pesos", ({ currency, expected }) => {
    expect(plainSpaces(formatMoney(4800.5, currency))).toBe(expected);
  });
});

describe("currencies", () => {
  it("preselects Mexican pesos and still offers the others", () => {
    expect(format).toMatchObject({ DEFAULT_CURRENCY: "MXN" });
    expect(format.CURRENCIES[0]).toBe("MXN");
    expect(format.CURRENCIES).toContain("EUR");
  });
});

describe("formatDate", () => {
  it("writes the date and time in Spanish", () => {
    expect(plainSpaces(formatDate("2027-03-05T18:00:00", "es"))).toBe("viernes, 5 de marzo de 2027, 18:00");
  });

  it("writes the date and time in English", () => {
    expect(plainSpaces(formatDate("2027-03-05T18:00:00", "en"))).toBe("Friday, March 5, 2027 at 6:00 PM");
  });
});
