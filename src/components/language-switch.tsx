"use client";

import type { ReactElement } from "react";
import { chooseLanguage } from "@/i18n/choose-language";
import { useLanguage, useMessages } from "@/i18n/client";
import { LANGUAGES, type Language } from "@/i18n/config";

/** Each language is written in itself, so people find theirs whatever the page is in. */
const NAMES: Readonly<Record<Language, string>> = { es: "Español", en: "English" };

export function LanguageSwitch(): ReactElement {
  const current = useLanguage();
  const { common } = useMessages();
  return (
    <footer className="border-t border-line">
      <div role="group" aria-label={common.language} className="mx-auto flex max-w-4xl justify-end gap-2 px-5 py-2 text-sm">
        {LANGUAGES.map((language) => (
          <button
            key={language}
            type="button"
            lang={language}
            aria-pressed={language === current}
            className={`min-h-11 min-w-11 cursor-pointer px-2 ${language === current ? "font-semibold" : "text-muted underline"}`}
            onClick={() => chooseLanguage(language)}
          >
            {NAMES[language]}
          </button>
        ))}
      </div>
    </footer>
  );
}
