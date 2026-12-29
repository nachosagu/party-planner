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

export function formatMoney(amount: number, currency: string, language: Language): string {
  return new Intl.NumberFormat(LOCALES[language], { style: "currency", currency }).format(amount);
}

/** Preselected for anything new. The database has the same default. */
export const DEFAULT_CURRENCY = "MXN";
export const CURRENCIES = [DEFAULT_CURRENCY, "EUR", "USD", "GBP", "ARS", "COP", "CLP"];

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);
