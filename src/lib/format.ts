import type { Language } from "@/i18n/config";

const LOCALES: Readonly<Record<Language, string>> = { es: "es-ES", en: "en" };

// Party times are wall-clock times at the venue, so they are formatted as UTC to avoid shifting.
export function formatDate(startsAt: string, language: Language): string {
  return new Intl.DateTimeFormat(LOCALES[language], { dateStyle: "full", timeStyle: "short", timeZone: "UTC" }).format(
    new Date(`${startsAt}Z`),
  );
}

/** A date without a time, such as "2026-12-01". */
export const formatDay = (day: string, language: Language): string =>
  new Intl.DateTimeFormat(LOCALES[language], { dateStyle: "medium", timeZone: "UTC" }).format(new Date(day));

/** Preselected for anything new. The database has the same default. */
export const DEFAULT_CURRENCY = "MXN";

/** Written like $4,800.50 in every language. Other currencies that use "$" add their code, as in $4,800.50 USD. */
export function formatMoney(amount: number, currency: string): string {
  const money = new Intl.NumberFormat("en-US", {
    style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(amount);
  // The space doesn't break, so the code stays next to its amount.
  return currency !== DEFAULT_CURRENCY && money.includes("$") ? `${money}\u00a0${currency}` : money;
}

export const CURRENCIES = [DEFAULT_CURRENCY, "EUR", "USD", "GBP", "ARS", "COP", "CLP"];

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);
