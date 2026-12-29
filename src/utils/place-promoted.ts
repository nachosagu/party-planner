const REGULAR_BETWEEN = 5;

export const isPromoted = ({ promotedUntil }: { readonly promotedUntil: string | null }, now: Date): boolean =>
  promotedUntil !== null && new Date(promotedUntil) > now;

/** Puts one promoted result first and one after every 5 regular ones. Any others go at the end, so none are lost. */
export function placePromoted<Result extends { readonly promotedUntil: string | null }>(
  results: ReadonlyArray<Result>,
  now: Date,
): Result[] {
  const promoted = results.filter((result) => isPromoted(result, now));
  const regular = results.filter((result) => !isPromoted(result, now));
  const placed = promoted.splice(0, 1);
  for (let i = 0; i < regular.length; i += REGULAR_BETWEEN) {
    const group = regular.slice(i, i + REGULAR_BETWEEN);
    placed.push(...group, ...(group.length === REGULAR_BETWEEN ? promoted.splice(0, 1) : []));
  }
  return [...placed, ...promoted];
}
