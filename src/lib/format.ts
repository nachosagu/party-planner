// Party times are wall-clock times at the venue, so they are formatted as UTC to avoid shifting.
export function formatDate(startsAt: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" }).format(
    new Date(`${startsAt}Z`),
  );
}

export function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount);
}

export const CURRENCIES = ["USD", "EUR", "GBP", "MXN", "ARS", "COP", "CLP"];

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);
