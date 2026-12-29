/** Without accents or capitals, to compare what people write. */
export const plain = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** True if every word of the search appears in one of the fields, ignoring case and accents. */
export function matchesSearch(search: string, fields: ReadonlyArray<string>): boolean {
  const haystack = plain(fields.join("\n"));
  // Also without spaces, dashes and brackets, so phone numbers match however they are written.
  const compact = haystack.replace(/[ ()-]/g, "");
  return plain(search)
    .split(/\s+/)
    .every((word) => haystack.includes(word) || compact.includes(word));
}
