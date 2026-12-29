export const LANGUAGES = ["es", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Remembers the choice on this device. Without it, everything is in Spanish. */
export const LANGUAGE_COOKIE = "language";

export function toLanguage(value: string | undefined): Language {
  return LANGUAGES.find((language) => language === value) ?? "es";
}
