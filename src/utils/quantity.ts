// The same limits as the database.
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 9999;

/** Reads a typed quantity. Null when it isn't a whole number within the limits. */
export function readQuantity(text: string): number | null {
  const digits = text.trim();
  const quantity = /^\d+$/.test(digits) ? Number(digits) : 0;
  return quantity >= MIN_QUANTITY && quantity <= MAX_QUANTITY ? quantity : null;
}
