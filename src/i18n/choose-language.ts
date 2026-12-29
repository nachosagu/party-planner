import { LANGUAGE_COOKIE, type Language } from "./config";

/** Remembers the language for a year and shows the current page in it. */
export function chooseLanguage(language: Language): void {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}
