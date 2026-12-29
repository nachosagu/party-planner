import { describe, expect, it } from "vitest";
import * as format from "./format";
import { formatDate, formatMoney } from "./format";

/** Intl separates amounts with special spaces that look like normal ones. */
const plainSpaces = (text: string): string => text.replace(/\s/g, " ");

describe("formatMoney", () => {
  it.each([
    { lang: "es", currency: "EUR", expected: "80,00 €" },
    { lang: "en", currency: "EUR", expected: "€80.00" },
    { lang: "en", currency: "USD", expected: "$80.00" },
  ] as const)("writes $currency in $lang", ({ lang, currency, expected }) => {
    expect(plainSpaces(formatMoney(80, currency, lang))).toBe(expected);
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
